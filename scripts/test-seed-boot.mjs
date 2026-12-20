// Checks the first-boot behaviour a serverless host depends on:
// a brand-new empty database gets filled with the curated content exactly once.
// Run with: npm run test:seed-boot

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const tmpDb = path.join(os.tmpdir(), `vet-boot-${Date.now()}.db`);
process.env.DB_PATH = tmpDb;
delete process.env.DATABASE_URL;
delete process.env.AUTO_SEED;
// A serverless host has nowhere to write a generated password, so the deploy guide
// tells you to set ADMIN_PASSWORD. That is the path tested here.
process.env.ADMIN_PASSWORD = 'boot-test-password-1';

const { prepare } = require('../src/server.js');
const db = require('../src/db.js');
const content = require('../src/content.js');

// What a fresh boot should produce: every dataset entry, minus anything that shares a
// URL or a title with an earlier dataset (the loader keeps one copy).
const seenUrls = new Set();
const seenTitles = new Set();
let expected = 0;
for (const section of content.sectionsWithContent()) {
  for (const entry of content.dataset(section)) {
    const title = String(entry.title).toLowerCase();
    if (seenUrls.has(entry.download_url) || seenTitles.has(title)) continue;
    seenUrls.add(entry.download_url);
    seenTitles.add(title);
    expected++;
  }
}
const auth = require('../src/auth.js');

let pass = 0;
let fail = 0;
function check(name, condition, detail = '') {
  if (condition) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
}

async function main() {
  console.log('\nFirst boot on an empty database');
  await prepare();
  const first = (await db.get('SELECT COUNT(*) AS c FROM resources')).c;
  const titles = (await db.all("SELECT title FROM resources WHERE status = 'published'")).map((r) => r.title);
  check('the empty library was filled on boot', Number(first) > 0, `count ${first}`);
  check(`all ${expected} curated resources are there`, Number(first) === expected, `count ${first}`);
  check('no duplicate titles', new Set(titles).size === titles.length);
  const withPreviews = (await db.get("SELECT COUNT(*) AS c FROM resources WHERE preview_image_url <> ''")).c;
  check('no previews are invented on boot', Number(withPreviews) === 0, `${withPreviews} with a preview`);
  const stored = await db.setting('admin_password_hash', '');
  check('the admin password comes from ADMIN_PASSWORD', auth.verifyPassword('boot-test-password-1', stored));
  check('no password file is written on a read-only filesystem', process.env.VERCEL === '1' ? !fs.existsSync(path.join(process.cwd(), 'data', 'admin-credentials.txt')) : true);

  console.log('\nA second boot does not duplicate anything');
  await db.close();
  await prepare();
  const second = (await db.get('SELECT COUNT(*) AS c FROM resources')).c;
  check(`still ${expected} after a second boot`, Number(second) === expected, `count ${second}`);
  const links = (await db.get('SELECT COUNT(*) AS c FROM resource_files')).c;
  check('each resource still has one link', Number(links) === expected, `count ${links}`);

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  await db.close();
  fs.rmSync(tmpDb, { force: true });
  process.exit(fail ? 1 : 0);
}

main().catch((err) => { console.error('crashed:', err); process.exit(2); });
