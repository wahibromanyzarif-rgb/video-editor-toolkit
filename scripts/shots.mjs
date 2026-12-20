// Screenshot capture for VIDEO EDITOR ULTIMATE TOOLKIT.
// Boots the app, optionally loads temporary sample rows (clearly a preview, never shipped),
// and captures desktop + mobile screenshots of every main page and the admin dashboard.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const puppeteer = createRequire('/tmp/shotenv/package.json')('puppeteer-core');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const PORT = 3322;
const BASE = `http://127.0.0.1:${PORT}`;
const DEMO_DB = path.join(os.tmpdir(), 'vet-preview.db');
const LIVE_DB = path.join(os.tmpdir(), 'vet-live.db');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

for (const f of [DEMO_DB, DEMO_DB + '-wal', DEMO_DB + '-shm', LIVE_DB, LIVE_DB + '-wal', LIVE_DB + '-shm']) {
  try { fs.rmSync(f, { force: true }); } catch { /* ignore */ }
}
fs.mkdirSync(OUT, { recursive: true });

const SAMPLE = [
  {
    title: 'Kodak 2383 Print Emulation LUTs',
    summary: 'Six .cube files modelled on Kodak 2383 print stock for Resolve and Premiere.',
    description: 'A print-film emulation set built for log footage. Six .cube files: daylight, tungsten, warm, cool, low-contrast and a high-contrast variant for interviews.',
    section: 'cinematic', category: 'Cinematic LUTs', price: 'free', file_format: 'CUBE', file_size: '4 MB',
    software: ['DaVinci Resolve', 'Premiere Pro'], tags: 'lut, film, print, grade',
    official_url: 'https://example.com/kodak-2383', license_note: 'Free for personal and commercial use', featured: 1
  },
  {
    title: 'Anamorphic Flare & Halation Pack',
    summary: '48 practical flares, blue streak and halation overlays shot on real glass.',
    description: 'Overlay-ready 4K ProRes files with alpha. Drop on a track above the cut and set the blend mode to Screen.',
    section: 'cinematic', category: 'Anamorphic Lens Effects', price: 'paid', price_note: '$39 one-off', file_format: 'MOV',
    file_size: '1.2 GB', software: ['Premiere Pro', 'DaVinci Resolve', 'Final Cut Pro'], tags: 'flare, halation, anamorphic',
    official_url: 'https://example.com/flares'
  },
  {
    title: 'Vertical Reels Transition Pack',
    summary: '24 whip, zoom and mask transitions built for 9:16 timelines.',
    description: 'CapCut and Premiere versions included. Each transition is a drag-and-drop item with sound design attached.',
    section: 'social-media', category: 'Transitions', price: 'free', file_format: 'ZIP', file_size: '180 MB',
    software: ['CapCut', 'Premiere Pro'], tags: 'reels, transitions, vertical', official_url: 'https://example.com/reels-transitions'
  },
  {
    title: 'Caption Presets for Shorts',
    summary: '18 animated caption styles with word-by-word pop timing.',
    description: 'Works in CapCut and Premiere. Includes a font list, sizing guide and safe-area template for Shorts, Reels and TikTok.',
    section: 'social-media', category: 'Captions & Subtitles Presets', price: 'freemium', price_note: 'Free tier · Pro $12', file_format: 'ZIP',
    file_size: '46 MB', software: ['CapCut', 'Premiere Pro'], tags: 'captions, subtitles, shorts'
  },
  {
    title: 'Product Mockup Frames for Ads',
    summary: 'Phone, laptop and packaging mockups with editable screen layers.',
    description: 'Photoshop smart objects, 4K. Built for 15-second product spots where the device screen has to be replaced fast.',
    section: 'commercial', category: 'Product Mockups', price: 'paid', price_note: '$24', file_format: 'PSD', file_size: '620 MB',
    software: ['Photoshop'], tags: 'mockup, product, ad'
  },
  {
    title: 'Logo Reveal — Corporate Clean',
    summary: 'A 6-second logo reveal with a light sweep and soft impact.',
    description: 'After Effects project, 4K, colour controls exposed. No plugins required beyond the bundled ones.',
    section: 'commercial', category: 'Logo Animations', price: 'free', file_format: 'AEP', file_size: '88 MB',
    software: ['After Effects'], tags: 'logo, reveal, corporate'
  },
  {
    title: 'Lower Third Kit — Creator Pack',
    summary: '12 lower thirds with name, handle and role fields.',
    description: 'Premiere MOGRT files with editable text and colour. Built for talking-head YouTube edits.',
    section: 'youtube', category: 'Lower Thirds', price: 'free', file_format: 'MOGRT', file_size: '32 MB',
    software: ['Premiere Pro'], tags: 'lower thirds, youtube, titles'
  },
  {
    title: 'Thumbnail Template Set — 20 Layouts',
    summary: 'Twenty editable thumbnail layouts with face cut-out placeholders.',
    description: 'Photoshop and Canva versions. Each layout is built around a 3-word headline and one focal subject.',
    section: 'youtube', category: 'Thumbnail Templates', price: 'freemium', price_note: 'Free 6 · Full set $15', file_format: 'PSD',
    file_size: '210 MB', software: ['Photoshop', 'Web browser'], tags: 'thumbnail, youtube, ctr'
  },
  {
    title: 'AI Voice Generator — Studio Tiers',
    summary: 'Text-to-speech with emotion control and 30+ languages.',
    description: 'Browser-based. Free tier gives 10 minutes a month with attribution; paid tiers remove the watermark and add voice cloning.',
    section: 'ai', category: 'AI Voice Generators', price: 'freemium', price_note: 'Free 10 min/mo · Pro $22/mo', file_format: '',
    software: ['Web browser'], tags: 'ai, voice, tts', official_url: 'https://example.com/ai-voice'
  },
  {
    title: 'AI Background Remover for Footage',
    summary: 'Removes backgrounds from video clips without a green screen.',
    description: 'Upload a clip, get a matte back with alpha. Handles hair and motion reasonably; check edges on fast movement.',
    section: 'ai', category: 'AI Background Removers', price: 'paid', price_note: 'From $9/mo', file_format: 'MP4',
    software: ['Web browser'], tags: 'ai, rotoscope, matte', official_url: 'https://example.com/ai-matting'
  }
];

async function apiLogin(password) {
  const res = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password })
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const m = /vet_session=([^;]+)/.exec(setCookie);
  if (!m) throw new Error('Login failed');
  return m[1];
}

async function seedDemo(sessionId) {
  const meta = await (await fetch(BASE + '/api/meta')).json();
  const sectionByName = Object.fromEntries(meta.sections.map((s) => [s.slug, s]));
  for (const row of SAMPLE) {
    const section = sectionByName[row.section];
    const cat = section.categories.find((c) => c.name === row.category);
    if (!cat) throw new Error('Missing category ' + row.category);
    const softwareIds = row.software
      .map((name) => (meta.software.find((s) => s.name === name) || {}).id)
      .filter(Boolean);
    const res = await fetch(BASE + '/api/admin/resources', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'vet_session=' + sessionId },
      body: JSON.stringify({
        ...row,
        section_id: section.id,
        category_id: cat.id,
        software: softwareIds,
        files: row.official_url ? [{ label: 'Official download', provider: 'direct', url: row.official_url, format: row.file_format, size: row.file_size }] : []
      })
    });
    const data = await res.json();
    if (!data.ok) throw new Error('Seed failed: ' + JSON.stringify(data));
  }
}

async function clearAll(sessionId) {
  const list = await (await fetch(BASE + '/api/admin/resources?status=all&perPage=96', { headers: { cookie: 'vet_session=' + sessionId } })).json();
  for (const item of list.items) {
    await fetch(BASE + '/api/admin/resources/' + item.id, { method: 'DELETE', headers: { cookie: 'vet_session=' + sessionId } });
  }
}

async function main() {
  const { createServer } = require(path.join(ROOT, 'src', 'server.js'));

  process.env.DB_PATH = DEMO_DB;
  process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'vet-preview-uploads');
  process.env.ADMIN_PASSWORD = 'preview-pass-1';
  let server = await createServer();
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

  const session = await apiLogin('preview-pass-1');
  await seedDemo(session);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--font-render-hinting=none']
  });

  const desktop = { width: 1440, height: 1000, deviceScaleFactor: 1 };
  const mobile = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

  async function shot(file, urlPath, { viewport = desktop, full = true, login = false, wait = 700, click = null } = {}) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    if (login) {
      await browser.setCookie({ name: 'vet_session', value: session, domain: '127.0.0.1', path: '/', httpOnly: true });
    }
    await page.goto(BASE + urlPath, { waitUntil: 'networkidle0', timeout: 30000 });
    await new Promise((r) => setTimeout(r, wait));
    if (click) {
      await page.click(click);
      await new Promise((r) => setTimeout(r, 400));
    }
    const target = path.join(OUT, file);
    await page.screenshot({ path: target, fullPage: full });
    console.log('shot', file, `${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
    await page.close();
  }

  console.log('--- preview set (temporary sample rows)');
  await shot('preview-01-home.png', '/');
  await shot('preview-02-section-cinematic.png', '/sections/cinematic');
  await shot('preview-03-category-luts.png', '/sections/cinematic/cinematic-luts');
  await shot('preview-04-all-resources.png', '/resources');
  await shot('preview-05-free-resources.png', '/free');
  await shot('preview-06-search.png', '/search?q=lut');
  await shot('preview-07-resource-detail.png', '/resource/kodak-2383-print-emulation-luts');
  await shot('preview-08-about.png', '/about');
  await shot('preview-09-mobile-home.png', '/', { viewport: mobile });
  await shot('preview-10-mobile-section.png', '/sections/social-media', { viewport: mobile });
  await shot('preview-11-mobile-nav.png', '/', { viewport: mobile, full: false, click: '#menuBtn' });
  await shot('admin-01-overview.png', '/admin', { login: true, full: false });
  await shot('admin-02-resources.png', '/admin#resources', { login: true, full: false });
  await shot('admin-03-form.png', '/admin#new', { login: true, full: false });
  await shot('admin-04-categories.png', '/admin#categories', { login: true, full: false });
  await shot('admin-05-mobile-overview.png', '/admin', { login: true, full: false, viewport: mobile });

  // Empty the library so the delivered database ships with zero placeholder rows.
  await clearAll(session);
  console.log('--- live set (empty library, exactly what ships)');
  await shot('live-01-home.png', '/');
  await shot('live-02-section-empty.png', '/sections/social-media');
  await shot('live-03-all-resources-empty.png', '/resources');
  await shot('live-04-search-empty.png', '/search?q=lut');
  await shot('live-05-admin-empty.png', '/admin', { login: true, full: false });

  await browser.close();
  await new Promise((r) => server.close(r));

  const summary = `Screenshots in this folder\n\npreview-* and admin-* were captured with 10 temporary sample rows so the card design and admin tables are visible. Those rows were deleted before delivery: the shipped database is empty.\n\nlive-* is the delivered state - an empty library with intentional empty states.\n`;
  fs.writeFileSync(path.join(OUT, 'README.txt'), summary);
  console.log('\nDone. ' + fs.readdirSync(OUT).length + ' files in ' + OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
