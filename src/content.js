'use strict';

// Loads the curated content from data/seed/ into the database.
//
// Used in three places:
//   - scripts/seed-content.mjs (manual run: adds previews and checks every link)
//   - server first boot        (automatic, so a fresh Postgres database is never empty)
//   - any future dataset       (the loader only needs the same entry shape)
//
// It is idempotent: an entry whose URL or title is already in the library is skipped.
// Each dataset belongs to one section; a section that already has resources is left
// alone on boot, so a half-filled library is never overwritten.

const path = require('node:path');
const db = require('./db');
const { slugify } = require('./seed');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36';

// One entry per section that has curated content. Add a line here when a new
// section gets its own dataset.
const DATASETS = [
  { section: 'social-media', file: 'social-media.js' },
  { section: 'commercial', file: 'commercial.js' },
  { section: 'youtube', file: 'youtube.js' },
  { section: 'cinematic', file: 'cinematic.js' },
  { section: 'ai', file: 'ai.js' }
];

function dataset(sectionSlug = 'social-media') {
  const match = DATASETS.find((d) => d.section === sectionSlug);
  if (!match) return [];
  try {
    return require(path.join(__dirname, '..', 'data', 'seed', match.file)).ENTRIES || [];
  } catch {
    return [];
  }
}

function sectionsWithContent() {
  return DATASETS.map((d) => d.section);
}

async function ensureSoftware(names) {
  const list = await db.softwareList();
  const byName = new Map(list.map((s) => [s.name.toLowerCase(), s.id]));
  const ids = [];
  for (const name of names || []) {
    const found = byName.get(name.toLowerCase());
    if (found) {
      ids.push(found);
      continue;
    }
    const id = await db.insert('INSERT INTO software (slug, name, sort) VALUES (?,?,?)', slugify(name), name, 999);
    byName.set(name.toLowerCase(), id);
    ids.push(id);
  }
  return ids;
}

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
    if (head.ok && (head.headers.get('content-type') || '').startsWith('image/')) return img;
    return '';
  } catch {
    return '';
  }
}

/**
 * @param {object} opts
 * @param {boolean} opts.checkLinks     fetch every link and store the result
 * @param {boolean} opts.previewImages  fetch each page's og:image
 * @param {(line:string)=>void} opts.log
 */
async function loadSeedContent(opts = {}) {
  const { checkLinks = false, previewImages = false, log = () => {}, section: sectionSlug = 'social-media' } = opts;
  const entries = dataset(sectionSlug);
  const report = { section: sectionSlug, created: 0, skipped: 0, errors: [], links: { ok: 0, blocked: 0, broken: 0 }, previews: 0 };
  if (!entries.length) return report;

  const section = await db.sectionBySlug(sectionSlug);
  if (!section) {
    report.errors.push(`section "${sectionSlug}" not found`);
    return report;
  }

  // Section categories win over a library category with the same name.
  const catByName = new Map();
  for (const c of await db.categories({ kind: 'library' })) catByName.set(c.name.toLowerCase(), c);
  for (const c of await db.categories({ sectionId: section.id })) catByName.set(c.name.toLowerCase(), c);

  const existing = await db.all('SELECT title, download_url FROM resources');
  const knownUrls = new Set(existing.map((r) => r.download_url).filter(Boolean));
  const knownTitles = new Set(existing.map((r) => r.title.toLowerCase()));

  const { createResource, checkUrl } = require('./api');

  for (const entry of entries) {
    const cat = catByName.get(entry.category.toLowerCase());
    if (!cat) {
      report.errors.push(`${entry.title}: category "${entry.category}" not found`);
      continue;
    }
    if (knownUrls.has(entry.download_url) || knownTitles.has(entry.title.toLowerCase())) {
      report.skipped++;
      continue;
    }
    const software = await ensureSoftware(entry.software);
    const preview = previewImages ? await ogImage(entry.download_url) : '';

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
      report.errors.push(`${entry.title}: ${result.errors.join(', ')}`);
      continue;
    }
    if (preview) report.previews++;

    if (checkLinks) {
      const file = (await db.filesFor(result.id))[0];
      if (file) {
        const check = await checkUrl(file.url);
        await db.run(
          'UPDATE resource_files SET checked_at = ?, check_status = ?, check_code = ? WHERE id = ?',
          new Date().toISOString(), check.status, check.code, file.id
        );
        if (check.status === 'ok') report.links.ok++;
        else if (check.status === 'blocked') report.links.blocked++;
        else report.links.broken++;
        log(`  + [${entry.category}] ${entry.title} — ${check.status} ${check.code}`);
      }
    } else {
      log(`  + [${entry.category}] ${entry.title}`);
    }

    knownUrls.add(entry.download_url);
    knownTitles.add(entry.title.toLowerCase());
    report.created++;
  }

  return report;
}

// Called on boot: fills any section that has no resources yet, and never touches a
// section that already has content.
async function seedIfEmpty(log = () => {}) {
  const results = [];
  for (const sectionSlug of sectionsWithContent()) {
    const section = await db.sectionBySlug(sectionSlug);
    if (!section) continue;
    const count = (await db.get(
      'SELECT COUNT(*) AS c FROM resources WHERE section_id = ? AND status = ?',
      section.id, 'published'
    )).c;
    if (Number(count) > 0) continue;
    log(`[content] ${sectionSlug} is empty - loading its curated content`);
    results.push(await loadSeedContent({ section: sectionSlug, checkLinks: false, previewImages: false, log }));
  }
  if (!results.length) return null;
  const total = results.reduce(
    (acc, r) => ({
      created: acc.created + r.created,
      skipped: acc.skipped + r.skipped,
      errors: acc.errors.concat(r.errors)
    }),
    { created: 0, skipped: 0, errors: [] }
  );
  return total;
}

module.exports = { loadSeedContent, seedIfEmpty, dataset, sectionsWithContent, ogImage };
