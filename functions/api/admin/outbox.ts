import { ApiError, json, route } from '../../_lib/http';
import { timingSafeEqual } from '../../_lib/crypto';
import { runOutbox } from '../../_lib/webhook';

/** POST /api/admin/outbox. Retries due webhook deliveries. Call on a schedule with Authorization: Bearer ADMIN_TASK_SECRET. */
export const onRequestPost = route(async ({ request, env }) => {
  const secret = env.ADMIN_TASK_SECRET;
  const presented = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (!secret || secret.length < 24 || !timingSafeEqual(presented, secret)) throw new ApiError(401, 'unauthorized');
  return json(await runOutbox(env));
});
