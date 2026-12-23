#!/usr/bin/env node
// Prints SQL that creates an APPROVED provider with a package, an allocation and a server API key.
// Secrets are printed once to stderr; the SQL on stdout only contains hashes and ciphertext.
//
//   TOKEN_PEPPER=... ENCRYPTION_KEY=... node scripts/seed-provider.mjs --name "Acme TV" --allocation 100 \
//     --webhook https://hooks.acme.example/tvmate > seed.sql
//   npx wrangler d1 execute <DB_NAME> --remote --file=seed.sql
//
// Use the SAME TOKEN_PEPPER and ENCRYPTION_KEY values that are set as secrets on the Pages project.
import { createCipheriv, createHmac, randomBytes } from 'node:crypto';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => (cur.startsWith('--') ? [...acc, [cur.slice(2), all[i + 1]]] : acc), [])
);
const pepper = process.env.TOKEN_PEPPER;
const encKey = process.env.ENCRYPTION_KEY;
if (!pepper || pepper.length < 32 || !encKey) {
  console.error('Set TOKEN_PEPPER (32+ chars) and ENCRYPTION_KEY (base64 of 32 bytes) in the environment.');
  process.exit(1);
}
const keyBytes = Buffer.from(encKey.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
if (keyBytes.length !== 32) {
  console.error('ENCRYPTION_KEY must decode to exactly 32 bytes.');
  process.exit(1);
}

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const b64u = (b) => Buffer.from(b).toString('base64url');
const hex = (n) => randomBytes(n).toString('hex');
const now = new Date().toISOString();

const name = args.name ?? 'Test Provider';
const total = Number(args.allocation ?? 10);
const days = args.days === 'none' ? null : Number(args.days ?? 365);
const webhook = args.webhook ?? null;
const id = `prv_${hex(6)}`;
const userId = `usr_${hex(6)}`;
const pkgId = `pkg_${hex(6)}`;
const allocId = `alc_${hex(6)}`;
const keyId = `K${randomBytes(8).toString('hex')}`;
const keySecret = b64u(randomBytes(32));
const webhookSecret = `whsec_${b64u(randomBytes(32))}`;

function encrypt(plaintext, aad) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyBytes, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(plaintext, 'utf8'), c.final(), c.getAuthTag()]); // WebCrypto layout: ciphertext || tag
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}
const secretHash = createHmac('sha256', pepper).update(`secret:${keySecret}`).digest('hex');

if (webhook && !/^https:\/\//.test(webhook)) {
  console.error('--webhook must be an https URL');
  process.exit(1);
}

const sql = `
INSERT INTO users (id, email, handle, display_name, password_hash, role, status, created_at)
VALUES (${q(userId)}, ${q(`${id}@provider.invalid`)}, ${q(id)}, ${q(name)}, 'login-not-set-up', 'provider', 'active', ${q(now)});
INSERT INTO providers (id, owner_user_id, business_name, contact_name, contact_email, contact_phone, address, country, website,
  service_description, authorization_ref, certification_status, payment_status, approval_status, webhook_url, webhook_secret_enc,
  logo_url, privacy_url, created_at, updated_at)
VALUES (${q(id)}, ${q(userId)}, ${q(name)}, 'Seeded', 'seed@provider.invalid', '-', '-', '-', ${q(args.website ?? 'https://example.com')},
  'Seeded for testing', 'seed', 'certified', 'verified', 'approved', ${q(webhook)},
  ${webhook ? q(encrypt(webhookSecret, `provider:${id}:webhook`)) : 'NULL'},
  ${q(args.logo ?? null)}, ${q(args.privacy ?? null)}, ${q(now)}, ${q(now)});
INSERT INTO entitlement_packages (id, provider_id, type, label, summary, description, duration_days, shared_fields_json, disclosure_version)
VALUES (${q(pkgId)}, ${q(id)}, 'provider_subscription', ${q(args.package ?? '12 month subscription')}, 'Live TV, movies and series',
  ${q(`Your ${name} service`)}, ${days ?? 'NULL'}, '[{"field":"install_reference","required":true},{"field":"email","required":false}]', '1');
INSERT INTO license_allocations (id, provider_id, package_id, total, valid_from, created_at)
VALUES (${q(allocId)}, ${q(id)}, ${q(pkgId)}, ${total}, ${q(now)}, ${q(now)});
INSERT INTO provider_api_keys (id, provider_id, label, environment, secret_hash, scopes, created_at)
VALUES (${q(keyId)}, ${q(id)}, 'seed key', 'development', ${q(secretHash)}, 'tokens:read tokens:write connections:read connections:write', ${q(now)});
`;
process.stdout.write(sql.trimStart());
console.error(`provider id:   ${id}\npackage id:    ${pkgId}\nAPI key:       tvk_${keyId}.${keySecret}\n${webhook ? `webhook secret: ${webhookSecret}\n` : ''}Store these now; they are not recoverable.`);
