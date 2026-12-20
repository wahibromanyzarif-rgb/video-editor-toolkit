-- VIDEO EDITOR ULTIMATE TOOLKIT - database schema (SQLite)
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- The five editor specialties
CREATE TABLE IF NOT EXISTS sections (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  short_name  TEXT,
  tagline     TEXT,
  description TEXT,
  icon        TEXT,
  sort        INTEGER NOT NULL DEFAULT 0
);

-- Categories: kind='section' belongs to one specialty, kind='library' is the central asset library taxonomy
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL,
  name        TEXT NOT NULL,
  section_id  INTEGER REFERENCES sections(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'section',
  description TEXT,
  sort        INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique ON categories(COALESCE(section_id, 0), slug);

CREATE TABLE IF NOT EXISTS software (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resources (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  slug              TEXT UNIQUE NOT NULL,
  title             TEXT NOT NULL,
  summary           TEXT,
  description       TEXT,
  section_id        INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  category_id       INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  kind              TEXT NOT NULL DEFAULT 'file',
  price             TEXT NOT NULL DEFAULT 'free',
  price_note        TEXT,
  official_url      TEXT,
  download_url      TEXT,
  source_url        TEXT,
  file_format       TEXT,
  file_size         TEXT,
  license_note      TEXT,
  preview_image_url TEXT,
  tags              TEXT,
  status            TEXT NOT NULL DEFAULT 'published',
  featured          INTEGER NOT NULL DEFAULT 0,
  download_count    INTEGER NOT NULL DEFAULT 0,
  premium           INTEGER NOT NULL DEFAULT 0,
  premium_price     TEXT,
  premium_currency  TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_resources_section  ON resources(section_id);
CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category_id);
CREATE INDEX IF NOT EXISTS idx_resources_price    ON resources(price);
CREATE INDEX IF NOT EXISTS idx_resources_status   ON resources(status);

CREATE TABLE IF NOT EXISTS resource_software (
  resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  software_id INTEGER NOT NULL REFERENCES software(id) ON DELETE CASCADE,
  PRIMARY KEY (resource_id, software_id)
);

-- Every download destination attached to a resource: Drive, Dropbox, direct link or a file uploaded to this server
CREATE TABLE IF NOT EXISTS resource_files (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  resource_id  INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  label        TEXT,
  provider     TEXT NOT NULL DEFAULT 'direct',
  url          TEXT NOT NULL,
  format       TEXT,
  size         TEXT,
  checked_at   TEXT,
  check_status TEXT,
  check_code   INTEGER,
  sort         INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_files_resource ON resource_files(resource_id);

CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT,
  email      TEXT,
  subject    TEXT,
  body       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

-- Full text search over published resources
CREATE VIRTUAL TABLE IF NOT EXISTS resources_fts USING fts5(
  title, summary, description, tags,
  content='resources', content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS resources_ai AFTER INSERT ON resources BEGIN
  INSERT INTO resources_fts(rowid, title, summary, description, tags)
  VALUES (new.id, new.title, new.summary, new.description, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS resources_ad AFTER DELETE ON resources BEGIN
  INSERT INTO resources_fts(resources_fts, rowid, title, summary, description, tags)
  VALUES ('delete', old.id, old.title, old.summary, old.description, old.tags);
END;

CREATE TRIGGER IF NOT EXISTS resources_au AFTER UPDATE ON resources BEGIN
  INSERT INTO resources_fts(resources_fts, rowid, title, summary, description, tags)
  VALUES ('delete', old.id, old.title, old.summary, old.description, old.tags);
  INSERT INTO resources_fts(rowid, title, summary, description, tags)
  VALUES (new.id, new.title, new.summary, new.description, new.tags);
END;

-- ---------------------------------------------------------------- payments (EasyKash)

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  reference        TEXT UNIQUE NOT NULL,
  kind             TEXT NOT NULL DEFAULT 'resource',
  resource_id      INTEGER REFERENCES resources(id) ON DELETE SET NULL,
  buyer_name       TEXT,
  buyer_email      TEXT,
  buyer_mobile     TEXT,
  amount           TEXT NOT NULL,
  currency         TEXT NOT NULL DEFAULT 'EGP',
  status           TEXT NOT NULL DEFAULT 'pending',
  provider         TEXT NOT NULL DEFAULT 'easykash',
  product_code     TEXT,
  easykash_ref     TEXT,
  payment_method   TEXT,
  voucher          TEXT,
  callback_payload TEXT,
  created_at       TEXT NOT NULL,
  paid_at          TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(buyer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS entitlements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'resource',
  resource_id INTEGER REFERENCES resources(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  expires_at  TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entitlements_email ON entitlements(email);
