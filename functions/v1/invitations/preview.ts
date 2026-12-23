import { clientIp, json, readJson, route } from '../../_lib/http';
import { verifyInstall } from '../../_lib/installAuth';
import { previewInvitation } from '../../_lib/invitations';
import { ipKey, rateLimit } from '../../_lib/ratelimit';
import { ApiError } from '../../_lib/http';

/** POST /v1/invitations/preview: read-only. Never changes a token. */
export const onRequestPost = route(async ({ request, env }) => {
  const ip = clientIp(request);
  await rateLimit(env, await ipKey(env, 'preview-ip', ip), 60, 60);
  const { body, raw } = await readJson<{ token?: unknown }>(request, 2048);
  const installId = await verifyInstall(request, env, raw);
  await rateLimit(env, `preview-ins:${installId}`, 30, 60);
  try {
    return json(await previewInvitation(env, body.token));
  } catch (err) {
    // Count unknown-token answers separately so guessing gets throttled hard.
    if (err instanceof ApiError && err.code === 'invitation_invalid') await rateLimit(env, await ipKey(env, 'bad-token', ip), 20, 600);
    throw err;
  }
});
