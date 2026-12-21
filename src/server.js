'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const db = require('./db');
const content = require('./content');
const auth = require('./auth');
const pages = require('./pages');
const api = require('./api');
const { handleApi } = api;
const payments = require('./payments');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');
// Serverless hosts (Vercel and friends) give the code a read-only filesystem apart
// from /tmp. Nothing here may depend on writing next to the code there.
const READ_ONLY_FS = process.env.VERCEL === '1' || process.env.READ_ONLY_FS === '1';

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8'
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers });
  res.end(body);
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { location, ...headers });
  res.end();
}

function serveFile(res, filePath) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'content-length': stat.size,
    'cache-control': ext === '.css' || ext === '.js' ? 'public, max-age=300' : 'public, max-age=86400'
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function parseFormBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      const params = new URLSearchParams(body);
      const out = {};
      for (const [k, v] of params) out[k] = v;
      resolve(out);
    });
  });
}

async function router(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const method = req.method.toUpperCase();
  const params = Object.fromEntries(url.searchParams.entries());

  if (pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, backend: db.backend(), uptime: process.uptime() }));
  }

  if (pathname === '/robots.txt') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    return res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${url.origin}/sitemap.xml\n`);
  }

  if (pathname === '/sitemap.xml') {
    const urls = ['/', '/resources', '/free', '/premium', '/about', '/search'];
    for (const s of await db.sections()) {
      urls.push(`/sections/${s.slug}`);
      for (const c of await db.categories({ sectionId: s.id })) urls.push(`/sections/${s.slug}/${c.slug}`);
    }
    const all = await db.listResources({ perPage: 96, status: 'published' });
    all.items.forEach((r) => urls.push(`/resource/${r.slug}`));
    res.writeHead(200, { 'content-type': 'application/xml' });
    return res.end(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
        .map((u) => `<url><loc>${url.origin}${u}</loc></url>`)
        .join('')}</urlset>`
    );
  }

  if (pathname.startsWith('/public/')) {
    const rel = pathname.replace('/public/', '');
    const file = path.join(ROOT, 'public', rel);
    if (!file.startsWith(path.join(ROOT, 'public'))) return send(res, 403, 'Forbidden');
    if (serveFile(res, file)) return;
    return send(res, 404, 'Not found');
  }

  if (pathname.startsWith('/uploads/')) {
    const rel = pathname.replace('/uploads/', '');
    const file = path.join(UPLOAD_DIR, rel);
    if (!file.startsWith(UPLOAD_DIR)) return send(res, 403, 'Forbidden');
    if (serveFile(res, file)) return;
    return send(res, 404, 'Not found');
  }

  if (pathname.startsWith('/go/')) {
    const id = Number(pathname.split('/')[2]);
    const file = await db.get('SELECT * FROM resource_files WHERE id = ?', id);
    if (!file) return send(res, 404, 'Link not found');
    const resource = await db.resourceById(file.resource_id);
    // A resource sold on this site keeps its download behind a paid order.
    if (resource && Number(resource.premium)) {
      const access = await payments.accessFromRequest(req);
      if (!(await payments.canAccess(access, resource.id))) {
        return redirect(res, `/resource/${resource.slug}?notice=locked`);
      }
    }
    await db.run('UPDATE resources SET download_count = download_count + 1 WHERE id = ?', file.resource_id);
    return redirect(res, file.url);
  }

  // ---------------------------------------------------------------- payments
  if (pathname === '/checkout/start' && method === 'POST') {
    const form = await parseFormBody(req);
    const { status, payload } = await api.checkoutResponse(form, api.siteOrigin(url));
    if (payload.ok && payload.redirectUrl) return redirect(res, payload.redirectUrl);
    return send(res, status, await pages.checkoutErrorPage(payload.error || 'The payment could not be started.', form.slug || ''));
  }

  // EasyKash sends the buyer back here with status, providerRefNum and customerReference.
  // The redirect is only a hint: the order is confirmed with the inquiry API before
  // access is granted.
  if (pathname === '/checkout/return') {
    const reference = String(params.customerReference || '');
    const order = reference ? await payments.orderByReference(reference) : null;
    const backTo = async (notice) => {
      if (!order) return redirect(res, `/access?notice=${notice}`);
      if (order.kind === 'resource' && order.resource_id) {
        const r = await db.get('SELECT slug FROM resources WHERE id = ?', order.resource_id);
        if (r) return redirect(res, `/resource/${r.slug}?notice=${notice}`);
      }
      return redirect(res, `/access?notice=${notice}`);
    };
    if (!order) return redirect(res, '/access?notice=unknown');

    const state = String(params.status || '').toLowerCase();
    if (state === 'failed') {
      await db.run("UPDATE orders SET status = 'failed' WHERE id = ? AND status = 'pending'", order.id);
      return backTo('failed');
    }
    if (!payments.isConfigured()) return backTo('pending');
    try {
      const info = await payments.inquire(order.reference);
      if (info.status === 'PAID' || info.status === 'DELIVERED') {
        await payments.markPaid(order, {
          easykashRef: info.easykashRef,
          paymentMethod: info.paymentMethod,
          voucher: info.voucher,
          payload: info
        });
        const fresh = await payments.orderByReference(order.reference);
        res.setHeader('set-cookie', payments.accessCookie(await payments.issueAccess(fresh.buyer_email)));
        return backTo('paid');
      }
      if (info.status === 'CANCELED' || info.status === 'EXPIRED') {
        await db.run("UPDATE orders SET status = 'canceled' WHERE id = ? AND status = 'pending'", order.id);
        return backTo('failed');
      }
    } catch (err) {
      console.error('[payments] inquiry failed:', err.message);
    }
    return backTo('pending');
  }

  if (pathname === '/access' && method === 'GET') {
    const access = await payments.accessFromRequest(req);
    return send(res, 200, await pages.accessPage(await payments.accessSummary(access), params.notice || '', payments.status()));
  }
  if (pathname === '/access/restore' && method === 'POST') {
    const form = await parseFormBody(req);
    const email = String(form.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return redirect(res, '/access?notice=bad-email');
    const order = await payments.findPaidOrderByEmail(email);
    if (!order) return redirect(res, '/access?notice=no-order');
    res.writeHead(302, { location: '/access?notice=restored', 'set-cookie': payments.accessCookie(await payments.issueAccess(email)) });
    return res.end();
  }
  if (pathname === '/access/logout') {
    res.writeHead(302, { location: '/access?notice=signed-out', 'set-cookie': payments.clearAccessCookie() });
    return res.end();
  }

  if (pathname.startsWith('/api/')) return handleApi(req, res, url);

  if (pathname === '/contact' && method === 'POST') {
    const form = await parseFormBody(req);
    const body = String(form.body || '').trim();
    if (!body) return redirect(res, '/about?notice=error');
    await db.run(
      'INSERT INTO messages (name, email, subject, body, status, created_at) VALUES (?,?,?,?,?,?)',
      String(form.name || '').slice(0, 120),
      String(form.email || '').slice(0, 160),
      String(form.subject || 'Message').slice(0, 160),
      body.slice(0, 5000),
      'new',
      new Date().toISOString()
    );
    return redirect(res, '/about?notice=sent');
  }

  if (pathname === '/admin/login' && method === 'POST') {
    const form = await parseFormBody(req);
    const stored = await db.setting('admin_password_hash', '');
    if (auth.verifyPassword(form.password || '', stored)) {
      const session = await auth.createSession();
      return redirect(res, '/admin', { 'set-cookie': auth.sessionCookie(session) });
    }
    return send(res, 401, await pages.adminLogin('Wrong password. Try again.'));
  }

  if (pathname === '/admin/logout') {
    await auth.destroySession(req);
    return redirect(res, '/admin', { 'set-cookie': auth.clearCookie() });
  }

  if (pathname === '/' || pathname === '') return send(res, 200, await pages.home());

  if (pathname === '/admin') {
    return (await auth.isAuthed(req))
      ? send(res, 200, await pages.adminDashboard())
      : send(res, 200, await pages.adminLogin());
  }

  if (pathname === '/resources') {
    return send(res, 200, await pages.listPage({
      title: 'All Resources',
      subtitle: 'Everything in the library, across all five specialties and the central asset taxonomy.',
      active: 'all',
      params
    }));
  }
  if (pathname === '/free') {
    return send(res, 200, await pages.listPage({
      title: 'Free Resources',
      subtitle: 'Free and freemium only: open-source tools, free packs and everything with a usable free tier.',
      active: 'free',
      params,
      fixedPrice: 'free',
      eyebrow: 'Library · free'
    }));
  }
  if (pathname === '/premium') {
    return send(res, 200, await pages.listPage({
      title: 'Premium Resources',
      subtitle: 'Paid packs and pro tools. Every item links to the creator or vendor — nothing is re-uploaded here.',
      active: 'premium',
      params,
      fixedPrice: 'paid',
      eyebrow: 'Library · premium'
    }));
  }
  if (pathname === '/search') return send(res, 200, await pages.searchPage(params));
  if (pathname === '/favorites') return send(res, 200, await pages.favoritesPage());
  if (pathname === '/about') return send(res, 200, await pages.aboutPage(params.notice || ''));

  const sectionMatch = /^\/sections\/([^/]+)$/.exec(pathname);
  if (sectionMatch) {
    const html = await pages.sectionPage(sectionMatch[1], params);
    return html ? send(res, 200, html) : send(res, 404, await pages.notFound());
  }

  const catMatch = /^\/sections\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (catMatch) {
    const html = await pages.categoryPage(catMatch[1], catMatch[2], params);
    return html ? send(res, 200, html) : send(res, 404, await pages.notFound());
  }

  const resMatch = /^\/resource\/([^/]+)$/.exec(pathname);
  if (resMatch) {
    const access = await payments.accessFromRequest(req);
    const html = await pages.resourcePage(resMatch[1], { access, notice: params.notice || '' });
    return html ? send(res, 200, html) : send(res, 404, await pages.notFound());
  }

  return send(res, 404, await pages.notFound());
}

// Everything that has to happen once before the first request: connect, create the
// schema, make sure there is an admin password, and fill an empty library.
// On a long-running server this runs once; on a serverless host it runs once per
// warm instance, so it has to be cheap and safe to run more than once at a time.
async function prepare() {
  const backend = await db.init();

  const passwordAlreadySet = await auth.adminPasswordSet();
  let generated = null;
  if (!passwordAlreadySet && process.env.ADMIN_PASSWORD) {
    await auth.setAdminPassword(process.env.ADMIN_PASSWORD);
    console.log('[admin] admin password taken from ADMIN_PASSWORD');
  } else if (!passwordAlreadySet) {
    generated = await auth.ensureAdminPassword();
  }
  if (generated && !READ_ONLY_FS) {
    fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
    fs.writeFileSync(
      path.join(ROOT, 'data', 'admin-credentials.txt'),
      `VIDEO EDITOR ULTIMATE TOOLKIT - initial admin password\n\nPassword: ${generated}\n\nSign in at /admin and change this in Settings.\n`
    );
    console.log(`[admin] initial password: ${generated}  (saved to data/admin-credentials.txt)`);
  } else if (generated) {
    console.warn('[admin] no admin password was stored yet and ADMIN_PASSWORD is empty. A random one was generated, but this deployment has no writable disk to save it to, so nobody can read it. Set ADMIN_PASSWORD in the environment and redeploy.');
  }

  if (!READ_ONLY_FS) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  // A fresh database (a new Neon project, for example) starts empty; fill it so the
  // site is never a blank shelf. Set AUTO_SEED=0 to skip this. The lock keeps two
  // cold instances from loading the same 53 resources twice.
  if (process.env.AUTO_SEED !== '0') {
    try {
      const seeded = await db.withLock('vet-content-seed', () => content.seedIfEmpty((line) => console.log(line)));
      if (seeded && seeded.created) {
        console.log(`[content] loaded ${seeded.created} resources${seeded.errors.length ? `, ${seeded.errors.length} skipped` : ''}`);
      }
    } catch (err) {
      console.error('[content] seed on boot failed:', err.message);
    }
  }

  return backend;
}

async function createServer() {
  const backend = await prepare();

  const server = http.createServer((req, res) => {
    router(req, res).catch((err) => {
      console.error('[error]', err);
      if (!res.headersSent) send(res, 500, '<h1>500</h1><p>Something broke on the server. Check the logs.</p>');
      else res.end();
    });
  });
  server.backend = backend;
  return server;
}

if (require.main === module) {
  createServer().then((server) => {
    server.listen(PORT, HOST, () => {
      console.log(`VIDEO EDITOR ULTIMATE TOOLKIT running on http://localhost:${PORT} (${server.backend})`);
    });
    const shutdown = () => {
      server.close(async () => {
        await db.close();
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
}

module.exports = { createServer, prepare, router, READ_ONLY_FS };
