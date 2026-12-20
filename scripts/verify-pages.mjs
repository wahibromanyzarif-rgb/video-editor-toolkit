// Walks every public page and checks the numbers are real.
//
//   node scripts/verify-pages.mjs
//
// Fails if any page renders "undefined" / "NaN", or if the count a page shows
// does not match what the database actually holds.

import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const db = require(path.join(ROOT, 'src', 'db.js'));
const { createServer } = require(path.join(ROOT, 'src', 'server.js'));

const PORT = Number(process.env.VERIFY_PORT || 3910);
const BASE = `http://127.0.0.1:${PORT}`;

let pass = 0;
const failures = [];

function ok(name) {
  pass++;
}
function bad(name, detail) {
  failures.push(`${name} — ${detail}`);
}

function numbersIn(html) {
  const m = /<span>(\d+) (resources?|resource matches)<\/span>/.exec(html);
  return m ? Number(m[1]) : null;
}

async function main() {
  const server = await createServer();
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

  const pages = [];
  pages.push(['/', null]);
  pages.push(['/resources', null]);
  pages.push(['/free', null]);
  pages.push(['/premium', null]);
  pages.push(['/about', null]);
  pages.push(['/search', null]);
  pages.push(['/search?q=lut', null]);

  const sections = await db.sections();
  for (const s of sections) {
    pages.push([`/sections/${s.slug}`, s.resource_count]);
    for (const c of await db.categories({ sectionId: s.id })) {
      const expected = (await db.get(
        "SELECT COUNT(*) AS c FROM resources WHERE category_id = ? AND status = 'published'", c.id)).c;
      pages.push([`/sections/${s.slug}/${c.slug}`, Number(expected)]);
    }
  }
  // Library taxonomy categories are reached through the all-resources filter.
  // The filter matches by slug, so a slug shared with a section category counts both.
  for (const c of await db.categories({ kind: 'library' })) {
    const expected = (await db.get(
      `SELECT COUNT(*) AS c FROM resources r JOIN categories c ON c.id = r.category_id
       WHERE c.slug = ? AND r.status = 'published'`, c.slug)).c;
    pages.push([`/resources?category=${c.slug}`, Number(expected)]);
  }
  const sample = await db.get("SELECT slug FROM resources WHERE status='published' ORDER BY id LIMIT 1");
  if (sample) pages.push([`/resource/${sample.slug}`, null]);

  for (const [url, expected] of pages) {
    const res = await fetch(BASE + url);
    const html = await res.text();
    if (res.status !== 200) {
      bad(url, `HTTP ${res.status}`);
      continue;
    }
    if (/\bundefined\b/.test(html)) {
      const at = html.indexOf('undefined');
      bad(url, `renders "undefined": …${html.slice(Math.max(0, at - 90), at + 40).replace(/\s+/g, ' ')}…`);
      continue;
    }
    if (/\bNaN\b/.test(html)) {
      bad(url, 'renders "NaN"');
      continue;
    }
    if (expected !== null) {
      const shown = numbersIn(html);
      if (shown === null) {
        bad(url, 'no resource count found on the page');
        continue;
      }
      if (shown !== expected) {
        bad(url, `shows ${shown}, database has ${expected}`);
        continue;
      }
    }
    ok(url);
  }

  await new Promise((r) => server.close(r));
  await db.close();

  console.log(`\n${pass} pages verified, ${failures.length} problems`);
  if (failures.length) {
    console.log('\nProblems:');
    for (const f of failures) console.log('  - ' + f);
  }
  process.exit(failures.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
