'use strict';

// Serverless entry point.
//
// The same router that src/server.js listens on is exposed here as a single
// (req, res) handler, which is what Vercel's Node runtime calls. Nothing about
// the app changes: it still talks to Postgres through DATABASE_URL, still serves
// the same pages, and still has the admin area.
//
// Two things are different on a serverless host:
//   - boot runs once per warm instance, so prepare() has to be cheap and safe to
//     run several times at once (the Postgres advisory lock in db.init handles it)
//   - there is no writable disk, so uploads are refused and ADMIN_PASSWORD has to
//     come from the environment (see src/server.js and src/api.js)

const { router, prepare } = require('./server');

let ready = null;

function ensureReady() {
  if (!ready) {
    ready = prepare().catch((err) => {
      // Let the next request try again: a cold database should not poison the instance.
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function handler(req, res) {
  try {
    await ensureReady();
  } catch (err) {
    console.error('[boot] database boot failed:', err.message);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    }
    return res.end('The library could not reach its database. Check DATABASE_URL in the deployment settings, then redeploy.');
  }

  try {
    await router(req, res);
  } catch (err) {
    console.error('[error]', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<h1>500</h1><p>Something broke on the server. Check the logs.</p>');
    } else {
      res.end();
    }
  }
}

module.exports = { handler, ensureReady };
