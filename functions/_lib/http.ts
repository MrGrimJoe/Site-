import type { Ctx, Env } from './env';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public extra: Record<string, unknown> = {},
    public headers: Record<string, string> = {}
  ) {
    super(code);
  }
}

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, ...headers } });
}

export function errorResponse(err: ApiError): Response {
  return json({ error: { code: err.code, ...err.extra } }, err.status, err.headers);
}

/** Wraps a handler so ApiErrors become JSON and nothing internal ever leaks. */
export function route(fn: (ctx: Ctx) => Promise<Response>): (ctx: Ctx) => Promise<Response> {
  return async (ctx) => {
    try {
      if (!ctx.env?.DB || !ctx.env.TOKEN_PEPPER || !ctx.env.ENCRYPTION_KEY) {
        throw new ApiError(503, 'not_configured');
      }
      return await fn(ctx);
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err);
      // Log the class of failure only: messages can contain SQL or data.
      console.error('unhandled', err instanceof Error ? err.name : 'unknown');
      return json({ error: { code: 'internal' } }, 500);
    }
  };
}

export async function readJson<T = Record<string, unknown>>(request: Request, maxBytes = 32 * 1024): Promise<{ body: T; raw: string }> {
  const raw = await request.text();
  if (raw.length > maxBytes) throw new ApiError(413, 'invalid_request', { field: 'body' });
  try {
    const body = raw ? JSON.parse(raw) : {};
    if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new Error('shape');
    return { body: body as T, raw };
  } catch {
    throw new ApiError(400, 'invalid_request', { field: 'body' });
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function toMs(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : undefined;
}

export function clientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

export function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  const allowed = (env.APP_ORIGINS ?? env.APP_URL ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (!origin || !allowed.includes(origin)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Idempotency-Key, X-TVmate-Install, X-TVmate-Timestamp, X-TVmate-Nonce, X-TVmate-Signature',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
