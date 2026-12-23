import { ApiError, json, nowIso, readJson, route } from '../../../../_lib/http';
import { requireProvider } from '../../../../_lib/auth';
import { encryptString } from '../../../../_lib/crypto';
import { auditStmt } from '../../../../_lib/audit';
import { rateLimit } from '../../../../_lib/ratelimit';
import { boundedText, parseProvisionedSource } from '../../../../_lib/validate';

/**
 * POST /api/stream/connections/:id/provision
 * The provider's callback after it creates (or fails to create) the customer account.
 *   { status: 'active', accountRef, source: {...} }   |   { status: 'failed', reason }
 * Authenticated with the provider API key and replay-protected by X-TVmate-Event-Id + a fresh X-TVmate-Timestamp.
 */
export const onRequestPost = route(async ({ request, env, params }) => {
  const who = await requireProvider(request, env, 'connections:write');
  await rateLimit(env, `provision:${who.providerId}`, 120, 60);

  const eventId = request.headers.get('X-TVmate-Event-Id') ?? '';
  const ts = Number(request.headers.get('X-TVmate-Timestamp'));
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(eventId) || !Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    throw new ApiError(400, 'invalid_request', { field: 'X-TVmate-Event-Id' });
  }
  const { body } = await readJson<Record<string, unknown>>(request, 8192);
  const now = nowIso();

  // Replay: the same event id for this provider is acknowledged without being applied twice.
  const seen = await env.DB.prepare('INSERT OR IGNORE INTO inbound_events (provider_id, event_id, received_at) VALUES (?1, ?2, ?3)')
    .bind(who.providerId, eventId, now)
    .run();
  if ((seen.meta?.changes ?? 0) !== 1) return json({ ok: true, duplicate: true });

  const id = String(params.id);
  // Tenant isolation: the connection must belong to this provider.
  const conn = await env.DB.prepare(
    `SELECT c.id, c.status, k.duration_days FROM connections c
       JOIN entitlements e ON e.connection_id = c.id JOIN entitlement_packages k ON k.id = e.package_id
      WHERE c.id = ?1 AND c.provider_id = ?2`
  )
    .bind(id, who.providerId)
    .first<{ id: string; status: string; duration_days: number | null }>();
  if (!conn) throw new ApiError(404, 'not_found');
  if (conn.status === 'revoked') throw new ApiError(409, 'connection_revoked');

  if (body.status === 'failed') {
    const reason = boundedText(body.reason ?? 'provider_reported_failure', 1, 120, 'reason');
    await env.DB.batch([
      env.DB.prepare(`UPDATE connections SET status = 'failed', failure_reference = ?2, updated_at = ?3 WHERE id = ?1 AND status = 'provisioning'`).bind(id, reason, now),
      auditStmt(env.DB, { actor: who.actor, providerId: who.providerId, action: 'connection.provision_failed', targetType: 'connection', targetId: id }),
    ]);
    return json({ ok: true });
  }

  if (body.status !== 'active') throw new ApiError(400, 'invalid_request', { field: 'status' });
  const accountRef = boundedText(body.accountRef, 1, 120, 'accountRef');
  const source = parseProvisionedSource(body.source);
  const enc = await encryptString(env.ENCRYPTION_KEY, JSON.stringify(source), `connection:${id}:source`);
  const expires = conn.duration_days ? new Date(Date.now() + conn.duration_days * 86400_000).toISOString() : null;
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE connections SET status = 'active', provider_account_ref = ?2, source_config_enc = ?3, failure_reference = NULL, updated_at = ?4
        WHERE id = ?1 AND status IN ('provisioning', 'failed', 'active')`
    ).bind(id, accountRef, enc, now),
    env.DB.prepare(`UPDATE entitlements SET status = 'active', starts_at = COALESCE(starts_at, ?2), expires_at = COALESCE(expires_at, ?3) WHERE connection_id = ?1`).bind(id, now, expires),
    auditStmt(env.DB, { actor: who.actor, providerId: who.providerId, action: 'connection.provisioned', targetType: 'connection', targetId: id }),
  ]);
  return json({ ok: true });
});
