// End-to-end tests for VIDEO EDITOR ULTIMATE TOOLKIT.
// Boots the real server against a throwaway database, drives it over HTTP,
// and prints a pass/fail report.

import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const USE_POSTGRES = /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || '');
// SERVERLESS=1 drives the same suite through the serverless entry point
// (src/serverless.js) instead of the long-running server, so the Vercel path is
// tested by the same 100 checks. Set VERCEL=1 with it to mimic the read-only disk.
const SERVERLESS = process.env.SERVERLESS === '1';
const tmpDb = path.join(os.tmpdir(), `vet-test-${Date.now()}.db`);
const tmpUploads = path.join(os.tmpdir(), `vet-test-uploads-${Date.now()}`);
if (!USE_POSTGRES) process.env.DB_PATH = tmpDb;
// This suite tests an empty library on purpose (empty states, the first resource
// created by hand), so the first-boot content loader stays off here. It has its
// own test: scripts/test-seed-boot.mjs.
process.env.AUTO_SEED = '0';
process.env.UPLOAD_DIR = tmpUploads;

const { createServer } = require('../src/server.js');
const serverlessEntry = SERVERLESS ? require('../src/serverless.js') : null;
const db = require('../src/db.js');
const auth = require('../src/auth.js');

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
let cookie = '';
let pass = 0;
let fail = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    failures.push(`${name}${detail ? ' — ' + detail : ''}`);
    console.log(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`);
  }
}

async function req(pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.cookie = cookie;
  let body = options.body;
  if (body && typeof body === 'object' && !(body instanceof FormData) && !(body instanceof Buffer)) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(BASE + pathname, {
    method: options.method || 'GET',
    headers,
    body,
    redirect: 'manual'
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    const m = /vet_session=[^;]+/.exec(setCookie);
    if (m) cookie = m[0];
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, text, json, headers: res.headers };
}

function has(html, needle) {
  return html.indexOf(needle) > -1;
}

async function main() {
  let server;
  if (SERVERLESS) {
    await serverlessEntry.ensureReady();
    server = http.createServer(serverlessEntry.handler);
  } else {
    server = await createServer();
  }
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  await db.setSetting('admin_password_hash', auth.hashPassword('correct-horse-9'));
  console.log(`\nServer up on ${BASE} (backend: ${db.backend()})\n`);

  // A tiny local endpoint so link checking has a real target to succeed against.
  const linkServer = http.createServer((rq, rs) => {
    rs.writeHead(200, { 'content-type': 'text/plain' });
    rs.end('ok');
  });
  await new Promise((resolve) => linkServer.listen(3998, '127.0.0.1', resolve));
  const liveLink = 'http://127.0.0.1:3998/pack.zip';

  // ---------------------------------------------------------------- static assets
  console.log('Static assets');
  for (const [asset, type] of [
    ['/public/css/app.css', 'text/css'],
    ['/public/js/site.js', 'text/javascript'],
    ['/public/js/admin.js', 'text/javascript'],
    ['/public/img/favicon.svg', 'image/svg+xml']
  ]) {
    const file = await req(asset);
    check(`asset ${asset}`, file.status === 200 && (file.headers.get('content-type') || '').startsWith(type) && file.text.length > 200, `${file.status} ${file.headers.get('content-type')} ${file.text.length}b`);
  }

  // ---------------------------------------------------------------- public pages
  console.log('Public pages');
  const home = await req('/');
  check('home returns 200', home.status === 200);
  check('home shows the five specialties', ['Social Media &amp; Reels Editor', 'Commercial &amp; Brand Advertising Editor', 'YouTube &amp; Content Creator Editor', 'Cinematic &amp; Professional Editor', 'AI Video Editor Toolkit'].every((n) => has(home.text, n)));
  check('home shows an intentional empty state', has(home.text, 'built and waiting for its first resources'));
  check('home has the search form', has(home.text, 'hero-search'));
  check('home links the stylesheet path that is actually served', has(home.text, 'href="/public/css/app.css"'));
  const { SECTIONS: TAX_SECTIONS, LIBRARY: TAX_LIBRARY } = require('../src/seed.js');
  const expectedCategories = TAX_SECTIONS.reduce((n, s) => n + s.categories.length, 0) + TAX_LIBRARY.length;
  check(`home counts all ${expectedCategories} categories`, has(home.text, `>${expectedCategories}<`));

  const sectionSlugs = ['social-media', 'commercial', 'youtube', 'cinematic', 'ai'];
  for (const slug of sectionSlugs) {
    const page = await req(`/sections/${slug}`);
    check(`section page /sections/${slug}`, page.status === 200 && has(page.text, 'Specialty library'));
  }

  const catPage = await req('/sections/cinematic/cinematic-luts');
  check('category page renders with breadcrumb', catPage.status === 200 && has(catPage.text, 'Cinematic LUTs') && has(catPage.text, 'crumbs'));
  check('unknown category 404s', (await req('/sections/cinematic/not-a-category')).status === 404);
  check('unknown section 404s', (await req('/sections/not-a-section')).status === 404);

  const all = await req('/resources');
  check('all resources page', all.status === 200 && has(all.text, 'All Resources'));
  const free = await req('/free');
  check('free resources page', free.status === 200 && has(free.text, 'Free Resources'));
  const premium = await req('/premium');
  check('premium resources page', premium.status === 200 && has(premium.text, 'Premium Resources'));
  const about = await req('/about');
  check('about page', about.status === 200 && has(about.text, 'Contact'));
  const searchEmpty = await req('/search');
  check('empty search page asks for a term', searchEmpty.status === 200 && has(searchEmpty.text, 'Type something to search'));
  check('404 page', (await req('/does-not-exist')).status === 404);
  check('sitemap lists section URLs', has((await req('/sitemap.xml')).text, '/sections/cinematic'));

  // ---------------------------------------------------------------- auth
  console.log('\nAuth');
  const loginPage = await req('/admin');
  check('admin shows the login form when signed out', loginPage.status === 200 && has(loginPage.text, 'Admin access'));
  check('admin API rejects anonymous access', (await req('/api/admin/resources')).status === 401);
  const badLogin = await req('/api/login', { method: 'POST', body: { password: 'nope' } });
  check('wrong password rejected', badLogin.status === 401);
  const goodLogin = await req('/api/login', { method: 'POST', body: { password: 'correct-horse-9' } });
  check('correct password signs in', goodLogin.status === 200 && goodLogin.json.ok === true);
  const dash = await req('/admin');
  check('dashboard renders after sign-in', dash.status === 200 && has(dash.text, 'Library dashboard') && has(dash.text, 'Link health'));

  // ---------------------------------------------------------------- create / validate
  console.log('\nCreate and validate resources');
  const section = (await db.sections()).find((s) => s.slug === 'cinematic');
  const cat = (await db.categories({ sectionId: section.id })).find((c) => c.name === 'Cinematic LUTs');
  const davinci = await db.get("SELECT * FROM software WHERE name = 'DaVinci Resolve'");

  const noTitle = await req('/api/admin/resources', { method: 'POST', body: { section_id: section.id, category_id: cat.id } });
  check('missing title rejected', noTitle.status === 400 && has(noTitle.json.error, 'Title'));
  const badUrl = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'Bad URL', section_id: section.id, category_id: cat.id, download_url: 'javascript:alert(1)' }
  });
  check('non-http download URL rejected', badUrl.status === 400);
  const badSection = await req('/api/admin/resources', { method: 'POST', body: { title: 'X', section_id: 999, category_id: cat.id } });
  check('unknown specialty rejected', badSection.status === 400);

  const created = await req('/api/admin/resources', {
    method: 'POST',
    body: {
      title: 'Kodak 2383 Emulation LUTs',
      summary: 'Print-film emulation for Resolve and Premiere.',
      description: 'Six .cube files modelled on Kodak 2383 print stock.',
      section_id: section.id,
      category_id: cat.id,
      price: 'free',
      file_format: 'CUBE',
      file_size: '4 MB',
      official_url: 'https://example.com/kodak-2383',
      download_url: liveLink,
      tags: 'lut, film, print',
      software: [davinci.id],
      license_note: 'Free for personal and commercial use',
      files: [{ label: 'Download pack', provider: 'direct', url: liveLink, format: 'ZIP', size: '4 MB' }]
    }
  });
  check('resource created', created.status === 200 && created.json.id > 0, JSON.stringify(created.json));
  const resId = created.json.id;
  const resSlug = created.json.slug;
  check('slug generated from title', resSlug === 'kodak-2383-emulation-luts', resSlug);

  const dupe = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'Kodak 2383 Emulation LUTs', section_id: section.id, category_id: cat.id, price: 'free' }
  });
  check('duplicate title gets a unique slug', dupe.status === 200 && dupe.json.slug !== resSlug, dupe.json.slug);

  // ---------------------------------------------------------------- public visibility
  console.log('\nPublic listing, search and filters');
  const detail = await req(`/resource/${resSlug}`);
  check('resource detail page renders', detail.status === 200 && has(detail.text, 'Kodak 2383 Emulation LUTs'));
  check('detail shows format, software and licence', has(detail.text, 'CUBE') && has(detail.text, 'DaVinci Resolve') && has(detail.text, 'Free for personal and commercial use'));
  check('detail lists the download link', has(detail.text, 'Download pack'));
  check('card appears on the section page', has((await req('/sections/cinematic')).text, 'Kodak 2383 Emulation LUTs'));
  check('card appears in its category page', has((await req('/sections/cinematic/cinematic-luts')).text, 'Kodak 2383 Emulation LUTs'));
  check('card appears in all resources', has((await req('/resources')).text, 'Kodak 2383 Emulation LUTs'));
  check('card appears under free', has((await req('/free')).text, 'Kodak 2383 Emulation LUTs'));
  check('paid page excludes the free item', !has((await req('/premium')).text, 'Kodak 2383 Emulation LUTs'));

  const s1 = await req('/search?q=kodak');
  check('search by title word finds it', has(s1.text, 'Kodak 2383 Emulation LUTs'));
  const s2 = await req('/search?q=print-film');
  check('search matches description text', has(s2.text, 'Kodak 2383 Emulation LUTs'));
  const s3 = await req('/search?q=nonexistentterm');
  check('search with no match shows a real empty state', has(s3.text, 'No results for'));
  const s4 = await req('/search?q=lut&software=davinci-resolve');
  check('search + software filter', has(s4.text, 'Kodak 2383 Emulation LUTs'));
  const s5 = await req('/search?q=lut&software=capcut');
  check('software filter excludes non-matching', !has(s5.text, 'Kodak 2383 Emulation LUTs'));
  const s6 = await req('/search?q=lut&format=MP4');
  check('format filter works', !has(s6.text, 'Kodak 2383 Emulation LUTs'));
  const s7 = await req('/search?q=lut&price=paid');
  check('price filter works', !has(s7.text, 'Kodak 2383 Emulation LUTs'));
  const s8 = await req('/resources?section=cinematic&category=cinematic-luts');
  check('section + category filters combine', has(s8.text, 'Kodak 2383 Emulation LUTs'));
  const s9 = await req('/resources?section=ai');
  check('wrong section filter hides the item', !has(s9.text, 'Kodak 2383 Emulation LUTs'));

  // ---------------------------------------------------------------- drafts
  console.log('\nDraft visibility');
  const draft = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'Draft Only Pack', section_id: section.id, category_id: cat.id, status: 'draft', price: 'paid' }
  });
  check('draft created', draft.status === 200);
  check('draft hidden from the public list', !has((await req('/resources')).text, 'Draft Only Pack'));
  check('draft hidden from search', !has((await req('/search?q=draft%20only')).text, 'Draft Only Pack'));
  check('draft visible to admin', has((await req('/api/admin/resources?status=draft')).text, 'Draft Only Pack'));
  check('draft detail page 404s publicly', (await req(`/resource/${draft.json.slug}`)).status === 404);

  // ---------------------------------------------------------------- update
  console.log('\nUpdate and delete');
  const updated = await req(`/api/admin/resources/${resId}`, {
    method: 'PUT',
    body: {
      title: 'Kodak 2383 Emulation LUTs (v2)',
      section_id: section.id,
      category_id: cat.id,
      price: 'paid',
      price_note: 'Free trial · $19 full',
      file_format: 'CUBE',
      software: [davinci.id],
      status: 'published'
    }
  });
  check('resource updated', updated.status === 200);
  check('new title shows publicly', has((await req(`/resource/${resSlug}`)).text, '(v2)'));
  check('price change moves it to premium', has((await req('/premium')).text, '(v2)'));
  check('search index updated', has((await req('/search?q=v2')).text, '(v2)'));

  // ---------------------------------------------------------------- download tracking
  console.log('\nDownload tracking');
  const files = await db.filesFor(resId);
  check('file link stored', files.length === 1, String(files.length));
  const go = await req(`/go/${files[0].id}`);
  check('/go redirects to the stored URL', go.status === 302 && go.headers.get('location') === liveLink, go.headers.get('location'));
  check('download counter incremented', (await db.resourceById(resId)).download_count === 1);

  // ---------------------------------------------------------------- uploads
  console.log('\nUploads');
  const form = new FormData();
  form.append('file', new Blob([Buffer.from('fake zip bytes for testing')], { type: 'application/zip' }), 'pack.zip');
  const up = await fetch(BASE + '/api/admin/upload', { method: 'POST', body: form, headers: { cookie } });
  const upJson = await up.json();
  if (SERVERLESS) {
    check('upload refused on a diskless host', up.status === 501 && /switched off/i.test(upJson.error || ''), `${up.status} ${JSON.stringify(upJson).slice(0, 160)}`);
    const adminHtml = (await req('/admin')).text;
    check('admin page says uploads are off instead of offering the button', has(adminHtml, 'Uploads are off on this deployment') && !has(adminHtml, 'id="uploadBtn"'));
    const withLink = await req(`/api/admin/resources/${resId}`, {
      method: 'PUT',
      body: {
        title: 'Kodak 2383 Emulation LUTs (v2)', section_id: section.id, category_id: cat.id, price: 'paid',
        files: [{ label: 'Creator download', provider: 'drive', url: liveLink, format: 'ZIP', size: '23 KB' }]
      }
    });
    check('a Drive link still attaches on a diskless host', withLink.status === 200 && has((await req(`/resource/${resSlug}`)).text, 'Creator download'));
  } else {
    check('upload accepted', up.status === 200 && upJson.ok && upJson.files.length === 1, JSON.stringify(upJson).slice(0, 120));
    const uploadedUrl = upJson.files[0].url;
    const fetchUp = await req(uploadedUrl);
    check('uploaded file is served back', fetchUp.status === 200 && has(fetchUp.text, 'fake zip bytes'));
    const withUpload = await req(`/api/admin/resources/${resId}`, {
      method: 'PUT',
      body: {
        title: 'Kodak 2383 Emulation LUTs (v2)', section_id: section.id, category_id: cat.id, price: 'paid',
        files: [{ label: 'Hosted copy', provider: 'upload', url: uploadedUrl, format: 'ZIP', size: '23 KB' }]
      }
    });
    check('uploaded file can be attached to a resource', withUpload.status === 200 && has((await req(`/resource/${resSlug}`)).text, 'Hosted copy'));
  }

  // ---------------------------------------------------------------- categories / software
  console.log('\nCategories and software');
  const newCat = await req('/api/admin/categories', { method: 'POST', body: { name: 'Test Shelf', section_id: section.id } });
  check('category created', newCat.status === 200 && newCat.json.id > 0);
  const dupeCat = await req('/api/admin/categories', { method: 'POST', body: { name: 'Test Shelf', section_id: section.id } });
  check('duplicate category rejected', dupeCat.status === 409);
  check('new category appears in its section page', has((await req('/sections/cinematic')).text, 'Test Shelf'));
  const libCat = await req('/api/admin/categories', { method: 'POST', body: { name: 'Test Library Shelf', section_id: null } });
  check('library category created', libCat.status === 200);
  const delUsedCat = await req(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
  check('category in use cannot be deleted', delUsedCat.status === 409);
  check('empty category deletes', (await req(`/api/admin/categories/${newCat.json.id}`, { method: 'DELETE' })).status === 200);
  check('renamed category', (await req(`/api/admin/categories/${libCat.json.id}`, { method: 'PUT', body: { name: 'Renamed Shelf' } })).status === 200);

  const newSw = await req('/api/admin/software', { method: 'POST', body: { name: 'Test NLE' } });
  check('software added', newSw.status === 200);
  check('duplicate software rejected', (await req('/api/admin/software', { method: 'POST', body: { name: 'Test NLE' } })).status === 409);
  check('software appears in the filter', has((await req('/resources')).text, 'Test NLE'));
  check('software removed', (await req(`/api/admin/software/${newSw.json.id}`, { method: 'DELETE' })).status === 200);

  // ---------------------------------------------------------------- link health
  console.log('\nLink health');
  const checkOne = await req(`/api/admin/check-link/${(await db.filesFor(resId))[0].id}`, { method: 'POST' });
  check('single link check reports OK for a live URL', checkOne.status === 200 && checkOne.json.status === 'ok', JSON.stringify(checkOne.json));
  const badRes = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'Dead Link Pack', section_id: section.id, category_id: cat.id, price: 'free', files: [{ label: 'Gone', provider: 'direct', url: 'http://127.0.0.1:3997/nothing.zip' }] }
  });
  const deadFile = (await db.filesFor(badRes.json.id))[0];
  const checkDead = await req(`/api/admin/check-link/${deadFile.id}`, { method: 'POST' });
  check('dead link is flagged broken', checkDead.status === 200 && checkDead.json.status === 'broken');
  const checkAll = await req('/api/admin/check-links', { method: 'POST' });
  check('check all summarises results', checkAll.status === 200 && checkAll.json.total >= 2 && checkAll.json.broken >= 1, JSON.stringify(checkAll.json));

  // ---------------------------------------------------------------- import / export
  console.log('\nBulk import and export');
  const csv = 'title,section,category,price,file_format,software,download_url,official_url\n' +
    '"CSV Import One","cinematic","Cinematic LUTs","free","CUBE","DaVinci Resolve;Premiere Pro",' + liveLink + ',https://example.com/one\n' +
    '"CSV Import Two","ai","AI Voice Generators","paid","",  "ElevenLabs",https://example.com/two,https://example.com/two\n' +
    '"Bad Row","not-a-section","Nope","free","","",,\n';
  const imp = await req('/api/admin/import', { method: 'POST', body: { format: 'csv', text: csv } });
  check('CSV import creates valid rows', imp.status === 200 && imp.json.created === 2, JSON.stringify(imp.json));
  check('CSV import reports the bad row', imp.json.failed === 1 && imp.json.errors.length === 1);
  check('imported row is searchable', has((await req('/search?q=CSV%20Import%20One')).text, 'CSV Import One'));
  check('imported software is linked', has((await req('/search?q=CSV%20Import%20Two')).text, 'ElevenLabs'));

  const jsonImp = await req('/api/admin/import', {
    method: 'POST',
    body: { rows: [{ title: 'JSON Import Pack', section: 'commercial', category: 'Product Mockups', price: 'freemium', file_format: 'PSD' }] }
  });
  check('JSON import works', jsonImp.status === 200 && jsonImp.json.created === 1);

  const exported = await req('/api/admin/export');
  check('export returns every table', exported.status === 200 && exported.json.resources.length >= 5 && exported.json.categories.length > 70);

  // ---------------------------------------------------------------- pagination
  console.log('\nPagination and volume');
  for (let i = 0; i < 15; i++) {
    await req('/api/admin/resources', {
      method: 'POST',
      body: { title: `Bulk Test Resource ${i}`, section_id: section.id, category_id: cat.id, price: 'free', file_format: 'ZIP' }
    });
  }
  const p1 = await req('/resources');
  const p2 = await req('/resources?page=2');
  check('page 1 shows a paginated slice', has(p1.text, 'Page 1 of') && !has(p1.text, 'Page 2 of 1'));
  check('page 2 loads', p2.status === 200 && has(p2.text, 'Page 2 of'));

  // ---------------------------------------------------------------- escaping
  console.log('\nSafety');
  const xss = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: '<script>alert(1)</script>', section_id: section.id, category_id: cat.id, summary: '"><img src=x onerror=alert(1)>' }
  });
  check('script-ish title stored but escaped on the page', xss.status === 200 && !has((await req('/resources')).text, '<script>alert(1)</script>'));

  // ---------------------------------------------------------------- messages + settings
  console.log('\nContact form, settings, password');
  const contact = await fetch(BASE + '/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'name=Tester&email=tester%40example.com&subject=Suggest+a+resource&body=Please+add+this+pack',
    redirect: 'manual'
  });
  check('contact form redirects with success', contact.status === 302 && (contact.headers.get('location') || '').includes('notice=sent'));
  const msgs = await req('/api/admin/messages');
  check('message stored and visible in admin', msgs.status === 200 && msgs.json.messages.some((m) => m.body.includes('Please add this pack')));
  const msgId = msgs.json.messages[0].id;
  check('message can be marked read', (await req(`/api/admin/messages/${msgId}/read`, { method: 'POST' })).status === 200);
  check('message can be deleted', (await req(`/api/admin/messages/${msgId}`, { method: 'DELETE' })).status === 200);

  check('settings update', (await req('/api/admin/settings', { method: 'PUT', body: { site_name: 'TEST SITE NAME', site_tagline: 'test tagline' } })).status === 200);
  check('new site name appears on the home page', has((await req('/')).text, 'TEST SITE NAME'));

  const badPw = await req('/api/admin/password', { method: 'POST', body: { current: 'wrong', next: 'another-password-1' } });
  check('password change needs the current password', badPw.status === 403);
  const goodPw = await req('/api/admin/password', { method: 'POST', body: { current: 'correct-horse-9', next: 'another-password-1' } });
  check('password changes', goodPw.status === 200);
  const oldLogin = await req('/api/login', { method: 'POST', body: { password: 'correct-horse-9' } });
  check('old password no longer works', oldLogin.status === 401);
  const newLogin = await req('/api/login', { method: 'POST', body: { password: 'another-password-1' } });
  check('new password works', newLogin.status === 200);

  // ---------------------------------------------------------------- delete
  console.log('\nDelete');
  const del = await req(`/api/admin/resources/${resId}`, { method: 'DELETE' });
  check('resource deleted', del.status === 200);
  check('detail page gone after delete', (await req(`/resource/${resSlug}`)).status === 404);
  check('files removed with the resource', (await db.filesFor(resId)).length === 0);

  // ---------------------------------------------------------------- no-JS admin login
  console.log('\nNo-JS admin login form');
  cookie = '';
  const formLogin = await fetch(BASE + '/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'password=another-password-1',
    redirect: 'manual'
  });
  check('plain form login redirects to /admin', formLogin.status === 302 && (formLogin.headers.get('location') || '') === '/admin');

  // ---------------------------------------------------------------- summary
  console.log(`\n${'='.repeat(56)}`);
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log('  - ' + f));
  }
  const report = [`VIDEO EDITOR ULTIMATE TOOLKIT — end-to-end test run (${db.backend()}${SERVERLESS ? ', serverless entry point' : ''})`, new Date().toISOString(), '', `${pass} passed, ${fail} failed`, '']
    .concat(failures.map((f) => 'FAIL: ' + f))
    .join('\n');
  const resultsFile = SERVERLESS ? 'test-results-serverless.txt' : (USE_POSTGRES ? 'test-results-postgres.txt' : 'test-results.txt');
  fs.writeFileSync(path.join(process.cwd(), resultsFile), report);

  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => linkServer.close(resolve));
  await db.close();
  if (!USE_POSTGRES) { try { fs.rmSync(tmpDb, { force: true }); } catch { /* ignore */ } }
  process.exit(fail ? 1 : 0);
}

main().catch((err) => {
  console.error('\nTest run crashed:', err);
  process.exit(2);
});
