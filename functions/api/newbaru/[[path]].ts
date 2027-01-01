/** Newbaru registry: accounts, publish, versions, download. One router for /api/newbaru/*. */
import { randomBytes, timingSafeEqual, toB64Url, fromB64Url, toHex } from '../../_lib/crypto';
import type { Ctx, Env } from '../../_lib/env';
import { ApiError, clientIp, errorResponse, json, nowIso, readJson } from '../../_lib/http';
import { ensureSchema } from '../../_lib/newbaruSchema';
import { compareSemver, isSemver } from '../../_lib/semver';

const NAME = /^[a-z][a-z0-9_-]{1,63}$/;
const RESERVED = new Set(['newbaru', 'nbaru', 'cdrca', 'quark', 'animations', 'grammar']);
const TYPES = ['package', 'plugin', 'app', 'library', 'collection'];
const PERMISSIONS = ['trusted', 'trustedSys', 'embedded', 'fileRead', 'fileWrite', 'mpdRead', 'mpdWrite', 'spawnProcess'];
const MAX_ARCHIVE = 5 * 1024 * 1024;
const CHUNK = 900_000;
const PBKDF2_ITERATIONS = 100_000;
const COOKIE = 'nb_session';

type User = { id: string; handle: string; email: string; display_name: string };
type Version = {
  version: string; type: string; description: string; manifest_json: string; readme: string; sha256: string;
  bytes: number; status: string; yanked: number; deprecated: string | null; published_at: string;
};

const fail = (status: number, code: string, message: string) => new ApiError(status, code, { message });
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const sha256 = async (data: BufferSource) => toHex(await crypto.subtle.digest('SHA-256', data));
const hashToken = (t: string) => sha256(new TextEncoder().encode(t));

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return toB64Url(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256));
}

async function limit(env: Env, key: string, max: number, windowSeconds: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1 RETURNING count`
  ).bind(`nb:${key}`, now - (now % windowSeconds)).first<{ count: number }>();
  if ((row?.count ?? 0) > max) throw fail(429, 'rate_limited', 'Too many attempts. Try again later.');
}

async function issue(env: Env, userId: string, kind: 'session' | 'cli', days: number): Promise<string> {
  const token = toB64Url(randomBytes(32));
  await env.DB.prepare('INSERT INTO nb_auth (token_hash, user_id, kind, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(await hashToken(token), userId, kind, new Date(Date.now() + days * 86400_000).toISOString(), nowIso()).run();
  return token;
}

const cookie = (value: string, maxAge: number) => `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
const readCookie = (r: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`).exec(r.headers.get('Cookie') ?? '')?.[1];

/** Writes made with the browser cookie must be same-origin and carry the portal header (CSRF). */
function assertSameOrigin(request: Request): void {
  if (request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Requested-With') !== 'newbaru') {
    throw fail(403, 'forbidden', 'Cross-site request refused.');
  }
}

async function currentUser(env: Env, request: Request, kinds: Array<'session' | 'cli'> = ['session', 'cli']): Promise<User> {
  const bearer = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  const token = bearer ?? readCookie(request);
  const kind = bearer ? 'cli' : 'session';
  if (token && kinds.includes(kind)) {
    if (!bearer && request.method !== 'GET') assertSameOrigin(request);
    const user = await env.DB.prepare(
      `SELECT u.id, u.handle, u.email, u.display_name FROM nb_auth a JOIN nb_users u ON u.id = a.user_id
       WHERE a.token_hash = ?1 AND a.kind = ?2 AND a.expires_at > ?3`
    ).bind(await hashToken(token), kind, nowIso()).first<User>();
    if (user) return user;
  }
  throw fail(401, 'unauthenticated', 'Log in first (nbaru login).');
}

async function register(env: Env, request: Request): Promise<Response> {
  assertSameOrigin(request);
  await limit(env, `reg:${await hashToken(clientIp(request))}`, 5, 3600);
  const { body } = await readJson(request);
  const email = str(body.email).toLowerCase();
  const handle = str(body.handle);
  const name = str(body.displayName);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) throw fail(400, 'invalid', 'Enter a valid email.');
  if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw fail(400, 'invalid', 'Username: 3-24 lowercase letters, numbers or underscores.');
  if (name.length < 2 || name.length > 60) throw fail(400, 'invalid', 'Display name: 2-60 characters.');
  if (password.length < 10 || password.length > 200) throw fail(400, 'invalid', 'Password: 10-200 characters.');
  const salt = randomBytes(16);
  const stored = `${PBKDF2_ITERATIONS}.${toB64Url(salt)}.${await pbkdf2(password, salt, PBKDF2_ITERATIONS)}`;
  const id = `nbu_${toHex(randomBytes(12))}`;
  const res = await env.DB.prepare(
    `INSERT OR IGNORE INTO nb_users (id, email, handle, display_name, password_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
  ).bind(id, email, handle, name, stored, nowIso()).run();
  if (!res.meta.changes) throw fail(409, 'taken', 'That email or username is already registered.');
  return json({ handle }, 201, { 'Set-Cookie': cookie(await issue(env, id, 'session', 30), 30 * 86400) });
}

async function login(env: Env, request: Request): Promise<Response> {
  assertSameOrigin(request);
  const { body } = await readJson(request);
  const email = str(body.email).toLowerCase();
  await limit(env, `login:${await hashToken(clientIp(request))}`, 20, 900);
  await limit(env, `login:${await hashToken(email)}`, 10, 900);
  const row = await env.DB.prepare('SELECT id, handle, password_hash FROM nb_users WHERE email = ?1')
    .bind(email).first<{ id: string; handle: string; password_hash: string }>();
  const [iterations, salt, hash] = (row?.password_hash ?? `${PBKDF2_ITERATIONS}.AAAA.x`).split('.');
  const actual = await pbkdf2(typeof body.password === 'string' ? body.password : '', fromB64Url(salt), Number(iterations));
  if (!row || !timingSafeEqual(actual, hash)) throw fail(401, 'bad_credentials', 'Wrong email or password.');
  return json({ handle: row.handle }, 200, { 'Set-Cookie': cookie(await issue(env, row.id, 'session', 30), 30 * 86400) });
}

/** Live versions of a package, newest first. Held (pending) releases are never listed. */
async function liveVersions(env: Env, name: string): Promise<Version[]> {
  const { results } = await env.DB.prepare(`SELECT * FROM nb_versions WHERE name = ?1 AND status = 'live'`).bind(name).all<Version>();
  return results.sort((a, b) => compareSemver(b.version, a.version));
}

/** Newest stable non-yanked release; a pre-release only when nothing stable exists. */
function latestOf(list: Version[]): Version | undefined {
  const usable = list.filter((v) => !v.yanked);
  return usable.find((v) => !v.version.includes('-')) ?? usable[0];
}

async function packageInfo(env: Env, name: string): Promise<Response> {
  const list = await liveVersions(env, name);
  if (!list.length) throw fail(404, 'not_found', `No package named ${name}.`);
  const latest = latestOf(list);
  const shown = latest ?? list[0];
  const owner = await env.DB.prepare('SELECT u.handle FROM nb_packages p JOIN nb_users u ON u.id = p.owner_id WHERE p.name = ?1')
    .bind(name).first<{ handle: string }>();
  return json({
    manifest: JSON.parse(shown.manifest_json),
    type: shown.type,
    owner: owner?.handle,
    latestVersion: latest?.version ?? '',
    readme: shown.readme,
    versions: list.filter((v) => !v.yanked).map((v) => v.version),
    releases: list.map((v) => ({
      version: v.version, yanked: !!v.yanked, deprecated: v.deprecated, publishedAt: v.published_at, bytes: v.bytes,
    })),
  });
}

/** Exact versions stay downloadable after a yank so existing lockfiles keep working. */
async function versionInfo(env: Env, request: Request, name: string, version: string): Promise<Response> {
  const v = await env.DB.prepare(`SELECT * FROM nb_versions WHERE name = ?1 AND version = ?2 AND status = 'live'`)
    .bind(name, version).first<Version>();
  if (!v) throw fail(404, 'not_found', `No release ${name}@${version}.`);
  return json({
    manifest: JSON.parse(v.manifest_json),
    type: v.type,
    githubReleaseAssetUrl: `${new URL(request.url).origin}/api/newbaru/packages/${name}/${version}/download`,
    integrity: `sha256-${v.sha256}`,
    yanked: !!v.yanked,
    deprecated: v.deprecated,
  });
}

async function download(env: Env, name: string, version: string): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT c.data FROM nb_chunks c JOIN nb_versions v ON v.name = c.name AND v.version = c.version
     WHERE c.name = ?1 AND c.version = ?2 AND v.status = 'live' ORDER BY c.idx`
  ).bind(name, version).all<{ data: ArrayBuffer | number[] }>();
  if (!results.length) throw fail(404, 'not_found', `No release ${name}@${version}.`);
  const parts = results.map((r) => new Uint8Array(r.data));
  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (bytes.set(p, at), at + p.length), 0);
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${name}-${version}.tar.gz"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function checkManifest(type: string, m: Record<string, unknown>, name: string): string {
  const version = str(m.version);
  if (str(m.name) !== name) throw fail(400, 'invalid', 'Manifest name does not match the URL.');
  if (!isSemver(version)) throw fail(400, 'invalid', 'Version must be semver, e.g. 1.2.0 or 1.2.0-beta.1.');
  if (type === 'collection') return version;
  const entry = str(m.entry);
  if (!entry || entry.startsWith('/') || entry.includes('..') || entry.includes('\\')) throw fail(400, 'invalid', 'Bad entry path.');
  const perms = m.permissions ?? [];
  if (!Array.isArray(perms) || !perms.every((p) => PERMISSIONS.includes(p))) throw fail(400, 'invalid', 'Unknown permission.');
  const uses = m.uses ?? [];
  if (!Array.isArray(uses) || !uses.every((u) => Array.isArray(u) && u.length === 2 && u.every((s) => typeof s === 'string'))) {
    throw fail(400, 'invalid', '"uses" must be a list of [hookType, hookProcess] pairs.');
  }
  return version;
}

async function publish(env: Env, request: Request, name: string): Promise<Response> {
  const user = await currentUser(env, request);
  await limit(env, `pub:${user.id}`, 30, 3600);
  if (!NAME.test(name) || RESERVED.has(name)) throw fail(400, 'invalid', 'That package name is invalid or reserved.');
  const { body } = await readJson(request, Math.ceil(MAX_ARCHIVE * 1.4) + 256 * 1024);
  const manifest = body.manifest as Record<string, unknown> | undefined;
  const type = body.collection ? 'collection' : str(manifest?.type);
  if (!manifest || !TYPES.includes(type)) throw fail(400, 'invalid', 'Missing manifest or unknown type.');
  const version = checkManifest(type, manifest, name);

  let archive: Uint8Array;
  try {
    archive = Uint8Array.from(atob(str(body.archive)), (c) => c.charCodeAt(0));
  } catch {
    throw fail(400, 'invalid', 'Archive is not valid base64.');
  }
  if (archive.length < 20 || archive[0] !== 0x1f || archive[1] !== 0x8b) throw fail(400, 'invalid', 'Archive must be gzip.');
  if (archive.length > MAX_ARCHIVE) throw fail(413, 'too_large', 'Archive is over the 5 MB limit.');

  const owner = await env.DB.prepare('SELECT owner_id FROM nb_packages WHERE name = ?1').bind(name).first<{ owner_id: string }>();
  if (owner && owner.owner_id !== user.id) throw fail(403, 'forbidden', `${name} belongs to someone else.`);
  const taken = await env.DB.prepare('SELECT 1 AS x FROM nb_versions WHERE name = ?1 AND version = ?2').bind(name, version).first();
  if (taken) throw fail(409, 'exists', `${name}@${version} already exists. Releases are immutable: run "nbaru version patch".`);

  // Unsandboxed plugins are held until an admin approves them.
  const perms = (manifest.permissions as string[] | undefined) ?? [];
  const status = type === 'plugin' && perms.some((p) => p.startsWith('trusted')) ? 'pending' : 'live';
  const mine = 'WHERE (SELECT owner_id FROM nb_packages WHERE name = ?1) = ?2';
  const stmts = [
    env.DB.prepare('INSERT OR IGNORE INTO nb_packages (name, owner_id, created_at) VALUES (?1, ?2, ?3)').bind(name, user.id, nowIso()),
    env.DB.prepare(
      `INSERT INTO nb_versions (name, version, type, description, manifest_json, readme, sha256, bytes, status, published_at)
       SELECT ?1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11 ${mine}`
    ).bind(
      name, user.id, version, type, str(manifest.description).slice(0, 500), JSON.stringify(manifest),
      str(body.readme).slice(0, 64_000), await sha256(archive as BufferSource), archive.length, status, nowIso()
    ),
  ];
  for (let i = 0; i * CHUNK < archive.length; i++) {
    stmts.push(
      env.DB.prepare(`INSERT INTO nb_chunks (name, version, idx, data) SELECT ?1, ?3, ?4, ?5 ${mine}`)
        .bind(name, user.id, version, i, archive.slice(i * CHUNK, (i + 1) * CHUNK))
    );
  }
  const out = await env.DB.batch(stmts);
  if (!out[1].meta.changes) throw fail(403, 'forbidden', `${name} belongs to someone else.`);
  return json({ name, version, status }, 201);
}

/** Yank / un-yank / deprecate: owner only. Releases are never deleted or overwritten. */
async function manage(env: Env, request: Request, name: string, version: string): Promise<Response> {
  const user = await currentUser(env, request);
  const { body } = await readJson(request);
  const owned = await env.DB.prepare(
    `SELECT v.yanked, v.deprecated FROM nb_versions v JOIN nb_packages p ON p.name = v.name
     WHERE v.name = ?1 AND v.version = ?2 AND p.owner_id = ?3`
  ).bind(name, version, user.id).first<{ yanked: number; deprecated: string | null }>();
  if (!owned) throw fail(404, 'not_found', 'No such release of yours.');
  const yanked = typeof body.yanked === 'boolean' ? Number(body.yanked) : owned.yanked;
  const deprecated = typeof body.deprecated === 'string' ? body.deprecated.trim().slice(0, 300) || null : owned.deprecated;
  await env.DB.prepare('UPDATE nb_versions SET yanked = ?3, deprecated = ?4 WHERE name = ?1 AND version = ?2')
    .bind(name, version, yanked, deprecated).run();
  return json({ name, version, yanked: !!yanked, deprecated });
}

async function search(env: Env, url: URL): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 64);
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const { results } = await env.DB.prepare(
    `SELECT DISTINCT name FROM nb_versions WHERE status = 'live' AND yanked = 0
     AND (name LIKE ?1 ESCAPE '\\' OR lower(description) LIKE ?1 ESCAPE '\\') ORDER BY name LIMIT 30`
  ).bind(like).all<{ name: string }>();
  const out = await Promise.all(results.map(async ({ name }) => {
    const v = latestOf(await liveVersions(env, name))!;
    return { name, description: v.description, type: v.type, latestVersion: v.version };
  }));
  return json(out);
}

async function mine(env: Env, request: Request): Promise<Response> {
  const user = await currentUser(env, request);
  const { results } = await env.DB.prepare(
    `SELECT v.name, v.version, v.type, v.status, v.yanked, v.deprecated, v.published_at FROM nb_versions v
     JOIN nb_packages p ON p.name = v.name WHERE p.owner_id = ?1 ORDER BY v.name, v.published_at DESC`
  ).bind(user.id).all();
  return json({ user: { handle: user.handle, email: user.email, displayName: user.display_name }, releases: results });
}

async function approve(env: Env, request: Request, name: string, version: string): Promise<Response> {
  const given = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? '';
  if (!env.ADMIN_TASK_SECRET || !timingSafeEqual(given, env.ADMIN_TASK_SECRET)) throw fail(403, 'forbidden', 'Admin only.');
  const { body } = await readJson(request);
  const status = body.approve === false ? 'rejected' : 'live';
  const res = await env.DB.prepare('UPDATE nb_versions SET status = ?3 WHERE name = ?1 AND version = ?2').bind(name, version, status).run();
  if (!res.meta.changes) throw fail(404, 'not_found', 'No such release.');
  return json({ name, version, status });
}

async function dispatch({ request, env, params }: Ctx): Promise<Response> {
  const path = ([] as string[]).concat(params.path ?? []);
  const [a, name, version, action] = path;
  const m = request.method;
  const route = `${m} ${path.length}`;

  if (a === 'auth') {
    if (m === 'POST' && name === 'register') return register(env, request);
    if (m === 'POST' && name === 'login') return login(env, request);
    if (m === 'POST' && name === 'logout') {
      assertSameOrigin(request);
      const t = readCookie(request);
      if (t) await env.DB.prepare('DELETE FROM nb_auth WHERE token_hash = ?1').bind(await hashToken(t)).run();
      return json({}, 200, { 'Set-Cookie': cookie('', 0) });
    }
    if (m === 'POST' && name === 'cli-token') {
      const user = await currentUser(env, request, ['session']);
      return json({ token: await issue(env, user.id, 'cli', 180) });
    }
  }
  if (a === 'me' && m === 'GET') return mine(env, request);
  if (a === 'search' && m === 'GET') return search(env, new URL(request.url));
  if (a === 'packages' && name) {
    if (route === 'GET 2') return packageInfo(env, name);
    if (route === 'POST 3' && version === 'releases') return publish(env, request, name);
    if (route === 'GET 3') return versionInfo(env, request, name, version);
    if (route === 'PATCH 3') return manage(env, request, name, version);
    if (route === 'GET 4' && action === 'download') return download(env, name, version);
    if (route === 'POST 4' && action === 'review') return approve(env, request, name, version);
  }
  throw fail(404, 'not_found', 'No such endpoint.');
}

export const onRequest = async (ctx: Ctx): Promise<Response> => {
  try {
    if (!ctx.env?.DB) throw fail(503, 'not_configured', 'The registry database is not connected yet.');
    await ensureSchema(ctx.env);
    return await dispatch(ctx);
  } catch (err) {
    if (err instanceof ApiError) return errorResponse(err);
    console.error('newbaru', err instanceof Error ? err.name : 'unknown');
    return json({ error: { code: 'internal', message: 'Something went wrong.' } }, 500);
  }
};
