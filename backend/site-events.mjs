import config from '../lib/site-config.json' with { type: 'json' };

const publicPaths = new Set(config.routes.filter(route => route.publicExposure === true).map(route => route.path));
const reply = (status, headers) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

// Static exports can also be served without the ingestion service. Only a
// configured Worker should activate the browser sender on the HTML it serves.
export function siteEventsReady(env) {
  return (env.SHIPSITE_ENVIRONMENT === 'preview' || env.SHIPSITE_ENVIRONMENT === 'production') &&
    Boolean(env.DB && env.SITE_EVENT_LIMIT);
}

export async function siteEvents(request, env) {
  if (request.method !== 'POST') return reply(405, { Allow: 'POST' });
  if (!siteEventsReady(env)) return reply(503);
  const preview = env.SHIPSITE_ENVIRONMENT === 'preview';
  if (config.runtimePrivacy.analytics !== 'aggregate' || config.runtimePrivacy.requiresConsent !== false ||
      request.headers.get('DNT') === '1' || request.headers.get('Sec-GPC') === '1') return reply(204);
  if (request.headers.get('Origin') !== new URL(request.url).origin ||
      request.headers.get('Sec-Purpose')?.includes('prerender')) return reply(403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json' || !request.body) return reply(415);

  // Rate-limit with transient edge state only; never write the key to D1.
  const visitor = (preview && request.headers.get('x-shipsite-qa-visit')) || request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!(await env.SITE_EVENT_LIMIT.limit({ key: visitor })).success) return reply(429);

  const reader = request.body.getReader();
  const bytes = new Uint8Array(1024);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > bytes.length) {
      await reader.cancel();
      return reply(413);
    }
    bytes.set(value, size);
    size += value.length;
  }
  let event;
  try { event = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size))); }
  catch { return reply(400); }
  if (event?.name !== 'page_view' || !publicPaths.has(event.path) || event.props?.entrance !== true ||
      Object.keys(event).length !== 3 || Object.keys(event.props).length !== 1) return reply(400);

  const now = new Date();
  const id = `evt_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, 'page_view', event.path, '{"entrance":true}', now.toISOString()),
    env.DB.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?')
      .bind(new Date(now.getTime() - 90 * 86400000).toISOString()),
  ]);
  return reply(204);
}
