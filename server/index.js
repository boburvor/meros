'use strict';
// Prefer IPv4: on networks with broken IPv6 Node's fetch hangs while browsers (happy eyeballs) work fine.
require('dns').setDefaultResultOrder('ipv4first');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const config = require('./config');
const db = require('./db');
const { sameOrigin } = require('./security');
const wiki = require('./wiki');

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ['https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org'],
      'media-src': ["'self'", 'blob:', 'data:'],
      'connect-src': ["'self'", 'https://en.wikipedia.org', 'https://commons.wikimedia.org'],     // browser-side fallback when this server cannot reach Wikipedia
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"]
    }
  },
  // OpenStreetMap tiles require a Referer; 'no-referrer' (helmet's default) would get them blocked.
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false
}));

// gzip/brotli-free compression for HTML/CSS/JS/JSON; never touch SSE streams or the image proxy.
app.use(compression({ filter: (req, res) => (req.path.startsWith('/api/gemini') || req.path.startsWith('/api/img') ? false : compression.filter(req, res)) }));

if (!config.quiet) {
  app.use((req, res, next) => {
    const t0 = Date.now();
    res.on('finish', () => { if (req.path.startsWith('/api')) console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - t0}ms`); });
    next();
  });
}

app.use(express.json({ limit: '8mb' }));
app.use(cookieParser());
app.use('/api', sameOrigin);

app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/passport', require('./routes/passport'));
app.use('/api/public', require('./routes/public'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/media'));
app.use('/api', require('./routes/ai'));
app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

// robots.txt / sitemap.xml are built from the request host, so they are right on any domain.
const origin = (req) => `${req.protocol}://${req.get('host')}`;
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /app\n\nSitemap: ${origin(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  ['/', '/about', '/contact'].map((p) => `  <url><loc>${origin(req)}${p}</loc></url>`).join('\n') + `\n</urlset>\n`));

app.use('/vendor', express.static(path.join(__dirname, '..', 'public', 'vendor'), { maxAge: '30d', immutable: true }));
app.use(express.static(path.join(__dirname, '..', 'public'), {
  extensions: ['html'],
  maxAge: '1h',
  setHeaders: (res, file) => { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); }
}));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed' || err.status === 400) return res.status(400).json({ error: 'bad_request' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

function start(port = config.port) {
  if (!config.geminiKey) console.warn('⚠️  GEMINI_API_KEY is not set (.env) — AI features will not work.');
  const server = app.listen(port, () => {
    if (!config.quiet) console.log(`Meros-AI → http://localhost:${server.address().port}  (registration: ${config.allowRegister ? 'open' : 'closed'}, daily limit: ${config.dailyLimit})`);
  });
  if (!config.quiet) {
    // Say clearly at startup whether photos can be fetched from this machine.
    wiki.ping().then((r) => console.log(r.ok
      ? `📷 Wikipedia/Wikimedia reachable from the server (${r.ms} ms) — photos are cached on the server.`
      : `⚠️  ${r.error}`));
  }
  const stop = () => server.close(() => { db.close(); process.exit(0); });
  if (require.main === module) { process.on('SIGTERM', stop); process.on('SIGINT', stop); }
  return server;
}

if (require.main === module) start();
module.exports = { app, start };
