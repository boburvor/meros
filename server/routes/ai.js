'use strict';
const express = require('express');
const crypto = require('crypto');
const { Readable } = require('stream');
const config = require('../config');
const db = require('../db');
const gem = require('../gemini');
const { requireAuth } = require('../middleware');
const { limiter } = require('../security');

const router = express.Router();
const aiLimit = limiter(60 * 1000, config.aiPerMinute, (req) => 'g:' + req.user.id);
const CACHE_TTL = 14 * 864e5;

// Only cache answers that are complete and (for JSON requests) really parse — never a broken one.
function cacheable(text, gc) {
  try {
    const d = JSON.parse(text);
    const c = d.candidates?.[0];
    const out = (c?.content?.parts || []).map((p) => p.text || '').join('').trim();
    if (!out || (c.finishReason && c.finishReason !== 'STOP')) return false;
    if (gc?.responseMimeType === 'application/json') { const j = JSON.parse(out); return typeof j === 'object' && j !== null; }
    return true;
  } catch { return false; }
}

// The browser never sees the Gemini key: it calls this proxy with its session cookie.
router.post('/gemini/:model/:method', requireAuth, aiLimit, async (req, res) => {
  const { model, method } = req.params;
  if (!gem.validModel(model) || !gem.METHODS.includes(method)) return res.status(400).json({ error: { message: 'Bad model or method' } });
  if (!config.geminiKey) return res.status(500).json({ error: { message: 'Server has no GEMINI_API_KEY configured' } });

  const { systemInstruction, contents, generationConfig } = req.body || {};
  if (!Array.isArray(contents) || !contents.length) return res.status(400).json({ error: { message: 'contents required' } });

  const body = { systemInstruction, contents, generationConfig };
  const kind = gem.classify(method, body);

  // Opt-in shared cache (X-Meros-Cache: 1): identical deterministic requests (demo scans, routes)
  // are answered instantly for everybody and cost no Gemini quota. Hits don't count to the daily limit.
  let ckey = null;
  if (req.get('x-meros-cache') === '1' && method === 'generateContent' && kind === 'text') {
    const gc = { ...generationConfig }; delete gc.thinkingConfig;
    ckey = crypto.createHash('sha256').update(JSON.stringify({ s: systemInstruction, c: contents, g: gc })).digest('hex');
    const hit = db.aiCacheGet(ckey, CACHE_TTL);
    if (hit) { db.bump(req.user.id, 'cached'); return res.set('X-Cache', 'HIT').type('application/json').send(hit); }
  }

  if (req.user.role !== 'admin' && db.usedToday(req.user.id) >= config.dailyLimit)
    return res.status(429).json({ error: { message: `Daily limit reached (${config.dailyLimit} requests). Try again tomorrow.` } });

  const ac = new AbortController();
  res.on('close', () => ac.abort());

  let up;
  try {
    up = await gem.call(model, method, body, ac.signal);
  } catch (e) {
    if (ac.signal.aborted) return;
    console.error('Gemini unreachable:', e.message);
    return res.status(502).json({ error: { message: 'Gemini unreachable' } });
  }

  if (!up.ok) {
    const { text, msg } = await gem.readError(up);
    if (gem.isKeyError(up.status, msg)) {
      console.error('Gemini key problem:', up.status, msg);
      return res.status(502).json({ error: { message: 'Server Gemini API key is invalid or restricted' } });
    }
    console.error('Gemini', up.status, model, msg.slice(0, 200));
    return res.status(up.status).type('application/json').send(text || JSON.stringify({ error: { message: 'Gemini error' } }));
  }

  db.bump(req.user.id, kind);
  if (method === 'generateContent') {
    const text = await up.text();
    if (ckey && cacheable(text, generationConfig)) db.aiCachePut(ckey, text);
    return res.set('X-Cache', ckey ? 'MISS' : 'BYPASS').type('application/json').send(text);
  }

  res.status(200).set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  res.flushHeaders?.();
  Readable.fromWeb(up.body).on('error', () => res.end()).pipe(res);
});

module.exports = router;
