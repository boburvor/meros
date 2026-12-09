/* Browser-side Wikipedia lookup: used when the Meros-AI server cannot reach Wikipedia
   (blocked network, broken IPv6, proxy …) but the visitor's browser can. Same result shape as /api/places. */
(function () {
  'use strict';
  const T = 6500;
  const get = (url) => {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), T);
    return fetch(url, { signal: ac.signal }).finally(() => clearTimeout(t));
  };
  const THUMB_RE = /\/((?:lossy-)?(?:page\d+-)?)(\d+)px-([^/]+)$/;
  /* standard widths only, no upscaling, never a TIFF/PDF original */
  function sizes(j) {
    const clean = (u) => (u ? String(u).replace(/\?.*$/, '') : u);            /* drop ?utm_source=en.wikipedia.org&… */
    const th = clean(j.thumbnail && j.thumbnail.source), o = j.originalimage && { source: clean(j.originalimage.source), width: j.originalimage.width }, base = th || (o && o.source);
    if (!base) return null;
    const ow = (o && o.width) || 0, webOrig = o && /\.(jpe?g|png|webp|gif)$/i.test(o.source);
    const make = (w) => {
      if (ow && w > ow) return webOrig ? o.source : base;
      if (THUMB_RE.test(base)) return base.replace(THUMB_RE, '/$1' + w + 'px-$3');
      return webOrig ? o.source : base;
    };
    return { s: make(250), m: make(500), l: make(960) };
  }
  const BAD_FILE = /\b(maps?|logo|flag|coat of arms|plan|diagram|icon|scheme|sketch|drawing|stamp|banknote|poster)\b/i;
  /* a wrong photo is worse than none — see server/wiki.js */
  const GENERIC = new Set(['uzbekistan', 'samarkand', 'samarqand', 'bukhara', 'buxoro', 'khiva', 'xiva', 'tashkent', 'toshkent', 'city', 'the', 'and', 'mosque', 'masjid', 'mausoleum', 'madrasa',
    'madrasah', 'madrasasi', 'complex', 'palace', 'minaret', 'fortress', 'square', 'bazaar', 'bazar', 'tea', 'house', 'teahouse', 'choyxona', 'choyxonasi', 'restaurant', 'museum', 'site', 'old', 'town', 'gate', 'tomb', 'ensemble', 'national', 'park']);
  const toks = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !GENERIC.has(w));
  const related = (query, title) => {
    const q = toks(query);
    if (!q.length) return true;
    return toks(title).some((w) => q.some((x) => x === w || (x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x)))));
  };
  const inUZ = (a, b) => typeof a === 'number' && typeof b === 'number' && a >= 37 && a <= 45.7 && b >= 55.9 && b <= 73.2;
  async function commons(query, strict) {
    try {
      const r = await get('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=960&gsrsearch=' + encodeURIComponent(query));
      if (!r.ok) return null;
      const d = await r.json();
      const pages = Object.values((d.query && d.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
      for (const p of pages) {
        const i = p.imageinfo && p.imageinfo[0];
        const name = (p.title || '').replace(/^File:/i, '').replace(/[_.]/g, ' ');
        if (!i || !/^image\/(jpeg|png|webp)$/.test(i.mime) || (i.width || 0) < 700 || (i.height || 0) < 450 || BAD_FILE.test(name)) continue;
        const ratio = i.width / i.height;
        if (ratio < 0.6 || ratio > 2.6) continue;
        if (strict && (i.mime !== 'image/jpeg' || !related(query, name))) continue;
        const v = sizes({ thumbnail: { source: i.thumburl || i.url }, originalimage: { source: i.url, width: i.width } });
        if (v) return v;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  async function title(alt) {
    if (!alt.startsWith('?')) return alt;
    try {
      const r = await get('https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=' + encodeURIComponent(alt.slice(1)));
      if (!r.ok) return null;
      const d = await r.json();
      return (d.query && d.query.search && d.query.search[0] && d.query.search[0].title) || null;
    } catch (e) { return null; }
  }
  /* alts: ['Registan', 'Registan_Square', '?Registan Samarkand'] -> place | null */
  async function resolve(alts) {
    let nameQ = null;
    for (const a of alts) {
      const search = a.startsWith('?');
      if (search) nameQ = a.slice(1).replace(/\s*Uzbekistan\s*$/i, '').trim();
      const t = await title(a);
      if (!t) continue;
      if (search && !related(a.slice(1), t)) continue;
      try {
        const r = await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')));
        if (!r.ok) continue;
        const j = await r.json();
        if (j.type === 'disambiguation') continue;
        const lat = j.coordinates ? j.coordinates.lat : null, lng = j.coordinates ? j.coordinates.lon : null;
        if (search && !inUZ(lat, lng)) continue;
        const img = sizes(j) || (await commons(j.title));
        if (img || lat != null) return { title: j.title, extract: j.extract || '', lat, lng, img, page: (j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page) || null, exact: !search, direct: true };
      } catch (e) { /* try the next alternative */ }
    }
    if (nameQ) {
      const img = await commons(nameQ, true);
      if (img) return { title: nameQ, extract: '', lat: null, lng: null, img, page: null, exact: false, direct: true };
    }
    return null;
  }
  window.MerosWiki = { resolve, sizes };
})();
