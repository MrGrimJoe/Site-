import type { Env } from './env';
import { ApiError, nowIso } from './http';
import { hashSecret, sha256Hex, timingSafeEqual } from './crypto';

export type Scope = 'tokens:read' | 'tokens:write' | 'connections:read' | 'connections:write';
const ALL_SCOPES: Scope[] = ['tokens:read', 'tokens:write', 'connections:read', 'connections:write'];

export interface ProviderPrincipal {
  providerId: string;
  /** Recorded on tokens and audit rows: key:<id> or user:<id>. */
  actor: string;
  scopes: Scope[];
}

interface ProviderRow {
  id: string;
  approval_status: string;
}

async function loadApprovedProvider(env: Env, providerId: string): Promise<ProviderRow> {
  const row = await env.DB.prepare('SELECT id, approval_status FROM providers WHERE id = ?1').bind(providerId).first<ProviderRow>();
  if (!row) throw new ApiError(401, 'unauthorized');
  if (row.approval_status !== 'approved') throw new ApiError(403, 'provider_not_approved');
  return row;
}

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

/**
 * Two ways in, both resolve to one provider and never trust a provider id from the request:
 *  - Authorization: Bearer tvk_<keyId>.<secret>   (server-to-server)
 *  - Cookie tvmate_session=<opaque>                (portal; issued by the login endpoint, built separately)
 */
export async function requireProvider(request: Request, env: Env, scope: Scope): Promise<ProviderPrincipal> {
  const authz = request.headers.get('Authorization');

  if (authz?.startsWith('Bearer ')) {
    const presented = authz.slice(7).trim();
    const m = /^tvk_([A-Za-z0-9]{8,40})\.([A-Za-z0-9_-]{32,128})$/.exec(presented);
    if (!m) throw new ApiError(401, 'unauthorized');
    const key = await env.DB.prepare(
      'SELECT id, provider_id, secret_hash, scopes, expires_at, revoked_at FROM provider_api_keys WHERE id = ?1'
    )
      .bind(m[1])
      .first<{ id: string; provider_id: string; secret_hash: string; scopes: string; expires_at: string | null; revoked_at: string | null }>();
    const expected = await hashSecret(env.TOKEN_PEPPER, m[2]);
    // Compare even when the key is unknown so timing does not reveal which key ids exist.
    const ok = key ? timingSafeEqual(key.secret_hash, expected) : timingSafeEqual(expected, expected.replace(/./g, '0'));
    if (!key || !ok || key.revoked_at || (key.expires_at && key.expires_at <= nowIso())) throw new ApiError(401, 'unauthorized');
    const scopes = key.scopes.split(/\s+/).filter(Boolean) as Scope[];
    if (!scopes.includes(scope)) throw new ApiError(403, 'forbidden');
    await loadApprovedProvider(env, key.provider_id);
    await env.DB.prepare('UPDATE provider_api_keys SET last_used_at = ?1 WHERE id = ?2').bind(nowIso(), key.id).run();
    return { providerId: key.provider_id, actor: `key:${key.id}`, scopes };
  }

  const cookie = parseCookie(request.headers.get('Cookie'), 'tvmate_session');
  if (cookie) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      // CSRF: state-changing cookie requests must come from this site and carry a custom header.
      const origin = request.headers.get('Origin');
      if (origin !== new URL(request.url).origin || request.headers.get('X-Requested-With') !== 'tvmate-portal') {
        throw new ApiError(403, 'forbidden');
      }
    }
    const session = await env.DB.prepare(
      `SELECT s.provider_id, s.user_id, s.expires_at, u.status AS user_status, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?1`
    )
      .bind(await sha256Hex(cookie))
      .first<{ provider_id: string | null; user_id: string; expires_at: string; user_status: string; role: string }>();
    if (!session || session.expires_at <= nowIso() || session.user_status !== 'active' || !session.provider_id) {
      throw new ApiError(401, 'unauthorized');
    }
    // A session must belong to a provider's own user. Admins act through the admin console, not as a provider.
    const owner = await env.DB.prepare('SELECT 1 AS ok FROM providers WHERE id = ?1 AND owner_user_id = ?2')
      .bind(session.provider_id, session.user_id)
      .first();
    if (!owner) throw new ApiError(403, 'forbidden');
    await loadApprovedProvider(env, session.provider_id);
    return { providerId: session.provider_id, actor: `user:${session.user_id}`, scopes: ALL_SCOPES };
  }

  throw new ApiError(401, 'unauthorized');
}
