import type { Env } from './env';
import { ApiError, nowIso, toMs } from './http';
import { hashSecret, hmacHex, newId, encryptString, decryptString } from './crypto';
import { auditStmt } from './audit';
import { outboxStmt, deliverOutbox } from './webhook';
import {
  FIELD_COPY,
  parseFieldSpecs,
  TOKEN_RE,
  validContact,
  type FieldSpec,
  type ProvisionedSource,
  type SharedFieldId,
} from './validate';

interface TokenRow {
  id: string;
  provider_id: string;
  package_id: string;
  status: 'unused' | 'redeemed' | 'revoked' | 'expired';
  expires_at: string;
  customer_ref: string | null;
  business_name: string;
  logo_url: string | null;
  website: string;
  privacy_url: string | null;
  approval_status: string;
  pkg_type: string;
  pkg_label: string;
  pkg_summary: string;
  pkg_description: string;
  duration_days: number | null;
  shared_fields_json: string;
  disclosure_version: string;
}

const TOKEN_SQL = `
  SELECT t.id, t.provider_id, t.package_id, t.status, t.expires_at, t.customer_ref,
         p.business_name, p.logo_url, p.website, p.privacy_url, p.approval_status,
         k.type AS pkg_type, k.label AS pkg_label, k.summary AS pkg_summary, k.description AS pkg_description,
         k.duration_days, k.shared_fields_json, k.disclosure_version
    FROM activation_tokens t
    JOIN providers p ON p.id = t.provider_id
    JOIN entitlement_packages k ON k.id = t.package_id
   WHERE t.token_hash = ?1`;

/** Maps a token's state to the exact user-facing code, or null when it can be redeemed. */
function problemFor(row: TokenRow, now: string): ApiError | null {
  if (row.status === 'revoked') return new ApiError(410, 'invitation_revoked');
  if (row.status === 'redeemed') return new ApiError(409, 'invitation_used');
  if (row.status === 'expired' || row.expires_at <= now) return new ApiError(410, 'invitation_expired');
  if (row.approval_status !== 'approved') return new ApiError(503, 'provider_unavailable');
  return null;
}

async function lookup(env: Env, token: unknown): Promise<TokenRow> {
  // The same answer for "malformed" and "unknown" so probing reveals nothing.
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) throw new ApiError(404, 'invitation_invalid');
  const row = await env.DB.prepare(TOKEN_SQL).bind(await hashSecret(env.TOKEN_PEPPER, token)).first<TokenRow>();
  if (!row) throw new ApiError(404, 'invitation_invalid');
  return row;
}

export async function previewInvitation(env: Env, token: unknown) {
  const row = await lookup(env, token);
  const bad = problemFor(row, nowIso());
  if (bad) throw bad;
  const specs = parseFieldSpecs(row.shared_fields_json);
  return {
    invitation: {
      provider: {
        id: row.provider_id,
        name: row.business_name,
        logoUrl: row.logo_url ?? undefined,
        websiteUrl: row.website.startsWith('https://') ? row.website : undefined,
      },
      title: `Connect to ${row.business_name}`,
      description: row.pkg_description || row.pkg_summary,
      entitlement: {
        type: row.pkg_type,
        label: row.pkg_label,
        summary: row.pkg_summary,
        durationDays: row.duration_days ?? undefined,
      },
      expiresAt: toMs(row.expires_at),
      dataSharing: {
        version: row.disclosure_version,
        purpose: `${row.business_name} uses this to create and manage your account.`,
        privacyPolicyUrl: row.privacy_url ?? undefined,
        fields: specs.map((s) => ({ field: s.field, label: FIELD_COPY[s.field].label, description: FIELD_COPY[s.field].description, required: s.required })),
      },
    },
  };
}

export interface RedeemBody {
  token?: unknown;
  sharedFields?: unknown;
  disclosureVersion?: unknown;
  contact?: { email?: unknown; phone?: unknown } | null;
}

export interface RedeemResult {
  redemptionId: string;
  connectionId: string;
  status: 'provisioning' | 'active';
  /** Outbox row to deliver after the response is sent (undefined for idempotent replays). */
  outboxId?: string;
}

async function existingByKey(env: Env, installId: string, key: string): Promise<(RedeemResult & { tokenId: string }) | null> {
  const r = await env.DB.prepare(
    `SELECT r.id AS rid, c.id AS cid, c.status, r.token_id
       FROM redemptions r JOIN connections c ON c.redemption_id = r.id
      WHERE r.install_id = ?1 AND r.idempotency_key = ?2`
  )
    .bind(installId, key)
    .first<{ rid: string; cid: string; status: string; token_id: string }>();
  return r ? { redemptionId: r.rid, connectionId: r.cid, status: r.status === 'active' ? 'active' : 'provisioning', tokenId: r.token_id } : null;
}

/**
 * Atomic redemption. One D1 batch (a transaction) does everything; only the request whose UPDATE actually
 * changes the token row (status 'unused' -> 'redeemed') creates the redemption, connection, entitlement and
 * outbox event, because each of those inserts is guarded on that redemption id existing.
 * Two simultaneous requests can therefore never both succeed.
 */
export async function redeemInvitation(env: Env, installId: string, idempotencyKey: string, body: RedeemBody): Promise<RedeemResult> {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey)) throw new ApiError(400, 'invalid_request', { field: 'Idempotency-Key' });

  const row = await lookup(env, body.token);

  // A retry of the same request (same install + key) gets the original answer, whatever state the token is in now.
  const replay = await existingByKey(env, installId, idempotencyKey);
  if (replay) {
    // Same key, different invitation: a client bug, never a retry.
    if (replay.tokenId !== row.id) throw new ApiError(422, 'invalid_request', { field: 'Idempotency-Key' });
    return { redemptionId: replay.redemptionId, connectionId: replay.connectionId, status: replay.status };
  }

  const bad = problemFor(row, nowIso());
  if (bad) throw bad;

  // ---- consent must match exactly what the preview disclosed ----
  if (body.disclosureVersion !== row.disclosure_version) throw new ApiError(409, 'disclosure_changed');
  const specs: FieldSpec[] = parseFieldSpecs(row.shared_fields_json);
  const chosen = Array.isArray(body.sharedFields) ? (body.sharedFields as unknown[]) : null;
  if (!chosen || chosen.some((f) => typeof f !== 'string' || !(f in FIELD_COPY))) throw new ApiError(400, 'invalid_request', { field: 'sharedFields' });
  const chosenSet = new Set(chosen as SharedFieldId[]);
  for (const s of specs) if (s.required && !chosenSet.has(s.field)) throw new ApiError(400, 'invalid_request', { field: 'sharedFields' });
  for (const f of chosenSet) if (!specs.some((s) => s.field === f)) throw new ApiError(400, 'invalid_request', { field: 'sharedFields' });
  const contact: { email?: string; phone?: string } = {};
  if (chosenSet.has('email')) contact.email = validContact(body.contact?.email, 'email');
  if (chosenSet.has('phone')) contact.phone = validContact(body.contact?.phone, 'phone');

  const now = nowIso();
  const redemptionId = newId('red');
  const connectionId = newId('con');
  const entitlementId = newId('ent');
  // Provider-scoped reference: the same install looks different to every provider, so providers cannot correlate customers.
  const installRef = `ref_${(await hmacHex(env.TOKEN_PEPPER, `installref:${row.provider_id}:${installId}`)).slice(0, 24)}`;
  const fieldsJson = JSON.stringify([...chosenSet].sort());

  const outbox = outboxStmt(
    env.DB,
    {
      providerId: row.provider_id,
      type: 'invitation.redeemed',
      payload: {
        redemptionId,
        connectionId,
        installRef,
        customerRef: row.customer_ref,
        entitlement: { id: entitlementId, type: row.pkg_type, label: row.pkg_label, packageId: row.package_id, durationDays: row.duration_days },
        consent: { fields: [...chosenSet].sort(), disclosureVersion: row.disclosure_version },
        ...(Object.keys(contact).length ? { contact } : {}),
      },
    },
    redemptionId
  );

  const results = await env.DB.batch([
    // 1. The only statement that can lose the race. It consumes the token if, and only if, it is still redeemable.
    env.DB.prepare(
      `UPDATE activation_tokens
          SET status = 'redeemed', redeemed_at = ?1, redeemed_customer_ref = ?2, redemption_id = ?3
        WHERE id = ?4 AND status = 'unused' AND expires_at > ?1
          AND provider_id IN (SELECT id FROM providers WHERE approval_status = 'approved')`
    ).bind(now, installRef, redemptionId, row.id),
    // 2..4. Guarded on "my UPDATE won": they insert nothing for a losing request.
    env.DB.prepare(
      `INSERT INTO redemptions (id, token_id, provider_id, install_id, idempotency_key, consent_version, consent_fields_json, created_at)
       SELECT ?1, id, provider_id, ?2, ?3, ?4, ?5, ?6 FROM activation_tokens WHERE id = ?7 AND redemption_id = ?1`
    ).bind(redemptionId, installId, idempotencyKey, row.disclosure_version, fieldsJson, now, row.id),
    env.DB.prepare(
      `INSERT INTO connections (id, redemption_id, provider_id, install_id, install_ref, customer_ref, status, created_at, updated_at)
       SELECT ?1, id, provider_id, install_id, ?2, ?3, 'provisioning', ?4, ?4 FROM redemptions WHERE id = ?5`
    ).bind(connectionId, installRef, row.customer_ref, now, redemptionId),
    env.DB.prepare(
      `INSERT INTO entitlements (id, connection_id, provider_id, package_id, type, label, status)
       SELECT ?1, id, provider_id, ?2, ?3, ?4, 'pending' FROM connections WHERE id = ?5`
    ).bind(entitlementId, row.package_id, row.pkg_type, row.pkg_label, connectionId),
    outbox.stmt,
    auditStmt(env.DB, { actor: `install:${installId}`, providerId: row.provider_id, action: 'token.redeem', targetType: 'token', targetId: row.id, details: { redemptionId, connectionId } }, true),
  ]);

  const won = (results[0].meta?.changes ?? 0) === 1;
  if (!won) {
    // Lost a race (or the same request landed twice at once). Report exactly why.
    const again = await existingByKey(env, installId, idempotencyKey);
    if (again && again.tokenId === row.id) return { redemptionId: again.redemptionId, connectionId: again.connectionId, status: again.status };
    const fresh = await lookup(env, body.token);
    throw problemFor(fresh, nowIso()) ?? new ApiError(409, 'invitation_used');
  }
  return { redemptionId, connectionId, status: 'provisioning', outboxId: outbox.id };
}

export { deliverOutbox };

interface ConnectionRow {
  id: string;
  provider_id: string;
  status: string;
  failure_reference: string | null;
  source_config_enc: string | null;
  created_at: string;
  updated_at: string;
  business_name: string;
  logo_url: string | null;
  ent_id: string;
  ent_type: string;
  ent_label: string;
  ent_status: string;
  starts_at: string | null;
  ent_expires: string | null;
}

export async function connectionView(env: Env, installId: string, connectionId: string) {
  const c = await env.DB.prepare(
    `SELECT c.id, c.provider_id, c.status, c.failure_reference, c.source_config_enc, c.created_at, c.updated_at,
            p.business_name, p.logo_url,
            e.id AS ent_id, e.type AS ent_type, e.label AS ent_label, e.status AS ent_status, e.starts_at, e.expires_at AS ent_expires
       FROM connections c
       JOIN providers p ON p.id = c.provider_id
       JOIN entitlements e ON e.connection_id = c.id
       JOIN installs i ON i.id = c.install_id AND i.deleted_at IS NULL
      WHERE c.id = ?1 AND c.install_id = ?2`
  )
    .bind(connectionId, installId)
    .first<ConnectionRow>();
  if (!c) throw new ApiError(404, 'invitation_invalid');

  let status = c.status;
  if (status === 'active' && c.ent_expires && c.ent_expires <= nowIso()) status = 'expired';

  let source: ProvisionedSource | undefined;
  if (status === 'active' && c.source_config_enc) {
    source = JSON.parse(await decryptString(env.ENCRYPTION_KEY, c.source_config_enc, `connection:${c.id}:source`)) as ProvisionedSource;
  }
  return {
    connection: {
      id: c.id,
      providerId: c.provider_id,
      providerName: c.business_name,
      providerLogoUrl: c.logo_url ?? undefined,
      status,
      entitlement: { id: c.ent_id, type: c.ent_type, label: c.ent_label, startsAt: toMs(c.starts_at) ?? toMs(c.created_at), expiresAt: toMs(c.ent_expires) },
      reference: c.failure_reference ?? undefined,
      connectedAt: toMs(c.created_at),
      updatedAt: toMs(c.updated_at),
    },
    ...(source ? { source } : {}),
  };
}

export { encryptString };

/** Statements that end connections (user disconnect, data deletion). Each also queues a signed event for the provider. */
export function revokeConnectionStmts(db: D1Database, where: { connectionId?: string; installId?: string }, actor: string, now: string, events: Array<{ id: string; stmt: D1PreparedStatement }>): D1PreparedStatement[] {
  const cond = where.connectionId ? 'id = ?2' : 'install_id = ?2';
  const arg = where.connectionId ?? where.installId!;
  return [
    db
      .prepare(`UPDATE entitlements SET status = 'revoked', revoked_at = ?1 WHERE status != 'revoked' AND connection_id IN (SELECT id FROM connections WHERE ${cond} AND status != 'revoked')`)
      .bind(now, arg),
    db
      .prepare(`UPDATE connections SET status = 'revoked', source_config_enc = NULL, updated_at = ?1 WHERE ${cond} AND status != 'revoked'`)
      .bind(now, arg),
    ...events.map((e) => e.stmt),
    auditStmt(db, { actor, providerId: null, action: 'connection.revoke', targetType: where.connectionId ? 'connection' : 'install', targetId: arg }),
  ];
}
