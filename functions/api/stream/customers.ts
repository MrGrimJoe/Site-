import { json, route } from '../../_lib/http';
import { requireProvider } from '../../_lib/auth';

/** GET /api/stream/customers: connections for the caller's provider only. Shows the provider-scoped reference, never emails or install ids. */
export const onRequestGet = route(async ({ request, env }) => {
  const who = await requireProvider(request, env, 'connections:read');
  const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get('limit')) || 100, 1), 200);
  const rows = await env.DB.prepare(
    `SELECT c.id, c.install_ref, c.customer_ref, c.provider_account_ref, c.status, c.created_at, c.failure_reference,
            e.expires_at, e.label
       FROM connections c JOIN entitlements e ON e.connection_id = c.id
      WHERE c.provider_id = ?1 ORDER BY c.created_at DESC LIMIT ${limit}`
  )
    .bind(who.providerId)
    .all<Record<string, string | null>>();
  return json({
    customers: (rows.results ?? []).map((r) => ({
      connectionId: r.id,
      accountRef: r.provider_account_ref ?? r.install_ref,
      installRef: r.install_ref,
      customerRef: r.customer_ref,
      status: r.status,
      provisioningStatus: r.status === 'active' ? 'provisioned' : r.status === 'provisioning' ? 'pending' : 'inactive',
      redeemedAt: r.created_at,
      subscriptionUntil: r.expires_at,
      entitlement: r.label,
      note: r.failure_reference,
    })),
  });
});
