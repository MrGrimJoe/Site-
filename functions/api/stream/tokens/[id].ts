import { json, nowIso, route, ApiError } from '../../../_lib/http';
import { requireProvider } from '../../../_lib/auth';
import { auditStmt } from '../../../_lib/audit';
import { rateLimit } from '../../../_lib/ratelimit';

/** DELETE /api/stream/tokens/:id. Revokes an unused token owned by the caller. A revoked token never becomes active again. */
export const onRequestDelete = route(async ({ request, env, params }) => {
  const who = await requireProvider(request, env, 'tokens:write');
  await rateLimit(env, `tok-revoke:${who.providerId}`, 60, 60);
  const id = String(params.id);
  const now = nowIso();
  // provider_id comes from the authenticated principal, so another tenant's token id simply does not match.
  const [res] = await env.DB.batch([
    env.DB.prepare(`UPDATE activation_tokens SET status = 'revoked', revoked_at = ?1 WHERE id = ?2 AND provider_id = ?3 AND status = 'unused'`).bind(now, id, who.providerId),
    auditStmt(env.DB, { actor: who.actor, providerId: who.providerId, action: 'token.revoke', targetType: 'token', targetId: id }, true),
  ]);
  if ((res.meta?.changes ?? 0) === 1) return json({ ok: true });
  const t = await env.DB.prepare('SELECT status FROM activation_tokens WHERE id = ?1 AND provider_id = ?2').bind(id, who.providerId).first<{ status: string }>();
  if (!t) throw new ApiError(404, 'not_found');
  throw new ApiError(409, t.status === 'redeemed' ? 'invitation_used' : t.status === 'revoked' ? 'invitation_revoked' : 'invitation_expired');
});
