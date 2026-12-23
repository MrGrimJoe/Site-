import { newId } from './crypto';
import { nowIso } from './http';

/** Returns a prepared statement so the audit row commits in the same batch as the change it records. */
export function auditStmt(
  db: D1Database,
  entry: { actor: string | null; providerId: string | null; action: string; targetType: string; targetId: string; details?: Record<string, unknown> },
  onlyIfChanged = false
): D1PreparedStatement {
  const details = JSON.stringify(entry.details ?? {});
  const sql = onlyIfChanged
    ? `INSERT INTO audit_logs (id, actor_user_id, provider_id, action, target_type, target_id, details_json, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT changes()) > 0`
    : `INSERT INTO audit_logs (id, actor_user_id, provider_id, action, target_type, target_id, details_json, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`;
  return db
    .prepare(sql)
    .bind(newId('aud'), entry.actor, entry.providerId, entry.action, entry.targetType, entry.targetId, details, nowIso());
}
