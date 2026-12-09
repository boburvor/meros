'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'meros-public-'));
process.env.QUIET = '1';
process.env.GEMINI_API_KEY = 'TESTKEY';
process.env.AUTH_PER_15MIN = '1000';
process.env.CONTACT_EMAIL = 'hello@meros.uz';

const test = require('node:test');
const assert = require('node:assert/strict');

const realFetch = global.fetch;
const hits = { img: 0 };
let lastUA = '', down = false;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
global.fetch = async (url, opt) => {
  const u = String(url);
  if (down && /wikipedia\.org|wikimedia\.org/.test(u)) return new Response('down', { status: 503 });
  if (u.includes('wikipedia.org') || u.startsWith('https://upload.wikimedia.org/')) lastUA = (opt && opt.headers && opt.headers['User-Agent']) || '';
  if (u.includes('en.wikipedia.org/w/api.php')) return new Response(JSON.stringify({ query: { search: [] } }), { status: 200 });   // search fallback: nothing
  if (u.includes('commons.wikimedia.org/w/api.php')) return new Response('{}', { status: 200 });
  if (u.includes('en.wikipedia.org/api/rest_v1/page/summary/')) {
    const t = decodeURIComponent(u.split('/summary/')[1]);
    if (t !== 'Registan') return new Response('{}', { status: 404 });
    return new Response(JSON.stringify({ title: 'Registan', coordinates: { lat: 39.65, lon: 66.97 },
      thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/R.jpg/320px-R.jpg' },
      originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/R.jpg', width: 4000, height: 3000 } }), { status: 200 });
  }
  if (u.startsWith('https://upload.wikimedia.org/') || u.startsWith('https://thumb.wikimedia.org/')) { hits.img++; return new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } }); }
  return realFetch(url, opt);
};

let base;
function client() {
  let cookie = '';
  return async (method, p, body, headers = {}) => {
    const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    for (const c of r.headers.getSetCookie?.() || []) { const kv = c.split(';')[0]; cookie = kv === 'meros_session=' ? '' : kv; }
    const ct = r.headers.get('content-type') || '';
    const d = ct.includes('json') ? await r.json() : ct.startsWith('image/') ? Buffer.from(await r.arrayBuffer()) : await r.text();
    return { status: r.status, d, headers: r.headers };
  };
}
const { start } = require('../server');
const db = require('../server/db');
let server;
const anon = client(), admin = client(), user = client();

test.before(async () => {
  server = start(0);
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); db.close(); });

test('public pages: Home/About/Contact are open, the app lives at /app and is not indexed', async () => {
  const home = await anon('GET', '/');
  assert.equal(home.status, 200); assert.match(home.d, /Scan a monument/); assert.match(home.d, /data-hero="registan"/);
  assert.doesNotMatch(home.d, /authModal/, 'no login wall on the home page');
  assert.match(home.d, /href="\/app"/);
  for (const [p, marker] of [['/about', /Privacy/], ['/contact', /id="cform"/]]) {
    const r = await anon('GET', p); assert.equal(r.status, 200); assert.match(r.d, marker);
  }
  const app = await anon('GET', '/app');
  assert.equal(app.status, 200); assert.match(app.d, /authModal/); assert.match(app.d, /name="robots" content="noindex"/);
  for (const page of [home, await anon('GET', '/about'), await anon('GET', '/contact')]) {
    assert.match(page.d, /<title>.+<\/title>/); assert.match(page.d, /name="description"/); assert.match(page.d, /property="og:title"/);
    assert.match(page.d, /<script src="\/js\/site\.js">/); assert.doesNotMatch(page.d, /<script>/, 'no inline script (strict CSP)');
  }
});

test('robots.txt and sitemap.xml follow the request host', async () => {
  const host = base.replace('http://', '');
  const robots = (await anon('GET', '/robots.txt')).d;
  assert.match(robots, /Disallow: \/api\//); assert.match(robots, /Disallow: \/app/);
  assert.ok(robots.includes(`Sitemap: ${base}/sitemap.xml`), host);
  const sm = (await anon('GET', '/sitemap.xml')).d;
  assert.equal((sm.match(/<loc>/g) || []).length, 3);
  for (const p of ['/', '/about', '/contact']) assert.ok(sm.includes(`<loc>${base}${p}</loc>`));
});

test('public site config', async () => {
  const r = (await anon('GET', '/api/public/site')).d;
  assert.equal(r.contactEmail, 'hello@meros.uz'); assert.equal(r.registration, true);
});

test('public photos: fixed whitelist only, no login needed, cached', async () => {
  assert.equal((await anon('GET', '/api/public/photo/secret/m')).status, 404, 'unknown slug');
  assert.equal((await anon('GET', '/api/public/photo/registan/xl')).status, 404, 'unknown size');
  assert.equal((await anon('GET', '/api/public/photo/..%2Fetc/m')).status, 404);
  const a = await anon('GET', '/api/public/photo/registan/m');
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'image/png');
  const n = hits.img;
  const b = await anon('GET', '/api/public/photo/registan/m', null, { 'If-None-Match': a.headers.get('etag') });
  assert.equal(b.status, 304); assert.equal(hits.img, n, 'served from the disk cache');
  assert.equal((await anon('GET', '/api/public/photo/shah/m')).status, 404, 'a place Wikipedia cannot resolve is a clean 404');
});

test('contact form: validation, honeypot, storage, rate limit (5/hour/IP)', async () => {
  const c = '/api/public/contact';
  assert.equal((await anon('POST', c, { name: ' ', email: 'a@b.uz', message: 'long enough message' })).d.error, 'name_required');
  assert.equal((await anon('POST', c, { name: 'Ali', email: 'nope', message: 'long enough message' })).d.error, 'invalid_email');
  assert.equal((await anon('POST', c, { name: 'Ali', email: 'a@b.uz', message: 'short' })).d.error, 'message_short');
  const bot = await anon('POST', c, { name: 'Bot', email: 'bot@spam.com', message: 'buy cheap pills now please', website: 'http://spam' });
  assert.equal(bot.status, 200, 'bots are told it worked...');
  const ok = await anon('POST', c, { name: 'Ali', email: 'ali@x.uz', message: '<img src=x onerror=alert(1)> Salom, savolim bor.' });
  assert.equal(ok.status, 200);
  assert.equal((await anon('POST', c, { name: 'Ali', email: 'ali@x.uz', message: 'sixth message in an hour' })).status, 429);
  assert.equal(db.messageCounts().total, 1, '...but only the real message was stored');
});

test('contact form is protected against cross-origin posts', async () => {
  const r = await anon('POST', '/api/public/contact', { name: 'X', email: 'x@y.uz', message: 'cross origin attempt' }, { Origin: 'https://evil.example' });
  assert.equal(r.status, 403);
});

test('admin inbox: list, mark read, delete; closed to normal users', async () => {
  await admin('POST', '/api/auth/register', { name: 'Boss', email: 'boss@x.uz', password: 'secret123' });   // first account = admin
  await user('POST', '/api/auth/register', { name: 'Ali', email: 'ali@x.uz', password: 'secret123' });
  assert.equal((await user('GET', '/api/admin/messages')).status, 403);
  assert.equal((await anon('GET', '/api/admin/messages')).status, 401);
  const list = (await admin('GET', '/api/admin/messages')).d.messages;
  assert.equal(list.length, 1); assert.equal(list[0].read, false); assert.match(list[0].message, /Salom, savolim bor/);
  assert.equal((await admin('GET', '/api/admin/overview')).d.messages.unread, 1);
  await admin('PATCH', `/api/admin/messages/${list[0].id}`, { read: true });
  assert.equal((await admin('GET', '/api/admin/overview')).d.messages.unread, 0);
  assert.equal((await user('DELETE', `/api/admin/messages/${list[0].id}`)).status, 403);
  await admin('DELETE', `/api/admin/messages/${list[0].id}`);
  assert.equal((await admin('GET', '/api/admin/messages')).d.messages.length, 0);
});

test('Wikipedia requests identify the app WITH contact info (Wikimedia policy); outages are visible', async () => {
  const wiki = require('../server/wiki');
  assert.match(lastUA, /^Meros-AI\/\d/); assert.ok(lastUA.includes('hello@meros.uz'), 'contact email is part of the User-Agent: ' + lastUA);
  assert.equal(wiki.health.ok, true);
  down = true;
  assert.equal((await anon('GET', '/api/public/photo/kalon/m')).status, 404, 'outage -> clean 404, the browser falls back to Wikipedia directly');
  assert.equal(wiki.health.ok, false); assert.equal(wiki.health.error, 'HTTP 503');
  const ping = (await admin('POST', '/api/admin/test', { kind: 'photos' })).d;
  assert.equal(ping.ok, false); assert.match(ping.error, /browser will load photos directly/);
  assert.equal((await admin('GET', '/api/admin/overview')).d.server.wiki.ok, false, 'admin panel can show the last outage');
  down = false;
  assert.equal((await anon('GET', '/api/public/photo/registan/s')).status, 200, 'recovers by itself');
  assert.equal(wiki.health.ok, true);
});
