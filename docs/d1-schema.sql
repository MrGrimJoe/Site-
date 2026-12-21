-- Reference Cloudflare D1 relational schema for MIB Works.
-- Not executed automatically by this frontend shell.
-- All Worker queries must use parameterized bindings (?1, ?2, ...).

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
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider_id TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Newbaru package registry (artifacts stored in Cloudflare R2)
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

-- TVMate provider onboarding and isolation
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
  webhook_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

-- Single-use activation tokens (store hashes only, never raw tokens)
CREATE TABLE IF NOT EXISTS activation_tokens (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  token_prefix TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  batch_label TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unused', 'redeemed', 'revoked', 'expired')) DEFAULT 'unused',
  expires_at TEXT NOT NULL,
  redeemed_at TEXT,
  redeemed_customer_ref TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

CREATE INDEX IF NOT EXISTS idx_tokens_provider_status ON activation_tokens(provider_id, status);

-- Provider-scoped customer references (no master credentials or raw passwords)
CREATE TABLE IF NOT EXISTS provider_customers (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  account_ref TEXT NOT NULL,
  provisioning_status TEXT NOT NULL CHECK (provisioning_status IN ('pending', 'provisioned', 'inactive')),
  redemption_date TEXT,
  subscription_until TEXT,
  integration_note TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (provider_id, account_ref),
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- Immutable audit trail for administrative and token lifecycle operations
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  provider_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at);
