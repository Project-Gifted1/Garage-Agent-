// The free Cloudflare Worker around server.js: size and rate limits, then one answer. Nothing is logged or stored.
import { handle, NAME, VERSION, APP } from './server.js';
import B0 from '../data/codes-B0.json' with { type: 'json' };
import C0 from '../data/codes-C0.json' with { type: 'json' };
import P0 from '../data/codes-P0.json' with { type: 'json' };
import P2 from '../data/codes-P2.json' with { type: 'json' };
import P3 from '../data/codes-P3.json' with { type: 'json' };
import U0 from '../data/codes-U0.json' with { type: 'json' };
import U3 from '../data/codes-U3.json' with { type: 'json' };
const CODES = Object.assign(Object.create(null), B0, C0, P0, P2, P3, U0, U3);
const MAX = 16000;
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*' };
const reply = (body, status = 200, more = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...more } });
const oops = (status, code, message, more) => reply({ jsonrpc: '2.0', id: null, error: { code, message } }, status, more);
// Public, with no sign-in and no private data, so any real website may call it. "null", plain http and other schemes may not.
export const originOk = o => { if (!o) return true; try { const u = new URL(o); return u.origin === o && (u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))); } catch { return false; } };

// Reads at most MAX bytes, whatever the sender claims
async function read(request) {
  if (Number(request.headers.get('Content-Length') || 0) > MAX) return null;
  if (!request.body) return '';
  const reader = request.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX) { await reader.cancel(); return null; } parts.push(value); }
  const all = new Uint8Array(n); let at = 0; for (const x of parts) { all.set(x, at); at += x.length; }
  return new TextDecoder().decode(all);
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (!originOk(request.headers.get('Origin'))) return oops(403, -32600, 'Origin not allowed');
    if (url.pathname === '/' && request.method === 'GET') return reply({ name: NAME, version: VERSION, status: env.MCP_ON === 'true' ? 'on' : 'off', mcp: '/mcp', app: APP });
    if (url.pathname !== '/mcp') return reply({ error: 'not_found' }, 404);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id', 'Access-Control-Max-Age': '86400' } });
    if (request.method !== 'POST') return oops(405, -32600, 'Use POST', { Allow: 'POST' });
    if (env.MCP_ON !== 'true') return oops(503, -32000, 'Not open yet');
    if (env.LIMIT) { const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'none' }); if (!success) return oops(429, -32000, 'Too many requests. Try again in a minute.', { 'Retry-After': '60' }); }
    if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return oops(415, -32600, 'Send application/json');
    const raw = await read(request); if (raw === null) return oops(413, -32600, 'Too long');
    let msg; try { msg = JSON.parse(raw); } catch { return oops(400, -32700, 'Parse error'); }
    try { const out = handle(msg, h => request.headers.get(h), { codes: CODES }); return reply(out.body, out.status); } catch { return oops(500, -32603, 'Something went wrong'); }
  }
};
