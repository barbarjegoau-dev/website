// ============================================================
// NexusShop — Database (SQLite via better-sqlite3)
// Self-contained: no external DB server needed.
// ============================================================
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'nexusshop.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  avatar TEXT DEFAULT NULL,
  bio TEXT DEFAULT '',
  role TEXT DEFAULT 'user',          -- 'user' | 'admin'
  banned INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  icon TEXT DEFAULT '📦',
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT DEFAULT '',
  price REAL NOT NULL DEFAULT 0,
  compare_price REAL DEFAULT NULL,   -- original price for "sale" display
  image TEXT DEFAULT NULL,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  product_type TEXT DEFAULT 'key',   -- 'key' | 'account' | 'other'
  active INTEGER DEFAULT 1,
  featured INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  color TEXT DEFAULT '#8b5cf6',       -- hex color of the cute tag
  emoji TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS product_tags (
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, tag_id)
);

-- Individual sellable stock units (a key, an account combo, etc.)
CREATE TABLE IF NOT EXISTS stock_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  content TEXT NOT NULL,              -- the key / account credentials delivered to buyer
  sold INTEGER DEFAULT 0,
  order_id INTEGER DEFAULT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT,
  quantity INTEGER DEFAULT 1,
  total REAL DEFAULT 0,
  status TEXT DEFAULT 'completed',    -- 'pending' | 'completed' | 'refunded'
  delivered_content TEXT DEFAULT '',  -- what was delivered
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS forum_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pinned INTEGER DEFAULT 0,
  locked INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS forum_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(product_id, user_id)
);

CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  discount_percent INTEGER NOT NULL DEFAULT 10,
  max_uses INTEGER DEFAULT 0,          -- 0 = unlimited
  uses INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS page_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT,
  user_id INTEGER DEFAULT NULL,
  ip_hash TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',           -- 'info' | 'success' | 'warning'
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

// ---------- Default settings ----------
const defaultSettings = {
  site_name: 'NexusShop',
  site_tagline: 'Premium Keys, Accounts & Digital Goods',
  currency_symbol: '$',
  accent_color: '#8b5cf6',
  discord_link: '',
  maintenance_mode: '0',
  allow_registration: '1'
};
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(defaultSettings)) insertSetting.run(k, v);

// ---------- Seed default admin ----------
const adminExists = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get();
if (adminExists.c === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare(`INSERT INTO users (username, email, password_hash, role, bio)
              VALUES ('admin', 'admin@nexusshop.local', ?, 'admin', 'Store owner')`).run(hash);
  console.log('[db] Default admin created -> username: admin | password: admin123 (CHANGE THIS!)');
}

// ---------- Seed demo data (only on first run) ----------
const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get();
if (catCount.c === 0) {
  const cats = [
    ['Game Keys', '🎮', 1],
    ['Accounts', '👤', 2],
    ['Software', '💻', 3],
    ['Subscriptions', '⭐', 4]
  ];
  const insCat = db.prepare('INSERT INTO categories (name, icon, sort_order) VALUES (?, ?, ?)');
  cats.forEach(c => insCat.run(...c));

  const tagsSeed = [
    ['Hot', '#ef4444', '🔥'],
    ['New', '#22c55e', '✨'],
    ['Best Seller', '#f59e0b', '🏆'],
    ['Limited', '#8b5cf6', '⏳'],
    ['Sale', '#ec4899', '💸']
  ];
  const insTag = db.prepare('INSERT INTO tags (name, color, emoji) VALUES (?, ?, ?)');
  tagsSeed.forEach(t => insTag.run(...t));

  const products = [
    ['Steam Random Key — Premium', 'steam-random-key-premium', 'A premium random Steam key. Every key is guaranteed to activate a game worth $9.99 or more. Delivered instantly after purchase.', 4.99, 9.99, 1, 'key', 1, 1],
    ['Netflix Premium Account — 1 Month', 'netflix-premium-1-month', 'Private Netflix Premium account with 4K UHD streaming. Full warranty for the duration of the plan. Credentials delivered instantly.', 7.49, 12.99, 2, 'account', 1, 1],
    ['Windows 11 Pro License Key', 'windows-11-pro-key', 'Genuine Windows 11 Pro retail license key. Lifetime activation, works with online activation. Instant email delivery.', 14.99, 199.99, 3, 'key', 1, 1],
    ['Spotify Premium — 3 Months', 'spotify-premium-3-months', 'Spotify Premium upgrade on your own account or a fresh premium account. Ad-free music, offline downloads.', 9.99, 29.97, 4, 'account', 1, 0],
    ['Discord Nitro — 1 Month Gift', 'discord-nitro-1-month', 'Discord Nitro gift link, redeemable on any account. HD streaming, bigger uploads, custom emojis everywhere.', 6.99, 9.99, 4, 'key', 1, 0],
    ['Minecraft Java + Bedrock Account', 'minecraft-java-bedrock', 'Full-access Minecraft account (Java + Bedrock). Change email and password after purchase — completely yours.', 12.99, 29.99, 2, 'account', 1, 1]
  ];
  const insProd = db.prepare(`INSERT INTO products (name, slug, description, price, compare_price, category_id, product_type, active, featured)
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insPT = db.prepare('INSERT INTO product_tags (product_id, tag_id) VALUES (?, ?)');
  const insStock = db.prepare('INSERT INTO stock_items (product_id, content) VALUES (?, ?)');

  products.forEach((p, i) => {
    const info = insProd.run(...p);
    const pid = info.lastInsertRowid;
    // assign some cute tags
    if (i === 0) { insPT.run(pid, 1); insPT.run(pid, 3); }
    if (i === 1) { insPT.run(pid, 2); insPT.run(pid, 5); }
    if (i === 2) { insPT.run(pid, 3); }
    if (i === 3) { insPT.run(pid, 5); }
    if (i === 4) { insPT.run(pid, 2); }
    if (i === 5) { insPT.run(pid, 1); insPT.run(pid, 4); }
    // demo stock
    for (let s = 1; s <= 5; s++) {
      insStock.run(pid, `DEMO-${String(pid).padStart(2, '0')}${String(s).padStart(2, '0')}-XXXX-YYYY-ZZZZ`);
    }
  });

  db.prepare(`INSERT INTO announcements (message, type) VALUES (?, ?)`)
    .run('🎉 Welcome to NexusShop! Use coupon WELCOME10 for 10% off your first order.', 'success');
  db.prepare(`INSERT INTO coupons (code, discount_percent, max_uses) VALUES (?, ?, ?)`)
    .run('WELCOME10', 10, 0);

  console.log('[db] Demo data seeded.');
}

// ---------- Helpers ----------
function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}
function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  rows.forEach(r => { out[r.key] = r.value; });
  return out;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}

module.exports = { db, getSetting, getAllSettings, setSetting };
