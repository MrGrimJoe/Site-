import { json, nowIso, route } from '../../_lib/http';
import { requireProvider } from '../../_lib/auth';

/** GET /api/stream/packages: the provider's packages with how many activations remain right now. */
export const onRequestGet = route(async ({ request, env }) => {
  const who = await requireProvider(request, env, 'tokens:read');
  const now = nowIso();
  const rows = await env.DB.prepare(
    `SELECT k.id, k.type, k.label, k.summary, k.duration_days,
            COALESCE(SUM(a.total), 0) AS total,
            COALESCE(SUM((
              SELECT COUNT(*) FROM activation_tokens t
               WHERE t.allocation_id = a.id AND (t.status = 'redeemed' OR (t.status = 'unused' AND t.expires_at > ?2))
            )), 0) AS used
       FROM entitlement_packages k
       LEFT JOIN license_allocations a
         ON a.package_id = k.id AND a.valid_from <= ?2 AND (a.valid_until IS NULL OR a.valid_until > ?2)
      WHERE k.provider_id = ?1 AND k.active = 1
      GROUP BY k.id ORDER BY k.label`
  )
    .bind(who.providerId, now)
    .all<{ id: string; type: string; label: string; summary: string; duration_days: number | null; total: number; used: number }>();
  return json({
    packages: (rows.results ?? []).map((r) => ({
      id: r.id,
      type: r.type,
      label: r.label,
      summary: r.summary,
      durationDays: r.duration_days,
      allocated: r.total,
      inUse: r.used,
      remaining: Math.max(0, r.total - r.used),
    })),
  });
});
