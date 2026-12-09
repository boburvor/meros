'use strict';
const crypto = require('crypto');

const scrypt = (pw, salt) => new Promise((res, rej) =>
  crypto.scrypt(pw, salt, 64, (e, k) => (e ? rej(e) : res(k))));

async function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + (await scrypt(pw, salt)).toString('hex');
}
async function verifyPw(pw, stored) {
  const [salt, h] = String(stored || '').split(':');
  if (!salt || !h) return false;
  const calc = await scrypt(pw, salt);
  const a = Buffer.from(h, 'hex');
  return a.length === calc.length && crypto.timingSafeEqual(a, calc);
}
// Used to keep login timing equal for unknown emails.
const DUMMY_HASH = '00'.repeat(16) + ':' + '00'.repeat(64);

// Tiny in-memory fixed-window rate limiter.
function limiter(windowMs, max, keyFn, code = 'too_many') {
  const hits = new Map();
  setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (v.reset < n) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = keyFn(req), n = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < n) { h = { c: 0, reset: n + windowMs }; hits.set(k, h); }
    if (++h.c > max) return res.status(429).json({ error: code, message: 'Too many requests' });
    next();
  };
}

// Same-origin guard for state-changing API calls (on top of SameSite=Lax cookies).
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin');
  if (o) {
    try { if (new URL(o).host !== req.get('host')) throw 0; } catch { return res.status(403).json({ error: 'bad_origin' }); }
  }
  next();
}

module.exports = { hashPw, verifyPw, DUMMY_HASH, limiter, sameOrigin };
