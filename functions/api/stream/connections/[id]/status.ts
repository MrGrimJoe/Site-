import { ApiError, json, nowIso, readJson, route } from '../../../../_lib/http';
import { requireProvider } from '../../../../_lib/auth';
import { auditStmt } from '../../../../_lib/audit';
import { rateLimit } from '../../../../_lib/ratelimit';

const ALLOWED = ['active', 'suspended', 'revoked'] as const;

/**
 * POST /api/stream/connections/:id/status { status: 'active' | 'suspended' | 'revoked', expiresAt? }
 * Lifecycle changes from the provider (suspend, renew, revoke). Revoked is final.
 */
export const onRequestPost = route(async ({ request, env, params }) => {
  const who = await requireProvider(request, env, 'connections:write');
  await rateLimit(env, `conn-status:${who.providerId}`, 120, 60);
  const { body } = await readJson<{ status?: string; expiresAt?: string }>(request, 1024);
  if (!ALLOWED.includes(body.status as (typeof ALLOWED)[number])) throw new ApiError(400, 'invalid_request', { field: 'status' });
  let expiresAt: string | null = null;
  if (body.expiresAt !== undefined) {
    const ms = Date.parse(body.expiresAt);
    if (!Number.isFinite(ms) || ms <= Date.now()) throw new ApiError(400, 'invalid_request', { field: 'expiresAt' });
    expiresAt = new Date(ms).toISOString();
  }
  const id = String(params.id);
  const now = nowIso();
  const next = body.status as string;
  const [res] = await env.DB.batch([
    // Only an already-provisioned connection can be suspended or renewed; revoked can never come back.
    env.DB.prepare(
      `UPDATE connections SET status = ?3, updated_at = ?4
        WHERE id = ?1 AND provider_id = ?2 AND status != 'revoked' AND status != 'provisioning' AND status != 'failed'`
    ).bind(id, who.providerId, next, now),
    env.DB.prepare(
      `UPDATE entitlements SET status = ?3, expires_at = COALESCE(?4, expires_at), revoked_at = CASE WHEN ?3 = 'revoked' THEN ?5 ELSE revoked_at END
        WHERE connection_id = ?1 AND provider_id = ?2 AND (SELECT changes()) > 0`
    ).bind(id, who.providerId, next, expiresAt, now),
    auditStmt(env.DB, { actor: who.actor, providerId: who.providerId, action: `connection.${next}`, targetType: 'connection', targetId: id }, true),
  ]);
  if ((res.meta?.changes ?? 0) !== 1) throw new ApiError(404, 'not_found');
  return json({ ok: true });
});
