import { ApiError, clientIp, json, readJson, route } from '../../_lib/http';
import { verifyInstall } from '../../_lib/installAuth';
import { deliverOutbox, redeemInvitation, type RedeemBody } from '../../_lib/invitations';
import { ipKey, rateLimit } from '../../_lib/ratelimit';

/** POST /v1/invitations/redeem: the only request that consumes a token. */
export const onRequestPost = route(async ({ request, env, waitUntil }) => {
  const ip = clientIp(request);
  await rateLimit(env, await ipKey(env, 'redeem-ip', ip), 20, 60);
  const { body, raw } = await readJson<RedeemBody>(request, 4096);
  const installId = await verifyInstall(request, env, raw);
  await rateLimit(env, `redeem-ins:${installId}`, 10, 60);
  const key = request.headers.get('Idempotency-Key') ?? '';
  try {
    const result = await redeemInvitation(env, installId, key, body);
    if (result.outboxId) waitUntil(deliverOutbox(env, result.outboxId));
    return json({ redemptionId: result.redemptionId, connectionId: result.connectionId, status: result.status });
  } catch (err) {
    if (err instanceof ApiError && err.code === 'invitation_invalid') await rateLimit(env, await ipKey(env, 'bad-token', ip), 20, 600);
    throw err;
  }
});
