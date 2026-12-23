import { TestD1 } from './d1';
import type { Env } from '../../functions/_lib/env';
import { encryptString, hashSecret, toB64Url, sha256B64Url, randomBytes } from '../../functions/_lib/crypto';
import { signingString } from '../../functions/_lib/installAuth';

export const APP_URL = 'https://app.example.com';

export function makeEnv(): { env: Env; d1: TestD1 } {
  const d1 = new TestD1();
  const env: Env = {
    DB: d1 as unknown as D1Database,
    TOKEN_PEPPER: 'test-pepper-test-pepper-test-pepper-1234',
    ENCRYPTION_KEY: toB64Url(randomBytes(32)),
    APP_URL,
    ADMIN_TASK_SECRET: 'admin-task-secret-admin-task-secret',
  };
  return { env, d1 };
}

export async function seedProvider(
  env: Env,
  d1: TestD1,
  opts: { id?: string; name?: string; total?: number; approved?: boolean; fields?: string; webhook?: boolean; durationDays?: number | null } = {}
) {
  const id = opts.id ?? 'prv_a';
  const now = new Date().toISOString();
  const past = new Date(Date.now() - 86400_000).toISOString();
  d1.exec(`INSERT OR IGNORE INTO users (id,email,handle,display_name,password_hash,role,created_at) VALUES ('usr_${id}','${id}@x.test','${id}','${id}','x','provider','${now}')`);
  const secret = 'whsec_test_secret_' + id;
  const enc = await encryptString(env.ENCRYPTION_KEY, secret, `provider:${id}:webhook`);
  await d1
    .prepare(
      `INSERT INTO providers (id, owner_user_id, business_name, contact_name, contact_email, contact_phone, address, country, website,
         service_description, authorization_ref, certification_status, approval_status, webhook_url, webhook_secret_enc, logo_url, privacy_url, created_at, updated_at)
       VALUES (?1, ?2, ?3, 'c', 'c@x.test', '1', 'a', 'PK', 'https://p.example', 'svc', 'auth', 'certified', ?4, ?5, ?6, 'https://p.example/logo.png', 'https://p.example/privacy', ?7, ?7)`
    )
    .bind(id, `usr_${id}`, opts.name ?? `Provider ${id}`, opts.approved === false ? 'pending' : 'approved', opts.webhook === false ? null : 'https://hooks.p.example/tvmate', opts.webhook === false ? null : enc, now)
    .run();
  const pkgId = `pkg_${id}`;
  await d1
    .prepare(
      `INSERT INTO entitlement_packages (id, provider_id, type, label, summary, description, duration_days, shared_fields_json, disclosure_version)
       VALUES (?1, ?2, 'provider_subscription', '12 month plan', 'Live TV and VOD', 'Your subscription', ?3, ?4, '1')`
    )
    .bind(pkgId, id, opts.durationDays === undefined ? 365 : opts.durationDays, opts.fields ?? '[{"field":"install_reference","required":true},{"field":"email","required":false}]')
    .run();
  const allocId = `alc_${id}`;
  await d1
    .prepare('INSERT INTO license_allocations (id, provider_id, package_id, total, valid_from, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(allocId, id, pkgId, opts.total ?? 5, past, now)
    .run();
  const keyId = `K${id.replace(/[^A-Za-z0-9]/g, '').padEnd(8, '0').slice(0, 12)}`;
  const keySecret = toB64Url(randomBytes(32));
  await d1
    .prepare(`INSERT INTO provider_api_keys (id, provider_id, label, environment, secret_hash, scopes, created_at) VALUES (?1, ?2, 'test', 'development', ?3, 'tokens:read tokens:write connections:read connections:write', ?4)`)
    .bind(keyId, id, await hashSecret(env.TOKEN_PEPPER, keySecret), now)
    .run();
  return { providerId: id, packageId: pkgId, allocationId: allocId, apiKey: `tvk_${keyId}.${keySecret}`, webhookSecret: secret };
}

export function ctx(env: Env, request: Request, params: Record<string, string> = {}, waits: Promise<unknown>[] = []) {
  return { request, env, params, waitUntil: (p: Promise<unknown>) => void waits.push(p) } as never;
}

export function providerReq(apiKey: string, method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
  return new Request(`https://site.example${path}`, {
    method,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Behaves exactly like the app: registers a key and signs requests per docs/PROVIDER_PLATFORM.md. */
export class FakeApp {
  installId = '';
  private priv!: CryptoKey;
  jwk!: JsonWebKey;
  static async create() {
    const a = new FakeApp();
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    a.priv = pair.privateKey;
    a.jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
    return a;
  }
  async signed(method: string, path: string, body: unknown, extra: Record<string, string> = {}, opts: { ts?: number; nonce?: string } = {}) {
    const raw = body === undefined ? '' : JSON.stringify(body);
    const ts = String(opts.ts ?? Date.now());
    const nonce = opts.nonce ?? toB64Url(randomBytes(16));
    const msg = signingString(method, path, ts, nonce, await sha256B64Url(raw));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.priv, new TextEncoder().encode(msg));
    return new Request(`https://site.example${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-TVmate-Install': this.installId,
        'X-TVmate-Timestamp': ts,
        'X-TVmate-Nonce': nonce,
        'X-TVmate-Signature': toB64Url(sig),
        ...extra,
      },
      body: raw || undefined,
    });
  }
}
