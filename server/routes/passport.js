'use strict';
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware');

const router = express.Router();
const str = (v, n) => String(v ?? '').slice(0, n);

function clean(p) {
  const stamps = Array.isArray(p?.stamps)
    ? p.stamps.slice(0, 100).map((s) => ({ id: str(s?.id, 60), name: str(s?.name, 120), city: str(s?.city, 120), date: str(s?.date, 10) })).filter((s) => s.id)
    : [];
  const xp = Math.max(0, Math.min(1e6, Math.floor(Number(p?.xp) || 0)));
  // Trivia history: hashes of questions already asked + the latest question texts (fed back to the model).
  const seen = Array.isArray(p?.seen) ? p.seen.slice(-500).map((x) => str(x, 16)).filter(Boolean) : [];
  const recent = Array.isArray(p?.recent) ? p.recent.slice(-25).map((x) => str(x, 220)).filter(Boolean) : [];
  return { stamps, xp, seen, recent };
}

router.get('/', requireAuth, (req, res) => res.json({ passport: db.parsePassport(req.user.passport) }));
router.put('/', requireAuth, (req, res) => {
  db.update(req.user.id, { passport: JSON.stringify(clean(req.body)) });
  res.json({ ok: true });
});

module.exports = router;
