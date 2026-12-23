const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64Url(text: string): Uint8Array {
  const pad = (4 - (text.length % 4)) % 4;
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** URL-safe id with a readable prefix, e.g. tok_... (96 bits). */
export function newId(prefix: string): string {
  return `${prefix}_${toHex(randomBytes(12))}`;
}

/** 256-bit invitation token. 43 base64url characters, which satisfies the app's /^[A-Za-z0-9_-]{20,128}$/ check. */
export function newInvitationToken(): string {
  return toB64Url(randomBytes(32));
}

export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

export async function sha256B64Url(text: string): Promise<string> {
  return toB64Url(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

export async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

export function timingSafeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/** Keyed hash for tokens and API secrets: a database leak alone cannot be used to brute-force them. */
export function hashSecret(pepper: string, value: string): Promise<string> {
  return hmacHex(pepper, `secret:${value}`);
}

async function aesKey(keyB64: string): Promise<CryptoKey> {
  const raw = fromB64Url(keyB64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
  if (raw.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** AES-256-GCM. Output: v1.<iv>.<ciphertext> (base64url). `aad` binds the ciphertext to its row. */
export async function encryptString(keyB64: string, plaintext: string, aad: string): Promise<string> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, await aesKey(keyB64), enc.encode(plaintext));
  return `v1.${toB64Url(iv)}.${toB64Url(ct)}`;
}

export async function decryptString(keyB64: string, blob: string, aad: string): Promise<string> {
  const [v, iv, ct] = blob.split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('bad blob');
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64Url(iv), additionalData: enc.encode(aad) },
    await aesKey(keyB64),
    fromB64Url(ct)
  );
  return dec.decode(pt);
}

/** Verifies a raw IEEE P1363 ECDSA P-256 signature as produced by WebCrypto in the app. */
export async function verifyEcdsa(jwk: JsonWebKey, message: string, signatureB64Url: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromB64Url(signatureB64Url), enc.encode(message));
  } catch {
    return false;
  }
}
