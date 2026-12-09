'use strict';
// Wikipedia lookups done on the server: one fast cached request for the browser instead of
// many slow cross-border ones (and a proper User-Agent, which Wikimedia requires).
const db = require('./db');
const config = require('./config');

// Wikimedia asks every client to identify itself WITH contact info; anonymous agents are throttled or refused (HTTP 403).
const UA = process.env.HTTP_USER_AGENT
  || `Meros-AI/2.3 (heritage guide for Uzbekistan; ${config.contactEmail || 'https://github.com/meros-ai'}) node-fetch`;
const health = { ok: null, error: null, ts: 0 };      // last outcome of a Wikipedia/Wikimedia request, shown in the admin panel + logs
const why = (e) => (e && (e.cause && e.cause.code || e.code)) ? `${e.cause?.code || e.code}` : String(e && e.message || e);
const TTL = 30 * 864e5;        // found
const NEG_TTL = 864e5;         // not found

async function getJson(url, ms = 6500) {
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ac.signal });
    if (!r.ok) {
      // 404 = "no such article": the service is fine. Anything else (403, 429, 5xx) is a real problem worth showing.
      Object.assign(health, r.status === 404 ? { ok: true, error: null, ts: Date.now() } : { ok: false, error: `HTTP ${r.status}`, ts: Date.now() });
      return { status: r.status };
    }
    const json = await r.json();
    Object.assign(health, { ok: true, error: null, ts: Date.now() });
    return { status: 200, json };
  } catch (e) { Object.assign(health, { ok: false, error: why(e), ts: Date.now() }); return { status: 0, error: why(e) }; } finally { clearTimeout(to); }
}

// Wikimedia only serves standard thumbnail widths; never ask for more than the original has,
// and never hand out a TIFF/PDF original (browsers cannot show it) — keep the rendered JPEG thumbnail instead.
const THUMB_RE = /\/((?:lossy-)?(?:page\d+-)?)(\d+)px-([^/]+)$/;      // also matches 'lossy-page1-320px-File.tif.jpg'
function sizes(sum) {
  const clean = (u) => (u ? String(u).replace(/\?.*$/, '') : u);            // drop ?utm_source=en.wikipedia.org&…
  const th = clean(sum.thumbnail?.source), orig = sum.originalimage && { ...sum.originalimage, source: clean(sum.originalimage.source) };
  const base = th || orig?.source;
  if (!base) return null;
  const ow = orig?.width || 0;
  const webOrig = orig && /\.(jpe?g|png|webp|gif)$/i.test(orig.source);
  const make = (w) => {
    if (ow && w > ow) return webOrig ? orig.source : base;
    if (THUMB_RE.test(base)) return base.replace(THUMB_RE, `/$1${w}px-$3`);
    return webOrig ? orig.source : base;
  };
  return { s: make(250), m: make(500), l: make(960) };
}

async function summary(title) {
  const key = 's:' + title.toLowerCase();
  const c = db.wikiCacheGet(key);
  if (c && Date.now() - c.ts < (c.v ? TTL : NEG_TTL)) return c.v;
  const r = await getJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
  let v = null;
  if (r.status === 200 && r.json && r.json.type !== 'disambiguation') {
    const j = r.json;
    v = {
      title: j.title, extract: j.extract || '',
      lat: j.coordinates?.lat ?? null, lng: j.coordinates?.lon ?? null,
      img: sizes(j), page: j.content_urls?.desktop?.page || null
    };
  }
  if (r.status === 200 || r.status === 404) db.wikiCachePut(key, v);   // never cache transient failures
  return v;
}

async function searchTitle(q) {
  const key = 'q:' + q.toLowerCase();
  const c = db.wikiCacheGet(key);
  if (c && Date.now() - c.ts < (c.v ? TTL : NEG_TTL)) return c.v;
  const r = await getJson('https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&srsearch=' + encodeURIComponent(q));
  const title = r.status === 200 ? r.json?.query?.search?.[0]?.title || null : null;
  if (r.status === 200) db.wikiCachePut(key, title);
  return title;
}

// Photos from Wikimedia Commons by search — used when an article has no lead picture (or no article exists at all).
const BAD_FILE = /\b(maps?|logo|flag|coat of arms|plan|diagram|icon|scheme|sketch|drawing|stamp|banknote|poster)\b/i;
// A wrong photo is worse than none: a search hit must share a distinctive word with what we were looking for,
// and a search-found article must be a real place in Uzbekistan (not a tree, a company or an airline).
const GENERIC = new Set(['uzbekistan', 'samarkand', 'samarqand', 'bukhara', 'buxoro', 'khiva', 'xiva', 'tashkent', 'toshkent', 'city', 'the', 'and', 'mosque', 'masjid', 'mausoleum', 'madrasa',
  'madrasah', 'madrasasi', 'complex', 'palace', 'minaret', 'fortress', 'square', 'bazaar', 'bazar', 'tea', 'house', 'teahouse', 'choyxona', 'choyxonasi', 'restaurant', 'museum', 'site', 'old', 'town', 'gate', 'tomb', 'ensemble', 'national', 'park']);
const toks = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !GENERIC.has(w));
const related = (query, title) => {
  const q = toks(query);
  if (!q.length) return true;
  return toks(title).some((w) => q.some((x) => x === w || (x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x)))));
};
const inUZ = (a, b) => typeof a === 'number' && typeof b === 'number' && a >= 37 && a <= 45.7 && b >= 55.9 && b <= 73.2;

// strict = searching by a plain name (no verified article): JPEG photos only, and the file name must mention the place.
async function commonsImage(query, strict = false) {
  const key = 'c:' + (strict ? 's:' : '') + query.toLowerCase();
  const c = db.wikiCacheGet(key);
  if (c && Date.now() - c.ts < (c.v ? TTL : NEG_TTL)) return c.v;
  const r = await getJson('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=960&gsrsearch=' + encodeURIComponent(query));
  let v = null;
  if (r.status === 200) {
    const pages = Object.values(r.json?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const p of pages) {
      const i = p.imageinfo?.[0];
      const name = (p.title || '').replace(/^File:/i, '').replace(/[_.]/g, ' ');
      if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime) || (i.width || 0) < 700 || (i.height || 0) < 450 || BAD_FILE.test(name)) continue;
      const ratio = i.width / i.height;
      if (ratio < 0.6 || ratio > 2.6) continue;                              // panoramas, banners, strips
      if (strict && (i.mime !== 'image/jpeg' || !related(query, name))) continue;
      v = sizes({ thumbnail: { source: i.thumburl || i.url }, originalimage: { source: i.url, width: i.width } });
      if (v) break;
    }
  }
  if (r.status === 200 || r.status === 404) db.wikiCachePut(key, v);
  return v;
}

// alts: ['Gur-e_Amir', 'Gur-i_Amir', '?Gur-e Amir Samarkand'] ('?' = search). First useful hit wins.
// Article without a picture -> look for one on Commons; no article at all -> Commons by the plain name (strict).
async function resolve(alts) {
  let nameQ = null;
  for (const a of alts) {
    const search = a.startsWith('?');
    if (search) nameQ = a.slice(1).replace(/\s*Uzbekistan\s*$/i, '').trim();
    const title = search ? await searchTitle(a.slice(1)) : a;
    if (!title) continue;
    if (search && !related(a.slice(1), title)) continue;                   // the top hit is about something else
    const v = await summary(title);
    if (!v) continue;
    if (search && !inUZ(v.lat, v.lng)) continue;                           // a search-found article must be a place in Uzbekistan
    const img = v.img || (await commonsImage(v.title)) || null;
    if (img || v.lat != null) return { ...v, img, exact: !search };
  }
  if (nameQ) {
    const img = await commonsImage(nameQ, true);
    if (img) return { title: nameQ, extract: '', lat: null, lng: null, img, page: null, exact: false };
  }
  return null;
}

async function pool(items, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const n = i++; await fn(items[n], n); }
  }));
}

// Live self-test for the admin panel: Wikipedia API + Wikimedia image CDN, no caches involved.
async function ping() {
  const t0 = Date.now();
  const r = await getJson('https://en.wikipedia.org/api/rest_v1/page/summary/Registan');
  if (r.status !== 200) return { ok: false, error: `Wikipedia API unreachable from the server (${r.status || r.error}). The browser will load photos directly instead.` };
  const s = sizes(r.json);
  if (!s) return { ok: false, error: 'Wikipedia answered but returned no image' };
  try {
    const ir = await fetch(s.s, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
    if (!ir.ok) return { ok: false, error: `Wikimedia image server answered ${ir.status}` };
    await ir.arrayBuffer();
  } catch (e) { return { ok: false, error: 'Wikimedia image server unreachable from the server (' + why(e) + '). The browser will load photos directly instead.' }; }
  return { ok: true, ms: Date.now() - t0 };
}

// Shared with the image proxy so that a failing (or recovered) image CDN shows up in the same health state.
const report = (ok, error = null) => Object.assign(health, { ok, error: ok ? null : error, ts: Date.now() });

module.exports = { resolve, pool, ping, health, report, why, UA };
