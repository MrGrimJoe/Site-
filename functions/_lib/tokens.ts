import type { Env } from './env';
import { ApiError, nowIso } from './http';
import { hashSecret, newId, newInvitationToken } from './crypto';
import { auditStmt } from './audit';
import type { ProviderPrincipal } from './auth';

export interface CreatedToken {
  id: string;
  token: string;
  url: string;
  prefix: string;
  expiresAt: string;
  customerRef: string | null;
}

export function invitationUrl(env: Env, token: string): string {
  return `${env.APP_URL.replace(/\/+$/, '')}/i/${token}`;
}

export async function allocationRemaining(env: Env, allocationId: string, at = nowIso()): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT a.total - (
        SELECT COUNT(*) FROM activation_tokens t
         WHERE t.allocation_id = a.id AND (t.status = 'redeemed' OR (t.status = 'unused' AND t.expires_at > ?2))
      ) AS remaining
       FROM license_allocations a WHERE a.id = ?1`
  )
    .bind(allocationId, at)
    .first<{ remaining: number }>();
  return row?.remaining ?? 0;
}

export interface CreateTokensInput {
  packageId: string;
  quantity: number;
  expiresInDays: number;
  batchLabel: string;
  customerRef: string | null;
}

/**
 * Creates N single-use tokens in one transaction. Raw tokens are returned once and only keyed hashes are stored.
 * The quota is enforced by database triggers inside the same batch, so concurrent requests can never
 * collectively exceed the allocation; a refused insert rolls back the whole batch.
 */
export async function createTokens(env: Env, who: ProviderPrincipal, input: CreateTokensInput): Promise<CreatedToken[]> {
  const now = nowIso();
  const pkg = await env.DB.prepare('SELECT id, active FROM entitlement_packages WHERE id = ?1 AND provider_id = ?2')
    .bind(input.packageId, who.providerId)
    .first<{ id: string; active: number }>();
  if (!pkg || !pkg.active) throw new ApiError(404, 'not_found', { field: 'packageId' });

  // Pick the valid allocation with the most room; the trigger is the final authority either way.
  const allocs = await env.DB.prepare(
    `SELECT id FROM license_allocations
      WHERE provider_id = ?1 AND package_id = ?2 AND valid_from <= ?3 AND (valid_until IS NULL OR valid_until > ?3)
      ORDER BY COALESCE(valid_until, '9999') ASC`
  )
    .bind(who.providerId, input.packageId, now)
    .all<{ id: string }>();
  let allocationId: string | null = null;
  for (const a of allocs.results ?? []) {
    if ((await allocationRemaining(env, a.id, now)) >= input.quantity) {
      allocationId = a.id;
      break;
    }
  }
  if (!allocationId) throw new ApiError(409, 'allocation_exhausted');

  const expiresAt = new Date(Date.now() + input.expiresInDays * 86400_000).toISOString();
  const created: CreatedToken[] = [];
  const stmts: D1PreparedStatement[] = [];
  for (let i = 0; i < input.quantity; i++) {
    const token = newInvitationToken();
    const id = newId('tok');
    stmts.push(
      env.DB.prepare(
        `INSERT INTO activation_tokens
           (id, provider_id, package_id, allocation_id, token_prefix, token_hash, batch_label, customer_ref,
            status, created_by, expires_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'unused', ?9, ?10, ?11)`
      ).bind(
        id,
        who.providerId,
        input.packageId,
        allocationId,
        token.slice(0, 6),
        await hashSecret(env.TOKEN_PEPPER, token),
        input.batchLabel,
        input.customerRef,
        who.actor,
        expiresAt,
        now
      )
    );
    created.push({ id, token, url: invitationUrl(env, token), prefix: token.slice(0, 6), expiresAt, customerRef: input.customerRef });
  }
  // Token ids only in the audit trail, never the tokens.
  stmts.push(
    auditStmt(env.DB, {
      actor: who.actor,
      providerId: who.providerId,
      action: 'token.create',
      targetType: 'package',
      targetId: input.packageId,
      details: { count: input.quantity, batchLabel: input.batchLabel, expiresAt, tokenIds: created.map((c) => c.id) },
    })
  );

  try {
    await env.DB.batch(stmts);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('allocation_exhausted')) throw new ApiError(409, 'allocation_exhausted');
    if (msg.includes('allocation_invalid') || msg.includes('allocation_mismatch')) throw new ApiError(409, 'allocation_invalid');
    throw err;
  }
  return created;
}
