import { cookie, digest, json, limit, now, randomToken, redirect, signedIn } from './auth.mjs';

const amounts = new Map([['maker',500],['maker-annual',5000],['studio',1000],['studio-annual',10000]]);
export const paymentKey = env => env.SHIPSITE_ENVIRONMENT === 'preview' ? env.PAYMENT_TEST_SECRET_KEY : env.PAYMENT_SECRET_KEY;
export const signingKey = env => env.SHIPSITE_ENVIRONMENT === 'preview' ? env.PAYMENT_TEST_WEBHOOK_SECRET : env.PAYMENT_WEBHOOK_SECRET;
const priceId = (env,tier) => env[`STRIPE_PRICE_${tier.toUpperCase().replaceAll('-','_')}`];
export async function stripe(env, path, values, idem) {
  const headers = new Headers({Authorization:`Bearer ${paymentKey(env)}`});
  if (idem) headers.set('Idempotency-Key', idem);
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {headers, method:values ? 'POST' : 'GET', body:values ? new URLSearchParams(values) : undefined, signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('stripe_request_failed');
  return response.json();
}
export async function checkout(req, env) {
  if (req.method !== 'GET') return json({error:'method_not_allowed'},405,{Allow:'GET'});
  if (env.PUBLIC_SALES_ALLOWED !== 'true') return json({error:'sales_unavailable'},503);
  const url = new URL(req.url);
  const tier = url.searchParams.get('tier') ?? url.searchParams.get('plan');
  if (!amounts.has(tier)) return json({error:'invalid_tier'},400);
  if (!await limit(req,env,'checkout',10)) return json({error:'rate_limited'},429);
  const account = await signedIn(req,env);
  if (!account) return redirect(`/api/auth/google/start?next=${encodeURIComponent(`/api/pay/checkout?tier=${tier}`)}`);
  const key = paymentKey(env);
  const expected = env.SHIPSITE_ENVIRONMENT === 'preview' ? 'test' : 'live';
  if (!new RegExp(`^[sr]k_${expected}_`).test(key || '') || !signingKey(env) || !priceId(env,tier)) return json({error:'stripe_not_connected'},503);
  const time = now();
  const bucket = await digest(`checkout-account:${account.id}:${Math.floor(time/60)}`);
  const hits = await env.DB.prepare('INSERT INTO auth_rate (bucket,hits,expires_at) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=min(hits+1,6) RETURNING hits').bind(bucket,time+120).first();
  if (hits.hits > 5) return json({error:'rate_limited'},429);
  const active = await env.DB.prepare('SELECT 1 FROM plans WHERE account_id=? AND revoked_at IS NULL AND ends_at>?').bind(account.id,time).first();
  if (active) return json({error:'active_pass'},409);
  const pending = () => env.DB.prepare("SELECT * FROM orders WHERE account_id=? AND status='pending'").bind(account.id).first();
  try {
    let order = await pending();
    if (order?.stripe_session_ref) {
      let previous = await stripe(env,`checkout/sessions/${encodeURIComponent(order.stripe_session_ref)}`);
      if (previous.status === 'open' && order.tier !== tier) {
        previous = await stripe(env,`checkout/sessions/${encodeURIComponent(order.stripe_session_ref)}/expire`,{},`expire-${order.id}`);
      }
      if (previous.status === 'expired' && previous.payment_status === 'unpaid') {
        await env.DB.prepare("UPDATE orders SET status='expired' WHERE id=? AND status='pending'").bind(order.id).run();
        order = null;
      } else if (previous.status !== 'open') {
        return redirect(`/checkout/?order=${encodeURIComponent(order.id)}`);
      }
    }
    if (!order) {
      await env.DB.prepare("INSERT OR IGNORE INTO orders(id,account_id,tier,status,amount_subtotal,currency,created_at) SELECT ?,?,?,'pending',?,'usd',? WHERE NOT EXISTS (SELECT 1 FROM plans WHERE account_id=? AND revoked_at IS NULL AND ends_at>?)").bind(randomToken(),account.id,tier,amounts.get(tier),time,account.id,time).run();
      order = await pending();
      if (!order) return json({error:'active_pass'},409);
    }
    if (order.tier !== tier && order.stripe_session_ref) return redirect(`/checkout/?order=${encodeURIComponent(order.id)}`);
    // Do not reuse a creation key after Stripe may have purged it. Reconcile the order first.
    if (!order.stripe_session_ref && time-order.created_at >= 86400) return json({error:'provider_unavailable'},502);
    const hosted = order.stripe_session_ref
      ? await stripe(env,`checkout/sessions/${encodeURIComponent(order.stripe_session_ref)}`)
      : await stripe(env,'checkout/sessions',{
        mode:'payment', customer_creation:'always', customer_email:account.email,
        'line_items[0][price]':priceId(env,order.tier),'line_items[0][quantity]':'1',
        client_reference_id:order.id,
        'metadata[shipsite_project_id]':env.SHIPSITE_PROJECT_ID,
        'metadata[shipsite_tier_id]':order.tier,
        'metadata[order_id]':order.id,
        'payment_intent_data[metadata][order_id]':order.id,
        success_url:`${url.origin}/checkout/?order=${order.id}`,
        cancel_url:`${url.origin}/checkout/?order=${order.id}&canceled=1`,
      },order.id);
    await env.DB.prepare("UPDATE orders SET stripe_session_ref=? WHERE id=? AND status='pending' AND (stripe_session_ref IS NULL OR stripe_session_ref=?)").bind(hosted.id,order.id,hosted.id).run();
    if (hosted.status !== 'open') return redirect(`/checkout/?order=${encodeURIComponent(order.id)}`);
    // Stripe's authenticated API supplies the hosted URL for this session (including custom domains).
    const destination = new URL(hosted.url);
    if (destination.protocol !== 'https:' || destination.username || destination.password) throw new Error('invalid_checkout_url');
    const token = randomToken();
    const ttl = 30*86400;
    await env.DB.prepare('INSERT INTO buyer_credentials(token_hash,account_id,expires_at) VALUES (?,?,?)').bind(await digest(token),account.id,time+ttl).run();
    return redirect(destination.href,[cookie('__Host-nightcore_buyer',token,ttl)]);
  } catch {
    return json({error:'provider_unavailable'},502);
  }
}
