// Loads the Phase 2 Social Media & Reels content into the library.
//
//   node scripts/seed-social.mjs            (uses DB_PATH / DATABASE_URL like the app)
//   node scripts/seed-social.mjs --no-images
//
// Idempotent: an entry whose URL is already in the library is skipped, so running
// it twice does not create duplicates. Each resource's link is checked for real and
// the result is stored, so Link health is populated from the first run.

import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const db = require(path.join(ROOT, 'src', 'db.js'));
const { createResource, checkUrl } = require(path.join(ROOT, 'src', 'api.js'));
const { slugify } = require(path.join(ROOT, 'src', 'seed.js'));
const { ENTRIES } = require(path.join(ROOT, 'data', 'seed', 'social-media.js'));

const WANT_IMAGES = !process.argv.includes('--no-images');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36';

async function ogImage(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return '';
    const html = await res.text();
    const m = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html)
      || /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(html);
    if (!m) return '';
    const img = m[1].replace(/&amp;/g, '&');
    if (!/^https:\/\//i.test(img)) return '';
    const head = await fetch(img, { method: 'HEAD', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) });
    const type = head.headers.get('content-type') || '';
    if (head.ok && type.startsWith('image/')) return img;
    return '';
  } catch {
    return '';
  }
}

async function ensureSoftware(names) {
  const list = await db.softwareList();
  const byName = new Map(list.map((s) => [s.name.toLowerCase(), s.id]));
  const ids = [];
  for (const name of names) {
    const found = byName.get(name.toLowerCase());
    if (found) {
      ids.push(found);
      continue;
    }
    const id = await db.insert('INSERT INTO software (slug, name, sort) VALUES (?,?,?)', slugify(name), name, 999);
    byName.set(name.toLowerCase(), id);
    ids.push(id);
    console.log(`  + software added: ${name}`);
  }
  return ids;
}

async function main() {
  const backend = await db.init();
  const section = await db.sectionBySlug('social-media');
  if (!section) throw new Error('social-media section missing');

  // Section categories win over a library category with the same name
  // (Motion Graphics and Green Screen Assets exist in both taxonomies).
  const catByName = new Map();
  for (const c of await db.categories({ kind: 'library' })) catByName.set(c.name.toLowerCase(), c);
  for (const c of await db.categories({ sectionId: section.id })) catByName.set(c.name.toLowerCase(), c);

  const existing = await db.all('SELECT title, download_url FROM resources');
  const knownUrls = new Set(existing.map((r) => r.download_url).filter(Boolean));
  const knownTitles = new Set(existing.map((r) => r.title.toLowerCase()));

  let created = 0;
  let skipped = 0;
  const report = [];
  const linkResults = { ok: 0, blocked: 0, broken: 0 };

  for (const entry of ENTRIES) {
    const cat = catByName.get(entry.category.toLowerCase());
    if (!cat) {
      console.log(`  ! category not found: ${entry.category} (${entry.title})`);
      continue;
    }
    if (knownUrls.has(entry.download_url) || knownTitles.has(entry.title.toLowerCase())) {
      skipped++;
      continue;
    }
    const software = await ensureSoftware(entry.software);
    const preview = WANT_IMAGES ? await ogImage(entry.download_url) : '';

    const result = await createResource({
      title: entry.title,
      summary: entry.summary,
      description: entry.description,
      section_id: section.id,
      category_id: cat.id,
      kind: entry.kind,
      price: entry.price,
      price_note: entry.price_note || '',
      official_url: entry.official_url,
      download_url: entry.download_url,
      file_format: entry.format,
      file_size: entry.size || '',
      license_note: entry.license,
      preview_image_url: preview,
      tags: entry.tags,
      status: 'published',
      software,
      files: [{ label: 'Open on the source site', provider: 'direct', url: entry.download_url, format: entry.format, size: entry.size || '' }]
    });

    if (result.errors) {
      console.log(`  ! ${entry.title}: ${result.errors.join(', ')}`);
      continue;
    }

    const file = (await db.filesFor(result.id))[0];
    let status = 'unknown';
    let code = 0;
    if (file) {
      const check = await checkUrl(file.url);
      status = check.status;
      code = check.code;
      await db.run(
        'UPDATE resource_files SET checked_at = ?, check_status = ?, check_code = ? WHERE id = ?',
        new Date().toISOString(), check.status, check.code, file.id
      );
    }
    if (status === 'ok') linkResults.ok++;
    else if (status === 'blocked') linkResults.blocked++;
    else linkResults.broken++;

    knownUrls.add(entry.download_url);
    knownTitles.add(entry.title.toLowerCase());
    created++;
    report.push({ category: entry.category, title: entry.title, status, code, preview: Boolean(preview) });
    console.log(`  + [${entry.category}] ${entry.title} — ${status} ${code}${preview ? ' · preview' : ''}`);
  }

  const counts = {};
  const all = await db.listResources({ section: 'social-media', perPage: 96 });
  for (const item of all.items) counts[item.category_name] = (counts[item.category_name] || 0) + 1;
  const total = (await db.get("SELECT COUNT(*) AS c FROM resources r JOIN sections s ON s.id=r.section_id WHERE s.slug='social-media'")).c;

  console.log(`\nbackend: ${backend}`);
  console.log(`created: ${created} · skipped (already present): ${skipped}`);
  console.log(`links: ${linkResults.ok} ok · ${linkResults.blocked} blocked by the site · ${linkResults.broken} broken`);
  console.log(`social-media total: ${total}`);
  console.log('per category:');
  Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${v}\t${k}`));

  await db.close();
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
