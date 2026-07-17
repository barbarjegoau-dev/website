// ============================================================
// NexusShop — Main Server
// Node.js + Express + SQLite (fully self-contained)
// ============================================================
const express = require('express');
const session = require('express-session');
const SqliteStore = require('better-sqlite3-session-store')(session);
const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');
const { db, getAllSettings } = require('./db');

const sessionDb = new Database(path.join(__dirname, 'data', 'sessions.db'));

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'change-this-secret-in-production-' + 'nexusshop';

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  store: new SqliteStore({ client: sessionDb, expired: { clear: true, intervalMs: 15 * 60 * 1000 } }),
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 14, httpOnly: true, sameSite: 'lax' }
}));

// ---------- Analytics middleware (page views) ----------
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.includes('.')) {
    try {
      const ipHash = crypto.createHash('sha256').update((req.ip || '') + 'nexus-salt').digest('hex').slice(0, 16);
      db.prepare('INSERT INTO page_views (path, user_id, ip_hash) VALUES (?, ?, ?)')
        .run(req.path, req.session.userId || null, ipHash);
    } catch (e) { /* non-fatal */ }
  }
  next();
});

// ---------- Auth helpers exposed to routes ----------
app.use((req, res, next) => {
  req.currentUser = null;
  if (req.session.userId) {
    req.currentUser = db.prepare('SELECT id, username, email, avatar, bio, role, banned, created_at FROM users WHERE id = ?')
      .get(req.session.userId) || null;
    if (req.currentUser && req.currentUser.banned) {
      req.session.destroy(() => {});
      req.currentUser = null;
    }
  }
  next();
});

// ---------- API routes ----------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/shop', require('./routes/shop'));
app.use('/api/forum', require('./routes/forum'));
app.use('/api/user', require('./routes/user'));
app.use('/api/admin', require('./routes/admin'));

// Public site config (settings + current user) for the frontend
app.get('/api/config', (req, res) => {
  const s = getAllSettings();
  const announcements = db.prepare('SELECT id, message, type FROM announcements WHERE active = 1 ORDER BY id DESC LIMIT 3').all();
  res.json({
    settings: {
      site_name: s.site_name,
      site_tagline: s.site_tagline,
      currency_symbol: s.currency_symbol,
      accent_color: s.accent_color,
      discord_link: s.discord_link,
      maintenance_mode: s.maintenance_mode,
      allow_registration: s.allow_registration
    },
    announcements,
    user: req.currentUser
  });
});

// ---------- SPA fallback: serve index.html for page routes ----------
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---------- Error handler ----------
app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Server error. Please try again.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  ✦ NexusShop running at http://localhost:${PORT}`);
  console.log('  ✦ Default admin: admin / admin123 (change immediately!)\n');
});
