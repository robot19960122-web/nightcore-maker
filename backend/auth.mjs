import { createRemoteJWKSet, jwtVerify } from 'jose';

const google = 'https://accounts.google.com';
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const encoder = new TextEncoder();
const session = '__Host-nightcore_session';
const buyer = '__Host-nightcore_buyer';
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomToken = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async value => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
export const now = () => Math.floor(Date.now() / 1000);
export const cookie = (name, value, age) => `${name}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
export const readCookie = (req, name) => (req.headers.get('cookie') || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) || '';
export const json = (body, status = 200, extra) => {
  const headers = new Headers(extra);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return Response.json(body, {status, headers});
};
export const redirect = (location, cookies = []) => {
  const headers = new Headers({Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'});
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, {status: 302, headers});
};
export const tiers = ['maker', 'maker-annual', 'studio', 'studio-annual'];
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const hint = age => `shipsite_session_hint=${age ? "1" : ""}; Path=/; Max-Age=${age}; Secure; SameSite=Lax`;
const ttl = 30 * 86400;
const configured = env => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const failure = (code, cookies) => redirect(`/sign-in/?sign_in=${code}`, cookies);
const safeNext = value => {
  if (value === '/' || value === '/pricing/' || value === '/checkout/' || value === '/account/') return value;
  const match = /^\/api\/pay\/checkout\?(?:tier|plan)=([a-z-]+)$/.exec(value || '');
  return match && tiers.includes(match[1]) ? `/api/pay/checkout?tier=${match[1]}` : '/account/';
};
export async function signedIn(req, env) {
  const token = readCookie(req, session);
  if (!tokenPattern.test(token)) return null;
  return env.DB.prepare('SELECT accounts.id, accounts.email FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE token_hash = ? AND expires_at > ?').bind(await digest(token), now()).first();
}
async function revoke(req, env, name, table) {
  const token = readCookie(req, name);
  if (tokenPattern.test(token)) await env.DB.prepare(`DELETE FROM ${table} WHERE token_hash = ?`).bind(await digest(token)).run();
}
export async function limit(req, env, scope, maximum) {
  const time = now();
  const bucket = await digest(`${scope}:${req.headers.get('cf-connecting-ip') || 'local'}:${Math.floor(time / 60)}`);
  const [result] = await env.DB.batch([
    env.DB.prepare('INSERT INTO auth_rate (bucket, hits, expires_at) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET hits = min(hits + 1, ?) RETURNING hits').bind(bucket, time + 120, maximum + 1),
    env.DB.prepare('DELETE FROM auth_rate WHERE expires_at <= ?').bind(time),
  ]);
  return result.results[0].hits <= maximum;
}
export async function auth(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = path === '/api/auth/logout' ? 'POST' : 'GET';
  if (method !== req.method) return json({error: 'method_not_allowed'}, 405, {Allow: method});
  if (path === '/api/auth/config') return json({sign_in_ready: configured(env)});
  if (path === '/api/auth/me') {
    const user = await signedIn(req, env);
    return json({signed_in: !!user, user});
  }
  if (path === '/api/auth/logout') {
    if (req.headers.get('origin') !== url.origin) return json({error: 'forbidden'}, 403);
    if (!await limit(req, env, 'logout', 20)) return json({error: 'rate_limited'}, 429);
    await Promise.all([revoke(req, env, session, 'sessions'), revoke(req, env, buyer, 'buyer_credentials')]);
    const headers = new Headers();
    for (const name of [session, buyer]) headers.append('Set-Cookie', cookie(name, '', 0));
    headers.append("Set-Cookie", hint(0));
    return json({signed_in: false}, 200, headers);
  }
  const start = path === '/api/auth/google/start';
  const html = (req.headers.get('accept') || '').includes('text/html');
  const reject = (code, status) => !start || html ? failure(code) : json({error: code}, status);
  if (!configured(env)) return reject('google_auth_not_configured', 409);
  if (!await limit(req, env, start ? 'google-start' : 'google-callback', start ? 10 : 15)) return reject('rate_limited', 429);
  const callback = `${url.origin}/api/auth/google/callback`;
  if (start) {
    const state = randomToken(), binding = randomToken(), verifier = randomToken(), nonce = randomToken();
    const time = now();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM oauth_challenges WHERE expires_at <= ?').bind(time),
      env.DB.prepare('INSERT INTO oauth_challenges VALUES (?, ?, ?, ?, ?, ?)').bind(await digest(state), await digest(binding), verifier, nonce, safeNext(url.searchParams.get('next') ?? url.searchParams.get('returnTo')), time + 600),
    ]);
    const params = new URLSearchParams({client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callback, response_type: 'code', scope: 'openid email', code_challenge: await digest(verifier), code_challenge_method: 'S256', state, nonce});
    return redirect(`${google}/o/oauth2/v2/auth?${params}`, [cookie(`__Host-nightcore_oauth_${state}`, binding, 600)]);
  }
  const state = url.searchParams.get('state') || '';
  if (!tokenPattern.test(state)) return failure('google_auth_failed');
  const bindingName = `__Host-nightcore_oauth_${state}`;
  const binding = readCookie(req, bindingName);
  const cleared = [cookie(bindingName, '', 0)];
  if (!tokenPattern.test(binding)) return failure('google_auth_failed', cleared);
  const challenge = await env.DB.prepare('DELETE FROM oauth_challenges WHERE state_hash = ? AND browser_binding_hash = ? AND expires_at > ? RETURNING verifier, nonce, next_path').bind(await digest(state), await digest(binding), now()).first();
  const code = url.searchParams.get('code');
  if (!challenge || !code || url.searchParams.has('error')) return failure('google_auth_failed', cleared);
  try {
    const tokenReply = await fetch('https://oauth2.googleapis.com/token', {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), body: new URLSearchParams({code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: callback, grant_type: 'authorization_code', code_verifier: challenge.verifier})});
    if (!tokenReply.ok) return failure('google_auth_failed', cleared);
    const {id_token} = await tokenReply.json();
    const {payload} = await jwtVerify(id_token, keys, {issuer: [google, 'accounts.google.com'], audience: env.GOOGLE_CLIENT_ID, algorithms: ['RS256'], requiredClaims: ['exp', 'sub', 'nonce', 'email', 'email_verified']});
    if (payload.nonce !== challenge.nonce || payload.email_verified !== true || typeof payload.email !== 'string' || !payload.email || !payload.sub || (payload.azp !== undefined && payload.azp !== env.GOOGLE_CLIENT_ID)) return failure('google_auth_failed', cleared);
    const account = await env.DB.prepare('INSERT INTO accounts (id, google_sub, email, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email RETURNING id').bind(crypto.randomUUID(), payload.sub, payload.email, now()).first();
    const fresh = randomToken();
    const prior = readCookie(req, session);
    const priorBuyer = readCookie(req, buyer);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(prior)),
      env.DB.prepare('DELETE FROM buyer_credentials WHERE token_hash = ?').bind(await digest(priorBuyer)),
      env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await digest(fresh), account.id, now() + ttl),
    ]);
    return redirect(challenge.next_path, [...cleared, cookie(session, fresh, ttl), cookie(buyer, '', 0), hint(ttl)]);
  } catch {
    return failure('google_auth_failed', cleared);
  }
}
