import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { toB64Url, randomBytes } from '../functions/_lib/crypto';
import { makeEnv, ctx, providerReq } from './helpers/world';
import { onRequestPost as createTokens } from '../functions/api/stream/tokens/index';
import { decryptString } from '../functions/_lib/crypto';

describe('scripts/seed-provider.mjs', () => {
  it('produces SQL and credentials the Worker accepts (same hashing and encryption formats)', async () => {
    const { env, d1 } = makeEnv();
    env.TOKEN_PEPPER = 'seed-pepper-seed-pepper-seed-pepper-1';
    env.ENCRYPTION_KEY = toB64Url(randomBytes(32));
    const r = (await import('node:child_process')).spawnSync(
      'node',
      ['scripts/seed-provider.mjs', '--name', "O'Brien TV", '--allocation', '2', '--webhook', 'https://hooks.example/h'],
      { env: { ...process.env, TOKEN_PEPPER: env.TOKEN_PEPPER, ENCRYPTION_KEY: env.ENCRYPTION_KEY }, encoding: 'utf8' }
    );
    expect(r.status).toBe(0);
    d1.exec(r.stdout);
    const apiKey = /API key:\s+(\S+)/.exec(r.stderr)![1];
    const pkgId = /package id:\s+(\S+)/.exec(r.stderr)![1];
    const secret = /webhook secret:\s+(\S+)/.exec(r.stderr)![1];

    const res = await createTokens(ctx(env, providerReq(apiKey, 'POST', '/api/stream/tokens', { packageId: pkgId, quantity: 2, expiresInDays: 7, batchLabel: 'seeded' })));
    expect(res.status).toBe(201);
    const row = d1.rows('SELECT id, webhook_secret_enc FROM providers')[0];
    expect(await decryptString(env.ENCRYPTION_KEY, row.webhook_secret_enc as string, `provider:${row.id}:webhook`)).toBe(secret);
    // allocation of 2 is exhausted
    const more = await createTokens(ctx(env, providerReq(apiKey, 'POST', '/api/stream/tokens', { packageId: pkgId, quantity: 1, expiresInDays: 7, batchLabel: 'more' })));
    expect(more.status).toBe(409);
    void execFileSync;
  });
});
