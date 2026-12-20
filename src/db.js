'use strict';

// Data layer with two backends:
//   DATABASE_URL=postgres://…  → Postgres (production / Neon)
//   (unset)                    → SQLite file on disk (local, zero setup)
//
// Every function is async so both backends behave the same way to callers.

const fs = require('node:fs');
const path = require('node:path');
const { seedTaxonomy, TAXONOMY_VERSION } = require('./seed');
const { migrate } = require('./migrate');

const ROOT = path.join(__dirname, '..');
const isPostgresUrl = (url) => /^postgres(ql)?:\/\//i.test(String(url || ''));

let backend = null; // 'sqlite' | 'postgres'
let sqlite = null;
let pool = null;

// ---------------------------------------------------------------- SQLite

function initSqlite(file) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  return sqlite;
}

// ---------------------------------------------------------------- Postgres

function initPostgres(url) {
  let pg;
  try {
    pg = require('pg');
  } catch (err) {
    throw new Error(
      'DATABASE_URL is set but the Postgres driver is missing. Run `npm install` (it installs the pinned pg package), or unset DATABASE_URL to use the local SQLite file.'
    );
  }
  // Managed Postgres (Neon, Render) requires TLS. Set it here rather than through
  // sslmode in the URL: pg 8 warns about the libpq meaning of "require", and a
  // connection string pasted from a dashboard often carries it.
  const needsSsl = /sslmode=|neon\.tech|render\.com|amazonaws\.com|supabase\.co/i.test(url);
  let connectionString = url;
  if (/[?&]sslmode=/.test(url)) {
    connectionString = url.replace(/([?&])sslmode=[^&]*&?/g, '$1').replace(/[?&]$/, '');
  }
  pool = new pg.Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.PG_POOL_MAX || 5)
  });
  pool.on('error', (err) => console.error('[pg] idle client error', err.message));
  return pool;
}

// ---------------------------------------------------------------- helpers

// Our SQL is written with ? placeholders; Postgres wants $1, $2 …
function toPgPlaceholders(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function normaliseRow(row) {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

// ---------------------------------------------------------------- public API

async function init(databaseUrl = process.env.DATABASE_URL) {
  if (backend) return backend;
  const postgres = isPostgresUrl(databaseUrl);
  if (postgres) {
    backend = 'postgres';
    initPostgres(databaseUrl);
  } else {
    backend = 'sqlite';
    const file = databaseUrl || process.env.DB_PATH || path.join(ROOT, 'data', 'app.db');
    initSqlite(file);
  }
  const schemaFile = postgres ? 'schema.postgres.sql' : 'schema.sqlite.sql';
  const schema = fs.readFileSync(path.join(ROOT, 'db', schemaFile), 'utf8');
  // Two serverless instances can boot at the same moment; the lock keeps them from
  // running the schema and the taxonomy insert at the same time.
  await withLock('vet-schema', async () => {
    // A cold start on a serverless host pays for every round trip, so the DDL only
    // runs when this database is new or its schema is older than this build. Bump
    // SCHEMA_VERSION whenever db/schema.*.sql changes.
    let upToDate = false;
    let taxonomyUpToDate = false;
    try {
      const rows = await all("SELECT key, value FROM settings WHERE key IN ('schema_version','taxonomy_version')");
      const byKey = new Map(rows.map((r) => [r.key, r.value]));
      upToDate = byKey.get('schema_version') === SCHEMA_VERSION;
      taxonomyUpToDate = byKey.get('taxonomy_version') === TAXONOMY_VERSION;
    } catch {
      upToDate = false;
      taxonomyUpToDate = false;
    }
    if (!upToDate) {
      if (postgres) await pool.query(schema);
      else sqlite.exec(schema);
      await run(
        'INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        'schema_version', SCHEMA_VERSION
      );
    }
    // Columns added after the first release are applied to older databases here.
    const added = await migrate({ all, exec }, postgres);
    if (added.length) console.log('[db] added columns:', added.join(', '));
    await seedTaxonomy({ all, get, run, exec, insert }, { topUp: !taxonomyUpToDate });
    if (!taxonomyUpToDate) {
      await run(
        'INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
        'taxonomy_version', TAXONOMY_VERSION
      );
    }
  });
  return backend;
}

// Bump this when db/schema.postgres.sql or db/schema.sqlite.sql changes, so an
// existing database gets the new DDL on its next boot.
const SCHEMA_VERSION = '2';

// Serialise boot-time work across processes. Postgres only: SQLite lives in one
// process, so there is nothing to coordinate there.
async function withLock(name, fn) {
  if (backend !== 'postgres' || !pool) return fn();
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(hashtext($1))', [name]);
    try {
      return await fn();
    } finally {
      await client.query('SELECT pg_advisory_unlock(hashtext($1))', [name]);
    }
  } finally {
    client.release();
  }
}

function currentBackend() {
  return backend || 'sqlite';
}

async function all(sql, ...params) {
  if (backend === 'postgres') {
    const res = await pool.query(toPgPlaceholders(sql), params);
    return res.rows.map(normaliseRow);
  }
  return sqlite.prepare(sql).all(...params).map((r) => ({ ...r }));
}

async function get(sql, ...params) {
  const rows = await all(sql, ...params);
  return rows[0];
}

async function run(sql, ...params) {
  if (backend === 'postgres') {
    const res = await pool.query(toPgPlaceholders(sql), params);
    return { changes: res.rowCount || 0, lastInsertRowid: res.rows[0] ? Number(res.rows[0].id) : 0 };
  }
  const info = sqlite.prepare(sql).run(...params);
  return { changes: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid) };
}

// INSERT that always tells us the new row id on both backends.
async function insert(sql, ...params) {
  if (backend === 'postgres') {
    const text = /returning/i.test(sql) ? sql : `${sql} RETURNING id`;
    const res = await pool.query(toPgPlaceholders(text), params);
    return res.rows[0] ? Number(res.rows[0].id) : 0;
  }
  const info = sqlite.prepare(sql).run(...params);
  return Number(info.lastInsertRowid);
}

async function exec(sql) {
  if (backend === 'postgres') {
    await pool.query(sql);
    return;
  }
  sqlite.exec(sql);
}

async function close() {
  if (backend === 'postgres' && pool) await pool.end();
  if (sqlite) {
    try { sqlite.close(); } catch { /* ignore */ }
  }
  backend = null;
  sqlite = null;
  pool = null;
}

// ---------------------------------------------------------------- taxonomy

async function sections() {
  return all(`
    SELECT s.*, (SELECT COUNT(*) FROM resources r WHERE r.section_id = s.id AND r.status = 'published') AS resource_count,
           (SELECT COUNT(*) FROM categories c WHERE c.section_id = s.id) AS category_count
    FROM sections s ORDER BY s.sort`);
}

async function sectionBySlug(slug) {
  return get('SELECT * FROM sections WHERE slug = ?', slug);
}

async function categories({ sectionId = null, kind = null } = {}) {
  const where = [];
  const params = [];
  if (sectionId !== null) {
    where.push('c.section_id = ?');
    params.push(sectionId);
  }
  if (kind) {
    where.push('c.kind = ?');
    params.push(kind);
  }
  return all(
    `SELECT c.*, (SELECT COUNT(*) FROM resources r WHERE r.category_id = c.id AND r.status='published') AS resource_count
     FROM categories c ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.sort, c.name`,
    ...params
  );
}

async function categoryById(id) {
  return get('SELECT * FROM categories WHERE id = ?', id);
}

async function softwareList() {
  return all(`
    SELECT s.*, (SELECT COUNT(*) FROM resource_software rs JOIN resources r ON r.id = rs.resource_id
                 WHERE rs.software_id = s.id AND r.status='published') AS resource_count
    FROM software s ORDER BY s.sort, s.name`);
}

async function formats() {
  return all(
    `SELECT file_format AS format, COUNT(*) AS c FROM resources
     WHERE status='published' AND file_format IS NOT NULL AND file_format <> ''
     GROUP BY file_format ORDER BY c DESC, format`
  );
}

// ---------------------------------------------------------------- resources

const SORTS = {
  newest: 'r.created_at DESC, r.id DESC',
  oldest: 'r.created_at ASC, r.id ASC',
  az: 'r.title ASC',
  za: 'r.title DESC',
  downloads: 'r.download_count DESC, r.id DESC',
  featured: 'r.featured DESC, r.created_at DESC'
};

const SEARCH_EXPR =
  "coalesce(r.title,'') || ' ' || coalesce(r.summary,'') || ' ' || coalesce(r.description,'') || ' ' || coalesce(r.tags,'')";

function ftsQuery(q) {
  const tokens = String(q)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/["*()]/g, ''))
    .filter(Boolean);
  if (!tokens.length) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

async function listResources(opts = {}) {
  const {
    q = '',
    section = '',
    category = '',
    price = '',
    software = '',
    format = '',
    kind = '',
    status = 'published',
    sort = 'newest',
    page = 1,
    perPage = 12,
    featured = null
  } = opts;

  const where = [];
  const params = [];

  if (status && status !== 'all') {
    where.push('r.status = ?');
    params.push(status);
  }
  if (section) {
    where.push('s.slug = ?');
    params.push(section);
  }
  if (category) {
    where.push('c.slug = ?');
    params.push(category);
  }
  if (price && price !== 'all') {
    if (price === 'premium') {
      where.push("r.price = 'paid'");
    } else if (price === 'free') {
      where.push("r.price IN ('free','freemium')");
    } else {
      where.push('r.price = ?');
      params.push(price);
    }
  }
  if (format) {
    where.push('r.file_format = ?');
    params.push(format);
  }
  if (kind) {
    where.push('r.kind = ?');
    params.push(kind);
  }
  if (software) {
    where.push('EXISTS (SELECT 1 FROM resource_software rs JOIN software sw ON sw.id = rs.software_id WHERE rs.resource_id = r.id AND sw.slug = ?)');
    params.push(software);
  }
  if (featured !== null) {
    where.push('r.featured = ?');
    params.push(featured ? 1 : 0);
  }

  const term = String(q || '').trim();
  const match = ftsQuery(term);
  if (match) {
    if (backend === 'postgres') {
      where.push(`to_tsvector('simple', ${SEARCH_EXPR}) @@ plainto_tsquery('simple', ?)`);
      params.push(term);
    } else {
      where.push('r.id IN (SELECT rowid FROM resources_fts WHERE resources_fts MATCH ?)');
      params.push(match);
    }
  }

  const base = `FROM resources r
    LEFT JOIN sections s ON s.id = r.section_id
    LEFT JOIN categories c ON c.id = r.category_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;

  const limit = Math.max(1, Math.min(96, Number(perPage) || 12));
  const pg = Math.max(1, Number(page) || 1);
  const offset = (pg - 1) * limit;

  let total;
  try {
    total = (await get(`SELECT COUNT(*) AS c ${base}`, ...params)).c;
  } catch (err) {
    if (!match) throw err;
    // Fall back to a plain substring match if the text search rejects the query
    const likeWhere = where.slice(0, where.length - 1);
    const likeParams = params.slice(0, params.length - 1);
    likeWhere.push('(r.title LIKE ? OR r.summary LIKE ? OR r.description LIKE ? OR r.tags LIKE ?)');
    const like = `%${term}%`;
    likeParams.push(like, like, like, like);
    const likeBase = `FROM resources r
      LEFT JOIN sections s ON s.id = r.section_id
      LEFT JOIN categories c ON c.id = r.category_id
      WHERE ${likeWhere.join(' AND ')}`;
    total = (await get(`SELECT COUNT(*) AS c ${likeBase}`, ...likeParams)).c;
    const items = await all(
      `SELECT r.*, s.slug AS section_slug, s.name AS section_name, c.name AS category_name, c.slug AS category_slug
       ${likeBase} ORDER BY ${SORTS[sort] || SORTS.newest} LIMIT ? OFFSET ?`,
      ...likeParams,
      limit,
      offset
    );
    return { items: await hydrate(items), total, page: pg, perPage: limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  const items = await all(
    `SELECT r.*, s.slug AS section_slug, s.name AS section_name, c.name AS category_name, c.slug AS category_slug
     ${base} ORDER BY ${SORTS[sort] || SORTS.newest} LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );
  return {
    items: await hydrate(items),
    total,
    page: pg,
    perPage: limit,
    pages: Math.max(1, Math.ceil(total / limit))
  };
}

async function hydrate(items) {
  if (!items.length) return items;
  const ids = items.map((i) => i.id);
  const marks = ids.map(() => '?').join(',');
  const rows = await all(
    `SELECT rs.resource_id, sw.name, sw.slug FROM resource_software rs
     JOIN software sw ON sw.id = rs.software_id WHERE rs.resource_id IN (${marks}) ORDER BY sw.sort`,
    ...ids
  );
  const byId = new Map();
  for (const row of rows) {
    if (!byId.has(row.resource_id)) byId.set(row.resource_id, []);
    byId.get(row.resource_id).push({ name: row.name, slug: row.slug });
  }
  const files = await all(
    `SELECT resource_id, COUNT(*) AS c FROM resource_files WHERE resource_id IN (${marks}) GROUP BY resource_id`,
    ...ids
  );
  const fileCount = new Map(files.map((f) => [f.resource_id, f.c]));
  for (const item of items) {
    item.software = byId.get(item.id) || [];
    item.file_count = fileCount.get(item.id) || 0;
  }
  return items;
}

async function resourceBySlug(slug) {
  const row = await get(
    `SELECT r.*, s.slug AS section_slug, s.name AS section_name, c.name AS category_name, c.slug AS category_slug
     FROM resources r LEFT JOIN sections s ON s.id = r.section_id
     LEFT JOIN categories c ON c.id = r.category_id WHERE r.slug = ?`,
    slug
  );
  if (!row) return null;
  return (await hydrate([row]))[0];
}

async function resourceById(id) {
  const row = await get(
    `SELECT r.*, s.slug AS section_slug, s.name AS section_name, c.name AS category_name, c.slug AS category_slug
     FROM resources r LEFT JOIN sections s ON s.id = r.section_id
     LEFT JOIN categories c ON c.id = r.category_id WHERE r.id = ?`,
    id
  );
  if (!row) return null;
  return (await hydrate([row]))[0];
}

async function filesFor(resourceId) {
  return all('SELECT * FROM resource_files WHERE resource_id = ? ORDER BY sort, id', resourceId);
}

async function setSoftware(resourceId, softwareIds) {
  await run('DELETE FROM resource_software WHERE resource_id = ?', resourceId);
  for (const id of softwareIds) {
    const n = Number(id);
    if (Number.isFinite(n) && n > 0) {
      await run('INSERT INTO resource_software (resource_id, software_id) VALUES (?,?) ON CONFLICT DO NOTHING', resourceId, n);
    }
  }
}

async function stats() {
  const one = async (sql) => (await get(sql)).c;
  return {
    resources: await one('SELECT COUNT(*) AS c FROM resources'),
    published: await one("SELECT COUNT(*) AS c FROM resources WHERE status='published'"),
    drafts: await one("SELECT COUNT(*) AS c FROM resources WHERE status='draft'"),
    free: await one("SELECT COUNT(*) AS c FROM resources WHERE status='published' AND price IN ('free','freemium')"),
    paid: await one("SELECT COUNT(*) AS c FROM resources WHERE status='published' AND price='paid'"),
    categories: await one('SELECT COUNT(*) AS c FROM categories'),
    software: await one('SELECT COUNT(*) AS c FROM software'),
    files: await one('SELECT COUNT(*) AS c FROM resource_files'),
    broken: await one("SELECT COUNT(*) AS c FROM resource_files WHERE check_status = 'broken'"),
    messages: await one("SELECT COUNT(*) AS c FROM messages WHERE status='new'")
  };
}

async function setting(key, fallback = '') {
  const row = await get('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : fallback;
}

async function setSetting(key, value) {
  await run(
    'INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value == null ? '' : String(value)
  );
}

module.exports = {
  init,
  withLock,
  close,
  backend: currentBackend,
  all,
  get,
  run,
  insert,
  exec,
  sections,
  sectionBySlug,
  categories,
  categoryById,
  softwareList,
  formats,
  listResources,
  resourceBySlug,
  resourceById,
  filesFor,
  setSoftware,
  stats,
  setting,
  setSetting
};
