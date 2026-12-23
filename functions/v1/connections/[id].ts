import { json, route } from '../../_lib/http';
import { verifyInstall } from '../../_lib/installAuth';
import { connectionView } from '../../_lib/invitations';
import { rateLimit } from '../../_lib/ratelimit';

/** GET /v1/connections/:id. Only the install that owns the connection can read it. */
export const onRequestGet = route(async ({ request, env, params }) => {
  const installId = await verifyInstall(request, env, '');
  await rateLimit(env, `conn-ins:${installId}`, 60, 60);
  return json(await connectionView(env, installId, String(params.id)));
});
