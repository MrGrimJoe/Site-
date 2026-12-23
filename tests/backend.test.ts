import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEnv, seedProvider, ctx, providerReq, FakeApp, APP_URL } from './helpers/world';
import type { Env } from '../functions/_lib/env';
import type { TestD1 } from './helpers/d1';
import { hmacHex } from '../functions/_lib/crypto';
import { onRequestPost as createTokens, onRequestGet as listTokens } from '../functions/api/stream/tokens/index';
import { onRequestDelete as revokeToken } from '../functions/api/stream/tokens/[id]';
import { onRequestGet as listPackages } from '../functions/api/stream/packages';
import { onRequestGet as summary } from '../functions/api/stream/summary';
import { onRequestGet as customers } from '../functions/api/stream/customers';
import { onRequestPost as provision } from '../functions/api/stream/connections/[id]/provision';
import { onRequestPost as setStatus } from '../functions/api/stream/connections/[id]/status';
import { onRequestPost as registerInstall } from '../functions/v1/installs/index';
import { onRequestPost as preview } from '../functions/v1/invitations/preview';
import { onRequestPost as redeem } from '../functions/v1/invitations/redeem';
import { onRequestGet as getConnection } from '../functions/v1/connections/[id]';
import { onRequestPost as disconnect } from '../functions/v1/connections/[id]/disconnect';
import { onRequestPost as deleteData } from '../functions/v1/installs/me/data-deletion';
import { onRequestPost as runOutboxRoute } from '../functions/api/admin/outbox';

// The app accepts tokens matching this (TVMate-OP/src/provider/invite.ts). Keep the two in sync.
const APP_TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

let env: Env;
let d1: TestD1;
let A: Awaited<ReturnType<typeof seedProvider>>;

beforeEach(async () => {
  ({ env, d1 } = makeEnv());
  A = await seedProvider(env, d1, { id: 'prv_a', total: 3 });
});

async function mint(n = 1, extra: Record<string, unknown> = {}, key = A.apiKey, pkg = A.packageId) {
  const res = await createTokens(ctx(env, providerReq(key, 'POST', '/api/stream/tokens', { packageId: pkg, quantity: n, expiresInDays: 30, batchLabel: 'test batch', ...extra })));
  return { res, body: (await res.json()) as any };
}

let ipCounter = 10;
async function newApp() {
  const app = await FakeApp.create();
  const res = await registerInstall(ctx(env, new Request('https://site.example/v1/installs', { method: 'POST', headers: { 'CF-Connecting-IP': `10.0.0.${ipCounter++}` }, body: JSON.stringify({ publicKey: app.jwk, appVersion: '0.2.0' }) })));
  app.installId = ((await res.json()) as any).installId;
  return app;
}

const redeemBody = (token: string, extra: Record<string, unknown> = {}) => ({ token, sharedFields: ['install_reference'], disclosureVersion: '1', ...extra });
async function doRedeem(app: FakeApp, token: string, key = 'idem-key-0001', extra: Record<string, unknown> = {}) {
  const res = await redeem(ctx(env, await app.signed('POST', '/v1/invitations/redeem', redeemBody(token, extra), { 'Idempotency-Key': key })));
  return { res, body: (await res.json()) as any };
}

describe('token creation', () => {
  it('requires authentication and an approved provider', async () => {
    const noAuth = await createTokens(ctx(env, new Request('https://site.example/api/stream/tokens', { method: 'POST', body: '{}' })));
    expect(noAuth.status).toBe(401);
    const pending = await seedProvider(env, d1, { id: 'prv_p', approved: false });
    const res = await createTokens(ctx(env, providerReq(pending.apiKey, 'POST', '/api/stream/tokens', { packageId: pending.packageId, quantity: 1, expiresInDays: 7, batchLabel: 'x1' })));
    expect(res.status).toBe(403);
  });

  it('returns app-compatible tokens and invitation URLs, once, and stores only keyed hashes', async () => {
    const { res, body } = await mint(2, {});
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(body.tokens).toHaveLength(2);
    for (const t of body.tokens) {
      expect(APP_TOKEN_PATTERN.test(t.token)).toBe(true);
      expect(t.url).toBe(`${APP_URL}/i/${t.token}`);
      const dump = JSON.stringify([...d1.rows('SELECT * FROM activation_tokens'), ...d1.rows('SELECT * FROM audit_logs')]);
      expect(dump.includes(t.token)).toBe(false);
    }
    expect(new Set(body.tokens.map((t: any) => t.token)).size).toBe(2);
    const audit = d1.rows("SELECT details_json FROM audit_logs WHERE action = 'token.create'");
    expect(JSON.parse(audit[0].details_json as string).tokenIds).toHaveLength(2);
  });

  it('validates input', async () => {
    for (const bad of [{ quantity: 0 }, { quantity: 101 }, { expiresInDays: 0 }, { expiresInDays: 366 }, { batchLabel: 'x' }, { quantity: 2, customerRef: 'c1' }]) {
      const { res } = await mint(1, bad);
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }
    const { res } = await mint(1, {}, A.apiKey, 'pkg_nope');
    expect(res.status).toBe(404);
  });

  it('never exceeds the allocation, including under concurrency, and revoking frees a slot', async () => {
    expect((await mint(3)).res.status).toBe(201);
    const over = await mint(1);
    expect(over.res.status).toBe(409);
    expect(over.body.error.code).toBe('allocation_exhausted');

    const first = d1.rows("SELECT id FROM activation_tokens LIMIT 1")[0].id as string;
    const rev = await revokeToken(ctx(env, providerReq(A.apiKey, 'DELETE', `/api/stream/tokens/${first}`), { id: first }));
    expect(rev.status).toBe(200);
    expect((await mint(1)).res.status).toBe(201);

    const racers = await seedProvider(env, d1, { id: 'prv_r', total: 4 });
    const results = await Promise.all(Array.from({ length: 12 }, () => mint(1, {}, racers.apiKey, racers.packageId)));
    expect(results.filter((r) => r.res.status === 201)).toHaveLength(4);
    expect(d1.rows("SELECT COUNT(*) AS n FROM activation_tokens WHERE provider_id = 'prv_r'")[0].n).toBe(4);
  });

  it('is enforced by the database even if the code path is bypassed', () => {
    const now = new Date().toISOString();
    const ins = (i: number, provider = 'prv_a') =>
      d1.exec(`INSERT INTO activation_tokens (id,provider_id,package_id,allocation_id,token_prefix,token_hash,batch_label,status,created_by,expires_at,created_at) VALUES ('t${i}','${provider}','pkg_prv_a','alc_prv_a','abcdef','h${i}','b','unused','x','${new Date(Date.now() + 1e9).toISOString()}','${now}')`);
    // another tenant's id against this allocation is refused outright
    expect(() => d1.exec(`INSERT INTO activation_tokens (id,provider_id,package_id,allocation_id,token_prefix,token_hash,batch_label,status,created_by,expires_at,created_at) VALUES ('tx','prv_other','pkg_prv_a','alc_prv_a','a','hx','b','unused','x','${now}','${now}')`)).toThrow(/allocation_mismatch/);
    ins(1); ins(2); ins(3);
    expect(() => ins(4)).toThrow(/allocation_exhausted/);
  });

  it('expired tokens stop counting against the allocation', async () => {
    await mint(3);
    d1.exec(`UPDATE activation_tokens SET expires_at = '2000-01-01T00:00:00.000Z'`);
    expect((await mint(3)).res.status).toBe(201);
  });
});

describe('provider isolation', () => {
  it("cannot see, revoke or use another provider's data", async () => {
    const B = await seedProvider(env, d1, { id: 'prv_b', total: 5 });
    const { body } = await mint(1);
    const id = body.tokens[0].id as string;

    const revoke = await revokeToken(ctx(env, providerReq(B.apiKey, 'DELETE', `/api/stream/tokens/${id}`), { id }));
    expect(revoke.status).toBe(404);
    expect(d1.rows('SELECT status FROM activation_tokens WHERE id = ?1'.replace('?1', `'${id}'`))[0].status).toBe('unused');

    const listB = (await (await listTokens(ctx(env, providerReq(B.apiKey, 'GET', '/api/stream/tokens')))).json()) as any;
    expect(listB.tokens).toHaveLength(0);
    const usePkg = await mint(1, {}, B.apiKey, A.packageId);
    expect(usePkg.res.status).toBe(404);

    const pk = (await (await listPackages(ctx(env, providerReq(B.apiKey, 'GET', '/api/stream/packages')))).json()) as any;
    expect(pk.packages.map((p: any) => p.id)).toEqual([B.packageId]);
  });

  it('supports revoked and bad API keys', async () => {
    const bad = await listTokens(ctx(env, providerReq('tvk_Kprva00000000.' + 'a'.repeat(43), 'GET', '/api/stream/tokens')));
    expect(bad.status).toBe(401);
    d1.exec(`UPDATE provider_api_keys SET revoked_at = '${new Date().toISOString()}'`);
    expect((await listTokens(ctx(env, providerReq(A.apiKey, 'GET', '/api/stream/tokens')))).status).toBe(401);
  });

  it('cookie sessions need same-origin CSRF protection on writes', async () => {
    const now = new Date().toISOString();
    const cookie = 'opaque-session-cookie-value';
    const { sha256Hex } = await import('../functions/_lib/crypto');
    d1.exec(`INSERT INTO sessions (id_hash,user_id,provider_id,expires_at,created_at) VALUES ('${await sha256Hex(cookie)}','usr_prv_a','prv_a','${new Date(Date.now() + 1e7).toISOString()}','${now}')`);
    const mk = (extra: Record<string, string>) =>
      new Request('https://site.example/api/stream/tokens', { method: 'POST', headers: { Cookie: `tvmate_session=${cookie}`, ...extra }, body: JSON.stringify({ packageId: A.packageId, quantity: 1, expiresInDays: 7, batchLabel: 'web' }) });
    expect((await createTokens(ctx(env, mk({})))).status).toBe(403);
    expect((await createTokens(ctx(env, mk({ Origin: 'https://evil.example', 'X-Requested-With': 'tvmate-portal' })))).status).toBe(403);
    expect((await createTokens(ctx(env, mk({ Origin: 'https://site.example', 'X-Requested-With': 'tvmate-portal' })))).status).toBe(201);
  });
});

describe('app requests', () => {
  it('rejects unsigned, tampered, stale and replayed requests', async () => {
    const app = await newApp();
    const { body } = await mint(1);
    const token = body.tokens[0].token;

    const good = await app.signed('POST', '/v1/invitations/preview', { token });
    const replay = new Request(good.clone());
    expect((await preview(ctx(env, good))).status).toBe(200);
    expect((await preview(ctx(env, replay))).status).toBe(401);

    const unsigned = new Request('https://site.example/v1/invitations/preview', { method: 'POST', body: JSON.stringify({ token }) });
    expect((await preview(ctx(env, unsigned))).status).toBe(401);

    const stale = await app.signed('POST', '/v1/invitations/preview', { token }, {}, { ts: Date.now() - 10 * 60_000 });
    expect((await preview(ctx(env, stale))).status).toBe(401);

    const signedForOtherBody = await app.signed('POST', '/v1/invitations/preview', { token: 'x'.repeat(30) });
    const swapped = new Request(signedForOtherBody, { body: JSON.stringify({ token }) });
    expect((await preview(ctx(env, swapped))).status).toBe(401);
  });

  it('preview is read-only and shows exactly what will be shared', async () => {
    const app = await newApp();
    const { body } = await mint(1);
    const token = body.tokens[0].token;
    for (let i = 0; i < 3; i++) {
      const res = await preview(ctx(env, await app.signed('POST', '/v1/invitations/preview', { token })));
      const json = (await res.json()) as any;
      expect(res.status).toBe(200);
      expect(json.invitation.provider.name).toBe('Provider prv_a');
      expect(json.invitation.dataSharing.fields.map((f: any) => [f.field, f.required])).toEqual([['install_reference', true], ['email', false]]);
      expect(json.invitation.dataSharing.version).toBe('1');
      expect(typeof json.invitation.expiresAt).toBe('number');
    }
    expect(d1.rows("SELECT status FROM activation_tokens")[0].status).toBe('unused');
    const unknown = await preview(ctx(env, await app.signed('POST', '/v1/invitations/preview', { token: 'z'.repeat(43) })));
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as any).error.code).toBe('invitation_invalid');
  });

  it('maps token states to the distinct user-facing codes', async () => {
    const app = await newApp();
    const codeFor = async (token: string) => ((await (await preview(ctx(env, await app.signed('POST', '/v1/invitations/preview', { token })))).json()) as any).error?.code;

    const t = (await mint(3)).body.tokens;
    d1.exec(`UPDATE activation_tokens SET status='revoked' WHERE id='${t[0].id}'`);
    d1.exec(`UPDATE activation_tokens SET expires_at='2000-01-01T00:00:00.000Z' WHERE id='${t[1].id}'`);
    expect(await codeFor(t[0].token)).toBe('invitation_revoked');
    expect(await codeFor(t[1].token)).toBe('invitation_expired');
    d1.exec(`UPDATE providers SET approval_status='suspended'`);
    expect(await codeFor(t[2].token)).toBe('provider_unavailable');
  });
});

describe('redemption', () => {
  it('redeems once, queues a signed webhook, and reveals the source only after provisioning', async () => {
    const app = await newApp();
    const { body } = await mint(1, { customerRef: 'cust-42' });
    const token = body.tokens[0].token;

    const sent: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => { sent.push({ url, init }); return new Response('ok', { status: 200 }); }));
    const waits: Promise<unknown>[] = [];
    const res = await redeem(ctx(env, await app.signed('POST', '/v1/invitations/redeem', redeemBody(token, { sharedFields: ['install_reference', 'email'], contact: { email: 'a@b.com' } }), { 'Idempotency-Key': 'idem-key-0001' }), {}, waits));
    const json = (await res.json()) as any;
    expect(res.status).toBe(200);
    expect(json.status).toBe('provisioning');
    await Promise.all(waits);

    expect(d1.rows('SELECT status FROM activation_tokens')[0].status).toBe('redeemed');
    expect(d1.rows('SELECT COUNT(*) AS n FROM redemptions')[0].n).toBe(1);

    // signed webhook
    expect(sent).toHaveLength(1);
    const h = sent[0].init.headers as Record<string, string>;
    const payload = sent[0].init.body as string;
    expect(h['X-TVmate-Signature']).toBe(`v1=${await hmacHex(A.webhookSecret, `${h['X-TVmate-Timestamp']}.${payload}`)}`);
    const evt = JSON.parse(payload);
    expect(evt.type).toBe('invitation.redeemed');
    expect(evt.data.contact).toEqual({ email: 'a@b.com' });
    expect(evt.data.customerRef).toBe('cust-42');
    expect(evt.data.installRef).toMatch(/^ref_/);
    expect(JSON.stringify(evt)).not.toContain(app.installId);
    // contact details are dropped once delivered
    expect(d1.rows('SELECT payload_json, status FROM webhook_outbox')[0].status).toBe('delivered');
    expect(String(d1.rows('SELECT payload_json FROM webhook_outbox')[0].payload_json)).not.toContain('a@b.com');

    // not active yet: no source
    const conn = async () => (await (await getConnection(ctx(env, await app.signed('GET', `/v1/connections/${json.connectionId}`, undefined), { id: json.connectionId }))).json()) as any;
    let c = await conn();
    expect(c.connection.status).toBe('provisioning');
    expect(c.source).toBeUndefined();

    // provider calls back
    const callback = (payload: unknown, event = 'evt-callback-1') =>
      provision(ctx(env, providerReq(A.apiKey, 'POST', `/api/stream/connections/${json.connectionId}/provision`, payload, { 'X-TVmate-Event-Id': event, 'X-TVmate-Timestamp': String(Math.floor(Date.now() / 1000)) }), { id: json.connectionId }));
    expect((await callback({ status: 'active', accountRef: 'acct-9', source: { type: 'xtream', url: 'https://tv.p.example', username: 'u1', password: 'secret-pw' } })).status).toBe(200);
    c = await conn();
    expect(c.connection.status).toBe('active');
    expect(c.source).toEqual({ type: 'xtream', url: 'https://tv.p.example', username: 'u1', password: 'secret-pw' });
    expect(c.connection.entitlement.expiresAt).toBeGreaterThan(Date.now());
    // credentials are encrypted at rest
    expect(JSON.stringify(d1.rows('SELECT source_config_enc FROM connections'))).not.toContain('secret-pw');

    // replayed callback is acknowledged but not applied twice
    const dup = (await (await callback({ status: 'failed', reason: 'late' })).json()) as any;
    expect(dup.duplicate).toBe(true);
    expect((await conn()).connection.status).toBe('active');

    // dashboard views
    const cust = (await (await customers(ctx(env, providerReq(A.apiKey, 'GET', '/api/stream/customers')))).json()) as any;
    expect(cust.customers[0]).toMatchObject({ provisioningStatus: 'provisioned', customerRef: 'cust-42', accountRef: 'acct-9' });
    expect(JSON.stringify(cust)).not.toContain('a@b.com');
    const sum = (await (await summary(ctx(env, providerReq(A.apiKey, 'GET', '/api/stream/summary')))).json()) as any;
    expect(sum.tokens.redeemed).toBe(1);
    vi.unstubAllGlobals();
  });

  it('two simultaneous redemptions can never both succeed', async () => {
    const token = (await mint(1)).body.tokens[0].token;
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok')));
    const apps = await Promise.all(Array.from({ length: 15 }, () => newApp()));
    const results = await Promise.all(apps.map((a, i) => doRedeem(a, token, `idem-race-${i}-abcdef`)));
    const ok = results.filter((r) => r.res.status === 200);
    expect(ok).toHaveLength(1);
    for (const r of results.filter((x) => x.res.status !== 200)) expect(r.body.error.code).toBe('invitation_used');
    expect(d1.rows('SELECT COUNT(*) AS n FROM redemptions')[0].n).toBe(1);
    expect(d1.rows('SELECT COUNT(*) AS n FROM connections')[0].n).toBe(1);
    expect(d1.rows('SELECT COUNT(*) AS n FROM webhook_outbox')[0].n).toBe(1);
    vi.unstubAllGlobals();
  });

  it('is idempotent for the same install and key, and rejects key reuse across invitations', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok')));
    const app = await newApp();
    const [t1, t2] = (await mint(2)).body.tokens;
    const first = await doRedeem(app, t1.token, 'idem-key-aaaaaaaa');
    const again = await doRedeem(app, t1.token, 'idem-key-aaaaaaaa');
    expect(again.res.status).toBe(200);
    expect(again.body.redemptionId).toBe(first.body.redemptionId);
    expect(d1.rows('SELECT COUNT(*) AS n FROM redemptions')[0].n).toBe(1);

    const reused = await doRedeem(app, t2.token, 'idem-key-aaaaaaaa');
    expect(reused.res.status).toBe(422);
    expect(d1.rows("SELECT status FROM activation_tokens WHERE id = ?1".replace('?1', `'${t2.id}'`))[0].status).toBe('unused');

    // a different install cannot hijack a used token
    const other = await newApp();
    expect((await doRedeem(other, t1.token, 'idem-key-bbbbbbbb')).body.error.code).toBe('invitation_used');
    vi.unstubAllGlobals();
  });

  it('refuses consent that does not match the disclosure, leaving the token unused', async () => {
    const app = await newApp();
    const token = (await mint(1)).body.tokens[0].token;
    const cases: Array<[Record<string, unknown>, number, string?]> = [
      [{ sharedFields: [] }, 400],
      [{ sharedFields: ['install_reference', 'phone'] }, 400],
      [{ sharedFields: ['install_reference', 'email'] }, 400],
      [{ sharedFields: ['install_reference', 'email'], contact: { email: 'nope' } }, 400],
      [{ disclosureVersion: '0' }, 409, 'disclosure_changed'],
    ];
    for (const [extra, status, code] of cases) {
      const r = await doRedeem(app, token, `idem-${status}-${Math.random().toString(36).slice(2, 12)}`, extra);
      expect(r.res.status, JSON.stringify(extra)).toBe(status);
      if (code) expect(r.body.error.code).toBe(code);
    }
    expect(d1.rows('SELECT status FROM activation_tokens')[0].status).toBe('unused');
    expect(d1.rows('SELECT COUNT(*) AS n FROM redemptions')[0].n).toBe(0);
  });

  it('keeps the token spent but marks the connection failed when the provider is unreachable for good', async () => {
    const app = await newApp();
    const token = (await mint(1)).body.tokens[0].token;
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    const waits: Promise<unknown>[] = [];
    const res = await redeem(ctx(env, await app.signed('POST', '/v1/invitations/redeem', redeemBody(token), { 'Idempotency-Key': 'idem-key-fail1' }), {}, waits));
    await Promise.all(waits);
    expect(res.status).toBe(200);
    expect(d1.rows('SELECT status, attempts FROM webhook_outbox')[0]).toMatchObject({ status: 'pending', attempts: 1 });
    // exhaust retries via the scheduled runner
    for (let i = 0; i < 10; i++) {
      d1.exec(`UPDATE webhook_outbox SET next_attempt_at = '2000-01-01T00:00:00.000Z' WHERE status='pending'`);
      await runOutboxRoute(ctx(env, new Request('https://site.example/api/admin/outbox', { method: 'POST', headers: { Authorization: 'Bearer ' + env.ADMIN_TASK_SECRET } })));
    }
    expect(d1.rows('SELECT status FROM webhook_outbox')[0].status).toBe('failed');
    expect(d1.rows('SELECT status FROM connections')[0].status).toBe('failed');
    const noAuth = await runOutboxRoute(ctx(env, new Request('https://site.example/api/admin/outbox', { method: 'POST' })));
    expect(noAuth.status).toBe(401);
    vi.unstubAllGlobals();
  });
});

describe('lifecycle', () => {
  async function provisioned() {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok')));
    const app = await newApp();
    const token = (await mint(1)).body.tokens[0].token;
    const r = await doRedeem(app, token, 'idem-key-life1');
    const id = r.body.connectionId as string;
    await provision(ctx(env, providerReq(A.apiKey, 'POST', `/api/stream/connections/${id}/provision`, { status: 'active', accountRef: 'a1', source: { type: 'm3u', url: 'https://p.example/list.m3u' } }, { 'X-TVmate-Event-Id': 'evt-life-0001', 'X-TVmate-Timestamp': String(Math.floor(Date.now() / 1000)) }), { id }));
    return { app, id };
  }

  it('provider suspend hides the source; revoke is final; other providers cannot touch it', async () => {
    const { app, id } = await provisioned();
    const B = await seedProvider(env, d1, { id: 'prv_b' });
    const st = (key: string, status: string) => setStatus(ctx(env, providerReq(key, 'POST', `/api/stream/connections/${id}/status`, { status }), { id }));
    expect((await st(B.apiKey, 'revoked')).status).toBe(404);
    expect((await st(A.apiKey, 'suspended')).status).toBe(200);
    const view = async () => (await (await getConnection(ctx(env, await app.signed('GET', `/v1/connections/${id}`, undefined), { id }))).json()) as any;
    let v = await view();
    expect(v.connection.status).toBe('suspended');
    expect(v.source).toBeUndefined();
    expect((await st(A.apiKey, 'active')).status).toBe(200);
    expect((await view()).source.type).toBe('m3u');
    expect((await st(A.apiKey, 'revoked')).status).toBe(200);
    expect((await st(A.apiKey, 'active')).status).toBe(404);
    v = await view();
    expect(v.connection.status).toBe('revoked');
    vi.unstubAllGlobals();
  });

  it("another install cannot read someone else's connection", async () => {
    const { id } = await provisioned();
    const stranger = await newApp();
    const res = await getConnection(ctx(env, await stranger.signed('GET', `/v1/connections/${id}`, undefined), { id }));
    expect(res.status).toBe(404);
    vi.unstubAllGlobals();
  });

  it('disconnect and data deletion wipe stored configuration and notify the provider', async () => {
    const { app, id } = await provisioned();
    expect((await disconnect(ctx(env, await app.signed('POST', `/v1/connections/${id}/disconnect`, {}), { id }))).status).toBe(200);
    expect(d1.rows('SELECT status, source_config_enc FROM connections')[0]).toMatchObject({ status: 'revoked', source_config_enc: null });
    expect(d1.rows("SELECT COUNT(*) AS n FROM webhook_outbox WHERE type = 'account.revoked'")[0].n).toBe(1);

    const res = await deleteData(ctx(env, await app.signed('POST', '/v1/installs/me/data-deletion', {})));
    expect(res.status).toBe(200);
    expect(d1.rows('SELECT deleted_at FROM installs')[0].deleted_at).not.toBeNull();
    // the retired install can no longer make requests
    const after = await getConnection(ctx(env, await app.signed('GET', `/v1/connections/${id}`, undefined), { id }));
    expect(after.status).toBe(401);
    vi.unstubAllGlobals();
  });
});

describe('install registration', () => {
  it('rejects bad keys and private key material', async () => {
    const app = await FakeApp.create();
    const post = (publicKey: unknown) => registerInstall(ctx(env, new Request('https://site.example/v1/installs', { method: 'POST', headers: { 'CF-Connecting-IP': '9.9.9.9' }, body: JSON.stringify({ publicKey }) })));
    expect((await post({ kty: 'RSA' })).status).toBe(400);
    expect((await post({ ...app.jwk, d: 'secret' })).status).toBe(400);
    expect((await post({ kty: 'EC', crv: 'P-256', x: 'AAAA', y: 'BBBB' })).status).toBe(400);
    expect((await post(app.jwk)).status).toBe(200);
  });

  it('rate limits registration', async () => {
    const app = await FakeApp.create();
    let last = 200;
    for (let i = 0; i < 12; i++) {
      last = (await registerInstall(ctx(env, new Request('https://site.example/v1/installs', { method: 'POST', headers: { 'CF-Connecting-IP': '8.8.8.8' }, body: JSON.stringify({ publicKey: app.jwk }) })))).status;
    }
    expect(last).toBe(429);
  });
});
