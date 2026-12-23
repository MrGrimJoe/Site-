export interface EndpointContract {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  area: 'Newbaru' | 'TVMate' | 'Admin';
  storage: string;
  auth: string;
  summary: string;
}

export const CLOUDFLARE_ENDPOINTS: EndpointContract[] = [
  {
    method: 'POST',
    path: '/api/newbaru/auth/login',
    area: 'Newbaru',
    storage: 'D1 (users, sessions)',
    auth: 'Public + Turnstile',
    summary: 'Verify credentials with salted hash comparison and issue HttpOnly session cookie.',
  },
  {
    method: 'POST',
    path: '/api/newbaru/auth/register',
    area: 'Newbaru',
    storage: 'D1 (users)',
    auth: 'Public + Turnstile',
    summary: 'Create supporter account with unique email/handle checks.',
  },
  {
    method: 'GET',
    path: '/api/newbaru/registry/search',
    area: 'Newbaru',
    storage: 'D1 (packages)',
    auth: 'Session or Public',
    summary: 'Parameterized full-text search across approved tools, packages, plugins, and libraries.',
  },
  {
    method: 'POST',
    path: '/api/newbaru/packages',
    area: 'Newbaru',
    storage: 'D1 + R2 bucket',
    auth: 'Supporter session',
    summary: 'Validate metadata, verify SHA-256 and archive limits, store artifact in R2, queue for review.',
  },
  {
    method: 'POST',
    path: '/api/stream/providers/apply',
    area: 'TVMate',
    storage: 'D1 (providers, audit_logs)',
    auth: 'Public + Turnstile',
    summary: 'Submit business details and authorization references. Always created in pending status. (Not built yet.)',
  },
  {
    method: 'POST',
    path: '/api/stream/auth/login',
    area: 'TVMate',
    storage: 'D1 (users, sessions)',
    auth: 'Public + Turnstile',
    summary: 'Issues the tvmate_session cookie the portal API already accepts. (Not built yet.)',
  },
  {
    method: 'GET',
    path: '/api/stream/packages',
    area: 'TVMate',
    storage: 'D1 (entitlement_packages, license_allocations)',
    auth: 'Approved provider',
    summary: 'Entitlement packages with remaining licensed activations.',
  },
  {
    method: 'POST',
    path: '/api/stream/tokens',
    area: 'TVMate',
    storage: 'D1 (activation_tokens, audit_logs)',
    auth: 'Approved provider (API key or session)',
    summary: 'Generate 1-100 CSPRNG single-use tokens. Hash-only storage, quota enforced by database triggers, raw tokens returned once.',
  },
  {
    method: 'GET',
    path: '/api/stream/tokens',
    area: 'TVMate',
    storage: 'D1 (activation_tokens)',
    auth: 'Owning provider',
    summary: 'Token history with live status, filtered by the authenticated provider_id.',
  },
  {
    method: 'DELETE',
    path: '/api/stream/tokens/:id',
    area: 'TVMate',
    storage: 'D1 (activation_tokens, audit_logs)',
    auth: 'Owning provider',
    summary: 'Revoke an unused token owned by the caller and write an audit record. Revoked tokens never reactivate.',
  },
  {
    method: 'POST',
    path: '/v1/invitations/redeem',
    area: 'TVMate',
    storage: 'D1 atomic batch',
    auth: 'Signed app install',
    summary: 'The only call that consumes a token: user-confirmed, idempotent, atomic, queues a signed provider webhook.',
  },
  {
    method: 'POST',
    path: '/api/stream/connections/:id/provision',
    area: 'TVMate',
    storage: 'D1 (connections, entitlements)',
    auth: 'Provider API key + event id',
    summary: 'Provider callback that delivers the real service configuration (encrypted at rest) or reports failure.',
  },
  {
    method: 'POST',
    path: '/api/stream/connections/:id/status',
    area: 'TVMate',
    storage: 'D1 (connections, entitlements, audit_logs)',
    auth: 'Owning provider',
    summary: 'Suspend, renew or revoke a customer connection.',
  },
  {
    method: 'GET',
    path: '/api/stream/customers',
    area: 'TVMate',
    storage: 'D1 (connections)',
    auth: 'Owning provider',
    summary: 'Customer connections strictly filtered by the authenticated provider_id.',
  },
  {
    method: 'PATCH',
    path: '/api/admin/providers/:id/status',
    area: 'Admin',
    storage: 'D1 (providers, audit_logs)',
    auth: 'Verified admin role',
    summary: 'Approve, suspend, or request updates for a provider application with reason logged.',
  },
  {
    method: 'PATCH',
    path: '/api/admin/newbaru/submissions/:id',
    area: 'Admin',
    storage: 'D1 (packages, audit_logs)',
    auth: 'Verified admin role',
    summary: 'Moderate pending package submissions before public registry visibility.',
  },
];

export const ATOMIC_REDEMPTION_SQL = `UPDATE activation_tokens
   SET status = 'redeemed', redeemed_at = ?1,
       redeemed_customer_ref = ?2, redemption_id = ?3
 WHERE id = ?4 AND status = 'unused' AND expires_at > ?1;
-- Same D1 batch (one transaction). Each following INSERT
-- (redemption, connection, entitlement, webhook outbox)
-- only runs if THIS statement set redemption_id = ?3.
-- meta.changes === 0 means the token was already used,
-- expired or revoked, so nothing else is written.`;
