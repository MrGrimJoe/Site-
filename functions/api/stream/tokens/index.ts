import { json, nowIso, readJson, route, ApiError } from '../../../_lib/http';
import { requireProvider } from '../../../_lib/auth';
import { rateLimit } from '../../../_lib/ratelimit';
import { createTokens } from '../../../_lib/tokens';
import { boundedInt, boundedText } from '../../../_lib/validate';

/**
 * POST /api/stream/tokens  { packageId, quantity (1-100), expiresInDays (1-365), batchLabel, customerRef? }
 * Returns the raw tokens and invitation URLs exactly once.
 */
export const onRequestPost = route(async ({ request, env }) => {
  const who = await requireProvider(request, env, 'tokens:write');
  await rateLimit(env, `tok-create:${who.providerId}`, 30, 60);
  const { body } = await readJson<Record<string, unknown>>(request, 4096);
  const quantity = boundedInt(body.quantity, 1, 100, 'quantity');
  const expiresInDays = boundedInt(body.expiresInDays, 1, 365, 'expiresInDays');
  const packageId = boundedText(body.packageId, 3, 80, 'packageId');
  const batchLabel = boundedText(body.batchLabel, 2, 80, 'batchLabel');
  let customerRef: string | null = null;
  if (body.customerRef !== undefined && body.customerRef !== null && body.customerRef !== '') {
    // One customer reference only makes sense for one token.
    if (quantity !== 1) throw new ApiError(400, 'invalid_request', { field: 'customerRef' });
    customerRef = boundedText(body.customerRef, 1, 120, 'customerRef');
  }
  const tokens = await createTokens(env, who, { packageId, quantity, expiresInDays, batchLabel, customerRef });
  return json({ tokens }, 201);
});

/** GET /api/stream/tokens?status=unused|redeemed|revoked|expired&limit=100 */
export const onRequestGet = route(async ({ request, env }) => {
  const who = await requireProvider(request, env, 'tokens:read');
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 200);
  const status = url.searchParams.get('status');
  const now = nowIso();
  // 'expired' is derived: an unused token past its expiry is expired even before any sweep.
  const where: string[] = ['t.provider_id = ?1'];
  if (status === 'unused') where.push("t.status = 'unused' AND t.expires_at > ?2");
  else if (status === 'expired') where.push("(t.status = 'expired' OR (t.status = 'unused' AND t.expires_at <= ?2))");
  else if (status === 'redeemed' || status === 'revoked') where.push(`t.status = '${status}' AND ?2 IS NOT NULL`);
  else if (status && status !== 'all') throw new ApiError(400, 'invalid_request', { field: 'status' });
  else where.push('?2 IS NOT NULL');

  const rows = await env.DB.prepare(
    `SELECT t.id, t.token_prefix, t.batch_label, t.status, t.expires_at, t.created_at, t.redeemed_at, t.customer_ref,
            k.label AS package_label, c.status AS connection_status
       FROM activation_tokens t
       JOIN entitlement_packages k ON k.id = t.package_id
       LEFT JOIN redemptions r ON r.token_id = t.id
       LEFT JOIN connections c ON c.redemption_id = r.id
      WHERE ${where.join(' AND ')}
      ORDER BY t.created_at DESC, t.id LIMIT ${limit}`
  )
    .bind(who.providerId, now)
    .all<Record<string, string | null>>();

  return json({
    tokens: (rows.results ?? []).map((r) => ({
      id: r.id,
      prefix: r.token_prefix,
      batchLabel: r.batch_label,
      status: r.status === 'unused' && (r.expires_at ?? '') <= now ? 'expired' : r.status,
      packageLabel: r.package_label,
      customerRef: r.customer_ref,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      redeemedAt: r.redeemed_at,
      provisioning: r.connection_status,
    })),
  });
});
