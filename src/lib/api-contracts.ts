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
    summary: 'Submit business details and authorization references. Always created in pending status.',
  },
  {
    method: 'POST',
    path: '/api/stream/auth/login',
    area: 'TVMate',
    storage: 'D1 (providers, sessions)',
    auth: 'Public + Turnstile',
    summary: 'Authenticate approved provider accounts only and scope session to provider_id.',
  },
  {
    method: 'POST',
    path: '/api/stream/tokens',
    area: 'TVMate',
    storage: 'D1 (tokens, audit_logs)',
    auth: 'Approved provider',
    summary: 'Generate CSPRNG single-use tokens, store SHA-256 hash only, record audit entry.',
  },
  {
    method: 'POST',
    path: '/api/stream/tokens/redeem',
    area: 'TVMate',
    storage: 'D1 atomic UPDATE',
    auth: 'Authorized integration',
    summary: 'Atomic conditional UPDATE ensures a token can never be redeemed twice under concurrency.',
  },
  {
    method: 'DELETE',
    path: '/api/stream/tokens/:id',
    area: 'TVMate',
    storage: 'D1 (tokens, audit_logs)',
    auth: 'Owning provider',
    summary: 'Revoke unused token owned by caller provider_id and write immutable audit record.',
  },
  {
    method: 'GET',
    path: '/api/stream/customers',
    area: 'TVMate',
    storage: 'D1 (customers)',
    auth: 'Owning provider',
    summary: 'Return customer references strictly filtered by authenticated session provider_id.',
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
SET status = 'redeemed',
    redeemed_at = ?1,
    redeemed_customer_ref = ?2
WHERE token_hash = ?3
  AND status = 'unused'
  AND expires_at > ?1;
-- Check meta.changes === 1 inside the Worker.
-- If 0, reject as invalid, expired, revoked, or already redeemed.`;
