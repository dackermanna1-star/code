// The local way to play: serves the game, and lets Claude play Adrian and Lauren through your own Anthropic account.
//   npm start            then open http://localhost:4400
// Everything here is optional to the game itself: with no sign-in the couple use their written script, and with no voice
// package they use the browser's own voices.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +(process.env.PORT || 4400), HOST = process.env.HOST || '127.0.0.1', MODEL = process.env.MODEL || 'claude-opus-5-6', EFFORT = process.env.EFFORT || 'low';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' }, SERVED = /^\/(?:index\.html|(?:css|js|assets|vendor)\/[\w./-]+)$/;
// If a safety check declines a line, the API retries it on another model by itself. FALLBACK=off turns that off.
const FALLBACK = process.env.FALLBACK === 'off' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };

// ---- Claude
let client = null, mind = false, why = '';
async function signIn() {   // asks for the model's details, which costs nothing and proves the sign-in works
  try { client = new Anthropic({ maxRetries: 1 }); await client.models.retrieve(MODEL, {}, { timeout: 15000 }); mind = true; } catch (e) { mind = false; why = e instanceof Anthropic.AuthenticationError || /auth|api.?key|credential/i.test(e?.message || '') ? 'No Anthropic sign-in found.' : e instanceof Anthropic.NotFoundError ? `This account can’t use ${MODEL}.` : `Couldn’t reach Anthropic (${String(e?.message || e).slice(0, 120)}).`; }
}
const code = e => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ? 'no_credentials' : e instanceof Anthropic.RateLimitError ? 'rate_limited' : e instanceof Anthropic.BadRequestError ? 'bad_request' : 'upstream_error';
async function think(req, res, { system, user }) {
  if (!mind) return json(res, 503, { code: 'no_credentials' }); if (typeof system !== 'string' || typeof user !== 'string') return json(res, 400, { code: 'bad_request' });
  const stream = client.beta.messages.stream({ model: MODEL, max_tokens: 8000, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: user }], output_config: { effort: EFFORT }, ...FALLBACK }); res.on('close', () => { if (!res.writableEnded) stream.abort(); });   // the guest spoke again: stop writing
  const head = () => res.headersSent || res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  try {
    for await (const ev of stream) if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { head(); res.write(ev.delta.text); }
    const m = await stream.finalMessage(); if (process.env.DEBUG) console.log(m.model, m.stop_reason, JSON.stringify(m.usage)); if (m.stop_reason === 'refusal' && !res.headersSent) return json(res, 502, { code: 'refused' }); head(); res.end();
  } catch (e) { if (res.destroyed || e instanceof Anthropic.APIUserAbortError) return; console.error('Claude:', e?.status || '', String(e?.message || e).slice(0, 200)); if (res.headersSent) res.end(); else json(res, e?.status || 502, { code: code(e) }); }
}

// ---- Voices, if the optional kokoro-js package is installed
let tts = null, voice = false; const CAST = { adrian: process.env.VOICE_ADRIAN || 'bm_george', lauren: process.env.VOICE_LAUREN || 'bf_emma' }, cache = new Map(); let chain = Promise.resolve();
async function voices() { if (process.env.VOICE === 'off') return; try { const { KokoroTTS } = await import('kokoro-js'); console.log('Loading the voices (the first time, this downloads about 90 MB)…'); tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: process.env.VOICE_DTYPE || 'q8', device: 'cpu' }); voice = true; console.log('Voices ready.'); } catch (e) { if (e?.code !== 'ERR_MODULE_NOT_FOUND') console.error('Voices are off:', String(e?.message || e).slice(0, 200)); } }
async function speak(res, { who, text, speed }) {
  if (!voice) return json(res, 503, { code: 'no_voice' }); if (!CAST[who] || typeof text !== 'string' || !text.trim() || text.length > 600) return json(res, 400, { code: 'bad_request' }); const v = Math.min(1.4, Math.max(.7, +speed || 1)), key = `${who}|${v}|${text}`;
  if (!cache.has(key)) { const job = chain.then(async () => Buffer.from((await tts.generate(text, { voice: CAST[who], speed: v })).toWav())); chain = job.catch(() => {}); cache.set(key, job); if (cache.size > 400) cache.delete(cache.keys().next().value); }
  try { const b = await cache.get(key); res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': b.length }); res.end(b); } catch (e) { cache.delete(key); console.error('Voice:', String(e?.message || e).slice(0, 200)); json(res, 500, { code: 'voice_failed' }); }
}

// ---- the web part
function json(res, status, o) { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); }
function body(req, max = 400_000) { return new Promise((ok, no) => { let n = 0; const b = []; req.on('data', d => { n += d.length; if (n > max) { no(new Error('too long')); req.destroy(); } else b.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(b).toString('utf8'))); } catch (e) { no(e); } }); req.on('error', no); }); }
/** Only this page may spend your tokens: other sites can't post here, by name or by a rebound address. */
function ours(req) { const h = req.headers.host || '', name = h.replace(/:\d+$/, '').replace(/^\[|\]$/g, ''), o = req.headers.origin; if (HOST === '127.0.0.1' && !['localhost', '127.0.0.1', '::1'].includes(name)) return false; return !o || o === `http://${h}` || o === `https://${h}`; }
export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname); if (!ours(req)) return json(res, 403, { code: 'forbidden' });
    if (p === '/api/status') return json(res, 200, { mind, voice, model: mind ? MODEL : null, why: mind ? undefined : why });
    if (p.startsWith('/api/')) { if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 405, { code: 'bad_request' }); const b = await body(req); if (p === '/api/mind') return await think(req, res, b); if (p === '/api/voice') return await speak(res, b); return json(res, 404, { code: 'not_found' }); }
    const f = path.join(ROOT, p); if (!SERVED.test(p) || p.includes('..') || !f.startsWith(ROOT + path.sep)) return json(res, 404, { code: 'not_found' }); const st = await fs.promises.stat(f).catch(() => null); if (!st?.isFile()) return json(res, 404, { code: 'not_found' }); const tag = `"${st.size.toString(36)}-${st.mtimeMs.toString(36)}"`, h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }; if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); } res.writeHead(200, { ...h, 'content-length': st.size }); if (req.method === 'HEAD') return res.end(); fs.createReadStream(f).pipe(res);
  } catch (e) { if (!res.headersSent) json(res, 400, { code: 'bad_request' }); else res.end(); }
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Try PORT=4401 npm start` : e.message); process.exit(1); }); await signIn(); server.listen(PORT, HOST, () => { console.log(`The Long Evening: http://localhost:${PORT}`); console.log(mind ? `Claude (${MODEL}) will play Adrian and Lauren, billed to your Anthropic account.` : `${why} Adrian and Lauren will use their written script. To let Claude play them: ant auth login, or set ANTHROPIC_API_KEY, then start again.`); }); voices();
}
