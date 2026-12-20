'use strict';

// EasyKash payments.
//
// Everything here follows EasyKash's published API documentation
// (https://easykash.gitbook.io/easykash-apis-documentation). Where the docs do not
// say something, the code does not invent it: it is marked TODO below and in
// PAYMENTS.md.
//
// Two calls are documented and used:
//   POST {base}/api/directpayv1/pay     create a payment link  (header: authorization: <API key>)
//   POST {base}/api/cash-api/inquire    ask what happened to a payment
//
// The callback EasyKash sends to the merchant's Callback URL carries a signatureHash:
// HMAC-SHA512 (hex) over ProductCode + Amount + ProductType + PaymentMethod + status +
// easykashRef + customerReference, concatenated in that order, keyed with the HMAC
// Secret Key from Integration Settings.

const crypto = require('node:crypto');
const db = require('./db');

const DEFAULT_BASE_URL = 'https://back.easykash.net';

function config() {
  return {
    apiKey: String(process.env.EASYKASH_API_KEY || '').trim(),
    hmacSecret: String(process.env.EASYKASH_HMAC_SECRET || '').trim(),
    baseUrl: String(process.env.EASYKASH_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    currency: String(process.env.EASYKASH_CURRENCY || 'EGP').toUpperCase()
  };
}

// The site works with payments switched off: no keys, no checkout, everything else
// behaves exactly as before.
function isConfigured() {
  const c = config();
  return Boolean(c.apiKey && c.hmacSecret);
}

function status() {
  const c = config();
  return {
    configured: isConfigured(),
    hasApiKey: Boolean(c.apiKey),
    hasHmacSecret: Boolean(c.hmacSecret),
    baseUrl: c.baseUrl,
    currency: c.currency
  };
}

// ---------------------------------------------------------------- EasyKash API

async function post(path, body) {
  const c = config();
  if (!c.apiKey) throw Object.assign(new Error('EasyKash API key is not set'), { code: 'not_configured' });
  const res = await fetch(c.baseUrl + path, {
    method: 'POST',
    headers: { authorization: c.apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000)
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const message = (json && (json.message || json.error || json.title)) || text.slice(0, 300) || `HTTP ${res.status}`;
    throw Object.assign(new Error(`EasyKash ${path} failed (${res.status}): ${message}`), {
      code: 'provider_error',
      status: res.status,
      body: json || text.slice(0, 500)
    });
  }
  return json || {};
}

/**
 * Create a payment link. The buyer is sent to the returned `redirectUrl`.
 * Documented body fields: amount, currency, paymentOptions, cashExpiry, name,
 * email, mobile, redirectUrl, customerReference.
 * TODO (not in the docs): nothing here sets a product/subscription type; EasyKash's
 * Pay API has no subscription parameter. A subscription is sold here as a one-off
 * payment that grants time-limited access (see grantFor()).
 */
async function createPaymentLink({ amount, currency, name, email, mobile, redirectUrl, customerReference, paymentOptions, cashExpiry }) {
  const c = config();
  const body = {
    amount: Number(amount),
    currency: String(currency || c.currency).toUpperCase(),
    name,
    email,
    mobile,
    redirectUrl,
    customerReference
  };
  if (Array.isArray(paymentOptions) && paymentOptions.length) body.paymentOptions = paymentOptions;
  if (cashExpiry) body.cashExpiry = Number(cashExpiry);
  const json = await post('/api/directpayv1/pay', body);
  // The docs show the response as { "redirectUrl": "https://www.easykash.net/DirectPayV1/{productCode}" }.
  const url = json.redirectUrl || json.redirectURL || '';
  if (!url) throw Object.assign(new Error('EasyKash did not return a redirectUrl'), { code: 'provider_error', body: json });
  const productCode = (url.split('/').filter(Boolean).pop() || '').trim();
  return { redirectUrl: url, productCode };
}

/** Ask EasyKash what happened to a payment. status: NEW | PAID | DELIVERED | FAILED | EXPIRED | CANCELED | REFUNDED */
async function inquire(customerReference) {
  const json = await post('/api/cash-api/inquire', { customerReference });
  return {
    status: String(json.status || '').toUpperCase(),
    amount: json.Amount != null ? String(json.Amount) : '',
    paymentMethod: json.PaymentMethod || '',
    easykashRef: json.easykashRef ? String(json.easykashRef) : '',
    voucher: json.voucher ? String(json.voucher) : '',
    buyerName: json.BuyerName || '',
    buyerEmail: json.BuyerEmail || '',
    buyerMobile: json.BuyerMobile || ''
  };
}

// ---------------------------------------------------------------- signature

const SIGNED_FIELDS = ['ProductCode', 'Amount', 'ProductType', 'PaymentMethod', 'status', 'easykashRef', 'customerReference'];

function callbackSignature(payload, secret) {
  const data = SIGNED_FIELDS.map((k) => (payload[k] == null ? '' : String(payload[k]))).join('');
  return crypto.createHmac('sha512', secret).update(data).digest('hex');
}

/** True only when every signed field is present and the HMAC matches. */
function verifyCallback(payload, secret = config().hmacSecret) {
  if (!secret || !payload || typeof payload !== 'object') return false;
  const given = String(payload.signatureHash || '').toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(given)) return false;
  if (SIGNED_FIELDS.some((k) => payload[k] == null || payload[k] === '')) return false;
  const expected = callbackSignature(payload, secret);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(given, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------------- access cookie

const ACCESS_COOKIE = 'vet_access';
const ACCESS_DAYS = 180;

async function accessSecret() {
  let secret = await db.setting('access_secret', '');
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    await db.setSetting('access_secret', secret);
  }
  return secret;
}

function signAccess(email, secret, expires) {
  const payload = `${email}|${expires}`;
  const mac = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${Buffer.from(email, 'utf8').toString('base64url')}.${expires}.${mac}`;
}

function readAccess(value, secret) {
  if (!value || typeof value !== 'string') return null;
  const parts = value.split('.');
  if (parts.length !== 3) return null;
  const [b64, expires, mac] = parts;
  let email = '';
  try {
    email = Buffer.from(b64, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const expected = crypto.createHmac('sha256', secret).update(`${email}|${expires}`).digest('base64url');
  if (expected.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(mac))) return null;
  if (Number(expires) < Date.now()) return null;
  return { email, expires: Number(expires) };
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

async function accessFromRequest(req) {
  const secret = await accessSecret();
  return readAccess(parseCookies(req)[ACCESS_COOKIE], secret);
}

function accessCookie(value) {
  const maxAge = ACCESS_DAYS * 86400;
  return `${ACCESS_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearAccessCookie() {
  return `${ACCESS_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

async function issueAccess(email) {
  const secret = await accessSecret();
  const expires = Date.now() + ACCESS_DAYS * 864e5;
  return signAccess(email, secret, expires);
}

// ---------------------------------------------------------------- orders

function newReference() {
  return `EV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

async function createOrder({ kind, resourceId = null, name, email, mobile, amount, currency }) {
  const reference = newReference();
  const id = await db.insert(
    `INSERT INTO orders (reference, kind, resource_id, buyer_name, buyer_email, buyer_mobile, amount, currency, status, provider, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    reference, kind, resourceId, name, email, mobile, String(amount), currency, 'pending', 'easykash', new Date().toISOString()
  );
  return { id, reference };
}

async function orderByReference(reference) {
  return db.get('SELECT * FROM orders WHERE reference = ?', reference);
}

async function setOrderProviderDetails(orderId, { productCode, status }) {
  if (productCode) await db.run('UPDATE orders SET product_code = ? WHERE id = ?', productCode, orderId);
  if (status) await db.run('UPDATE orders SET status = ? WHERE id = ?', status, orderId);
}

/**
 * Mark an order paid and grant what it bought. Safe to call twice: the second call
 * sees status 'paid' and only makes sure the entitlement exists.
 */
async function markPaid(order, details = {}) {
  const fresh = await db.get('SELECT * FROM orders WHERE id = ?', order.id);
  if (!fresh) return null;
  if (fresh.status !== 'paid') {
    await db.run(
      `UPDATE orders SET status = 'paid', paid_at = ?, easykash_ref = ?, payment_method = ?, voucher = ?, callback_payload = ? WHERE id = ?`,
      new Date().toISOString(),
      details.easykashRef || fresh.easykash_ref || '',
      details.paymentMethod || fresh.payment_method || '',
      details.voucher || fresh.voucher || '',
      details.payload ? JSON.stringify(details.payload) : fresh.callback_payload || '',
      order.id
    );
  }
  const existing = await db.get('SELECT id FROM entitlements WHERE order_id = ?', order.id);
  if (!existing) {
    const expiresAt =
      fresh.kind === 'subscription'
        ? new Date(Date.now() + Number(await db.setting('subscription_days', '30') || 30) * 864e5).toISOString()
        : null;
    await db.insert(
      'INSERT INTO entitlements (order_id, kind, resource_id, email, expires_at, created_at) VALUES (?,?,?,?,?,?)',
      order.id, fresh.kind, fresh.resource_id, String(fresh.buyer_email || '').toLowerCase(), expiresAt, new Date().toISOString()
    );
  }
  return db.get('SELECT * FROM orders WHERE id = ?', order.id);
}

async function entitlementsFor(email) {
  const list = await db.all('SELECT * FROM entitlements WHERE lower(email) = ?', String(email || '').toLowerCase());
  const now = Date.now();
  return list.filter((e) => !e.expires_at || new Date(e.expires_at).getTime() > now);
}

/** Does this visitor have access to this resource? Subscription covers everything. */
async function canAccess(access, resourceId) {
  if (!access || !access.email) return false;
  const list = await entitlementsFor(access.email);
  return list.some(
    (e) => e.kind === 'subscription' || (e.kind === 'resource' && Number(e.resource_id) === Number(resourceId))
  );
}

async function accessSummary(access) {
  if (!access || !access.email) return null;
  const list = await entitlementsFor(access.email);
  if (!list.length) return { email: access.email, subscription: null, resources: [] };
  const sub = list.find((e) => e.kind === 'subscription');
  const resourceIds = list.filter((e) => e.kind === 'resource' && e.resource_id).map((e) => Number(e.resource_id));
  const resources = [];
  for (const id of resourceIds) {
    const r = await db.get('SELECT id, slug, title FROM resources WHERE id = ?', id);
    if (r) resources.push(r);
  }
  return { email: access.email, subscription: sub ? { expires_at: sub.expires_at } : null, resources };
}

async function findPaidOrderByEmail(email) {
  return db.get("SELECT * FROM orders WHERE lower(buyer_email) = ? AND status = 'paid' ORDER BY paid_at DESC", String(email || '').toLowerCase());
}

async function ordersSummary() {
  const cast = db.backend() === 'postgres' ? 'SUM(amount::numeric)' : 'SUM(CAST(amount AS REAL))';
  const rows = await db.all(`SELECT status, currency, COUNT(*) AS c, ${cast} AS total FROM orders GROUP BY status, currency`);
  const paid = {};
  const counts = {};
  for (const r of rows) {
    counts[r.status] = (counts[r.status] || 0) + Number(r.c);
    if (r.status === 'paid') paid[r.currency] = (paid[r.currency] || 0) + Number(r.total || 0);
  }
  return { counts, paid };
}

async function listOrders(limit = 100) {
  return db.all('SELECT * FROM orders ORDER BY id DESC LIMIT ?', Number(limit) || 100);
}

module.exports = {
  config,
  status,
  isConfigured,
  createPaymentLink,
  inquire,
  verifyCallback,
  callbackSignature,
  SIGNED_FIELDS,
  ACCESS_COOKIE,
  accessSecret,
  accessFromRequest,
  accessCookie,
  clearAccessCookie,
  issueAccess,
  createOrder,
  orderByReference,
  setOrderProviderDetails,
  markPaid,
  entitlementsFor,
  canAccess,
  accessSummary,
  findPaidOrderByEmail,
  ordersSummary,
  listOrders
};
