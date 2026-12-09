'use strict';
const config = require('./config');

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const METHODS = ['generateContent', 'streamGenerateContent'];
const TEXT_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-2.5-flash'];
const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];

const validModel = (m) => /^gemini-[a-z0-9._-]{1,60}$/i.test(m);

function call(model, method, body, signal) {
  const url = `${BASE}${model}:${method}${method === 'streamGenerateContent' ? '?alt=sse' : ''}`;
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiKey },
    body: JSON.stringify(body),
    signal
  });
}

// What kind of feature is this call? (for usage statistics)
function classify(method, body) {
  const gc = body.generationConfig || {};
  if ((gc.responseModalities || []).some((m) => /audio/i.test(m))) return 'voice';
  if (method === 'streamGenerateContent') return 'chat';
  if ((body.contents || []).some((c) => (c.parts || []).some((p) => p.inlineData || p.inline_data))) return 'scan';
  return 'text';
}

async function readError(up) {
  const text = await up.text().catch(() => '');
  let msg = '';
  try { msg = JSON.parse(text).error?.message || ''; } catch { /* not json */ }
  return { text, msg };
}
const isKeyError = (status, msg) => status === 401 || status === 403 || (status === 400 && /api key/i.test(msg));

module.exports = { METHODS, TEXT_MODELS, TTS_MODELS, validModel, call, classify, readError, isKeyError };
