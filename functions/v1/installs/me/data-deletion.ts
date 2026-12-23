import { json, nowIso, readJson, route } from '../../../_lib/http';
import { newId } from '../../../_lib/crypto';
import { verifyInstall } from '../../../_lib/installAuth';
import { revokeConnectionStmts } from '../../../_lib/invitations';
import { outboxStmt } from '../../../_lib/webhook';
import { rateLimit } from '../../../_lib/ratelimit';

/** POST /v1/installs/me/data-deletion. Ends every connection, wipes stored service configuration, retires the install. */
export const onRequestPost = route(async ({ request, env }) => {
  const { raw } = await readJson(request, 1024);
  const installId = await verifyInstall(request, env, raw);
  await rateLimit(env, `del-ins:${installId}`, 5, 3600);
  const now = nowIso();
  const requestId = newId('del');
  const conns = await env.DB.prepare("SELECT id, provider_id, install_ref FROM connections WHERE install_id = ?1 AND status != 'revoked'")
    .bind(installId)
    .all<{ id: string; provider_id: string; install_ref: string }>();
  const events = (conns.results ?? []).map((c) =>
    outboxStmt(env.DB, { providerId: c.provider_id, type: 'account.revoked', payload: { connectionId: c.id, installRef: c.install_ref, reason: 'data_deletion_requested' } })
  );
  await env.DB.batch([
    ...revokeConnectionStmts(env.DB, { installId }, `install:${installId}`, now, events),
    env.DB.prepare('INSERT INTO deletion_requests (id, install_id, created_at) VALUES (?1, ?2, ?3)').bind(requestId, installId, now),
    // The public key and nonces go; later requests from this install are rejected.
    env.DB.prepare("UPDATE installs SET deleted_at = ?1, public_key_jwk = '{}' WHERE id = ?2").bind(now, installId),
    env.DB.prepare('DELETE FROM request_nonces WHERE install_id = ?1').bind(installId),
  ]);
  return json({ requestId });
});
