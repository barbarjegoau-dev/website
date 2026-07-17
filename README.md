# NexusShop

A premium, full-featured digital storefront designed for selling products, accounts, and keys. Built with a modern Node.js + Express backend, self-contained SQLite database, and a beautiful dark-glass UI with a custom cursor glow.

## Features
- **Storefront**: Product listings with tags, stock badges, and reviews.
- **Stock Management**: Add line-by-line stock (keys, accounts). Items are delivered instantly upon purchase.
- **Admin Panel**: Full dashboard with revenue charts, product/stock management, tags, categories, user management, and coupons.
- **Community Forum**: Built-in discussion board where users can post, reply, and interact.
- **User Profiles**: Avatars, bios, and public profile pages.
- **Zero Config DB**: Uses a local SQLite database (`data/nexusshop.db`) — no external MySQL server needed.

---

## 🚀 How to deploy on Cybrancee

Cybrancee offers native Node.js hosting through their control panel. Deploying NexusShop is simple:

1. **Upload the files**
   - Log into your Cybrancee control panel.
   - Go to the **File Manager**.
   - Upload the `nexus-shop.zip` file provided.
   - Right-click the zip file and extract it into your web root directory (usually `public_html` or the main domain folder).

2. **Install Dependencies**
   - In the Cybrancee Node.js app settings page, locate the **Run NPM Install** button and click it.
   - This will install the required packages (Express, better-sqlite3, etc.) automatically.

3. **Start the App**
   - Ensure the startup file is set to `server.js`.
   - Click **Start App** (or Restart).
   - Your store is now live!

---

## 🛠️ First Login & Setup

When the server starts for the first time, it automatically creates the database and seeds it with demo data so you can see how it looks.

**Default Admin Account:**
- **Username:** `admin`
- **Password:** `admin123`

**⚠️ IMPORTANT:**
1. Log in immediately at `/login`.
2. Go to **Settings** (top right dropdown) and **Change Password**.
3. Go to the **Admin Panel** (top right dropdown).
4. Update the **Site Settings** (Site name, tagline, currency symbol).
5. Delete the demo products and start adding your own!

## Backups
Your entire database and uploaded images live in the `data/` and `public/uploads/` folders. To back up your store, simply download those two folders from your Cybrancee File Manager.
