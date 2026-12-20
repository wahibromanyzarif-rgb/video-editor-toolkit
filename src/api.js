'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db');
const auth = require('./auth');
const payments = require('./payments');
const { slugify } = require('./seed');

const ROOT = path.join(__dirname, '..');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');

// File uploads write to this machine's disk. On a serverless host there is no disk
// that survives a request, so the feature is switched off rather than silently
// losing files: links are the primary way to attach anything here.
function uploadsEnabled() {
  return !(process.env.VERCEL === '1' || process.env.DISABLE_UPLOADS === '1');
}

// ---------------------------------------------------------------- helpers

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store'
  });
  res.end(body);
}

function ok(res, payload = {}) {
  json(res, 200, { ok: true, ...payload });
}

function fail(res, status, message, extra = {}) {
  json(res, status, { ok: false, error: message, ...extra });
}

function readBody(req, limit = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('Body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
}

function parseMultipart(buffer, boundary) {
  const delimiter = Buffer.from(`--${boundary}`);
  const parts = [];
  let start = buffer.indexOf(delimiter);
  if (start === -1) return { fields: {}, files: [] };
  start += delimiter.length;
  while (start < buffer.length) {
    if (buffer.slice(start, start + 2).toString() === '--') break;
    if (buffer.slice(start, start + 2).toString() === '\r\n') start += 2;
    const next = buffer.indexOf(delimiter, start);
    if (next === -1) break;
    const part = buffer.slice(start, next - 2);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd > -1) {
      const headers = part.slice(0, headerEnd).toString('utf8');
      const content = part.slice(headerEnd + 4);
      const nameMatch = /name="([^"]*)"/i.exec(headers);
      const fileMatch = /filename="([^"]*)"/i.exec(headers);
      const typeMatch = /content-type:\s*([^\r\n]+)/i.exec(headers);
      parts.push({
        name: nameMatch ? nameMatch[1] : '',
        filename: fileMatch ? fileMatch[1] : null,
        contentType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
        data: content
      });
    }
    start = next + delimiter.length;
  }
  const fields = {};
  const files = [];
  for (const p of parts) {
    if (p.filename !== null && p.filename !== undefined) files.push(p);
    else fields[p.name] = p.data.toString('utf8');
  }
  return { fields, files };
}

function cleanUrl(value, { allowRelative = true } = {}) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (allowRelative && v.startsWith('/uploads/')) return v;
  if (/^https?:\/\/[^\s]+$/i.test(v)) return v;
  return null;
}

function safeFileName(name) {
  const base = path.basename(String(name || 'file')).replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80);
  return base || 'file';
}

// ---------------------------------------------------------------- resource validation

async function normaliseResource(input) {
  const errors = [];
  const title = String(input.title || '').trim();
  if (!title) errors.push('Title is required');

  const sectionId = Number(input.section_id) || null;
  if (!sectionId || !(await db.get('SELECT id FROM sections WHERE id = ?', sectionId))) errors.push('Choose a valid specialty');

  const categoryId = Number(input.category_id) || null;
  if (!categoryId || !(await db.get('SELECT id FROM categories WHERE id = ?', categoryId))) errors.push('Choose a valid category');

  const price = ['free', 'freemium', 'paid'].includes(input.price) ? input.price : 'free';
  const status = ['published', 'draft'].includes(input.status) ? input.status : 'published';
  const kind = ['tool', 'file', 'template', 'preset', 'asset', 'audio', 'font', 'footage'].includes(input.kind) ? input.kind : 'file';

  const urls = {};
  for (const field of ['official_url', 'download_url', 'source_url']) {
    const cleaned = cleanUrl(input[field], { allowRelative: field === 'download_url' });
    if (cleaned === null) errors.push(`${field.replace('_', ' ')} must be a full http(s) link or an uploaded file path`);
    urls[field] = cleaned || '';
  }
  const preview = cleanUrl(input.preview_image_url, { allowRelative: true });
  if (preview === null) errors.push('Preview image must be a full http(s) link or an uploaded file path');

  let software = input.software;
  if (typeof software === 'string') software = software.split(',');
  const softwareIds = [];
  for (const raw of software || []) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (await db.get('SELECT id FROM software WHERE id = ?', n)) softwareIds.push(n);
  }

  // Selling on the site: an optional price of its own, separate from the
  // free/paid label (which describes the creator's own pricing).
  const premium = Boolean(input.premium);
  let premiumPrice = '';
  let premiumCurrency = '';
  if (premium) {
    const raw = String(input.premium_price == null ? '' : input.premium_price).trim();
    const amount = Number(raw);
    if (!raw || !Number.isFinite(amount) || amount <= 0) {
      errors.push('A premium resource needs a price greater than zero');
    } else {
      premiumPrice = amount.toFixed(2);
    }
    premiumCurrency = String(input.premium_currency || 'EGP').trim().toUpperCase().slice(0, 3) || 'EGP';
  }

  return {
    errors,
    value: {
      title,
      slug: String(input.slug || '').trim(),
      summary: String(input.summary || '').trim(),
      description: String(input.description || '').trim(),
      section_id: sectionId,
      category_id: categoryId,
      kind,
      price,
      price_note: String(input.price_note || '').trim(),
      official_url: urls.official_url,
      download_url: urls.download_url,
      source_url: urls.source_url,
      file_format: String(input.file_format || '').trim().toUpperCase(),
      file_size: String(input.file_size || '').trim(),
      license_note: String(input.license_note || '').trim(),
      preview_image_url: preview || '',
      tags: String(input.tags || '').trim(),
      status,
      featured: input.featured ? 1 : 0,
      premium: input.premium ? 1 : 0,
      premium_price: premiumPrice,
      premium_currency: premiumCurrency,
      software: softwareIds
    }
  };
}

async function uniqueSlug(base, ignoreId = null) {
  const root = slugify(base) || 'resource';
  let candidate = root;
  let n = 2;
  for (;;) {
    const row = await db.get('SELECT id FROM resources WHERE slug = ?', candidate);
    if (!row || (ignoreId && Number(row.id) === Number(ignoreId))) return candidate;
    candidate = `${root}-${n++}`;
    if (n > 500) return `${root}-${crypto.randomBytes(3).toString('hex')}`;
  }
}

async function saveFiles(resourceId, files) {
  if (!Array.isArray(files)) return 0;
  await db.run('DELETE FROM resource_files WHERE resource_id = ?', resourceId);
  let count = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const url = cleanUrl(f.url, { allowRelative: true });
    if (!url) continue;
    const provider = ['drive', 'dropbox', 'direct', 'upload'].includes(f.provider) ? f.provider : 'direct';
    await db.run(
      'INSERT INTO resource_files (resource_id, label, provider, url, format, size, sort) VALUES (?,?,?,?,?,?,?)',
      resourceId,
      String(f.label || 'Download').slice(0, 120),
      provider,
      url,
      String(f.format || '').toUpperCase(),
      String(f.size || ''),
      i
    );
    count++;
  }
  return count;
}

async function createResource(payload) {
  const { errors, value } = await normaliseResource(payload);
  if (errors.length) return { errors };
  const slug = await uniqueSlug(value.slug || value.title);
  const now = new Date().toISOString();
  const id = await db.insert(
    `INSERT INTO resources (slug,title,summary,description,section_id,category_id,kind,price,price_note,
      official_url,download_url,source_url,file_format,file_size,license_note,preview_image_url,tags,status,featured,
      premium,premium_price,premium_currency,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    slug, value.title, value.summary, value.description, value.section_id, value.category_id, value.kind,
    value.price, value.price_note, value.official_url, value.download_url, value.source_url, value.file_format,
    value.file_size, value.license_note, value.preview_image_url, value.tags, value.status, value.featured,
    value.premium, value.premium_price, value.premium_currency, now, now
  );
  await db.setSoftware(id, value.software);
  await saveFiles(id, payload.files);
  return { id, slug };
}

async function updateResource(id, payload) {
  const existing = await db.resourceById(id);
  if (!existing) return { errors: ['Resource not found'], missing: true };
  const { errors, value } = await normaliseResource(payload);
  if (errors.length) return { errors };
  const slug = value.slug && value.slug !== existing.slug ? await uniqueSlug(value.slug, id) : existing.slug;
  await db.run(
    `UPDATE resources SET slug=?,title=?,summary=?,description=?,section_id=?,category_id=?,kind=?,price=?,price_note=?,
      official_url=?,download_url=?,source_url=?,file_format=?,file_size=?,license_note=?,preview_image_url=?,tags=?,
      status=?,featured=?,premium=?,premium_price=?,premium_currency=?,updated_at=? WHERE id=?`,
    slug, value.title, value.summary, value.description, value.section_id, value.category_id, value.kind,
    value.price, value.price_note, value.official_url, value.download_url, value.source_url, value.file_format,
    value.file_size, value.license_note, value.preview_image_url, value.tags, value.status, value.featured,
    value.premium, value.premium_price, value.premium_currency,
    new Date().toISOString(), id
  );
  await db.setSoftware(id, value.software);
  if (Array.isArray(payload.files)) await saveFiles(id, payload.files);
  return { id, slug };
}

// ---------------------------------------------------------------- link checking

async function checkUrl(url) {
  // Files hosted by this app are checked on disk instead of over the network.
  if (url && url.startsWith('/uploads/')) {
    const rel = url.replace('/uploads/', '');
    const target = path.join(UPLOAD_DIR, rel);
    const exists = target.startsWith(UPLOAD_DIR) && fs.existsSync(target);
    return { status: exists ? 'ok' : 'broken', code: exists ? 200 : 404 };
  }
  const attempt = async (method) => {
    return fetch(url, {
      method,
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
      headers: method === 'GET'
        ? { range: 'bytes=0-2048', 'user-agent': 'VET-LinkCheck/1.0' }
        : { 'user-agent': 'VET-LinkCheck/1.0' }
    });
  };
  try {
    let res = await attempt('HEAD');
    if (res.status === 405 || res.status === 403 || res.status === 501) res = await attempt('GET');
    if (res.status < 400) return { status: 'ok', code: res.status };
    // A bot wall is not a dead link: the page is there, it just refuses automated requests.
    if ([401, 403, 406, 429, 999].includes(res.status)) return { status: 'blocked', code: res.status };
    return { status: 'broken', code: res.status };
  } catch (err) {
    return { status: 'broken', code: 0, error: String(err.message || err).slice(0, 160) };
  }
}

async function checkAllLinks() {
  const rows = await db.all(
    `SELECT f.id, f.url, r.title AS resource_title FROM resource_files f
     JOIN resources r ON r.id = f.resource_id ORDER BY f.id`
  );
  let okCount = 0;
  let broken = 0;
  let blocked = 0;
  for (const row of rows) {
    const result = await checkUrl(row.url);
    if (result.status === 'ok') okCount++;
    else if (result.status === 'blocked') blocked++;
    else broken++;
    await db.run(
      'UPDATE resource_files SET checked_at = ?, check_status = ?, check_code = ? WHERE id = ?',
      new Date().toISOString(), result.status, result.code, row.id
    );
  }
  return { total: rows.length, ok: okCount, broken, blocked };
}

// ---------------------------------------------------------------- import / export

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch === '\r') { /* skip */ }
    else field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

async function findSection(ref) {
  if (!ref) return null;
  const v = String(ref).trim().toLowerCase();
  return db.get(
    'SELECT * FROM sections WHERE lower(slug) = ? OR lower(name) = ? OR lower(short_name) = ?',
    v, v, v
  );
}

async function findCategory(ref, sectionId) {
  if (!ref) return null;
  const v = String(ref).trim().toLowerCase();
  if (sectionId) {
    const own = await db.get(
      'SELECT * FROM categories WHERE section_id = ? AND (lower(slug) = ? OR lower(name) = ?)',
      sectionId, v, v
    );
    if (own) return own;
  }
  return db.get('SELECT * FROM categories WHERE lower(slug) = ? OR lower(name) = ?', v, v);
}

async function uniqueSoftwareSlug(name) {
  const root = slugify(name) || 'software';
  let candidate = root;
  let n = 2;
  while (await db.get('SELECT id FROM software WHERE slug = ?', candidate)) candidate = `${root}-${n++}`;
  return candidate;
}

async function ensureSoftware(name) {
  const v = String(name || '').trim();
  if (!v) return null;
  const found = await db.get('SELECT * FROM software WHERE lower(name) = ? OR lower(slug) = ?', v.toLowerCase(), slugify(v));
  if (found) return found;
  const id = await db.insert('INSERT INTO software (slug, name, sort) VALUES (?,?,?)', await uniqueSoftwareSlug(v), v, 999);
  return { id, name: v };
}

async function importRows(rows) {
  const report = { created: 0, failed: 0, errors: [] };
  for (let index = 0; index < rows.length; index++) {
    const raw = rows[index];
    const section = await findSection(raw.section || raw.specialty);
    const category = await findCategory(raw.category, section ? section.id : null);
    if (!section || !category) {
      report.failed++;
      report.errors.push(`Row ${index + 1}: ${!section ? 'unknown specialty' : 'unknown category'} (${raw.section || raw.specialty || '—'} / ${raw.category || '—'})`);
      continue;
    }
    const swNames = String(raw.software || '').split(/[;,|]/).map((s) => s.trim()).filter(Boolean);
    const software = [];
    for (const name of swNames) {
      const row = await ensureSoftware(name);
      if (row) software.push(row.id);
    }
    const result = await createResource({
      ...raw,
      section_id: section.id,
      category_id: category.id,
      software,
      price: String(raw.price || 'free').toLowerCase(),
      featured: String(raw.featured || '').toLowerCase() === 'true' || raw.featured === 1
    });
    if (result.errors) {
      report.failed++;
      report.errors.push(`Row ${index + 1} (${raw.title || 'untitled'}): ${result.errors.join(', ')}`);
    } else report.created++;
  }
  return report;
}

// ---------------------------------------------------------------- checkout

function validEmail(value) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value || '').trim());
}

function siteOrigin(url) {
  return String(process.env.SITE_URL || url.origin || '').replace(/\/+$/, '');
}

/**
 * Create an order and an EasyKash payment link for it.
 * kind: 'resource' (one premium resource) or 'subscription' (the whole library for
 * subscription_days). Nothing is granted here; only a verified callback does that.
 */
async function checkoutResponse(body, origin) {
  const reply = (status, payload) => ({ status, payload });
  if (!payments.isConfigured()) {
    return reply(503, { ok: false, error: 'Payments are not switched on yet: the EasyKash API key and HMAC secret are missing. Set EASYKASH_API_KEY and EASYKASH_HMAC_SECRET and redeploy.' });
  }
  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
  const mobile = String(body.mobile || '').replace(/[^0-9+]/g, '').slice(0, 20);
  const errors = [];
  if (!name) errors.push('Name is required');
  if (!validEmail(email)) errors.push('A valid email is required');
  if (mobile.replace(/\D/g, '').length < 8) errors.push('A mobile number is required');
  if (errors.length) return reply(400, { ok: false, error: errors.join(', ') });

  const kind = body.kind === 'subscription' ? 'subscription' : 'resource';
  let amount = '';
  let currency = payments.config().currency;
  let resource = null;

  if (kind === 'resource') {
    const resourceId = Number(body.resource_id) || 0;
    resource = resourceId
      ? await db.resourceById(resourceId)
      : await db.resourceBySlug(String(body.slug || ''));
    if (!resource || resource.status !== 'published') return reply(404, { ok: false, error: 'Resource not found' });
    if (!Number(resource.premium)) return reply(400, { ok: false, error: 'That resource is not sold on this site' });
    amount = String(resource.premium_price || '');
    currency = String(resource.premium_currency || currency).toUpperCase();
  } else {
    const price = String(await db.setting('subscription_price', '') || '').trim();
    if (!price || !(Number(price) > 0)) return reply(503, { ok: false, error: 'No subscription price is set' });
    amount = Number(price).toFixed(2);
    currency = String(await db.setting('subscription_currency', '') || currency).toUpperCase();
  }

  const order = await payments.createOrder({
    kind,
    resourceId: resource ? resource.id : null,
    name,
    email,
    mobile,
    amount,
    currency
  });

  try {
    const link = await payments.createPaymentLink({
      amount,
      currency,
      name,
      email,
      mobile,
      redirectUrl: `${String(origin).replace(/\/+$/, '')}/checkout/return`,
      customerReference: order.reference
    });
    await payments.setOrderProviderDetails(order.id, { productCode: link.productCode });
    return reply(200, { ok: true, reference: order.reference, redirectUrl: link.redirectUrl, amount, currency });
  } catch (err) {
    await db.run("UPDATE orders SET status = 'failed' WHERE id = ?", order.id);
    console.error('[payments] create link failed:', err.message);
    return reply(502, { ok: false, error: `EasyKash did not create the payment link: ${err.message}` });
  }
}

// Thin wrapper for the JSON API: same work, written straight to the response.
async function startCheckout(req, res, body, url) {
  const { status, payload } = await checkoutResponse(body, siteOrigin(url));
  return json(res, status, payload);
}

// ---------------------------------------------------------------- route handling

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const seg = parts.slice(1);
  const method = req.method.toUpperCase();
  const isAdminRoute = seg[0] === 'admin';
  const authed = await auth.isAuthed(req);

  try {
    // --- auth
    if (seg[0] === 'login' && method === 'POST') {
      const body = await readJson(req);
      const stored = await db.setting('admin_password_hash', '');
      if (!body.password || !auth.verifyPassword(body.password, stored)) {
        return fail(res, 401, 'Wrong password');
      }
      await auth.pruneSessions();
      const session = await auth.createSession();
      res.setHeader('set-cookie', auth.sessionCookie(session));
      return ok(res);
    }
    if (seg[0] === 'logout' && method === 'POST') {
      await auth.destroySession(req);
      res.setHeader('set-cookie', auth.clearCookie());
      return ok(res);
    }

    if (isAdminRoute && !authed) return fail(res, 401, 'Sign in first');

    // --- meta
    if (seg[0] === 'meta' && method === 'GET') {
      const sections = [];
      for (const s of await db.sections()) {
        sections.push({ ...s, categories: await db.categories({ sectionId: s.id }) });
      }
      return ok(res, {
        backend: db.backend(),
        sections,
        library: await db.categories({ kind: 'library' }),
        software: await db.softwareList(),
        formats: await db.formats(),
        stats: await db.stats(),
        settings: {
          site_name: await db.setting('site_name'),
          site_tagline: await db.setting('site_tagline'),
          contact_email: await db.setting('contact_email'),
          subscription_enabled: await db.setting('subscription_enabled', '0'),
          subscription_price: await db.setting('subscription_price', ''),
          subscription_currency: await db.setting('subscription_currency', 'EGP'),
          subscription_days: await db.setting('subscription_days', '30')
        },
        payments: payments.status()
      });
    }

    // --- admin: resources
    if (isAdminRoute && seg[1] === 'resources' && seg.length === 2 && method === 'GET') {
      const q = url.searchParams;
      const list = await db.listResources({
        q: q.get('q') || '',
        status: q.get('status') || 'all',
        section: q.get('section') || '',
        sort: q.get('sort') || 'newest',
        page: Number(q.get('page')) || 1,
        perPage: Number(q.get('perPage')) || 20
      });
      return ok(res, list);
    }

    if (isAdminRoute && seg[1] === 'resources' && seg.length === 2 && method === 'POST') {
      const body = await readJson(req);
      const result = await createResource(body);
      if (result.errors) return fail(res, 400, result.errors.join(', '), { errors: result.errors });
      return ok(res, result);
    }

    if (isAdminRoute && seg[1] === 'resources' && seg.length === 3) {
      const id = Number(seg[2]);
      if (method === 'GET') {
        const resource = await db.resourceById(id);
        if (!resource) return fail(res, 404, 'Resource not found');
        return ok(res, { resource, files: await db.filesFor(id) });
      }
      if (method === 'PUT') {
        const body = await readJson(req);
        const result = await updateResource(id, body);
        if (result.errors) return fail(res, result.missing ? 404 : 400, result.errors.join(', '), { errors: result.errors });
        return ok(res, result);
      }
      if (method === 'DELETE') {
        const row = await db.get('SELECT id FROM resources WHERE id = ?', id);
        if (!row) return fail(res, 404, 'Resource not found');
        await db.run('DELETE FROM resources WHERE id = ?', id);
        return ok(res, { deleted: id });
      }
    }

    // --- admin: files
    if (isAdminRoute && seg[1] === 'files' && seg.length === 3 && method === 'DELETE') {
      await db.run('DELETE FROM resource_files WHERE id = ?', Number(seg[2]));
      return ok(res);
    }

    // --- admin: upload
    if (isAdminRoute && seg[1] === 'upload' && method === 'POST') {
      if (!uploadsEnabled()) {
        await readBody(req).catch(() => {});
        return fail(res, 501, 'Uploads are switched off on this deployment: it has no disk that survives a request, so an uploaded file would be gone before anyone could download it. Use a Google Drive, Dropbox or direct link instead, in the "Extra download links" field.');
      }
      const contentType = req.headers['content-type'] || '';
      const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
      if (!match) return fail(res, 400, 'Expected a multipart upload');
      const buf = await readBody(req);
      const { files } = parseMultipart(buf, match[1] || match[2]);
      if (!files.length) return fail(res, 400, 'No file in the request');
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const saved = [];
      for (const file of files) {
        const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeFileName(file.filename)}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, name), file.data);
        saved.push({
          url: `/uploads/${name}`,
          name: file.filename,
          size: file.data.length,
          size_label: file.data.length > 1048576 ? `${(file.data.length / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.data.length / 1024))} KB`,
          contentType: file.contentType,
          temporary: true
        });
      }
      return ok(res, { files: saved, note: 'Uploads live on this server\'s disk. On hosts with an ephemeral filesystem they are lost on redeploy — use a Drive/Dropbox/direct link for anything permanent.' });
    }

    // --- admin: categories
    if (isAdminRoute && seg[1] === 'categories') {
      if (seg.length === 2 && method === 'GET') return ok(res, { categories: await db.categories() });
      if (seg.length === 2 && method === 'POST') {
        const body = await readJson(req);
        const name = String(body.name || '').trim();
        if (!name) return fail(res, 400, 'Category name is required');
        const sectionId = body.section_id ? Number(body.section_id) : null;
        if (sectionId && !(await db.get('SELECT id FROM sections WHERE id = ?', sectionId))) return fail(res, 400, 'Unknown specialty');
        const kind = sectionId ? 'section' : 'library';
        const slug = slugify(name);
        const clash = await db.get(
          'SELECT id FROM categories WHERE COALESCE(section_id,0) = ? AND slug = ?',
          sectionId || 0, slug
        );
        if (clash) return fail(res, 409, 'That category already exists here');
        const sort = (await db.get('SELECT COALESCE(MAX(sort),0)+1 AS s FROM categories WHERE COALESCE(section_id,0) = ?', sectionId || 0)).s;
        const id = await db.insert(
          'INSERT INTO categories (slug, name, section_id, kind, sort) VALUES (?,?,?,?,?)',
          slug, name, sectionId, kind, sort
        );
        return ok(res, { id, slug });
      }
      if (seg.length === 3) {
        const id = Number(seg[2]);
        if (method === 'PUT') {
          const body = await readJson(req);
          const name = String(body.name || '').trim();
          if (!name) return fail(res, 400, 'Category name is required');
          await db.run('UPDATE categories SET name = ?, slug = ? WHERE id = ?', name, slugify(name), id);
          return ok(res);
        }
        if (method === 'DELETE') {
          const used = (await db.get('SELECT COUNT(*) AS c FROM resources WHERE category_id = ?', id)).c;
          if (Number(used) > 0) return fail(res, 409, `${used} resource(s) still use this category`);
          await db.run('DELETE FROM categories WHERE id = ?', id);
          return ok(res);
        }
      }
    }

    // --- admin: software
    if (isAdminRoute && seg[1] === 'software') {
      if (seg.length === 2 && method === 'POST') {
        const body = await readJson(req);
        const name = String(body.name || '').trim();
        if (!name) return fail(res, 400, 'Software name is required');
        if (await db.get('SELECT id FROM software WHERE lower(name) = ?', name.toLowerCase())) return fail(res, 409, 'Already in the list');
        const id = await db.insert('INSERT INTO software (slug, name, sort) VALUES (?,?,?)', await uniqueSoftwareSlug(name), name, 999);
        return ok(res, { id });
      }
      if (seg.length === 3 && method === 'DELETE') {
        await db.run('DELETE FROM software WHERE id = ?', Number(seg[2]));
        return ok(res);
      }
    }

    // --- admin: link checks
    if (isAdminRoute && seg[1] === 'check-links' && method === 'POST') {
      return ok(res, await checkAllLinks());
    }
    if (isAdminRoute && seg[1] === 'check-link' && seg.length === 3 && method === 'POST') {
      const id = Number(seg[2]);
      const file = await db.get('SELECT * FROM resource_files WHERE id = ?', id);
      if (!file) return fail(res, 404, 'Link not found');
      const result = await checkUrl(file.url);
      await db.run(
        'UPDATE resource_files SET checked_at = ?, check_status = ?, check_code = ? WHERE id = ?',
        new Date().toISOString(), result.status, result.code, id
      );
      return ok(res, result);
    }
    if (isAdminRoute && seg[1] === 'links' && method === 'GET') {
      const links = await db.all(
        `SELECT f.*, r.title AS resource_title, r.slug AS resource_slug FROM resource_files f
         JOIN resources r ON r.id = f.resource_id ORDER BY f.id DESC LIMIT 500`
      );
      return ok(res, { links });
    }

    // --- admin: messages
    if (isAdminRoute && seg[1] === 'messages') {
      if (seg.length === 2 && method === 'GET') {
        return ok(res, { messages: await db.all('SELECT * FROM messages ORDER BY created_at DESC LIMIT 200') });
      }
      if (seg.length === 4 && method === 'POST') {
        const status = ['new', 'read', 'archived'].includes(seg[3]) ? seg[3] : 'read';
        await db.run('UPDATE messages SET status = ? WHERE id = ?', status, Number(seg[2]));
        return ok(res);
      }
      if (seg.length === 3 && method === 'DELETE') {
        await db.run('DELETE FROM messages WHERE id = ?', Number(seg[2]));
        return ok(res);
      }
    }

    // --- admin: settings + password
    if (isAdminRoute && seg[1] === 'settings' && method === 'PUT') {
      const body = await readJson(req);
      for (const key of ['site_name', 'site_tagline', 'contact_email']) {
        if (body[key] !== undefined) await db.setSetting(key, body[key]);
      }
      return ok(res);
    }
    if (isAdminRoute && seg[1] === 'payments' && method === 'PUT') {
      const body = await readJson(req);
      if (body.subscription_enabled !== undefined) {
        await db.setSetting('subscription_enabled', body.subscription_enabled ? '1' : '0');
      }
      if (body.subscription_price !== undefined) {
        const price = String(body.subscription_price).trim();
        if (price && !(Number(price) > 0)) return fail(res, 400, 'Subscription price must be a number above zero');
        await db.setSetting('subscription_price', price ? Number(price).toFixed(2) : '');
      }
      if (body.subscription_currency !== undefined) {
        const cur = String(body.subscription_currency || '').trim().toUpperCase().slice(0, 3);
        await db.setSetting('subscription_currency', cur || 'EGP');
      }
      if (body.subscription_days !== undefined) {
        const days = Number(body.subscription_days);
        if (days && !(days > 0)) return fail(res, 400, 'Days must be a positive number');
        await db.setSetting('subscription_days', days ? String(Math.round(days)) : '30');
      }
      return ok(res, { payments: payments.status() });
    }

    if (isAdminRoute && seg[1] === 'password' && method === 'POST') {
      const body = await readJson(req);
      if (!auth.verifyPassword(body.current || '', await db.setting('admin_password_hash', ''))) return fail(res, 403, 'Current password is wrong');
      if (!body.next || String(body.next).length < 8) return fail(res, 400, 'New password needs at least 8 characters');
      await auth.setAdminPassword(body.next);
      return ok(res);
    }

    // --- admin: import / export
    if (isAdminRoute && seg[1] === 'import' && method === 'POST') {
      const body = await readJson(req);
      let rows = [];
      if (body.format === 'csv' || (typeof body.text === 'string' && !Array.isArray(body.rows))) {
        const table = parseCsv(String(body.text || ''));
        if (!table.length) return fail(res, 400, 'CSV is empty');
        const header = table[0].map((h) => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
        rows = table.slice(1).map((cells) => {
          const row = {};
          header.forEach((h, i) => (row[h] = cells[i] !== undefined ? String(cells[i]).trim() : ''));
          return row;
        });
      } else {
        rows = Array.isArray(body.rows) ? body.rows : [];
      }
      if (!rows.length) return fail(res, 400, 'Nothing to import');
      return ok(res, await importRows(rows));
    }
    if (isAdminRoute && seg[1] === 'export' && method === 'GET') {
      return ok(res, {
        exported_at: new Date().toISOString(),
        sections: await db.all('SELECT * FROM sections'),
        categories: await db.all('SELECT * FROM categories'),
        software: await db.all('SELECT * FROM software'),
        resources: await db.all('SELECT * FROM resources ORDER BY id'),
        resource_software: await db.all('SELECT * FROM resource_software'),
        resource_files: await db.all('SELECT * FROM resource_files')
      });
    }

    // ---------------------------------------------------------------- payments
    if (seg[0] === 'checkout' && method === 'POST') {
      const body = await readJson(req);
      return await startCheckout(req, res, body, url);
    }

    // EasyKash posts here after a successful payment. The HMAC is checked before
    // anything is trusted; the order is only marked paid when it matches.
    if (seg[0] === 'easykash' && seg[1] === 'callback' && method === 'POST') {
      const raw = await readBody(req);
      const text = raw.toString('utf8');
      let payload = {};
      try {
        payload = JSON.parse(text || '{}');
      } catch {
        // Some providers post form-encoded bodies; accept that shape too.
        payload = Object.fromEntries(new URLSearchParams(text));
      }
      if (!payments.verifyCallback(payload)) {
        console.warn('[payments] callback rejected: signature mismatch');
        return fail(res, 400, 'Invalid signature');
      }
      const order = await payments.orderByReference(String(payload.customerReference || ''));
      if (!order) return fail(res, 404, 'Unknown order');
      if (String(payload.status || '').toUpperCase() === 'PAID') {
        await payments.markPaid(order, {
          easykashRef: payload.easykashRef,
          paymentMethod: payload.PaymentMethod,
          voucher: payload.voucher,
          payload
        });
      }
      return ok(res, { reference: order.reference });
    }

    if (seg[0] === 'access' && seg[1] === 'restore' && method === 'POST') {
      const body = await readJson(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Enter the email you paid with');
      const order = await payments.findPaidOrderByEmail(email);
      if (!order) return fail(res, 404, 'No paid order found for that email');
      res.setHeader('set-cookie', payments.accessCookie(await payments.issueAccess(email)));
      return ok(res, { email });
    }

    if (seg[0] === 'access' && seg[1] === 'logout' && method === 'POST') {
      res.setHeader('set-cookie', payments.clearAccessCookie());
      return ok(res);
    }

    if (seg[0] === 'access' && seg.length === 1 && method === 'GET') {
      const access = await payments.accessFromRequest(req);
      return ok(res, { access: await payments.accessSummary(access), payments: payments.status() });
    }

    // --- admin: orders
    if (isAdminRoute && seg[1] === 'orders' && seg.length === 2 && method === 'GET') {
      return ok(res, {
        orders: await payments.listOrders(200),
        summary: await payments.ordersSummary(),
        payments: payments.status()
      });
    }
    if (isAdminRoute && seg[1] === 'orders' && seg.length === 3 && method === 'POST') {
      const body = await readJson(req);
      const next = String(body.status || '').toLowerCase();
      if (!['pending', 'paid', 'failed', 'canceled', 'refunded'].includes(next)) return fail(res, 400, 'Unknown status');
      const order = await db.get('SELECT * FROM orders WHERE id = ?', Number(seg[2]));
      if (!order) return fail(res, 404, 'Order not found');
      await db.run('UPDATE orders SET status = ? WHERE id = ?', next, order.id);
      return ok(res, { id: order.id, status: next });
    }

    return fail(res, 404, 'Unknown API route');
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error('[api]', err);
    return fail(res, status, err.message || 'Server error');
  }
}

module.exports = { handleApi, checkUrl, createResource, updateResource, normaliseResource, parseCsv, uploadsEnabled, checkoutResponse, siteOrigin, UPLOAD_DIR };
