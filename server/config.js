'use strict';
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const env = process.env;
const bool = (v, d) => (v == null || v === '' ? d : !/^(false|0|no|off)$/i.test(String(v)));
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };

const dataDir = path.resolve(env.DATA_DIR || path.join(__dirname, '..', 'data'));
fs.mkdirSync(dataDir, { recursive: true });

// Session secret: from env, otherwise generated once and kept in the data dir.
let jwtSecret = (env.JWT_SECRET || '').trim();
if (!jwtSecret) {
  const f = path.join(dataDir, '.jwt_secret');
  try { jwtSecret = fs.readFileSync(f, 'utf8').trim(); } catch { /* first run */ }
  if (!jwtSecret) {
    jwtSecret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(f, jwtSecret, { mode: 0o600 });
  }
}

module.exports = {
  env: env.NODE_ENV || 'development',
  port: int(env.PORT, 3000),
  dataDir,
  dbFile: path.join(dataDir, 'meros.db'),
  geminiKey: (env.GEMINI_API_KEY || '').trim(),
  jwtSecret,
  allowRegister: bool(env.ALLOW_REGISTER, true),
  adminEmail: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
  contactEmail: (env.CONTACT_EMAIL || '').trim(),             // shown on the public Contact page (optional)
  dailyLimit: int(env.DAILY_LIMIT, 200),          // AI calls per normal user per day (admins exempt)
  aiPerMinute: int(env.AI_PER_MINUTE, 150),       // burst limiter per user
  authPer15Min: int(env.AUTH_PER_15MIN, 20),      // login/register attempts per IP
  cookieSecure: env.COOKIE_SECURE == null || env.COOKIE_SECURE === '' ? 'auto' : bool(env.COOKIE_SECURE, false),
  trustProxy: int(env.TRUST_PROXY, 1),
  quiet: bool(env.QUIET, false)
};
