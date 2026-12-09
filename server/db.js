'use strict';
// SQLite via the built-in node:sqlite module (Node >= 22.13) — no native build step.
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

const db = new DatabaseSync(config.dbFile);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  email     TEXT NOT NULL UNIQUE,
  pw        TEXT NOT NULL,
  role      TEXT NOT NULL DEFAULT 'user',
  blocked   INTEGER NOT NULL DEFAULT 0,
  sv        INTEGER NOT NULL DEFAULT 0,
  created   TEXT NOT NULL,
  last_seen TEXT,
  passport  TEXT NOT NULL DEFAULT '{"stamps":[],"xp":0}'
);
CREATE TABLE IF NOT EXISTS usage (
  day     TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind    TEXT NOT NULL,
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id, kind)
);
CREATE INDEX IF NOT EXISTS usage_user ON usage (user_id, day);
CREATE TABLE IF NOT EXISTS ai_cache   (key TEXT PRIMARY KEY, body TEXT NOT NULL, ts INTEGER NOT NULL, hits INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS wiki_cache (key TEXT PRIMARY KEY, json TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT NOT NULL,
  email   TEXT NOT NULL,
  message TEXT NOT NULL,
  created TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS img_cache  (key TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, ts INTEGER NOT NULL);
`);

const KINDS = ['scan', 'chat', 'text', 'voice', 'cached'];
const AI_CACHE_MAX = 2000;
const today = () => new Date().toISOString().slice(0, 10);
const EDITABLE = new Set(['name', 'pw', 'role', 'blocked', 'sv', 'last_seen', 'passport']);

const q = {
  byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  byId: db.prepare('SELECT * FROM users WHERE id = ?'),
  count: db.prepare('SELECT COUNT(*) AS c FROM users'),
  admins: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND blocked = 0"),
  blocked: db.prepare('SELECT COUNT(*) AS c FROM users WHERE blocked = 1'),
  active: db.prepare('SELECT COUNT(*) AS c FROM users WHERE last_seen >= ?'),
  insert: db.prepare('INSERT INTO users (id, name, email, pw, role, created) VALUES (?, ?, ?, ?, ?, ?)'),
  del: db.prepare('DELETE FROM users WHERE id = ?'),
  bump: db.prepare(`INSERT INTO usage (day, user_id, kind, n) VALUES (?, ?, ?, 1)
                    ON CONFLICT (day, user_id, kind) DO UPDATE SET n = n + 1`),
  usedToday: db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM usage WHERE user_id = ? AND day = ? AND kind != 'cached'"),
  usageSince: db.prepare('SELECT day, kind, SUM(n) AS n FROM usage WHERE day >= ? GROUP BY day, kind'),
  aiGet: db.prepare('SELECT body, ts FROM ai_cache WHERE key = ?'),
  aiHit: db.prepare('UPDATE ai_cache SET hits = hits + 1 WHERE key = ?'),
  aiPut: db.prepare('INSERT INTO ai_cache (key, body, ts) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET body = excluded.body, ts = excluded.ts'),
  aiCount: db.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(hits), 0) AS h FROM ai_cache'),
  aiPrune: db.prepare('DELETE FROM ai_cache WHERE key IN (SELECT key FROM ai_cache ORDER BY ts ASC LIMIT ?)'),
  wikiGet: db.prepare('SELECT json, ts FROM wiki_cache WHERE key = ?'),
  wikiPut: db.prepare('INSERT INTO wiki_cache (key, json, ts) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET json = excluded.json, ts = excluded.ts'),
  wikiCount: db.prepare('SELECT COUNT(*) AS c FROM wiki_cache'),
  imgGet: db.prepare('SELECT type, size FROM img_cache WHERE key = ?'),
  imgPut: db.prepare('INSERT OR REPLACE INTO img_cache (key, type, size, ts) VALUES (?, ?, ?, ?)'),
  imgCount: db.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(size), 0) AS b FROM img_cache'),
  msgAdd: db.prepare('INSERT INTO messages (name, email, message, created) VALUES (?, ?, ?, ?)'),
  msgList: db.prepare('SELECT id, name, email, message, created, is_read FROM messages ORDER BY id DESC LIMIT 300'),
  msgRead: db.prepare('UPDATE messages SET is_read = ? WHERE id = ?'),
  msgDel: db.prepare('DELETE FROM messages WHERE id = ?'),
  msgCount: db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END), 0) AS unread FROM messages')
};

const parsePassport = (s) => { try { const p = JSON.parse(s); return { stamps: p.stamps || [], xp: p.xp || 0, seen: p.seen || [], recent: p.recent || [] }; } catch { return { stamps: [], xp: 0, seen: [], recent: [] }; } };

module.exports = {
  KINDS,
  getByEmail: (email) => q.byEmail.get(email),
  getById: (id) => q.byId.get(id),
  countUsers: () => q.count.get().c,
  countAdmins: () => q.admins.get().c,

  createUser({ id, name, email, pw, role, created }) {
    q.insert.run(id, name, email, pw, role, created);
    return q.byId.get(id);
  },

  update(id, fields) {
    const keys = Object.keys(fields).filter((k) => EDITABLE.has(k));
    if (!keys.length) return;
    const sql = `UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...keys.map((k) => fields[k]), id);
  },

  remove: (id) => q.del.run(id),
  parsePassport,

  bump: (userId, kind) => q.bump.run(today(), userId, kind),
  usedToday: (userId) => q.usedToday.get(userId, today()).n,

  list(search) {
    const like = '%' + String(search || '').replace(/[\\%_]/g, (m) => '\\' + m) + '%';
    return db.prepare(`
      SELECT u.id, u.name, u.email, u.role, u.blocked, u.created, u.last_seen, u.passport,
             COALESCE((SELECT SUM(n) FROM usage WHERE user_id = u.id AND day = ?), 0) AS today,
             COALESCE((SELECT SUM(n) FROM usage WHERE user_id = u.id), 0) AS total
      FROM users u
      WHERE u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\'
      ORDER BY u.created DESC LIMIT 500`).all(today(), like, like).map((r) => {
      const p = parsePassport(r.passport);
      return { id: r.id, name: r.name, email: r.email, role: r.role, blocked: !!r.blocked, created: r.created,
        lastSeen: r.last_seen, stamps: p.stamps.length, xp: p.xp, today: r.today, total: r.total };
    });
  },

  overview() {
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
    const week = days.map((day) => ({ day, total: 0, ...Object.fromEntries(KINDS.map((k) => [k, 0])) }));
    for (const r of q.usageSince.all(days[0])) {
      const row = week.find((w) => w.day === r.day);
      if (row && KINDS.includes(r.kind)) { row[r.kind] = r.n; if (r.kind !== 'cached') row.total += r.n; }   // total = real Gemini calls
    }
    return {
      users: {
        total: q.count.get().c, admins: q.admins.get().c, blocked: q.blocked.get().c,
        active24h: q.active.get(new Date(Date.now() - 864e5).toISOString()).c
      },
      today: week[week.length - 1],
      week
    };
  },

  /* ---- contact messages ---- */
  addMessage: ({ name, email, message }) => q.msgAdd.run(name, email, message, new Date().toISOString()),
  listMessages: () => q.msgList.all().map((m) => ({ id: m.id, name: m.name, email: m.email, message: m.message, created: m.created, read: !!m.is_read })),
  markMessage: (id, read) => q.msgRead.run(read ? 1 : 0, id),
  removeMessage: (id) => q.msgDel.run(id),
  messageCounts: () => { const c = q.msgCount.get(); return { total: c.total, unread: c.unread }; },

  /* ---- caches ---- */
  aiCacheGet(key, maxAgeMs) {
    const r = q.aiGet.get(key);
    if (!r || Date.now() - r.ts > maxAgeMs) return null;
    q.aiHit.run(key);
    return r.body;
  },
  aiCachePut(key, body) {
    q.aiPut.run(key, body, Date.now());
    const c = q.aiCount.get().c;
    if (c > AI_CACHE_MAX) q.aiPrune.run(c - AI_CACHE_MAX + 100);
  },
  wikiCacheGet(key) {
    const r = q.wikiGet.get(key);
    if (!r) return null;
    try { return { v: JSON.parse(r.json).v, ts: r.ts }; } catch { return null; }
  },
  wikiCachePut: (key, v) => q.wikiPut.run(key, JSON.stringify({ v }), Date.now()),
  imgCacheGet: (key) => q.imgGet.get(key),
  imgCachePut: (key, type, size) => q.imgPut.run(key, type, size, Date.now()),
  cacheStats() {
    const a = q.aiCount.get(), i = q.imgCount.get();
    return { ai: { entries: a.c, hits: a.h }, wiki: { entries: q.wikiCount.get().c }, img: { entries: i.c, bytes: i.b } };
  },
  cacheClear(what) {
    if (what === 'ai' || what === 'all') db.exec('DELETE FROM ai_cache');
    if (what === 'wiki' || what === 'all') db.exec('DELETE FROM wiki_cache');
  },

  close: () => db.close()
};
