import { json, nowIso, readJson, route, ApiError } from '../../../_lib/http';
import { verifyInstall } from '../../../_lib/installAuth';
import { revokeConnectionStmts } from '../../../_lib/invitations';
import { outboxStmt } from '../../../_lib/webhook';
import { rateLimit } from '../../../_lib/ratelimit';

/** POST /v1/connections/:id/disconnect. The user ends the connection; the provider is notified. */
export const onRequestPost = route(async ({ request, env, params }) => {
  const { raw } = await readJson(request, 1024);
  const installId = await verifyInstall(request, env, raw);
  await rateLimit(env, `disc-ins:${installId}`, 20, 60);
  const id = String(params.id);
  const c = await env.DB.prepare('SELECT id, provider_id, install_ref, status FROM connections WHERE id = ?1 AND install_id = ?2')
    .bind(id, installId)
    .first<{ id: string; provider_id: string; install_ref: string; status: string }>();
  if (!c) throw new ApiError(404, 'invitation_invalid');
  if (c.status !== 'revoked') {
    const ev = outboxStmt(env.DB, { providerId: c.provider_id, type: 'account.revoked', payload: { connectionId: c.id, installRef: c.install_ref, reason: 'user_disconnected' } });
    await env.DB.batch(revokeConnectionStmts(env.DB, { connectionId: c.id }, `install:${installId}`, nowIso(), [ev]));
  }
  return json({ ok: true });
});
