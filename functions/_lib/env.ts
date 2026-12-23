export interface Env {
  /** D1 binding named DB (Pages > Settings > Bindings). */
  DB: D1Database;
  /** Secret: random string, 32+ bytes. Keys token and API-secret hashes. Changing it invalidates all tokens. */
  TOKEN_PEPPER: string;
  /** Secret: base64 of 32 random bytes. AES-GCM key for provider secrets and service configuration. */
  ENCRYPTION_KEY: string;
  /** Origin of the TVmate OP PWA, used to build invitation links, e.g. https://app.example.com */
  APP_URL: string;
  /** Comma separated origins allowed to call /v1 from a browser (usually the same as APP_URL). */
  APP_ORIGINS?: string;
  /** Secret: bearer for POST /api/admin/outbox/run (call it from a cron). */
  ADMIN_TASK_SECRET?: string;
}

export type Ctx = Pick<EventContext<Env, string, unknown>, 'request' | 'env' | 'params'> & {
  waitUntil: (p: Promise<unknown>) => void;
};
