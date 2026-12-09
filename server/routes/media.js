'use strict';
const express = require('express');
const wiki = require('../wiki');
const imgcache = require('../imgcache');
const { requireAuth } = require('../middleware');
const { limiter } = require('../security');

const router = express.Router();
const placesLimit = limiter(60 * 1000, 60, (req) => 'p:' + req.user.id);
const imgLimit = limiter(60 * 1000, 900, (req) => 'i:' + req.user.id);

// GET /api/places?g=Registan;Registan_Square|Gur-e_Amir;?Gur-e Amir Samarkand
//   groups separated by '|', alternatives inside a group by ';' ('?' prefix = search)
router.get('/places', requireAuth, placesLimit, async (req, res) => {
  const groups = String(req.query.g || '').split('|')
    .map((g) => g.split(';').map((s) => s.trim().slice(0, 120)).filter(Boolean)).filter((a) => a.length).slice(0, 16);
  if (!groups.length) return res.status(400).json({ error: 'bad_request' });
  const places = {};
  await wiki.pool(groups, 6, async (alts) => { places[alts[0]] = await wiki.resolve(alts); });
  res.set('Cache-Control', 'private, max-age=3600').json({ places });
});

// GET /api/img?u=<upload.wikimedia.org url>  (cached on disk, immutable for the browser)
router.get('/img', requireAuth, imgLimit, async (req, res) => {
  if (!imgcache.parse(req.query.u)) return res.status(400).json({ error: 'bad_url' });
  const hit = await imgcache.get(req.query.u);
  if (!hit) return res.status(404).json({ error: 'not_found' });
  const etag = `"${hit.key}"`;
  res.set({ 'Cache-Control': 'private, max-age=2592000, immutable', ETag: etag, 'Content-Type': hit.type });
  if (req.get('if-none-match') === etag) return res.status(304).end();
  res.sendFile(hit.file, { headers: { 'Content-Type': hit.type } });
});

module.exports = router;
