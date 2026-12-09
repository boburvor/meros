'use strict';
const jwt = require('jsonwebtoken');
const config = require('./config');
const db = require('./db');

const COOKIE = 'meros_session';
const registrationOpen = () => config.allowRegister || db.countUsers() === 0;
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

function setSession(req, res, user) {
  const token = jwt.sign({ sub: user.id, sv: user.sv }, config.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 864e5,
    secure: config.cookieSecure === 'auto' ? req.secure : config.cookieSecure
  });
}
const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' });

function requireAuth(req, res, next) {
  const deny = () => res.status(401).json({ error: 'unauthorized', allowRegister: registrationOpen() });
  let p;
  try { p = jwt.verify(req.cookies?.[COOKIE] || '', config.jwtSecret); } catch { return deny(); }
  const u = db.getById(p.sub);
  if (!u || u.sv !== p.sv) return deny();
  if (u.blocked) return res.status(403).json({ error: 'blocked' });
  if (!u.last_seen || Date.now() - Date.parse(u.last_seen) > 5 * 60e3) db.update(u.id, { last_seen: new Date().toISOString() });
  req.user = u;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  next();
}

module.exports = { COOKIE, registrationOpen, publicUser, setSession, clearSession, requireAuth, requireAdmin };
