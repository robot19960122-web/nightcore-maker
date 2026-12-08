import { digest, json, limit, now, signedIn } from './auth.mjs';

const active = `SELECT tier, ends_at FROM plans WHERE account_id = ? AND starts_at <= ? AND ends_at > ? AND revoked_at IS NULL ORDER BY (tier LIKE 'studio%') DESC, ends_at DESC, order_id LIMIT 1`;
export const activePlan = (env, account, time = now()) => env.DB.prepare(active).bind(account, time, time).first();
export const batchLimits = tier => tier?.startsWith('studio') ? {tracks: 30, versions: 2, monthly: 400, recipes: 20, naming: 5} : tier?.startsWith('maker') ? {tracks: 10, versions: 1, monthly: 100, recipes: 5, naming: 0} : {tracks: 0, versions: 0, monthly: 0, recipes: 0, naming: 0};

export async function readPlan(req, env) {
  if (req.method !== 'GET') return json({error: 'method_not_allowed'}, 405, {Allow: 'GET'});
  if (!await limit(req, env, 'plan', 120)) return json({error: 'rate_limited'}, 429);
  const account = await signedIn(req, env);
  const time = now();
  const plan = account && await activePlan(env, account.id, time);
  const caps = batchLimits(plan?.tier);
  const date = new Date(time * 1000);
  const usage = plan && await env.DB.prepare('SELECT used FROM batch_usage WHERE account_id = ? AND quota_month = ?').bind(account.id, date.toISOString().slice(0, 7)).first();
  const used = usage?.used ?? 0;
  return json({tier: plan?.tier ?? 'free', limits: {tracks_per_batch: plan ? caps.tracks : 1, batch_outputs_per_month: caps.monthly, versions_per_track: plan ? caps.versions : 1, stored_recipes: caps.recipes, naming_rules: caps.naming}, used, remaining: Math.max(0, caps.monthly - used), period_ends_at: plan ? new Date(plan.ends_at * 1000).toISOString() : null, quota_resets_at: plan ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)).toISOString() : null});
}

export async function authorizeBatch(req, env) {
  if (req.method !== 'POST') return json({error: 'method_not_allowed'}, 405, {Allow: 'POST'});
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({error: 'forbidden'}, 403);
  if (!await limit(req, env, 'batch', 60)) return json({error: 'rate_limited'}, 429);
  const account = await signedIn(req, env);
  if (!account) return json({error: 'sign_in_required'}, 401);
  const time = now();
  const bucket = await digest(`batch-account:${account.id}:${Math.floor(time / 60)}`);
  const rate = await env.DB.prepare('INSERT INTO auth_rate VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET hits = min(hits + 1, 21) RETURNING hits').bind(bucket, time + 120).first();
  if (rate.hits > 20) return json({error: 'rate_limited'}, 429);
  let body;
  try {
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '')) throw new Error();
    const reader = req.body.getReader();
    const decoder = new TextDecoder();
    let text = '', bytes = 0;
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 1024) { await reader.cancel(); throw new Error(); }
      text += decoder.decode(value, {stream: true});
    }
    body = JSON.parse(text + decoder.decode());
  } catch { return json({error: 'invalid_request'}, 400); }
  const {tracks, versions_per_track: versions, request_id: requestId} = body || {};
  if (!body || Object.keys(body).length !== 3 || !Number.isInteger(tracks) || tracks < 1 || tracks > 30 || !Number.isInteger(versions) || versions < 1 || versions > 2 || typeof requestId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId)) return json({error: 'invalid_request'}, 400);
  const id = requestId.toLowerCase();
  const month = new Date(time * 1000).toISOString().slice(0, 7);
  const units = tracks * versions;
  const [, plan, grant] = await env.DB.batch([
    env.DB.prepare(`WITH current AS (${active}), caps AS (SELECT tier LIKE 'studio%' AS studio FROM current), usage AS (SELECT coalesce((SELECT used FROM batch_usage WHERE account_id = ? AND quota_month = ?), 0) AS used)
      INSERT INTO batch_authorizations (account_id, request_id, quota_month, tracks, versions_per_track, units, remaining_after_grant, created_at)
      SELECT ?, ?, ?, ?, ?, ?, CASE WHEN studio THEN 400 ELSE 100 END - used - ?, ? FROM caps CROSS JOIN usage
      WHERE ? <= CASE WHEN studio THEN 30 ELSE 10 END AND ? <= CASE WHEN studio THEN 2 ELSE 1 END AND used + ? <= CASE WHEN studio THEN 400 ELSE 100 END
      ON CONFLICT(account_id, request_id) DO NOTHING`).bind(account.id, time, time, account.id, month, account.id, id, month, tracks, versions, units, units, time, tracks, versions, units),
    env.DB.prepare(active).bind(account.id, time, time),
    env.DB.prepare('SELECT tracks, versions_per_track, units, remaining_after_grant, quota_month FROM batch_authorizations WHERE account_id = ? AND request_id = ?').bind(account.id, id),
  ]);
  if (!plan.results.length) return json({error: 'paid_plan_required'}, 403);
  const row = grant.results[0];
  if (row) {
    if (row.tracks !== tracks || row.versions_per_track !== versions) return json({error: 'request_id_conflict'}, 409);
    return json({authorization_id: id, units: row.units, remaining_after_grant: row.remaining_after_grant, quota_month: row.quota_month});
  }
  const caps = batchLimits(plan.results[0].tier);
  if (tracks > caps.tracks || versions > caps.versions) return json({error: 'tier_limit_exceeded'}, 422);
  return json({error: 'monthly_quota_exceeded'}, 429);
}
