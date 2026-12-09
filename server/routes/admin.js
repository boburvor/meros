'use strict';
const express = require('express');
const config = require('../config');
const db = require('../db');
const gem = require('../gemini');
const wiki = require('../wiki');
const { hashPw } = require('../security');
const { requireAuth, requireAdmin } = require('../middleware');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/overview', (_req, res) => {
  const k = config.geminiKey;
  res.json({
    ...db.overview(),
    cache: db.cacheStats(),
    messages: db.messageCounts(),
    server: {
      geminiKey: k ? '••••' + k.slice(-4) : null,
      dailyLimit: config.dailyLimit,
      allowRegister: config.allowRegister,
      node: process.version,
      uptime: Math.round(process.uptime()),
      db: 'sqlite',
      wiki: wiki.health
    }
  });
});

router.post('/cache/clear', (req, res) => {
  const what = ['ai', 'wiki', 'all'].includes(req.body?.what) ? req.body.what : 'all';
  db.cacheClear(what);
  res.json({ ok: true, cache: db.cacheStats() });
});

router.get('/messages', (_req, res) => res.json({ messages: db.listMessages() }));
router.patch('/messages/:id', (req, res) => { db.markMessage(+req.params.id, !!req.body?.read); res.json({ ok: true }); });
router.delete('/messages/:id', (req, res) => { db.removeMessage(+req.params.id); res.json({ ok: true }); });

router.get('/users', (req, res) => res.json({ users: db.list(req.query.q) }));

// Guards shared by every action that can lock someone out.
function target(req, res) {
  const u = db.getById(req.params.id);
  if (!u) { res.status(404).json({ error: 'not_found' }); return null; }
  return u;
}

router.patch('/users/:id', (req, res) => {
  const u = target(req, res); if (!u) return;
  const self = u.id === req.user.id;
  const patch = {};
  if (typeof req.body?.blocked === 'boolean') {
    if (self && req.body.blocked) return res.status(400).json({ error: 'cannot_self' });
    patch.blocked = req.body.blocked ? 1 : 0;
    if (req.body.blocked) patch.sv = u.sv + 1;               // kick the user out immediately
  }
  if (req.body?.role === 'admin' || req.body?.role === 'user') {
    if (req.body.role !== u.role) {
      if (self) return res.status(400).json({ error: 'cannot_self' });
      patch.role = req.body.role;
    }
  }
  if (!Object.keys(patch).length) return res.status(400).json({ error: 'nothing_to_change' });
  db.update(u.id, patch);
  res.json({ ok: true });
});

router.post('/users/:id/reset-password', async (req, res) => {
  const u = target(req, res); if (!u) return;
  const password = String(req.body?.password || '');
  if (password.length < 6 || password.length > 128) return res.status(400).json({ error: 'weak_password' });
  db.update(u.id, { pw: await hashPw(password), sv: u.sv + 1 });
  res.json({ ok: true });
});

router.delete('/users/:id', (req, res) => {
  const u = target(req, res); if (!u) return;
  if (u.id === req.user.id) return res.status(400).json({ error: 'cannot_self' });
  db.remove(u.id);
  res.json({ ok: true });
});

// Live connectivity check: tries the same model lists the app uses.
router.post('/test', async (req, res) => {
  if (req.body?.kind === 'photos') return res.json(await wiki.ping());
  if (!config.geminiKey) return res.json({ ok: false, error: 'GEMINI_API_KEY is not set on the server' });
  const voice = req.body?.kind === 'voice';
  const models = voice ? gem.TTS_MODELS : gem.TEXT_MODELS;
  const body = voice
    ? { contents: [{ role: 'user', parts: [{ text: 'Salom!' }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }
    : { contents: [{ role: 'user', parts: [{ text: 'Reply with the single word OK.' }] }] };
  let last = '';
  for (const model of models) {
    const t0 = Date.now();
    try {
      const up = await gem.call(model, 'generateContent', body);
      if (up.ok) { await up.text(); return res.json({ ok: true, model, ms: Date.now() - t0 }); }
      const { msg } = await gem.readError(up);
      last = `${model}: ${up.status} ${msg}`.slice(0, 200);
      if (gem.isKeyError(up.status, msg)) break;            // no point trying other models
    } catch (e) { last = `${model}: ${e.message}`; }
  }
  res.json({ ok: false, error: last || 'no model answered' });
});

module.exports = router;
