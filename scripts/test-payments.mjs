// Payments end-to-end tests.
//
// Boots the real server against a throwaway database, points the EasyKash client at
// a stub that speaks the documented API (POST /api/directpayv1/pay and
// POST /api/cash-api/inquire), and drives the whole flow over HTTP:
// premium resource -> buy form -> payment link -> callback -> entitlement -> download.
//
// Run with: npm run test:payments

import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
const tmpDb = path.join(os.tmpdir(), `vet-pay-${Date.now()}.db`);
process.env.DB_PATH = tmpDb;
process.env.AUTO_SEED = '0';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `vet-pay-up-${Date.now()}`);
delete process.env.DATABASE_URL;

// EasyKash stub. It keeps the payments it was asked to create and answers the
// inquiry endpoint from a set of references marked paid.
const STUB_PORT = 3996;
const stubPayments = new Map(); // customerReference -> { amount, currency, productCode }
const stubPaid = new Set();

function stub() {
  return http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const url = new URL(req.url, 'http://127.0.0.1');
      const json = (code, payload) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(JSON.stringify(payload));
      };
      if (url.pathname === '/api/directpayv1/pay' && req.method === 'POST') {
        if (req.headers.authorization !== 'test-api-key') return json(401, { message: 'bad key' });
        const payload = JSON.parse(body || '{}');
        const productCode = `PRD${stubPayments.size + 1001}`;
        stubPayments.set(String(payload.customerReference), {
          amount: payload.amount,
          currency: payload.currency,
          productCode,
          name: payload.name,
          redirectUrl: payload.redirectUrl
        });
        return json(200, { redirectUrl: `http://127.0.0.1:${STUB_PORT}/DirectPayV1/${productCode}` });
      }
      if (url.pathname === '/api/cash-api/inquire' && req.method === 'POST') {
        const payload = JSON.parse(body || '{}');
        const ref = String(payload.customerReference);
        const p = stubPayments.get(ref);
        if (!p) return json(404, { message: 'unknown reference' });
        const paid = stubPaid.has(ref);
        return json(200, {
          PaymentMethod: 'Credit & Debit Card',
          Amount: String(p.amount),
          BuyerName: p.name || 'Test Buyer',
          BuyerEmail: '',
          BuyerMobile: '',
          status: paid ? 'PAID' : 'NEW',
          voucher: '',
          easykashRef: paid ? `EK${ref}` : ''
        });
      }
      return json(404, { message: 'not found' });
    });
  });
}

process.env.EASYKASH_API_KEY = 'test-api-key';
process.env.EASYKASH_HMAC_SECRET = 'test-hmac-secret';
process.env.EASYKASH_BASE_URL = `http://127.0.0.1:${STUB_PORT}`;
process.env.EASYKASH_CURRENCY = 'EGP';
process.env.SITE_URL = 'http://127.0.0.1:3995';

const { createServer } = require('../src/server.js');
const db = require('../src/db.js');
const auth = require('../src/auth.js');
const payments = require('../src/payments.js');

const PORT = 3995;
const BASE = `http://127.0.0.1:${PORT}`;
let cookie = '';
let accessCookie = '';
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
  if (accessCookie) headers.cookie = [headers.cookie, accessCookie].filter(Boolean).join('; ');
  let body = options.body;
  if (body && typeof body === 'object' && !(body instanceof URLSearchParams)) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  } else if (body instanceof URLSearchParams) {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    body = body.toString();
  }
  const res = await fetch(BASE + pathname, { method: options.method || 'GET', headers, body, redirect: 'manual' });
  const setCookie = res.headers.get('set-cookie') || '';
  const adminMatch = /vet_session=[^;]+/.exec(setCookie);
  if (adminMatch) cookie = adminMatch[0];
  const accessMatch = /vet_access=[^;]+/.exec(setCookie);
  if (accessMatch) accessCookie = accessMatch[0];
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* html */
  }
  return { status: res.status, text, json, headers: res.headers };
}

function sign(payload, secret) {
  const fields = ['ProductCode', 'Amount', 'ProductType', 'PaymentMethod', 'status', 'easykashRef', 'customerReference'];
  return crypto.createHmac('sha512', secret).update(fields.map((k) => String(payload[k] ?? '')).join('')).digest('hex');
}

async function main() {
  const stubServer = stub();
  await new Promise((r) => stubServer.listen(STUB_PORT, '127.0.0.1', r));

  const server = await createServer();
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  await db.setSetting('admin_password_hash', auth.hashPassword('pay-tests-1'));
  console.log(`\nServer up on ${BASE} (${db.backend()}), EasyKash stub on :${STUB_PORT}\n`);

  const meta = (await req('/api/meta')).json;
  const section = meta.sections[0];
  const cat = section.categories[0];

  // ---------------------------------------------------------------- setup
  console.log('Setup');
  await req('/api/login', { method: 'POST', body: { password: 'pay-tests-1' } });
  check('admin signed in', (await req('/api/admin/resources')).status === 200);

  const liveLink = 'http://127.0.0.1:3998/premium-pack.zip';
  const created = await req('/api/admin/resources', {
    method: 'POST',
    body: {
      title: 'Premium Pack',
      summary: 'A pack that is sold on the site',
      section_id: section.id,
      category_id: cat.id,
      price: 'paid',
      premium: 1,
      premium_price: '250',
      premium_currency: 'EGP',
      files: [{ label: 'Pack download', provider: 'direct', url: liveLink, format: 'ZIP', size: '1 GB' }]
    }
  });
  check('premium resource created', created.status === 200 && created.json.id > 0, JSON.stringify(created.json).slice(0, 160));
  const resId = created.json.id;
  const resSlug = created.json.slug;
  const files = await db.filesFor(resId);
  check('premium price stored', (await db.resourceById(resId)).premium_price === '250.00');
  const bad = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'No price premium', section_id: section.id, category_id: cat.id, premium: 1, premium_price: '' }
  });
  check('premium without a price is rejected', bad.status === 400 && /price/i.test(bad.json.error || ''), JSON.stringify(bad.json));

  // ---------------------------------------------------------------- paywall
  console.log('\nPaywall');
  const page = await req(`/resource/${resSlug}`);
  check('resource page renders', page.status === 200);
  check('buy form is shown', page.text.includes('Buy this resource') && page.text.includes('Pay 250.00 EGP'));
  check('the real download link is not in the HTML', !page.text.includes(liveLink));
  const goBefore = await req(`/go/${files[0].id}`);
  check('download redirects to the paywall', goBefore.status === 302 && (goBefore.headers.get('location') || '').includes('notice=locked'), goBefore.headers.get('location'));

  // ---------------------------------------------------------------- checkout
  console.log('\nCheckout');
  const form = new URLSearchParams({ kind: 'resource', slug: resSlug, name: 'Test Buyer', email: 'buyer@example.com', mobile: '01012345678' });
  const start = await req('/checkout/start', { method: 'POST', body: form });
  check('checkout redirects to EasyKash', start.status === 302 && (start.headers.get('location') || '').startsWith(`http://127.0.0.1:${STUB_PORT}/DirectPayV1/`), start.headers.get('location'));
  const order = await db.get('SELECT * FROM orders ORDER BY id DESC LIMIT 1');
  check('an order was created and is pending', Boolean(order) && order.status === 'pending' && order.amount === '250.00' && order.currency === 'EGP');
  check('the order carries the buyer', order && order.buyer_email === 'buyer@example.com');
  check('the payment link was stored against the order', Boolean(order && order.product_code));

  const missing = await req('/checkout/start', { method: 'POST', body: new URLSearchParams({ kind: 'resource', slug: resSlug, name: '', email: 'nope', mobile: '1' }) });
  check('checkout validates the buyer details', missing.status === 400 && /email/i.test(missing.text));

  // ---------------------------------------------------------------- callback
  console.log('\nCallback');
  const callbackPayload = {
    ProductCode: order.product_code,
    PaymentMethod: 'Credit & Debit Card',
    ProductType: 'Direct Pay',
    Amount: '250.00',
    BuyerEmail: 'buyer@example.com',
    BuyerMobile: '01012345678',
    BuyerName: 'Test Buyer',
    Timestamp: '1700000000',
    status: 'PAID',
    voucher: '',
    easykashRef: 'EK-REF-1',
    VoucherData: 'Direct Pay',
    customerReference: order.reference
  };
  const forged = await req('/api/easykash/callback', { method: 'POST', body: { ...callbackPayload, signatureHash: 'a'.repeat(128) } });
  check('a callback with a bad signature is refused', forged.status === 400, `${forged.status} ${forged.text.slice(0, 80)}`);
  check('the order is still pending after a forged callback', (await db.get('SELECT status FROM orders WHERE id = ?', order.id)).status === 'pending');

  const signed = { ...callbackPayload, signatureHash: sign(callbackPayload, 'test-hmac-secret') };
  const good = await req('/api/easykash/callback', { method: 'POST', body: signed });
  check('a correctly signed callback is accepted', good.status === 200, `${good.status} ${good.text.slice(0, 120)}`);
  const paidOrder = await db.get('SELECT * FROM orders WHERE id = ?', order.id);
  check('the order is marked paid', paidOrder.status === 'paid' && Boolean(paidOrder.paid_at));
  check('the payment reference is stored', paidOrder.easykash_ref === 'EK-REF-1');
  const entitlements = await db.all('SELECT * FROM entitlements WHERE order_id = ?', order.id);
  check('an entitlement was granted', entitlements.length === 1 && Number(entitlements[0].resource_id) === resId);
  const again = await req('/api/easykash/callback', { method: 'POST', body: signed });
  check('a repeated callback does not double-grant', again.status === 200 && (await db.all('SELECT * FROM entitlements WHERE order_id = ?', order.id)).length === 1);

  // ---------------------------------------------------------------- access
  console.log('\nAccess');
  const restore = await req('/access/restore', { method: 'POST', body: new URLSearchParams({ email: 'buyer@example.com' }) });
  check('restore signs the buyer in', restore.status === 302 && Boolean(accessCookie), restore.headers.get('location'));
  const goAfter = await req(`/go/${files[0].id}`);
  check('the buyer can download', goAfter.status === 302 && goAfter.headers.get('location') === liveLink, goAfter.headers.get('location'));
  const pageOwned = await req(`/resource/${resSlug}`);
  check('the page shows the resource as owned', pageOwned.text.includes('You own this'));
  const otherEmail = await req('/access/restore', { method: 'POST', body: new URLSearchParams({ email: 'stranger@example.com' }) });
  check('an unknown email is refused', otherEmail.status === 302 && (otherEmail.headers.get('location') || '').includes('no-order'));
  const accessApi = await req('/api/access');
  check('the access API lists the purchase', accessApi.json.access.resources.some((r) => Number(r.id) === resId));

  // ---------------------------------------------------------------- return route
  console.log('\nReturn from EasyKash');
  accessCookie = '';
  const start2 = await req('/checkout/start', { method: 'POST', body: new URLSearchParams({ kind: 'resource', slug: resSlug, name: 'Second Buyer', email: 'second@example.com', mobile: '01099999999' }) });
  const order2 = await db.get('SELECT * FROM orders ORDER BY id DESC LIMIT 1');
  stubPaid.add(order2.reference);
  const back = await req(`/checkout/return?status=success&customerReference=${encodeURIComponent(order2.reference)}&providerRefNum=123`);
  check('the return route sends the buyer back to the resource', back.status === 302 && (back.headers.get('location') || '').includes('notice=paid'), back.headers.get('location'));
  check('the inquiry confirmed the order', (await db.get('SELECT status FROM orders WHERE id = ?', order2.id)).status === 'paid');
  check('the return route set an access cookie', Boolean(accessCookie));
  const goSecond = await req(`/go/${files[0].id}`);
  check('the second buyer can download too', goSecond.status === 302 && goSecond.headers.get('location') === liveLink);

  // ---------------------------------------------------------------- subscription
  console.log('\nSubscription');
  accessCookie = '';
  await req('/api/admin/payments', { method: 'PUT', body: { subscription_enabled: 1, subscription_price: '400', subscription_currency: 'EGP', subscription_days: '30' } });
  const other = await req('/api/admin/resources', {
    method: 'POST',
    body: { title: 'Second Premium Pack', section_id: section.id, category_id: cat.id, premium: 1, premium_price: '100', premium_currency: 'EGP', files: [{ label: 'Pack', provider: 'direct', url: 'http://127.0.0.1:3998/second.zip' }] }
  });
  const otherFiles = await db.filesFor(other.json.id);
  const sub = await req('/checkout/start', { method: 'POST', body: new URLSearchParams({ kind: 'subscription', name: 'Sub Buyer', email: 'sub@example.com', mobile: '01055555555' }) });
  check('subscription checkout starts', sub.status === 302, `${sub.status} ${sub.text.slice(0, 120)}`);
  const subOrder = await db.get('SELECT * FROM orders ORDER BY id DESC LIMIT 1');
  check('subscription order is priced from settings', subOrder.kind === 'subscription' && subOrder.amount === '400.00');
  const subPayload = {
    ProductCode: subOrder.product_code,
    PaymentMethod: 'Mobile Wallet',
    ProductType: 'Subscription',
    Amount: '400.00',
    BuyerEmail: 'sub@example.com',
    BuyerMobile: '01055555555',
    BuyerName: 'Sub Buyer',
    Timestamp: '1700000001',
    status: 'PAID',
    voucher: '',
    easykashRef: 'EK-SUB-1',
    VoucherData: 'Subscription',
    customerReference: subOrder.reference
  };
  await req('/api/easykash/callback', { method: 'POST', body: { ...subPayload, signatureHash: sign(subPayload, 'test-hmac-secret') } });
  const subEnt = await db.all("SELECT * FROM entitlements WHERE kind = 'subscription'");
  check('subscription entitlement has an expiry', subEnt.length === 1 && Boolean(subEnt[0].expires_at));
  await req('/access/restore', { method: 'POST', body: new URLSearchParams({ email: 'sub@example.com' }) });
  const subGo = await req(`/go/${otherFiles[0].id}`);
  check('a subscription unlocks a different premium resource', subGo.status === 302 && subGo.headers.get('location') === 'http://127.0.0.1:3998/second.zip', subGo.headers.get('location'));
  const accessPage = await req('/access');
  check('the access page shows the subscription', accessPage.text.includes('Subscription active until'));

  // ---------------------------------------------------------------- admin
  console.log('\nAdmin orders');
  const adminOrders = await req('/api/admin/orders');
  check('the orders API lists the orders', adminOrders.status === 200 && adminOrders.json.orders.length >= 3);
  check('revenue counts only paid orders', Number(adminOrders.json.summary.paid.EGP) === 900, JSON.stringify(adminOrders.json.summary.paid));
  const dashboard = await req('/admin');
  check('the dashboard has an Orders tab', dashboard.text.includes('data-tab="orders"') && dashboard.text.includes('Orders and revenue'));
  check('the dashboard shows the paid revenue', dashboard.text.includes('900.00 EGP'));
  const refund = await req(`/api/admin/orders/${order2.id}`, { method: 'POST', body: { status: 'refunded' } });
  check('an order can be marked refunded', refund.status === 200 && (await db.get('SELECT status FROM orders WHERE id = ?', order2.id)).status === 'refunded');
  check('revenue drops after the refund', Number((await req('/api/admin/orders')).json.summary.paid.EGP) === 650);

  // ---------------------------------------------------------------- disabled
  console.log('\nPayments switched off');
  accessCookie = '';
  const savedKey = process.env.EASYKASH_API_KEY;
  const savedSecret = process.env.EASYKASH_HMAC_SECRET;
  delete process.env.EASYKASH_API_KEY;
  delete process.env.EASYKASH_HMAC_SECRET;
  const off = await req('/checkout/start', { method: 'POST', body: new URLSearchParams({ kind: 'resource', slug: resSlug, name: 'X', email: 'x@example.com', mobile: '01000000000' }) });
  check('checkout refuses when the keys are missing', off.status === 503 && /not switched on/i.test(off.text));
  const stillThere = await req(`/resource/${resSlug}`);
  check('the site still works with payments off', stillThere.status === 200 && stillThere.text.includes('Payments are not switched on yet'));
  check('payments.status() reports the gap', payments.isConfigured() === false);
  process.env.EASYKASH_API_KEY = savedKey;
  process.env.EASYKASH_HMAC_SECRET = savedSecret;

  // ---------------------------------------------------------------- summary
  console.log(`\n${'='.repeat(56)}`);
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log('  - ' + f));
  }
  const report = ['EditVault — payments test run', new Date().toISOString(), '', `${pass} passed, ${fail} failed`, '']
    .concat(failures.map((f) => 'FAIL: ' + f))
    .join('\n');
  fs.writeFileSync(path.join(process.cwd(), 'test-results-payments.txt'), report);

  await new Promise((r) => server.close(r));
  await new Promise((r) => stubServer.close(r));
  await db.close();
  fs.rmSync(tmpDb, { force: true });
  process.exit(fail ? 1 : 0);
}

main().catch((err) => {
  console.error('\nPayments test run crashed:', err);
  process.exit(2);
});
