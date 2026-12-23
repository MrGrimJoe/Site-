import { ApiError, clientIp, json, nowIso, readJson, route } from '../../_lib/http';
import { newId } from '../../_lib/crypto';
import { ipKey, rateLimit } from '../../_lib/ratelimit';

/** POST /v1/installs: registers an app install's public key. Unsigned, so strictly rate limited. */
export const onRequestPost = route(async ({ request, env }) => {
  await rateLimit(env, await ipKey(env, 'install-reg', clientIp(request)), 10, 3600);
  const { body } = await readJson<{ publicKey?: JsonWebKey; appVersion?: unknown }>(request, 4096);
  const k = body.publicKey;
  if (!k || k.kty !== 'EC' || k.crv !== 'P-256' || typeof k.x !== 'string' || typeof k.y !== 'string' || k.x.length > 64 || k.y.length > 64 || 'd' in k) {
    throw new ApiError(400, 'invalid_request', { field: 'publicKey' });
  }
  const jwk = { kty: 'EC', crv: 'P-256', x: k.x, y: k.y };
  try {
    await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  } catch {
    throw new ApiError(400, 'invalid_request', { field: 'publicKey' });
  }
  const id = `ins_${newId('x').slice(2)}`;
  const version = typeof body.appVersion === 'string' ? body.appVersion.slice(0, 20) : null;
  await env.DB.prepare('INSERT INTO installs (id, public_key_jwk, app_version, created_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(id, JSON.stringify(jwk), version, nowIso())
    .run();
  return json({ installId: id });
});
