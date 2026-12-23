import type { Env } from './env';
import { ApiError } from './http';
import { hashSecret } from './crypto';

/** Fixed-window counter in D1. Atomic per key because D1 serialises writes. */
export async function rateLimit(env: Env, key: string, limit: number, windowSeconds: number): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  const windowStart = nowSec - (nowSec % windowSeconds);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
     RETURNING count`
  )
    .bind(key, windowStart)
    .first<{ count: number }>();
  if (Math.random() < 0.02) {
    // Opportunistic cleanup keeps the table small without a cron.
    await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(nowSec - 86400).run();
  }
  if ((row?.count ?? 0) > limit) {
    const retry = windowStart + windowSeconds - nowSec;
    throw new ApiError(429, 'rate_limited', { retryAfterSeconds: retry }, { 'Retry-After': String(Math.max(1, retry)) });
  }
}

/** Hash IPs before using them as keys so raw addresses never sit in the database. */
export async function ipKey(env: Env, scope: string, ip: string): Promise<string> {
  return `${scope}:${(await hashSecret(env.TOKEN_PEPPER, `ip:${ip}`)).slice(0, 24)}`;
}
