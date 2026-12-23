import type { Env } from '../_lib/env';
import { corsHeaders } from '../_lib/http';

/** CORS for the PWA (a different origin from this site). Only origins in APP_ORIGINS/APP_URL are echoed. */
export const onRequest: PagesFunction<Env> = async (ctx) => {
  const cors = corsHeaders(ctx.request, ctx.env);
  if (ctx.request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const res = await ctx.next();
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
  return out;
};
