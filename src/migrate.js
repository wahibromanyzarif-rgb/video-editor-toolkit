'use strict';

// Small, idempotent migrations for databases created by an earlier version.
//
// The schema files create everything from scratch, but `CREATE TABLE IF NOT EXISTS`
// does nothing to a table that already exists, so new columns have to be added to
// old databases by hand. Every step here checks first and does nothing if the
// column is already there, so it is safe to run on every boot.

async function columns(db, table, postgres) {
  const rows = postgres
    ? await db.all(
        "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?",
        table
      )
    : await db.all(`PRAGMA table_info(${table})`);
  return rows.map((r) => String(r.name || '').toLowerCase());
}

async function ensureColumn(db, table, column, definition, postgres) {
  const existing = await columns(db, table, postgres);
  if (!existing.length) return false; // table does not exist yet; the schema file will make it
  if (existing.includes(column.toLowerCase())) return false;
  await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  return true;
}

async function migrate(db, postgres) {
  const added = [];

  // 1 -> 2: selling premium resources on the site.
  for (const [column, definition] of [
    ['premium', 'INTEGER NOT NULL DEFAULT 0'],
    ['premium_price', 'TEXT'],
    ['premium_currency', 'TEXT']
  ]) {
    if (await ensureColumn(db, 'resources', column, definition, postgres)) added.push(`resources.${column}`);
  }

  return added;
}

module.exports = { migrate };
