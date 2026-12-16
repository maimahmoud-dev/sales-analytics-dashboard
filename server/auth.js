'use strict';
const crypto = require('crypto');

const SECRET = process.env.SESSION_SECRET || 'mai-dashboard-dev-secret';
const COOKIE = 'mai_session';
const TTL_MS = 1000 * 60 * 60 * 8;

const DEMO_USER = {
  email: (process.env.DASHBOARD_EMAIL || 'demo@maistore.dev').toLowerCase(),
  password: process.env.DASHBOARD_PASSWORD || 'mai1234',
  name: 'مي محمود'
};

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}

function issueToken(email) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + TTL_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, mac] = token.split('.');
  const expected = sign(payload);
  if (mac.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(header = '') {
  return header.split(';').reduce((acc, part) => {
    const index = part.indexOf('=');
    if (index === -1) return acc;
    acc[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    return acc;
  }, {});
}

function currentUser(req) {
  const token = parseCookies(req.headers.cookie || '')[COOKIE];
  const session = verifyToken(token);
  if (!session) return null;
  return { email: session.email, name: DEMO_USER.name };
}

function setSessionCookie(res, email) {
  const token = issueToken(email);
  const secure = process.env.NODE_ENV === 'production' || process.env.RENDER ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(TTL_MS / 1000)}${secure}`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  req.user = user;
  next();
}

function checkCredentials(email, password) {
  const candidate = String(email || '').trim().toLowerCase();
  if (candidate !== DEMO_USER.email) return false;
  const a = Buffer.from(String(password || ''));
  const b = Buffer.from(DEMO_USER.password);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = { currentUser, setSessionCookie, clearSessionCookie, requireAuth, checkCredentials, DEMO_USER };
