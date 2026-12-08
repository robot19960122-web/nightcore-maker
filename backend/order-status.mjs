import { json, limit, signedIn } from './auth.mjs';

export async function orderStatus(req, env) {
  if (req.method !== 'GET') return json({error:'method_not_allowed'}, 405, {Allow:'GET'});
  const orders = new URL(req.url).searchParams.getAll('order');
  if (orders.length > 1 || (orders.length && !/^[A-Za-z0-9_-]{16,64}$/.test(orders[0]))) return json({error:'invalid_request'}, 400);
  if (!(await limit(req, env, 'order-status', 60))) return json({error:'rate_limited'}, 429);
  const user = orders.length ? await signedIn(req, env) : null;
  if (!user) return json({status:'unknown'});
  const row = await env.DB.prepare('SELECT status FROM orders WHERE account_id = ? AND id = ?').bind(user.id, orders[0]).first();
  return json({status: row?.status ?? 'unknown'});
}
