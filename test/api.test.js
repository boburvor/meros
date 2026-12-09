'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'meros-test-'));
process.env.QUIET = '1';
process.env.GEMINI_API_KEY = 'TESTKEY';
process.env.DAILY_LIMIT = '3';
process.env.AUTH_PER_15MIN = '1000';

const test = require('node:test');
const assert = require('node:assert/strict');

/* ---- fake Google ---- */
const realFetch = global.fetch;
let mode = 'ok';
const calls = [];
global.fetch = async (url, opt) => {
  const u = String(url);
  if (!u.includes('generativelanguage.googleapis.com')) return realFetch(url, opt);
  calls.push({ url: u, key: opt.headers['x-goog-api-key'], body: JSON.parse(opt.body) });
  if (mode === 'keybad') return new Response(JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }), { status: 400 });
  if (mode === 'notfound') return new Response(JSON.stringify({ error: { message: 'models/x is not found' } }), { status: 404 });
  if (u.includes('streamGenerateContent')) {
    const enc = new TextEncoder();
    return new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode('data: {"candidates":[{"content":{"parts":[{"text":"Salom"}]}}]}\n\n')); c.close(); } }),
      { status: 200, headers: { 'content-type': 'text/event-stream' } });
  }
  if (/-tts/.test(u)) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/l16;rate=24000', data: Buffer.from([0, 1, 2, 3]).toString('base64') } }] } }] }), { status: 200 });
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }), { status: 200 });
};

/* ---- tiny client with a cookie jar ---- */
let base;
function client() {
  let cookie = '';
  return async (method, p, body, headers = {}) => {
    const r = await realFetch(base + p, {
      method, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    for (const c of r.headers.getSetCookie?.() || []) { const kv = c.split(';')[0]; cookie = kv === 'meros_session=' ? '' : kv; }
    const ct = r.headers.get('content-type') || '';
    const d = ct.includes('json') ? await r.json() : await r.text();
    return { status: r.status, d, headers: r.headers };
  };
}

const { start } = require('../server');
const db = require('../server/db');
let server;
const admin = client(), ali = client(), bob = client();
const body = (text) => ({ contents: [{ role: 'user', parts: [{ text }] }] });

test.before(async () => {
  server = start(0);
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); db.close(); });

test('first account becomes admin, later ones are normal users', async () => {
  let r = await admin('POST', '/api/auth/register', { name: 'Boss', email: 'Boss@Meros.uz', password: 'secret123' });
  assert.equal(r.status, 200); assert.equal(r.d.user.role, 'admin'); assert.equal(r.d.user.email, 'boss@meros.uz');
  r = await ali('POST', '/api/auth/register', { name: 'Ali', email: 'ali@x.uz', password: 'secret123' });
  assert.equal(r.d.user.role, 'user');
  r = await bob('POST', '/api/auth/register', { name: 'Bob', email: 'bob@x.uz', password: 'secret123' });
  assert.equal(r.d.user.role, 'user');
  assert.equal((await ali('GET', '/api/auth/me')).d.user.name, 'Ali');
});

test('validation and credential errors', async () => {
  const c = client();
  assert.equal((await c('POST', '/api/auth/register', { name: 'X', email: 'ali@x.uz', password: 'secret123' })).d.error, 'email_taken');
  assert.equal((await c('POST', '/api/auth/register', { name: 'X', email: 'nope', password: 'secret123' })).d.error, 'invalid_email');
  assert.equal((await c('POST', '/api/auth/register', { name: 'X', email: 'new@x.uz', password: '123' })).d.error, 'weak_password');
  assert.equal((await c('POST', '/api/auth/register', { name: ' ', email: 'new@x.uz', password: 'secret123' })).d.error, 'name_required');
  const r = await c('POST', '/api/auth/login', { email: 'ali@x.uz', password: 'wrong!!' });
  assert.equal(r.status, 401); assert.equal(r.d.error, 'invalid_credentials');
  assert.equal((await c('GET', '/api/auth/me')).status, 401);
});

test('admin API is closed to normal users and anonymous visitors', async () => {
  assert.equal((await ali('GET', '/api/admin/overview')).status, 403);
  assert.equal((await ali('GET', '/api/admin/users')).status, 403);
  assert.equal((await client()('GET', '/api/admin/overview')).status, 401);
  assert.equal((await admin('GET', '/api/admin/overview')).status, 200);
});

test('passport is stored per user and sanitised', async () => {
  await ali('PUT', '/api/passport', { stamps: [{ id: 'registan', name: 'Registon', city: 'Samarkand', date: '2026-11-21' }, { name: 'no id' }], xp: 99999999 });
  const r = await ali('GET', '/api/passport');
  assert.equal(r.d.passport.stamps.length, 1); assert.equal(r.d.passport.xp, 1e6);
  assert.equal((await bob('GET', '/api/passport')).d.passport.stamps.length, 0);
});

test('Gemini proxy: auth, validation, server-side key, usage kinds', async () => {
  assert.equal((await client()('POST', '/api/gemini/gemini-flash-latest/generateContent', body('hi'))).status, 401);
  assert.equal((await ali('POST', '/api/gemini/evil..model/generateContent', body('hi'))).status, 400);
  assert.equal((await ali('POST', '/api/gemini/gemini-flash-latest/generateContent', { contents: [] })).status, 400);

  calls.length = 0;
  let r = await ali('POST', '/api/gemini/gemini-flash-latest/generateContent', { ...body('hi'), tools: [{ googleSearch: {} }], evil: true });
  assert.equal(r.status, 200);
  assert.equal(calls[0].key, 'TESTKEY', 'server key is injected');
  assert.equal(calls[0].body.tools, undefined, 'unknown fields are not forwarded');

  r = await ali('POST', '/api/gemini/gemini-3.8-flash-tts/generateContent', { ...body('Salom'), generationConfig: { responseModalities: ['AUDIO'] } });
  assert.equal(r.d.candidates[0].content.parts[0].inlineData.mimeType, 'audio/l16;rate=24000');
  r = await ali('POST', '/api/gemini/gemini-flash-latest/generateContent', { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } }, { text: 'what is this' }] }] });
  assert.equal(r.status, 200);

  const ov = (await admin('GET', '/api/admin/overview')).d;
  assert.equal(ov.today.text, 1); assert.equal(ov.today.voice, 1); assert.equal(ov.today.scan, 1);
});

test('daily limit stops normal users, admins are exempt', async () => {
  let r = await ali('POST', '/api/gemini/gemini-flash-latest/generateContent', body('4th'));
  assert.equal(r.status, 429); assert.match(r.d.error.message, /Daily limit/);
  for (let i = 0; i < 5; i++) assert.equal((await admin('POST', '/api/gemini/gemini-flash-latest/generateContent', body('x'))).status, 200);
});

test('streaming passes SSE through', async () => {
  const r = await bob('POST', '/api/gemini/gemini-flash-latest/streamGenerateContent', body('hi'));
  assert.equal(r.status, 200); assert.match(r.d, /Salom/);
  assert.equal((await admin('GET', '/api/admin/overview')).d.today.chat >= 1, true);
});

test('upstream problems: bad server key -> 502 (not counted), 404 passes through', async () => {
  const before = (await admin('GET', '/api/admin/overview')).d.today.total;
  mode = 'keybad';
  let r = await bob('POST', '/api/gemini/gemini-flash-latest/generateContent', body('hi'));
  assert.equal(r.status, 502); assert.match(r.d.error.message, /key is invalid/);
  mode = 'notfound';
  r = await bob('POST', '/api/gemini/gemini-nope/generateContent', body('hi'));
  assert.equal(r.status, 404);
  mode = 'ok';
  assert.equal((await admin('GET', '/api/admin/overview')).d.today.total, before);
});

test('blocking a user signs them out and prevents login', async () => {
  const id = (await admin('GET', '/api/admin/users?q=bob')).d.users[0].id;
  assert.equal((await admin('PATCH', `/api/admin/users/${id}`, { blocked: true })).status, 200);
  assert.equal((await bob('GET', '/api/auth/me')).status, 401, 'old session is dead immediately');
  assert.equal((await client()('POST', '/api/auth/login', { email: 'bob@x.uz', password: 'secret123' })).d.error, 'blocked');
  await admin('PATCH', `/api/admin/users/${id}`, { blocked: false });
  assert.equal((await bob('GET', '/api/auth/me')).status, 401, 'old session stays dead after unblock');
  assert.equal((await bob('POST', '/api/auth/login', { email: 'bob@x.uz', password: 'secret123' })).status, 200);
});

test('admins cannot lock themselves out', async () => {
  const me = (await admin('GET', '/api/auth/me')).d.user.id;
  assert.equal((await admin('PATCH', `/api/admin/users/${me}`, { blocked: true })).d.error, 'cannot_self');
  assert.equal((await admin('PATCH', `/api/admin/users/${me}`, { role: 'user' })).d.error, 'cannot_self');
  assert.equal((await admin('DELETE', `/api/admin/users/${me}`)).d.error, 'cannot_self');
});

test('admin can promote, reset password and delete', async () => {
  const id = (await admin('GET', '/api/admin/users?q=ali@')).d.users[0].id;
  assert.equal((await admin('PATCH', `/api/admin/users/${id}`, { role: 'admin' })).status, 200);
  assert.equal((await ali('GET', '/api/admin/overview')).status, 200, 'promoted user is admin now');
  await admin('PATCH', `/api/admin/users/${id}`, { role: 'user' });

  assert.equal((await admin('POST', `/api/admin/users/${id}/reset-password`, { password: '123' })).d.error, 'weak_password');
  assert.equal((await admin('POST', `/api/admin/users/${id}/reset-password`, { password: 'newpass123' })).status, 200);
  assert.equal((await ali('GET', '/api/auth/me')).status, 401, 'reset kills old sessions');
  assert.equal((await ali('POST', '/api/auth/login', { email: 'ali@x.uz', password: 'newpass123' })).status, 200);

  const tmp = (await client()('POST', '/api/auth/register', { name: 'Tmp', email: 'tmp@x.uz', password: 'secret123' })).d.user.id;
  assert.equal((await admin('DELETE', `/api/admin/users/${tmp}`)).status, 200);
  assert.equal((await admin('GET', '/api/admin/users?q=tmp@')).d.users.length, 0);
  assert.equal((await admin('DELETE', `/api/admin/users/${tmp}`)).status, 404);
});

test('users can change their own password', async () => {
  assert.equal((await ali('POST', '/api/auth/password', { current: 'bad', password: 'another123' })).d.error, 'wrong_password');
  assert.equal((await ali('POST', '/api/auth/password', { current: 'newpass123', password: 'another123' })).status, 200);
  assert.equal((await ali('GET', '/api/auth/me')).status, 200, 'current device stays signed in');
  assert.equal((await client()('POST', '/api/auth/login', { email: 'ali@x.uz', password: 'newpass123' })).status, 401);
  assert.equal((await client()('POST', '/api/auth/login', { email: 'ali@x.uz', password: 'another123' })).status, 200);
});

test('admin overview, user list and Gemini self-test', async () => {
  const ov = (await admin('GET', '/api/admin/overview')).d;
  assert.equal(ov.users.total, 3); assert.equal(ov.users.admins, 1); assert.equal(ov.week.length, 7);
  assert.equal(ov.server.geminiKey, '••••TKEY'); assert.equal(ov.server.dailyLimit, 3);
  const list = (await admin('GET', '/api/admin/users')).d.users;
  assert.equal(list.length, 3); assert.ok(list.every((u) => !('pw' in u)), 'password hashes are never exposed');
  assert.equal(list.find((u) => u.email === 'ali@x.uz').stamps, 1);
  let r = (await admin('POST', '/api/admin/test', { kind: 'text' })).d; assert.equal(r.ok, true); assert.equal(r.model, 'gemini-3.5-flash-lite');
  r = (await admin('POST', '/api/admin/test', { kind: 'voice' })).d; assert.equal(r.ok, true); assert.equal(r.model, 'gemini-3.8-flash-tts');
  mode = 'keybad';
  r = (await admin('POST', '/api/admin/test', { kind: 'text' })).d; assert.equal(r.ok, false); assert.match(r.error, /API key/);
  mode = 'ok';
});

test('security: CSP, cross-origin writes blocked, static files, JSON 404', async () => {
  const c = client();
  const page = await c('GET', '/');
  assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(page.headers.get('x-powered-by'), null);
  const r = await c('POST', '/api/auth/login', { email: 'a@b.uz', password: 'x' }, { Origin: 'https://evil.example' });
  assert.equal(r.status, 403); assert.equal(r.d.error, 'bad_origin');
  assert.equal((await c('GET', '/api/nope')).status, 404);
  assert.equal((await c('GET', '/healthz')).d.ok, true);
});
