import crypto from 'node:crypto';

const COOKIE = 'mandre_session';
const MAX_AGE = 60 * 60 * 12;

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

function secret() {
  return process.env.SESSION_SECRET || 'change-me-before-production';
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, encoded) {
  const [algorithm, salt, expected] = String(encoded || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return actual.length === expected.length && crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

function sign(payload) {
  const body = base64url(JSON.stringify(payload));
  const signature = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function readCookie(header) {
  return Object.fromEntries(String(header || '').split(';').map(v => v.trim().split('=').map(decodeURIComponent)).filter(v => v.length === 2));
}

export function createSession(role, subject = '') {
  const token = sign({ role, subject, exp: Math.floor(Date.now() / 1000) + MAX_AGE });
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}`;
}

export function clearSession() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function getSession(req) {
  const token = readCookie(req.headers.cookie)[COOKIE];
  if (!token) return null;
  const [body, signature] = decodeURIComponent(token).split('.');
  if (!body || !signature) return null;
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch { return null; }
}

export function requireAdmin(req, res) {
  const session = getSession(req);
  if (session?.role === 'admin') return session;
  res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Autenticação administrativa necessária' }));
  return null;
}

export { COOKIE };
