// Loads curated content into the library.
//
//   node scripts/seed-content.mjs                 (every section that has a dataset)
//   node scripts/seed-content.mjs commercial      (one section)
//   node scripts/seed-content.mjs commercial --no-images
//
// Idempotent: an entry whose URL or title is already in the library is skipped, so
// running it twice creates nothing new. This run also fetches each page's preview
// image and checks every link for real, so Link health is populated immediately.
//
// The app does the same loading by itself on first boot for any section that is empty
// (see src/content.js), so a fresh Neon project never starts as a blank shelf.

import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const db = require(path.join(ROOT, 'src', 'db.js'));
const content = require(path.join(ROOT, 'src', 'content.js'));

const args = process.argv.slice(2);
const WANT_IMAGES = !args.includes('--no-images');
const wanted = args.filter((a) => !a.startsWith('--'));
const sections = wanted.length ? wanted : content.sectionsWithContent();

async function main() {
  const backend = await db.init();
  console.log(`backend: ${backend} · sections: ${sections.join(', ')}`);

  for (const sectionSlug of sections) {
    const entries = content.dataset(sectionSlug);
    console.log(`\n=== ${sectionSlug} (${entries.length} entries in the dataset)`);
    if (!entries.length) continue;

    const report = await content.loadSeedContent({
      section: sectionSlug,
      checkLinks: true,
      previewImages: WANT_IMAGES,
      log: (line) => console.log(line)
    });

    const total = (await db.get(
      'SELECT COUNT(*) AS c FROM resources r JOIN sections s ON s.id = r.section_id WHERE s.slug = ?',
      sectionSlug
    )).c;

    console.log(`\ncreated: ${report.created} · skipped (already present): ${report.skipped}`);
    console.log(`links: ${report.links.ok} ok · ${report.links.blocked} blocked by the site · ${report.links.broken} broken`);
    console.log(`preview images: ${report.previews}`);
    if (report.errors.length) {
      console.log('problems:');
      report.errors.forEach((e) => console.log('  - ' + e));
    }
    console.log(`${sectionSlug} total in the database: ${total}`);

    const counts = {};
    const all = await db.listResources({ section: sectionSlug, perPage: 200 });
    for (const item of all.items) counts[item.category_name] = (counts[item.category_name] || 0) + 1;
    console.log('per category:');
    Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${v}\t${k}`));
  }

  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
