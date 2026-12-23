import { ApiError } from './http';

export type SharedFieldId = 'install_reference' | 'email' | 'phone';
export const FIELD_COPY: Record<SharedFieldId, { label: string; description: string }> = {
  install_reference: { label: 'Anonymous app reference', description: 'A random ID for this installation. It is not your name and cannot be linked to other apps.' },
  email: { label: 'Email address', description: 'So the provider can send account notices and support replies.' },
  phone: { label: 'Phone number', description: 'So the provider can contact you about your service.' },
};
export interface FieldSpec { field: SharedFieldId; required: boolean }

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;
export const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;

export function parseFieldSpecs(json: string): FieldSpec[] {
  const out: FieldSpec[] = [];
  for (const f of JSON.parse(json) as Array<{ field: string; required: boolean }>) {
    if (f.field in FIELD_COPY) out.push({ field: f.field as SharedFieldId, required: Boolean(f.required) });
  }
  // The anonymous reference is always shared; it is how the provider addresses this customer.
  if (!out.some((f) => f.field === 'install_reference')) out.unshift({ field: 'install_reference', required: true });
  return out;
}

export function isHttpsUrl(value: unknown, max = 500): value is string {
  if (typeof value !== 'string' || value.length > max) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** Webhooks must be public https hosts: no IP literals, localhost or internal names. */
export function isSafeWebhookUrl(value: unknown): value is string {
  if (!isHttpsUrl(value)) return false;
  const host = new URL(value as string).hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':') || !host.includes('.')) return false;
  return true;
}

export function boundedInt(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(400, 'invalid_request', { field });
  }
  return value;
}

export function boundedText(value: unknown, min: number, max: number, field: string): string {
  if (typeof value !== 'string') throw new ApiError(400, 'invalid_request', { field });
  const t = value.trim();
  // eslint-disable-next-line no-control-regex
  if (t.length < min || t.length > max || /[\u0000-\u001f]/.test(t)) throw new ApiError(400, 'invalid_request', { field });
  return t;
}

export function validContact(value: unknown, field: 'email' | 'phone'): string {
  if (typeof value !== 'string') throw new ApiError(400, 'invalid_request', { field });
  const t = value.trim();
  if (!(field === 'email' ? EMAIL_RE.test(t) : PHONE_RE.test(t))) throw new ApiError(400, 'invalid_request', { field });
  return t;
}

export type ProvisionedSource =
  | { type: 'xtream'; url: string; username: string; password: string; name?: string }
  | { type: 'm3u'; url: string; xmltvUrl?: string; name?: string }
  | { type: 'stalker'; url: string; macAddress: string; name?: string };

/** Same shapes the app accepts (TVMate-OP/src/provider/api.ts parseProvisionedSource). */
export function parseProvisionedSource(raw: unknown): ProvisionedSource {
  const bad = () => new ApiError(400, 'invalid_request', { field: 'source' });
  if (!raw || typeof raw !== 'object') throw bad();
  const r = raw as Record<string, unknown>;
  const urlOk = (v: unknown): v is string => {
    if (typeof v !== 'string' || v.length > 1000) return false;
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  };
  if (!urlOk(r.url)) throw bad();
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : undefined;
  if (r.type === 'xtream') {
    if (typeof r.username !== 'string' || !r.username || r.username.length > 120) throw bad();
    if (typeof r.password !== 'string' || !r.password || r.password.length > 200) throw bad();
    return { type: 'xtream', url: r.url, username: r.username, password: r.password, name };
  }
  if (r.type === 'm3u') {
    if (r.xmltvUrl !== undefined && !urlOk(r.xmltvUrl)) throw bad();
    return { type: 'm3u', url: r.url, xmltvUrl: r.xmltvUrl as string | undefined, name };
  }
  if (r.type === 'stalker') {
    if (typeof r.macAddress !== 'string' || !/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(r.macAddress)) throw bad();
    return { type: 'stalker', url: r.url, macAddress: r.macAddress, name };
  }
  throw bad();
}
