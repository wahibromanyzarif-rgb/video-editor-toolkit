// Browser-level tests: drives the real admin dashboard and public site in Chrome,
// so the client-side JavaScript is covered too (the HTTP suite in test.mjs is not enough).

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const puppeteer = createRequire('/tmp/shotenv/package.json')('puppeteer-core');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 3455;
const BASE = `http://127.0.0.1:${PORT}`;
const DB = path.join(os.tmpdir(), `vet-ui-${Date.now()}.db`);
if (!/^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || '')) process.env.DB_PATH = DB;
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `vet-ui-uploads-${Date.now()}`);
process.env.ADMIN_PASSWORD = 'ui-test-pass-1';

const { createServer } = require(path.join(ROOT, 'src', 'server.js'));
const db = require(path.join(ROOT, 'src', 'db.js'));
const auth = require(path.join(ROOT, 'src', 'auth.js'));

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; failures.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}

async function main() {
  const server = await createServer();
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  // The suite may run against a database another run already touched, so set the password explicitly.
  await db.setSetting('admin_password_hash', auth.hashPassword('ui-test-pass-1'));

  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 950 });
  page.on('dialog', (d) => d.accept());
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));

  console.log('\nSign-in flow');
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
  check('login form is shown', await page.$('input[name="password"]') !== null);
  await page.type('input[name="password"]', 'ui-test-pass-1');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('button[type="submit"]')]);
  check('signs in and lands on the dashboard', (await page.$eval('h1', (el) => el.textContent)).includes('Library dashboard'));

  console.log('\nCreate a resource through the dashboard');
  await page.click('[data-tab="new"]');
  await page.waitForSelector('#resForm', { visible: true });
  await page.type('#resForm [name="title"]', 'Browser Test LUT Pack');
  await page.type('#resForm [name="summary"]', 'Created by the browser test');
  const sectionValue = await page.$$eval('#fSection option', (opts) => {
    const found = opts.find((o) => o.textContent.trim() === 'Cinematic & Professional Editor');
    return found ? found.value : '';
  });
  await page.select('#fSection', sectionValue);
  await page.waitForFunction(() => document.querySelectorAll('#fCategory option').length > 5);
  const catValue = await page.$$eval('#fCategory option', (opts) => {
    const found = opts.find((o) => o.textContent.trim() === 'Cinematic LUTs');
    return found ? found.value : '';
  });
  await page.select('#fCategory', catValue);
  await page.select('#resForm [name="price"]', 'free');
  await page.type('#resForm [name="file_format"]', 'cube');
  await page.type('#resForm [name="official_url"]', 'https://example.com/test');
  await page.click('#resForm button[type="submit"]');
  await page.waitForFunction(() => document.querySelector('.toast') && document.querySelector('.toast').classList.contains('show'), { timeout: 8000 });
  const toastText = await page.$eval('.toast', (el) => el.textContent);
  check('save shows a success toast', /created/i.test(toastText), toastText);
  await page.waitForSelector('#resTable tbody tr', { timeout: 8000 });
  const tableText = await page.$eval('#resTable tbody', (el) => el.textContent);
  check('new resource appears in the admin table', tableText.includes('Browser Test LUT Pack'));

  console.log('\nPublic site reflects it');
  await page.goto(BASE + '/resources', { waitUntil: 'networkidle0' });
  check('card shows on /resources', (await page.content()).includes('Browser Test LUT Pack'));
  await page.goto(BASE + '/sections/cinematic', { waitUntil: 'networkidle0' });
  check('card shows on the cinematic section page', (await page.content()).includes('Browser Test LUT Pack'));

  console.log('\nSearch from the top bar');
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await page.type('.topsearch input', 'browser test');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.keyboard.press('Enter')]);
  check('search results page finds it', (await page.content()).includes('Browser Test LUT Pack'));

  console.log('\nEdit and delete');
  await page.goto(BASE + '/admin#resources', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#resTable tbody tr');
  await page.click('#resTable [data-act="edit"]');
  await page.waitForFunction(() => document.querySelector('#resForm [name="title"]').value.length > 0, { timeout: 8000 });
  await page.click('#resForm [name="title"]', { clickCount: 3 });
  await page.type('#resForm [name="title"]', 'Browser Test LUT Pack v2');
  await page.click('#resForm button[type="submit"]');
  await page.waitForFunction(() => /updated/i.test((document.querySelector('.toast') || {}).textContent || ''), { timeout: 8000 });
  await page.waitForSelector('#resTable tbody tr');
  check('edited title saved', (await page.$eval('#resTable tbody', (el) => el.textContent)).includes('v2'));

  await page.click('#resTable [data-act="delete"]');
  await page.waitForFunction(() => /deleted/i.test((document.querySelector('.toast') || {}).textContent || ''), { timeout: 8000 });
  const afterDelete = await page.$eval('#resTable tbody', (el) => el.textContent);
  check('row removed after delete', !afterDelete.includes('Browser Test LUT Pack'));

  console.log('\nCategories tab');
  await page.click('[data-tab="categories"]');
  await page.waitForSelector('#catForm');
  await page.type('#catForm input[name="name"]', 'Browser Test Shelf');
  await page.click('#catForm button[type="submit"]');
  await page.waitForFunction(() => document.querySelector('#catList').textContent.includes('Browser Test Shelf'), { timeout: 8000 });
  check('category created from the dashboard', (await page.$eval('#catList', (el) => el.textContent)).includes('Browser Test Shelf'));

  console.log('\nLink health and messages tabs render');
  await page.click('[data-tab="links"]');
  await new Promise((r) => setTimeout(r, 600));
  check('link health tab renders a table', await page.$('#linkTable') !== null);
  await page.click('[data-tab="messages"]');
  await new Promise((r) => setTimeout(r, 500));
  check('messages tab renders', (await page.$eval('#msgList', (el) => el.textContent)).length > 0);

  console.log('\nMobile navigation');
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
  const navHidden = await page.evaluate(() => document.body.classList.contains('nav-open'));
  await page.click('#menuBtn');
  await new Promise((r) => setTimeout(r, 350));
  const navOpen = await page.evaluate(() => document.body.classList.contains('nav-open'));
  check('hamburger opens the sidebar on mobile', !navHidden && navOpen);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('no horizontal overflow on mobile', overflow <= 1, 'overflow ' + overflow + 'px');

  check('no JavaScript errors during the run', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  await new Promise((r) => server.close(r));
  await db.close();
  try { fs.rmSync(DB, { force: true }); } catch { /* ignore */ }

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  fs.writeFileSync(path.join(ROOT, 'ui-test-results.txt'),
    `Browser test run ${new Date().toISOString()}\n${pass} passed, ${fail} failed\n` + failures.map((f) => 'FAIL: ' + f).join('\n'));
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
