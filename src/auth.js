'use strict';

const crypto = require('node:crypto');
const db = require('./db');

const COOKIE = 'vet_session';
const SESSION_DAYS = 14;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

async function adminPasswordSet() {
  return Boolean(await db.setting('admin_password_hash', ''));
}

async function setAdminPassword(password) {
  await db.setSetting('admin_password_hash', hashPassword(password));
}

// Returns the generated password when one had to be created, otherwise null.
async function ensureAdminPassword() {
  if (await adminPasswordSet()) return null;
  const generated = crypto.randomBytes(9).toString('base64url');
  await setAdminPassword(generated);
  return generated;
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

async function createSession() {
  const id = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 864e5);
  await db.run(
    'INSERT INTO sessions (id, created_at, expires_at) VALUES (?,?,?)',
    id, now.toISOString(), expires.toISOString()
  );
  return { id, expires };
}

async function sessionFromRequest(req) {
  const cookies = parseCookies(req);
  const id = cookies[COOKIE];
  if (!id) return null;
  const row = await db.get('SELECT * FROM sessions WHERE id = ?', id);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.run('DELETE FROM sessions WHERE id = ?', id);
    return null;
  }
  return row;
}

async function isAuthed(req) {
  return Boolean(await sessionFromRequest(req));
}

function sessionCookie(session) {
  const maxAge = Math.floor((session.expires.getTime() - Date.now()) / 1000);
  return `${COOKIE}=${session.id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

async function destroySession(req) {
  const cookies = parseCookies(req);
  if (cookies[COOKIE]) await db.run('DELETE FROM sessions WHERE id = ?', cookies[COOKIE]);
}

async function pruneSessions() {
  await db.run('DELETE FROM sessions WHERE expires_at < ?', new Date().toISOString());
}

module.exports = {
  hashPassword,
  verifyPassword,
  adminPasswordSet,
  setAdminPassword,
  ensureAdminPassword,
  createSession,
  sessionFromRequest,
  isAuthed,
  sessionCookie,
  clearCookie,
  destroySession,
  pruneSessions,
  parseCookies
};
