'use strict';
// Image proxy with a disk cache. Only raster images from upload.wikimedia.org are allowed
// (no SVG, no other hosts) so this can never become an open proxy.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const db = require('./db');
const { UA, report, why } = require('./wiki');

const DIR = path.join(config.dataDir, 'imgcache');
fs.mkdirSync(DIR, { recursive: true });
const MAX = 6 * 1024 * 1024;
const pending = new Map();

const keyOf = (href) => crypto.createHash('sha1').update(href).digest('hex');
const fileOf = (key) => path.join(DIR, key);

// Wikipedia's REST API now hands out thumbnails on thumb.wikimedia.org (older ones: upload.wikimedia.org).
const HOSTS = new Set(['upload.wikimedia.org', 'thumb.wikimedia.org']);
function parse(u) {
  let x; try { x = new URL(String(u || '')); } catch { return null; }
  if (x.protocol !== 'https:' || !HOSTS.has(x.hostname) || !x.pathname.startsWith('/wikipedia/')) return null;
  x.hash = ''; x.search = '';                     // drop ?utm_source=… so one picture = one cache entry
  return x;
}

async function download(href) {
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), 9000);
  try {
    let url = href, r;
    for (let hop = 0; hop < 4; hop++) {            // follow redirects ourselves, but only between the allowed hosts
      r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: ac.signal });
      if ([301, 302, 307, 308].includes(r.status)) {
        const next = parse(new URL(r.headers.get('location') || '', url).href);
        if (!next) return null;
        url = next.href; continue;
      }
      break;
    }
    if (!r.ok) { report(false, `images: HTTP ${r.status}`); return null; }
    const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(png|jpeg|webp|gif)$/.test(type)) return null;
    if ((+r.headers.get('content-length') || 0) > MAX) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    report(true);
    return buf.length && buf.length <= MAX ? { type, buf } : null;
  } catch (e) { report(false, 'images: ' + why(e)); return null; } finally { clearTimeout(to); }
}

// -> { key, type, file } or null
async function get(u) {
  const x = parse(u); if (!x) return null;
  const key = keyOf(x.href);
  const row = db.imgCacheGet(key);
  if (row && fs.existsSync(fileOf(key))) return { key, type: row.type, file: fileOf(key) };
  if (!pending.has(key)) {
    pending.set(key, (async () => {
      const d = await download(x.href);
      if (!d) return null;
      const tmp = fileOf(key) + '.tmp';
      await fs.promises.writeFile(tmp, d.buf);
      await fs.promises.rename(tmp, fileOf(key));
      db.imgCachePut(key, d.type, d.buf.length);
      return { key, type: d.type, file: fileOf(key) };
    })().finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

module.exports = { get, parse };
