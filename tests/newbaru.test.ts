import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { onRequest } from '../functions/api/newbaru/[[path]]';
import { TestD1 } from './helpers/d1';

const ORIGIN = 'https://site.test';
const env = { DB: new TestD1() as unknown as D1Database, ADMIN_TASK_SECRET: 'admin-secret-admin-secret' };

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const request = new Request(`${ORIGIN}/api/newbaru/${path}`, {
    method,
    headers: { Origin: ORIGIN, 'X-Requested-With': 'newbaru', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const params = { path: new URL(request.url).pathname.split('/').slice(3) };
  return onRequest({ request, env, params, waitUntil: () => {} } as never);
}

const signUp = async (handle: string) => {
  const res = await call('POST', 'auth/register', { email: `${handle}@x.dev`, handle, displayName: handle, password: 'long enough pw' });
  return { Cookie: res.headers.get('Set-Cookie')!.split(';')[0] };
};

// Incompressible, so it spans more than one D1 chunk.
const archive = gzipSync(randomBytes(2_000_000));
const release = (version: string, extra = {}) => ({
  manifest: { name: 'demo', version, type: 'package', description: 'a demo', entry: 'main.rz', ...extra },
  archive: archive.toString('base64'),
});

describe('newbaru registry', () => {
  it('publishes, versions, yanks and protects ownership', async () => {
    const owner = await signUp('owner');
    const cli = (await (await call('POST', 'auth/cli-token', {}, owner)).json()) as { token: string };
    const auth = { Authorization: `Bearer ${cli.token}` };

    for (const v of ['1.0.0', '1.10.0', '1.2.0', '2.0.0-beta.1']) {
      expect((await call('POST', 'packages/demo/releases', release(v), auth)).status).toBe(201);
    }
    expect((await call('POST', 'packages/demo/releases', release('1.0.0'), auth)).status).toBe(409);

    let info = (await (await call('GET', 'packages/demo')).json()) as { latestVersion: string; versions: string[] };
    expect(info.latestVersion).toBe('1.10.0');
    expect(info.versions).toEqual(['2.0.0-beta.1', '1.10.0', '1.2.0', '1.0.0']);

    await call('PATCH', 'packages/demo/1.10.0', { yanked: true }, auth);
    info = (await (await call('GET', 'packages/demo')).json()) as typeof info;
    expect(info.latestVersion).toBe('1.2.0');
    // Yanked stays fetchable by exact version, byte for byte.
    const dl = await call('GET', 'packages/demo/1.10.0/download');
    expect(Buffer.from(await dl.arrayBuffer()).equals(archive)).toBe(true);

    const other = await signUp('intruder');
    expect((await call('POST', 'packages/demo/releases', release('3.0.0'), other)).status).toBe(403);
    expect((await call('PATCH', 'packages/demo/1.0.0', { yanked: true }, other)).status).toBe(404);
    expect((await call('POST', 'auth/cli-token', {}, { ...owner, Origin: 'https://evil.test' })).status).toBe(403);
  });

  it('holds unsandboxed plugins until an admin approves', async () => {
    const user = await signUp('plugger');
    const body = {
      manifest: { name: 'raw-plugin', version: '1.0.0', type: 'plugin', description: '', entry: 'p.js', permissions: ['trusted'], uses: [] },
      archive: archive.toString('base64'),
    };
    expect(await (await call('POST', 'packages/raw-plugin/releases', body, user)).json()).toMatchObject({ status: 'pending' });
    expect((await call('GET', 'packages/raw-plugin')).status).toBe(404);
    await call('POST', 'packages/raw-plugin/1.0.0/review', {}, { Authorization: 'Bearer admin-secret-admin-secret' });
    expect((await call('GET', 'packages/raw-plugin')).status).toBe(200);
  });
});
