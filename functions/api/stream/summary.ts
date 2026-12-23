import { json, nowIso, route } from '../../_lib/http';
import { requireProvider } from '../../_lib/auth';

/** GET /api/stream/summary: dashboard counters, scoped to the caller's provider. */
export const onRequestGet = route(async ({ request, env }) => {
  const who = await requireProvider(request, env, 'tokens:read');
  const now = nowIso();
  const t = await env.DB.prepare(
    `SELECT
        SUM(CASE WHEN status = 'unused' AND expires_at > ?2 THEN 1 ELSE 0 END) AS unused,
        SUM(CASE WHEN status = 'redeemed' THEN 1 ELSE 0 END) AS redeemed,
        SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revoked,
        SUM(CASE WHEN status = 'expired' OR (status = 'unused' AND expires_at <= ?2) THEN 1 ELSE 0 END) AS expired
       FROM activation_tokens WHERE provider_id = ?1`
  )
    .bind(who.providerId, now)
    .first<Record<string, number | null>>();
  const c = await env.DB.prepare(
    `SELECT status, COUNT(*) AS n FROM connections WHERE provider_id = ?1 GROUP BY status`
  )
    .bind(who.providerId)
    .all<{ status: string; n: number }>();
  const p = await env.DB.prepare('SELECT business_name, approval_status FROM providers WHERE id = ?1').bind(who.providerId).first<{ business_name: string; approval_status: string }>();
  return json({
    provider: { name: p?.business_name, approvalStatus: p?.approval_status },
    tokens: { unused: t?.unused ?? 0, redeemed: t?.redeemed ?? 0, revoked: t?.revoked ?? 0, expired: t?.expired ?? 0 },
    connections: Object.fromEntries((c.results ?? []).map((r) => [r.status, r.n])),
  });
});
