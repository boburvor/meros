'use strict';
// Everything the public website (Home / About / Contact) needs — no login required,
// but nothing here can be used as an open proxy: photos come from a fixed whitelist.
const express = require('express');
const config = require('../config');
const db = require('../db');
const wiki = require('../wiki');
const imgcache = require('../imgcache');
const { limiter } = require('../security');
const { registrationOpen } = require('../middleware');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PHOTOS = {
  registan: ['Registan', '?Registan Samarkand'], shah: ['Shah-i-Zinda', '?Shah-i-Zinda Samarkand'], kalon: ['Po-i-Kalyan', 'Kalyan_Minaret', '?Kalon minaret Bukhara'],
  itchan: ['Itchan_Kala', '?Itchan Kala Khiva'], gur: ['Gur-e_Amir', 'Gur-i_Amir', '?Gur-e-Amir mausoleum Samarkand'], bukhara: ['Bukhara', 'Po-i-Kalyan', '?Bukhara city Uzbekistan'],
  khiva: ['Khiva', 'Itchan_Kala', '?Khiva city Uzbekistan'], bibi: ['Bibi-Khanym_Mosque', '?Bibi-Khanym mosque Samarkand'], ark: ['Ark_of_Bukhara', '?Ark of Bukhara fortress'],
  khast: ['Khast_Imam_Complex', 'Hazrati_Imam_Complex', '?Khast Imam complex Tashkent'], kalta: ['Kalta_Minor_Minaret', 'Kalta_Minor', '?Kalta Minor minaret Khiva']
};
const photoLimit = limiter(60 * 1000, 240, (req) => 'pp:' + req.ip);
const contactLimit = limiter(60 * 60 * 1000, 5, (req) => 'ct:' + req.ip);

router.get('/site', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300').json({ contactEmail: config.contactEmail || null, registration: registrationOpen() });
});

// GET /api/public/photo/registan/m   (sizes: s=250, m=500, l=960)
router.get('/photo/:slug/:size', photoLimit, async (req, res) => {
  const alts = PHOTOS[req.params.slug];
  if (!alts || !['s', 'm', 'l'].includes(req.params.size)) return res.status(404).json({ error: 'not_found' });
  const place = await wiki.resolve(alts);
  const hit = place?.img && (await imgcache.get(place.img[req.params.size]));
  if (!hit) return res.status(404).json({ error: 'not_found' });
  const etag = `"${hit.key}"`;
  res.set({ 'Cache-Control': 'public, max-age=86400', ETag: etag, 'Content-Type': hit.type });
  if (req.get('if-none-match') === etag) return res.status(304).end();
  res.sendFile(hit.file, { headers: { 'Content-Type': hit.type } });
});

router.post('/contact', contactLimit, (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true });                       // honeypot: bots fill hidden fields — pretend success, store nothing
  const name = String(b.name || '').trim().slice(0, 80);
  const email = String(b.email || '').trim().slice(0, 120);
  const message = String(b.message || '').trim().slice(0, 2000);
  if (!name) return res.status(400).json({ error: 'name_required' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'invalid_email' });
  if (message.length < 10) return res.status(400).json({ error: 'message_short' });
  db.addMessage({ name, email, message });
  res.json({ ok: true });
});

module.exports = router;
