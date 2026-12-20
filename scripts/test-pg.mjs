// Runs the whole suite against a real PostgreSQL server.
//
// It starts a throwaway Postgres (binaries shipped by the `embedded-postgres`
// package, installed outside this project), creates an empty database, then runs
// the HTTP suite and the browser suite with DATABASE_URL pointed at it.
//
//   npm run test:pg
//
// Nothing here is needed to run the app - it exists so the Postgres path is
// tested against a real server instead of being assumed to work.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = Number(process.env.TEST_PG_PORT || 55433);
const DB_NAME = `vet_test_${Date.now()}`;
const DATA_DIR = path.join(os.tmpdir(), `vet-pg-${Date.now()}`);

let EmbeddedPostgres;
try {
  const mod = createRequire('/tmp/pgenv/package.json')('embedded-postgres');
  EmbeddedPostgres = mod.default || mod;
} catch (err) {
  console.error('embedded-postgres is not installed. Run: (cd /tmp/pgenv && npm i embedded-postgres)');
  process.exit(2);
}

function run(script, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', script], {
      cwd: ROOT,
      env: { ...process.env, ...env },
      stdio: 'inherit'
    });
    child.on('exit', (code) => resolve(code));
  });
}

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: 'vet',
  password: 'vet',
  port: PORT,
  persistent: false
});

console.log(`Starting a temporary PostgreSQL on port ${PORT} …`);
await pg.initialise();
await pg.start();
await pg.createDatabase(DB_NAME);

const url = `postgres://vet:vet@127.0.0.1:${PORT}/${DB_NAME}`;
console.log(`Database ready: ${DB_NAME}\n`);

let code = 0;
try {
  const http = await run('scripts/test.mjs', { DATABASE_URL: url });
  if (http !== 0) code = http;
  const ui = await run('scripts/ui-test.mjs', { DATABASE_URL: url });
  if (ui !== 0) code = ui;
  const pay = await run('scripts/test-payments.mjs', { DATABASE_URL: url });
  if (pay !== 0) code = pay;
} finally {
  await pg.stop();
  try { fs.rmSync(DATA_DIR, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log(code === 0 ? '\nPostgres suite: all green.' : '\nPostgres suite: failures above.');
process.exit(code);
