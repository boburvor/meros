'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'meros-media-'));
process.env.QUIET = '1';
process.env.GEMINI_API_KEY = 'TESTKEY';
process.env.DAILY_LIMIT = '3';
process.env.AUTH_PER_15MIN = '1000';

const test = require('node:test');
const assert = require('node:assert/strict');

/* ---- fake Wikipedia / Wikimedia / Google ---- */
const realFetch = global.fetch;
const hits = { wiki: 0, search: 0, img: 0, gemini: 0 };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const SUMMARIES = {
  Registan: { title: 'Registan', extract: 'Square in Samarkand.', coordinates: { lat: 39.6548, lon: 66.9753 },
    thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Registan.jpg/320px-Registan.jpg' },
    originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Registan.jpg', width: 4000, height: 3000 } },
  'Gur-e_Amir': { title: 'Gur-e-Amir', extract: 'Mausoleum.', coordinates: { lat: 39.6482, lon: 66.9689 },
    thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cd/Gur.jpg/320px-Gur.jpg' },
    originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/c/cd/Gur.jpg', width: 400, height: 300 } },   // small original
  Mercury: { title: 'Mercury', type: 'disambiguation', extract: 'x' },
  Samarkand_Airways: { title: 'Samarkand Airways', coordinates: { lat: 39.6, lon: 66.9 },
    thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Griffin_logo.png/320px-Griffin_logo.png' }, originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Griffin_logo.png', width: 2000, height: 1500 } },
  Platan: { title: 'Platan', thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Tree.jpg/320px-Tree.jpg' }, originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Tree.jpg', width: 2000, height: 1500 } },
  Thumb_Place: { title: 'Thumb Place', coordinates: { lat: 40, lon: 65 },                       // what the REST API really returns today
    thumbnail: { source: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/T.jpg/320px-T.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail' },
    originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/T.jpg', width: 4000, height: 3000 } },
  Kalta_Minor_Minaret: { title: 'Kalta Minor Minaret', coordinates: { lat: 41.378, lon: 60.356 } },            // article WITHOUT a lead picture
  Tiff_Place: { title: 'Tiff Place', coordinates: { lat: 40, lon: 65 },
    thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.tif/lossy-page1-320px-X.tif.jpg' },
    originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/X.tif', width: 5000, height: 4000 } },
  Tiny_Tiff: { title: 'Tiny Tiff', coordinates: { lat: 40, lon: 65 },
    thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Y.tif/lossy-page1-320px-Y.tif.jpg' },
    originalimage: { source: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Y.tif', width: 300, height: 200 } }
};
global.fetch = async (url, opt) => {
  const u = String(url);
  if (u.includes('en.wikipedia.org/api/rest_v1/page/summary/')) {
    hits.wiki++;
    const t = decodeURIComponent(u.split('/summary/')[1]);
    return SUMMARIES[t] ? new Response(JSON.stringify(SUMMARIES[t]), { status: 200 }) : new Response('{}', { status: 404 });
  }
  if (u.includes('commons.wikimedia.org/w/api.php')) {
    const q = decodeURIComponent(u.split('gsrsearch=')[1] || '');
    const f = (name, mime, w, h, idx) => ({ title: 'File:' + name, index: idx, imageinfo: [{ mime, width: w, height: h,
      thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/${name}/960px-${name}`, url: `https://upload.wikimedia.org/wikipedia/commons/c/cc/${name}` }] });
    let pages = {};
    if (/Kalta/.test(q)) pages = { 1: f('Map_of_Khiva.png', 'image/png', 3000, 2000, 1), 2: f('Tiny_icon.jpg', 'image/jpeg', 200, 200, 2), 3: f('Kalta_Minor_real.jpg', 'image/jpeg', 4000, 3000, 3) };
    else if (/Nameless/.test(q)) pages = { 1: f('Unrelated_Photo.jpg', 'image/jpeg', 4000, 3000, 1), 2: f('Random_logo.png', 'image/png', 3000, 2000, 2), 3: f('Wide_strip_Nameless.jpg', 'image/jpeg', 6000, 800, 3), 4: f('Nameless_Place_view.jpg', 'image/jpeg', 4000, 3000, 4) };
    return new Response(JSON.stringify(Object.keys(pages).length ? { query: { pages } } : { batchcomplete: '' }), { status: 200 });
  }
  if (u.includes('en.wikipedia.org/w/api.php')) {
    hits.search++;
    return new Response(JSON.stringify({ query: { search: [{ title: /gur/i.test(u) ? 'Gur-e_Amir' : /Oq%20Saroy/.test(u) ? 'Samarkand_Airways' : /Platan/.test(u) ? 'Platan' : 'Nothing_here' }] } }), { status: 200 });
  }
  if (u.startsWith('https://upload.wikimedia.org/') || u.startsWith('https://thumb.wikimedia.org/')) {
    if (u.includes('/redir.jpg')) return new Response(null, { status: 301, headers: { location: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Final.jpg' } });
    if (u.includes('/evilredir.jpg')) return new Response(null, { status: 301, headers: { location: 'https://evil.example/x.jpg' } });
    hits.img++;
    if (u.includes('evil.svg')) return new Response('<svg/>', { status: 200, headers: { 'content-type': 'image/svg+xml' } });
    return new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } });
  }
  if (u.includes('generativelanguage.googleapis.com')) {
    hits.gemini++;
    const b = JSON.parse(opt.body);
    const txt = JSON.stringify(b).includes('BROKEN') ? '{not json' : '{"ok":true,"n":' + hits.gemini + '}';
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: txt }] }, finishReason: 'STOP' }] }), { status: 200 });
  }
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
const admin = client(), user = client();
const jbody = (text) => ({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } });

test.before(async () => {
  server = start(0);
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  base = 'http://127.0.0.1:' + server.address().port;
  await admin('POST', '/api/auth/register', { name: 'Boss', email: 'boss@x.uz', password: 'secret123' });
  await user('POST', '/api/auth/register', { name: 'Ali', email: 'ali@x.uz', password: 'secret123' });
});
test.after(() => { server.close(); db.close(); });

test('places: requires login, resolves titles, sizes are safe, results are cached', async () => {
  assert.equal((await client()('GET', '/api/places?g=Registan')).status, 401);
  assert.equal((await user('GET', '/api/places')).status, 400);
  const r = await user('GET', '/api/places?g=' + encodeURIComponent('Registan|Gur-e_Amir|Mercury;Nope'));
  const p = r.d.places;
  assert.equal(p.Registan.lat, 39.6548);
  assert.match(p.Registan.img.m, /\/500px-Registan\.jpg$/);
  assert.match(p.Registan.img.l, /\/960px-Registan\.jpg$/);
  assert.equal(p['Gur-e_Amir'].img.l, 'https://upload.wikimedia.org/wikipedia/commons/c/cd/Gur.jpg', 'never asks for a thumbnail bigger than the original');
  assert.equal(p.Mercury, null, 'disambiguation pages are rejected');
  const before = hits.wiki;
  await user('GET', '/api/places?g=Registan|Gur-e_Amir');
  assert.equal(hits.wiki, before, 'second lookup comes from the SQLite cache');
});

test('places: alternatives and search fallback', async () => {
  const g = encodeURIComponent('Missing_Title;?Gur-e Amir Samarkand');
  const r = await user('GET', '/api/places?g=' + g);
  assert.equal(r.d.places.Missing_Title.title, 'Gur-e-Amir');
  assert.equal(hits.search >= 1, true);
});

test('image proxy: only Wikimedia rasters, cached on disk, ETag', async () => {
  const good = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Registan.jpg/500px-Registan.jpg';
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('https://evil.example/x.png'))).status, 400);
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('http://upload.wikimedia.org/wikipedia/x.png'))).status, 400);
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('https://upload.wikimedia.org/other/x.png'))).status, 400);
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('https://upload.wikimedia.org/wikipedia/commons/evil.svg'))).status, 404, 'svg is refused');
  assert.equal((await client()('GET', '/api/img?u=' + encodeURIComponent(good))).status, 401);

  const a = await user('GET', '/api/img?u=' + encodeURIComponent(good));
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'image/png'); assert.ok(a.d.length > 50);
  assert.match(a.headers.get('cache-control'), /immutable/);
  const n = hits.img;
  const b = await user('GET', '/api/img?u=' + encodeURIComponent(good), null, { 'If-None-Match': a.headers.get('etag') });
  assert.equal(b.status, 304); assert.equal(hits.img, n, 'served from disk, not refetched');
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent(good))).status, 200);
  assert.equal(hits.img, n);
});

test('AI cache: opt-in, instant for everyone, free of quota, only valid answers', async () => {
  const path = '/api/gemini/gemini-flash-latest/generateContent';
  const h = { 'x-meros-cache': '1' };
  const g0 = hits.gemini;
  const a = await user('POST', path, jbody('route samarkand'), h);
  assert.equal(a.headers.get('x-cache'), 'MISS'); assert.equal(hits.gemini, g0 + 1);
  // different user, same request (also different thinkingConfig) -> hit
  const b = await admin('POST', path, { ...jbody('route samarkand'), generationConfig: { responseMimeType: 'application/json' } }, h);
  assert.equal(b.headers.get('x-cache'), 'HIT'); assert.equal(hits.gemini, g0 + 1, 'no upstream call');
  assert.deepEqual(b.d, a.d);
  // without the header nothing is cached
  assert.equal((await user('POST', path, jbody('route samarkand'))).headers.get('x-cache'), 'BYPASS');
  // hits do not eat the daily limit (limit is 3: one real call so far + bypass above = 2)
  for (let i = 0; i < 6; i++) assert.equal((await user('POST', path, jbody('route samarkand'), h)).headers.get('x-cache'), 'HIT');
  // broken JSON is never cached
  const bad1 = await user('POST', path, jbody('BROKEN'), h);
  assert.equal(bad1.status, 200);
  const bad2 = await admin('POST', path, jbody('BROKEN'), h);
  assert.equal(bad2.headers.get('x-cache'), 'MISS', 'second identical broken request is not served from cache');
  // chat/stream and audio are never cached
  const ov = (await admin('GET', '/api/admin/overview')).d;
  assert.ok(ov.today.cached >= 7); assert.ok(ov.cache.ai.entries >= 1); assert.ok(ov.cache.wiki.entries >= 2); assert.ok(ov.cache.img.entries >= 1);
});

test('admin can clear caches; normal users cannot', async () => {
  assert.equal((await user('POST', '/api/admin/cache/clear', { what: 'all' })).status, 403);
  const r = await admin('POST', '/api/admin/cache/clear', { what: 'ai' });
  assert.equal(r.d.cache.ai.entries, 0); assert.ok(r.d.cache.wiki.entries >= 1, 'only the AI cache was cleared');
  const g0 = hits.gemini;
  assert.equal((await admin('POST', '/api/gemini/gemini-flash-latest/generateContent', jbody('route samarkand'), { 'x-meros-cache': '1' })).headers.get('x-cache'), 'MISS');
  assert.equal(hits.gemini, g0 + 1);
});

test('passport keeps trivia history (seen hashes + recent questions), bounded', async () => {
  const seen = Array.from({ length: 700 }, (_, i) => 'h' + i);
  const recent = Array.from({ length: 40 }, (_, i) => 'Question ' + i);
  await user('PUT', '/api/passport', { stamps: [], xp: 5, seen, recent });
  const p = (await user('GET', '/api/passport')).d.passport;
  assert.equal(p.seen.length, 500); assert.equal(p.seen[499], 'h699', 'keeps the newest');
  assert.equal(p.recent.length, 25); assert.equal(p.recent[24], 'Question 39');
});

test('headers: compression on assets, referrer policy for map tiles, CSP allows OSM tiles only', async () => {
  const r = await realFetch(base + '/js/app.js', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(r.headers.get('content-encoding'), 'gzip');
  assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /img-src 'self' data: blob: https:\/\/tile\.openstreetmap\.org https:\/\/upload\.wikimedia\.org https:\/\/thumb\.wikimedia\.org/);
  assert.match(csp, /connect-src 'self' https:\/\/en\.wikipedia\.org https:\/\/commons\.wikimedia\.org/, 'browser-side Wikipedia fallback is allowed — and nothing else');
  assert.match(csp, /script-src 'self'(;|$)/, 'scripts: our own files only');
  const v = await realFetch(base + '/vendor/leaflet/leaflet.js');
  assert.equal(v.status, 200); assert.match(v.headers.get('cache-control'), /immutable/);
});

test('admin photo self-test reports Wikipedia + image server health', async () => {
  assert.equal((await user('POST', '/api/admin/test', { kind: 'photos' })).status, 403);
  const ok = (await admin('POST', '/api/admin/test', { kind: 'photos' })).d;
  assert.equal(ok.ok, true); assert.equal(typeof ok.ms, 'number');
  SUMMARIES.Registan = undefined;                      // Wikipedia now answers 404
  const bad = (await admin('POST', '/api/admin/test', { kind: 'photos' })).d;
  assert.equal(bad.ok, false); assert.match(bad.error, /Wikipedia API unreachable/);
});

test('photo discovery: article without a picture -> Commons; maps/icons skipped; TIFF-safe sizes', async () => {
  const p = (await user('GET', '/api/places?g=' + encodeURIComponent('Kalta_Minor_Minaret|Tiff_Place|Tiny_Tiff|Missing_Title;?Nameless Place Uzbekistan'))).d.places;
  assert.match(p.Kalta_Minor_Minaret.img.m, /\/500px-Kalta_Minor_real\.jpg$/, 'picked the real photo, not the map (3000px) or the tiny icon');
  assert.equal(p.Kalta_Minor_Minaret.lat, 41.378, 'coordinates of the article are kept');
  assert.match(p.Tiff_Place.img.m, /\/lossy-page1-500px-X\.tif\.jpg$/); assert.doesNotMatch(p.Tiff_Place.img.l, /X\.tif$/, 'never a raw .tif');
  assert.match(p.Tiny_Tiff.img.l, /lossy-page1-320px-Y\.tif\.jpg$/, 'small TIFF original: keep the existing JPEG thumbnail instead of asking for a bigger one');
  assert.equal(p.Missing_Title.title, 'Nameless Place'); assert.match(p.Missing_Title.img.s, /\/250px-Nameless_Place_view\.jpg$/, 'no article at all: Commons by name — skipping the unrelated photo, the logo and the 6000×800 strip');
});

test('thumb.wikimedia.org (the REST API\'s current image host): tracking query removed, proxy accepts it, one cache entry', async () => {
  const p = (await user('GET', '/api/places?g=Thumb_Place')).d.places.Thumb_Place;
  assert.equal(p.img.m, 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/T.jpg/500px-T.jpg', '?utm_source=… is gone, size is derived');
  assert.equal(p.img.l, 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/T.jpg/960px-T.jpg');
  const withUtm = p.img.m + '?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail';
  const a = await user('GET', '/api/img?u=' + encodeURIComponent(withUtm));
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'image/png');
  const n = hits.img;
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent(p.img.m))).status, 200);
  assert.equal(hits.img, n, 'the same picture with and without ?utm… is ONE cache entry');
});

test('image proxy follows redirects only between the allowed Wikimedia hosts', async () => {
  const ok = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/redir.jpg/500px-redir.jpg';
  const evil = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/evilredir.jpg/500px-evilredir.jpg';
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent(ok))).status, 200, 'thumb -> upload redirect is followed');
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent(evil))).status, 404, 'redirect to another host is refused');
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('https://evil.example/wikipedia/x.png'))).status, 400);
  assert.equal((await user('GET', '/api/img?u=' + encodeURIComponent('https://thumb.wikimedia.org/other/x.png'))).status, 400);
});

test('wrong photos are rejected: unrelated search hit, non-place article', async () => {
  const g = 'Gone1;?Oq Saroy Teahouse Samarkand Uzbekistan|Gone2;?Platan Restaurant Samarkand Uzbekistan';
  const p = (await user('GET', '/api/places?g=' + encodeURIComponent(g))).d.places;
  assert.equal(p.Gone1, null, 'top hit "Samarkand Airways" shares no distinctive word with "Oq Saroy" -> no airline logo for a teahouse');
  assert.equal(p.Gone2, null, '"Platan" matches by name but is a tree article without coordinates in Uzbekistan');
});
