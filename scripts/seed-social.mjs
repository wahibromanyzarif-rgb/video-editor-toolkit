// Loads the Phase 2 Social Media & Reels content into the library.
//
//   node scripts/seed-social.mjs            (uses DB_PATH / DATABASE_URL like the app)
//   node scripts/seed-social.mjs --no-images
//
// Idempotent: an entry whose URL or title is already in the library is skipped, so
// running it twice creates nothing new. This run also fetches each page's preview
// image and checks every link for real, so Link health is populated immediately.
//
// The app does the same loading by itself on first boot against an empty database
// (see src/content.js), so a fresh Neon project never starts as a blank shelf.

import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const db = require(path.join(ROOT, 'src', 'db.js'));
const content = require(path.join(ROOT, 'src', 'content.js'));

const WANT_IMAGES = !process.argv.includes('--no-images');

async function main() {
  const backend = await db.init();
  const entries = content.dataset();
  console.log(`backend: ${backend} · dataset entries: ${entries.length}`);

  const report = await content.loadSeedContent({
    checkLinks: true,
    previewImages: WANT_IMAGES,
    log: (line) => console.log(line)
  });

  const total = (await db.get(
    "SELECT COUNT(*) AS c FROM resources r JOIN sections s ON s.id = r.section_id WHERE s.slug = 'social-media'"
  )).c;

  console.log(`\ncreated: ${report.created} · skipped (already present): ${report.skipped}`);
  console.log(`links: ${report.links.ok} ok · ${report.links.blocked} blocked by the site · ${report.links.broken} broken`);
  console.log(`preview images: ${report.previews}`);
  if (report.errors.length) {
    console.log('problems:');
    report.errors.forEach((e) => console.log('  - ' + e));
  }
  console.log(`social-media total in the database: ${total}`);

  const counts = {};
  const all = await db.listResources({ section: 'social-media', perPage: 96 });
  for (const item of all.items) counts[item.category_name] = (counts[item.category_name] || 0) + 1;
  console.log('per category:');
  Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${v}\t${k}`));

  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
