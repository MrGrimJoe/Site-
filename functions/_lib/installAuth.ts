import type { Env } from './env';
import { ApiError } from './http';
import { sha256B64Url, verifyEcdsa } from './crypto';

const MAX_SKEW_MS = 5 * 60 * 1000;

/** Canonical string the app signs. Mirrors buildSigningString in TVMate-OP/src/provider/installIdentity.ts. */
export function signingString(method: string, pathWithQuery: string, timestamp: string, nonce: string, bodyHash: string): string {
  return [method.toUpperCase(), pathWithQuery, timestamp, nonce, bodyHash].join('\n');
}

/**
 * Verifies an app request: known install, fresh timestamp, valid signature over method+path+body, unused nonce.
 * Returns the install id. Order matters: the nonce is only recorded after the signature checks out, so
 * unauthenticated callers cannot fill the nonce table.
 */
export async function verifyInstall(request: Request, env: Env, rawBody: string): Promise<string> {
  const installId = request.headers.get('X-TVmate-Install') ?? '';
  const timestamp = request.headers.get('X-TVmate-Timestamp') ?? '';
  const nonce = request.headers.get('X-TVmate-Nonce') ?? '';
  const signature = request.headers.get('X-TVmate-Signature') ?? '';

  if (!/^ins_[0-9a-f]{24}$/.test(installId) || !/^\d{10,16}$/.test(timestamp) || !/^[A-Za-z0-9_-]{16,64}$/.test(nonce) || !signature) {
    throw new ApiError(401, 'invitation_invalid');
  }
  const ts = Number(timestamp);
  if (Math.abs(Date.now() - ts) > MAX_SKEW_MS) throw new ApiError(401, 'invitation_invalid', { reason: 'clock' });

  const install = await env.DB.prepare('SELECT public_key_jwk FROM installs WHERE id = ?1 AND deleted_at IS NULL')
    .bind(installId)
    .first<{ public_key_jwk: string }>();
  if (!install) throw new ApiError(401, 'invitation_invalid');

  const url = new URL(request.url);
  const message = signingString(request.method, url.pathname + url.search, timestamp, nonce, await sha256B64Url(rawBody));
  const ok = await verifyEcdsa(JSON.parse(install.public_key_jwk), message, signature);
  if (!ok) throw new ApiError(401, 'invitation_invalid');

  const inserted = await env.DB.prepare(
    'INSERT OR IGNORE INTO request_nonces (install_id, nonce, expires_at) VALUES (?1, ?2, ?3)'
  )
    .bind(installId, nonce, Date.now() + 2 * MAX_SKEW_MS)
    .run();
  if ((inserted.meta?.changes ?? 0) !== 1) throw new ApiError(401, 'invitation_invalid', { reason: 'replay' });

  if (Math.random() < 0.02) {
    await env.DB.prepare('DELETE FROM request_nonces WHERE expires_at < ?1').bind(Date.now()).run();
  }
  return installId;
}
