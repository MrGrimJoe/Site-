-- MIB Works D1 schema. Idempotent: safe to re-run.
-- Apply:  npx wrangler d1 execute <DB_NAME> --remote --file=migrations/0001_init.sql
-- All timestamps are UTC ISO-8601 strings from Date.prototype.toISOString() (they sort lexicographically).
-- Every Worker query must use bound parameters (?1, ?2, ...).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  handle TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('supporter', 'provider', 'admin')),
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended')) DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,           -- SHA-256 hex of the opaque cookie value
  user_id TEXT NOT NULL,
  provider_id TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS newbaru_packages (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('library', 'plugin', 'tool')),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  version TEXT NOT NULL,
  compatibility TEXT NOT NULL,
  dependencies_json TEXT NOT NULL,
  r2_object_key TEXT NOT NULL,
  artifact_bytes INTEGER NOT NULL,
  artifact_sha256 TEXT NOT NULL,
  review_status TEXT NOT NULL CHECK (review_status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

-- ---------------------------------------------------------------- TVMate providers

CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  business_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  address TEXT NOT NULL,
  country TEXT NOT NULL,
  website TEXT NOT NULL,
  service_description TEXT NOT NULL,
  authorization_ref TEXT NOT NULL,
  certification_status TEXT NOT NULL CHECK (certification_status IN ('pending_docs', 'certified', 'in_progress')),
  certification_ref TEXT,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('unverified', 'verified', 'held')) DEFAULT 'unverified',
  payment_ref TEXT,
  approval_status TEXT NOT NULL CHECK (approval_status IN ('pending', 'approved', 'suspended')) DEFAULT 'pending',
  webhook_url TEXT,                    -- https only; where TVmate OP sends signed events
  webhook_secret_enc TEXT,             -- AES-GCM (ENCRYPTION_KEY) of the HMAC signing secret
  logo_url TEXT,                       -- https only; shown in the app confirmation sheet
  privacy_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

-- Machine credentials for server-to-server calls. Only a keyed hash of the secret is stored.
CREATE TABLE IF NOT EXISTS provider_api_keys (
  id TEXT PRIMARY KEY,                 -- public key id, safe to log
  provider_id TEXT NOT NULL,
  label TEXT NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('development', 'production')),
  secret_hash TEXT NOT NULL,           -- HMAC-SHA-256(TOKEN_PEPPER, secret) hex
  scopes TEXT NOT NULL,                -- space separated
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT,
  last_used_at TEXT,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- What a provider's invitation grants.
CREATE TABLE IF NOT EXISTS entitlement_packages (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('provider_account', 'provider_subscription', 'provider_feature', 'trial', 'tvmate_premium', 'custom')),
  label TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_days INTEGER,               -- NULL = no fixed term
  shared_fields_json TEXT NOT NULL DEFAULT '[{"field":"install_reference","required":true}]',
  disclosure_version TEXT NOT NULL DEFAULT '1',
  policy_tags TEXT NOT NULL DEFAULT '',  -- e.g. 'play_billing_restricted'
  active INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- The commercially agreed number of activations. Tokens may never exceed `total` at once.
CREATE TABLE IF NOT EXISTS license_allocations (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total >= 0),
  valid_from TEXT NOT NULL,
  valid_until TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES providers(id),
  FOREIGN KEY (package_id) REFERENCES entitlement_packages(id)
);

-- Single-use activation tokens (hash only, never the raw token).
-- Status mapping to the product spec: unused = Active, redeemed = Redeemed, revoked = Revoked,
-- expired = Expired (also derived from expires_at). "Provisioning"/"Provisioning failed" live on connections.
CREATE TABLE IF NOT EXISTS activation_tokens (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  allocation_id TEXT NOT NULL,
  token_prefix TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,     -- HMAC-SHA-256(TOKEN_PEPPER, token) hex
  batch_label TEXT NOT NULL,
  customer_ref TEXT,                   -- provider's own reference, opaque to us
  status TEXT NOT NULL CHECK (status IN ('unused', 'redeemed', 'revoked', 'expired')) DEFAULT 'unused',
  created_by TEXT NOT NULL,            -- 'key:<id>' or 'user:<id>'
  expires_at TEXT NOT NULL,
  redeemed_at TEXT,
  redeemed_customer_ref TEXT,
  redemption_id TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES providers(id),
  FOREIGN KEY (package_id) REFERENCES entitlement_packages(id),
  FOREIGN KEY (allocation_id) REFERENCES license_allocations(id)
);
CREATE INDEX IF NOT EXISTS idx_tokens_provider_status ON activation_tokens(provider_id, status);
CREATE INDEX IF NOT EXISTS idx_tokens_allocation ON activation_tokens(allocation_id, status);

-- The database itself refuses to issue tokens beyond the agreement, whatever code path tries.
CREATE TRIGGER IF NOT EXISTS trg_tokens_tenant
BEFORE INSERT ON activation_tokens
WHEN NOT EXISTS (
  SELECT 1 FROM license_allocations
  WHERE id = NEW.allocation_id AND provider_id = NEW.provider_id AND package_id = NEW.package_id
)
BEGIN
  SELECT RAISE(ABORT, 'allocation_mismatch');
END;

CREATE TRIGGER IF NOT EXISTS trg_tokens_window
BEFORE INSERT ON activation_tokens
WHEN NOT EXISTS (
  SELECT 1 FROM license_allocations
  WHERE id = NEW.allocation_id
    AND valid_from <= NEW.created_at
    AND (valid_until IS NULL OR valid_until > NEW.created_at)
)
BEGIN
  SELECT RAISE(ABORT, 'allocation_invalid');
END;

CREATE TRIGGER IF NOT EXISTS trg_tokens_quota
BEFORE INSERT ON activation_tokens
WHEN (
  SELECT COUNT(*) FROM activation_tokens
  WHERE allocation_id = NEW.allocation_id
    AND (status = 'redeemed' OR (status = 'unused' AND expires_at > NEW.created_at))
) >= (SELECT total FROM license_allocations WHERE id = NEW.allocation_id)
BEGIN
  SELECT RAISE(ABORT, 'allocation_exhausted');
END;

-- ---------------------------------------------------------------- app installs and redemptions

CREATE TABLE IF NOT EXISTS installs (
  id TEXT PRIMARY KEY,                 -- ins_...
  public_key_jwk TEXT NOT NULL,        -- ECDSA P-256 public key registered by the app
  app_version TEXT,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS request_nonces (
  install_id TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at INTEGER NOT NULL,         -- epoch ms
  PRIMARY KEY (install_id, nonce)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,       -- epoch seconds
  count INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);

CREATE TABLE IF NOT EXISTS redemptions (
  id TEXT PRIMARY KEY,                 -- red_...
  token_id TEXT NOT NULL UNIQUE,       -- at most one redemption per token, ever
  provider_id TEXT NOT NULL,
  install_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  consent_fields_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (install_id, idempotency_key),
  FOREIGN KEY (token_id) REFERENCES activation_tokens(id),
  FOREIGN KEY (provider_id) REFERENCES providers(id),
  FOREIGN KEY (install_id) REFERENCES installs(id)
);

CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY,                 -- con_...
  redemption_id TEXT NOT NULL UNIQUE,
  provider_id TEXT NOT NULL,
  install_id TEXT NOT NULL,
  install_ref TEXT NOT NULL,           -- provider-scoped opaque reference; never the raw install id
  customer_ref TEXT,
  status TEXT NOT NULL CHECK (status IN ('provisioning', 'active', 'suspended', 'revoked', 'expired', 'failed')),
  provider_account_ref TEXT,
  source_config_enc TEXT,              -- AES-GCM encrypted service configuration returned by the provider
  failure_reference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (redemption_id) REFERENCES redemptions(id),
  FOREIGN KEY (provider_id) REFERENCES providers(id),
  FOREIGN KEY (install_id) REFERENCES installs(id)
);
CREATE INDEX IF NOT EXISTS idx_connections_provider ON connections(provider_id, created_at);
CREATE INDEX IF NOT EXISTS idx_connections_install ON connections(install_id);

CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,                 -- ent_...
  connection_id TEXT NOT NULL UNIQUE,
  provider_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  type TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'suspended', 'revoked', 'expired')),
  starts_at TEXT,
  expires_at TEXT,
  revoked_at TEXT,
  FOREIGN KEY (connection_id) REFERENCES connections(id),
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- Outbound signed events to providers (outbox pattern: written in the same batch as the state change).
CREATE TABLE IF NOT EXISTS webhook_outbox (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  payload_json TEXT NOT NULL,          -- no passwords, no stream URLs; contact removed after delivery
  status TEXT NOT NULL CHECK (status IN ('pending', 'delivered', 'failed')) DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);
CREATE INDEX IF NOT EXISTS idx_outbox_due ON webhook_outbox(status, next_attempt_at);

-- Replay protection for provider callbacks.
CREATE TABLE IF NOT EXISTS inbound_events (
  provider_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  received_at TEXT NOT NULL,
  PRIMARY KEY (provider_id, event_id)
);

CREATE TABLE IF NOT EXISTS deletion_requests (
  id TEXT PRIMARY KEY,
  install_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  provider_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL,          -- never tokens, passwords or credentials
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at);
