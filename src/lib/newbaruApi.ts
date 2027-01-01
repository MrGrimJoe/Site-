export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/newbaru/${path}`, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'newbaru', 'Content-Type': 'application/json' },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    throw Object.assign(new Error(data?.error?.message ?? 'The registry is unavailable right now.'), { status: res.status });
  }
  return data as T;
}
