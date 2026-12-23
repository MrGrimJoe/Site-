import type { Env } from './env';
import { decryptString, hmacHex, newId } from './crypto';
import { nowIso } from './http';
import { isSafeWebhookUrl } from './validate';

const MAX_ATTEMPTS = 8;

export function outboxStmt(
  db: D1Database,
  row: { providerId: string; type: string; payload: Record<string, unknown> },
  guardRedemptionId?: string
): { stmt: D1PreparedStatement; eventId: string; id: string } {
  const id = newId('obx');
  const eventId = newId('evt');
  const payload = JSON.stringify({ eventId, type: row.type, createdAt: nowIso(), data: row.payload });
  const now = nowIso();
  const base = `INSERT INTO webhook_outbox (id, provider_id, event_id, type, payload_json, status, attempts, next_attempt_at, created_at)`;
  const stmt = guardRedemptionId
    ? db
        .prepare(`${base} SELECT ?1, ?2, ?3, ?4, ?5, 'pending', 0, ?6, ?6 WHERE EXISTS (SELECT 1 FROM redemptions WHERE id = ?7)`)
        .bind(id, row.providerId, eventId, row.type, payload, now, guardRedemptionId)
    : db.prepare(`${base} VALUES (?1, ?2, ?3, ?4, ?5, 'pending', 0, ?6, ?6)`).bind(id, row.providerId, eventId, row.type, payload, now);
  return { stmt, eventId, id };
}

/** Delivers one outbox row. Signature: v1=hex(HMAC-SHA256(secret, `${timestamp}.${body}`)). */
export async function deliverOutbox(env: Env, outboxId: string): Promise<void> {
  const row = await env.DB.prepare(
    `SELECT o.id, o.event_id, o.type, o.payload_json, o.attempts, o.provider_id, p.webhook_url, p.webhook_secret_enc
       FROM webhook_outbox o JOIN providers p ON p.id = o.provider_id
      WHERE o.id = ?1 AND o.status = 'pending'`
  )
    .bind(outboxId)
    .first<{ id: string; event_id: string; type: string; payload_json: string; attempts: number; provider_id: string; webhook_url: string | null; webhook_secret_enc: string | null }>();
  if (!row) return;

  const fail = async (reason: string) => {
    const attempts = row.attempts + 1;
    const dead = attempts >= MAX_ATTEMPTS;
    const delaySec = Math.min(3600 * 6, 30 * 2 ** attempts);
    await env.DB.prepare(
      `UPDATE webhook_outbox SET attempts = ?2, status = ?3, last_error = ?4, next_attempt_at = ?5 WHERE id = ?1`
    )
      .bind(row.id, attempts, dead ? 'failed' : 'pending', reason.slice(0, 120), new Date(Date.now() + delaySec * 1000).toISOString())
      .run();
    if (dead && row.type === 'invitation.redeemed') {
      // The provider never received the redemption: surface it instead of leaving the customer waiting forever.
      const data = JSON.parse(row.payload_json).data as { connectionId?: string };
      if (data.connectionId) {
        await env.DB.prepare(
          `UPDATE connections SET status = 'failed', failure_reference = ?2, updated_at = ?3 WHERE id = ?1 AND status = 'provisioning'`
        )
          .bind(data.connectionId, `evt:${row.event_id}`, nowIso())
          .run();
      }
    }
  };

  if (!row.webhook_url || !row.webhook_secret_enc || !isSafeWebhookUrl(row.webhook_url)) return fail('integration_not_configured');

  let secret: string;
  try {
    secret = await decryptString(env.ENCRYPTION_KEY, row.webhook_secret_enc, `provider:${row.provider_id}:webhook`);
  } catch {
    return fail('secret_unreadable');
  }

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(secret, `${timestamp}.${row.payload_json}`);
  try {
    const res = await fetch(row.webhook_url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        'X-TVmate-Event-Id': row.event_id,
        'X-TVmate-Timestamp': timestamp,
        'X-TVmate-Signature': `v1=${signature}`,
      },
      body: row.payload_json,
    });
    if (res.status >= 200 && res.status < 300) {
      // Delivered: drop any contact details we only kept for delivery.
      const parsed = JSON.parse(row.payload_json) as { data: Record<string, unknown> };
      delete parsed.data.contact;
      await env.DB.prepare(`UPDATE webhook_outbox SET status = 'delivered', attempts = ?2, payload_json = ?3, last_error = NULL WHERE id = ?1`)
        .bind(row.id, row.attempts + 1, JSON.stringify(parsed))
        .run();
      return;
    }
    return fail(`http_${res.status}`);
  } catch {
    return fail('network');
  }
}

/** Retries everything that is due. Call from a cron (see docs/BACKEND.md). */
export async function runOutbox(env: Env, limit = 25): Promise<{ attempted: number }> {
  const due = await env.DB.prepare(
    `SELECT id FROM webhook_outbox WHERE status = 'pending' AND next_attempt_at <= ?1 ORDER BY next_attempt_at LIMIT ?2`
  )
    .bind(nowIso(), limit)
    .all<{ id: string }>();
  const rows = due.results ?? [];
  for (const r of rows) await deliverOutbox(env, r.id);
  return { attempted: rows.length };
}
