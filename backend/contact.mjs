const json = (body, status) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const error = (code, status) => json({ error: code }, status);
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
export async function contact(request, env) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return error('forbidden', 403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return error('unsupported_media_type', 415);
  const reader = request.body?.getReader();
  if (!reader) return error('invalid_request', 400);
  let input;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0, text = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) { await reader.cancel(); return error('body_too_large', 413); }
      text += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(text + decoder.decode());
  } catch { return error('invalid_request', 400); }
  const email = typeof input?.email === 'string' ? input.email.trim() : '';
  const message = typeof input?.message === 'string' ? input.message.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || [...message].length > 4000) return error('invalid_request', 400);
  if (!env.DB) return error('storage_unavailable', 503);
  try {
    const now = Date.now();
    const address = request.headers.get('CF-Connecting-IP') || 'local';
    const source = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SHIPSITE_PROJECT_ID ?? ''}:${address}`))));
    const id = 'msg_' + hex(crypto.getRandomValues(new Uint8Array(8)));
    const [, slot, saved] = await env.DB.batch([
      env.DB.prepare('DELETE FROM contact_attempts WHERE at <= ?').bind(now - 3600000),
      env.DB.prepare('INSERT INTO contact_attempts (source, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM contact_attempts WHERE source = ?) < 10 AND (SELECT COUNT(*) FROM contact_attempts WHERE source = ? AND at > ?) < 3').bind(source, now, source, source, now - 900000),
      env.DB.prepare('INSERT INTO shipsite_contact_messages (id, path, payload, created_at) SELECT ?, ?, ?, ? WHERE changes() = 1').bind(id, '/contact/', JSON.stringify({ name: '', email, message }), new Date(now).toISOString()),
    ]);
    if (!slot.meta.changes) return error('rate_limited', 429);
    if (!saved.meta.changes) return error('storage_unavailable', 503);
    return json({ accepted: true }, 201);
  } catch { return error('storage_unavailable', 503); }
}
