'use strict';
const crypto = require('crypto');
const express = require('express');
const config = require('../config');
const db = require('../db');
const { hashPw, verifyPw, DUMMY_HASH, limiter } = require('../security');
const { registrationOpen, publicUser, setSession, clearSession, requireAuth } = require('../middleware');

const router = express.Router();
const authLimit = limiter(15 * 60 * 1000, config.authPer15Min, (req) => 'a:' + req.ip);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post('/register', authLimit, async (req, res) => {
  if (!registrationOpen()) return res.status(403).json({ error: 'registration_closed' });
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'name_required' });
  if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'invalid_email' });
  if (password.length < 6 || password.length > 128) return res.status(400).json({ error: 'weak_password' });
  if (db.getByEmail(email)) return res.status(409).json({ error: 'email_taken' });

  // The very first account (or ADMIN_EMAIL) becomes the administrator.
  const role = db.countUsers() === 0 || (config.adminEmail && email === config.adminEmail) ? 'admin' : 'user';
  let user;
  try {
    user = db.createUser({ id: crypto.randomUUID(), name, email, pw: await hashPw(password), role, created: new Date().toISOString() });
  } catch {
    return res.status(409).json({ error: 'email_taken' });
  }
  setSession(req, res, user);
  res.json({ user: publicUser(user) });
});

router.post('/login', authLimit, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.getByEmail(email);
  const ok = await verifyPw(password, user ? user.pw : DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: 'invalid_credentials', allowRegister: registrationOpen() });
  if (user.blocked) return res.status(403).json({ error: 'blocked' });
  db.update(user.id, { last_seen: new Date().toISOString() });
  setSession(req, res, user);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (_req, res) => { clearSession(res); res.json({ ok: true }); });

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

router.post('/password', authLimit, requireAuth, async (req, res) => {
  const current = String(req.body?.current || '');
  const password = String(req.body?.password || '');
  if (password.length < 6 || password.length > 128) return res.status(400).json({ error: 'weak_password' });
  if (!(await verifyPw(current, req.user.pw))) return res.status(400).json({ error: 'wrong_password' });
  // Bumping the session version signs out every other device.
  db.update(req.user.id, { pw: await hashPw(password), sv: req.user.sv + 1 });
  setSession(req, res, db.getById(req.user.id));
  res.json({ ok: true });
});

module.exports = router;
