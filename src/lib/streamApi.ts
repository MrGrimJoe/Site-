/** Client for the provider portal API (functions/api/stream). Cookie-session auth; see docs/BACKEND.md. */

export interface ApiFailure {
  ok: false;
  status: number;
  code: string;
  field?: string;
}
export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

async function call<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        // Required by the server for cookie-authenticated writes (CSRF defence).
        'X-Requested-With': 'tvmate-portal',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, status: res.status, code: json?.error?.code ?? 'internal', field: json?.error?.field };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, status: 0, code: 'network' };
  }
}

export interface PackageInfo {
  id: string;
  type: string;
  label: string;
  summary: string;
  durationDays: number | null;
  allocated: number;
  inUse: number;
  remaining: number;
}
export interface TokenRow {
  id: string;
  prefix: string;
  batchLabel: string;
  status: 'unused' | 'redeemed' | 'revoked' | 'expired';
  packageLabel: string;
  customerRef: string | null;
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  provisioning: string | null;
}
export interface CreatedToken {
  id: string;
  token: string;
  url: string;
  prefix: string;
  expiresAt: string;
}
export interface Summary {
  provider: { name?: string; approvalStatus?: string };
  tokens: { unused: number; redeemed: number; revoked: number; expired: number };
  connections: Record<string, number>;
}
export interface CustomerRow {
  connectionId: string;
  accountRef: string;
  customerRef: string | null;
  provisioningStatus: 'provisioned' | 'pending' | 'inactive';
  status: string;
  redeemedAt: string;
  subscriptionUntil: string | null;
  entitlement: string;
  note: string | null;
}

export const streamApi = {
  summary: () => call<Summary>('GET', '/api/stream/summary'),
  packages: () => call<{ packages: PackageInfo[] }>('GET', '/api/stream/packages'),
  tokens: (status: string) => call<{ tokens: TokenRow[] }>('GET', `/api/stream/tokens?status=${encodeURIComponent(status)}`),
  createTokens: (input: { packageId: string; quantity: number; expiresInDays: number; batchLabel: string; customerRef?: string }) =>
    call<{ tokens: CreatedToken[] }>('POST', '/api/stream/tokens', input),
  revoke: (id: string) => call<{ ok: true }>('DELETE', `/api/stream/tokens/${encodeURIComponent(id)}`),
  customers: () => call<{ customers: CustomerRow[] }>('GET', '/api/stream/customers'),
};

const MESSAGES: Record<string, string> = {
  unauthorized: 'Sign in with an approved provider account to continue.',
  forbidden: 'This session is not allowed to do that.',
  provider_not_approved: 'Your provider account has not been approved yet.',
  allocation_exhausted: 'Your licensed activations for this package are used up. Revoke unused tokens or contact TVmate OP to extend your agreement.',
  allocation_invalid: 'There is no valid allocation for this package right now.',
  rate_limited: 'Too many requests. Wait a moment and try again.',
  not_found: 'That item was not found.',
  invalid_request: 'Check the highlighted fields and try again.',
  invitation_used: 'That token was already redeemed.',
  invitation_revoked: 'That token was already revoked.',
  invitation_expired: 'That token has already expired.',
  not_configured: 'The backend is not configured yet (D1 binding and secrets).',
  network: 'Could not reach the server.',
};
export function describeFailure(f: ApiFailure): string {
  return MESSAGES[f.code] ?? 'Something went wrong. Please try again.';
}
