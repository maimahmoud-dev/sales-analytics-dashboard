'use strict';
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db } = require('./db');

const SECRET = process.env.SESSION_SECRET || 'mai-dashboard-dev-secret';
const COOKIE = 'mai_session';
const TTL_MS = 1000 * 60 * 60 * 8;

// Demo account: stays on the login card so portfolio visitors can look around.
const DEMO = {
  email: String(process.env.DASHBOARD_EMAIL || 'demo@maistore.dev').trim().toLowerCase(),
  password: process.env.DASHBOARD_PASSWORD || 'mai1234',
  name: 'زائر تجريبي'
};

// Owner account: created from the environment, never printed anywhere.
const ADMIN = {
  email: String(process.env.DASHBOARD_ADMIN_EMAIL || 'admin@maistore.dev').trim().toLowerCase(),
  password: process.env.DASHBOARD_ADMIN_PASSWORD || '',
  name: 'مي محمود'
};

// bcrypt hash of the owner password. The plaintext only exists in Mai's vault;
// setting DASHBOARD_ADMIN_PASSWORD replaces it (and rotates it on the next boot).
const DEFAULT_ADMIN_HASH = '$2a$12$6fEo2bsLuIc9FQiHabPoeejc3UYF3luJRrkHBYT2SSJY2yBK.5/RO';

const ROLE_ADMIN = 'admin';
const ROLE_VIEWER = 'viewer';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    active: !!row.active,
    created_at: row.created_at,
    last_login_at: row.last_login_at,
    seeded: row.seeded || null
  };
}

function findByEmail(email) {
  const key = String(email || '').trim().toLowerCase();
  if (!key) return null;
  return db.prepare('SELECT * FROM users WHERE email = ?').get(key) || null;
}

function findById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id)) || null;
}

function activeAdmins() {
  return db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1").get().n;
}

// ---------- sessions ----------
function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('base64url');
}

function issueToken(user) {
  const payload = Buffer.from(JSON.stringify({ uid: user.id, email: user.email, exp: Date.now() + TTL_MS })).toString('base64url');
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

// The user is re-read on every request, so deactivating someone ends their
// session on the next call instead of waiting for the cookie to expire.
function currentUser(req) {
  const token = parseCookies(req.headers.cookie || '')[COOKIE];
  const session = verifyToken(token);
  if (!session || !session.uid) return null;
  const row = findById(session.uid);
  if (!row || !row.active) return null;
  return publicUser(row);
}

function setSessionCookie(res, user) {
  const token = issueToken(user);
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

function requireAdmin(req, res, next) {
  const user = req.user || currentUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  if (user.role !== ROLE_ADMIN) return res.status(403).json({ error: 'الصفحة دي للأدمن بس' });
  req.user = user;
  next();
}

// ---------- credentials ----------
async function checkCredentials(email, password) {
  const row = findByEmail(email);
  if (!row || !row.active) return null;
  const ok = await bcrypt.compare(String(password || ''), row.password_hash);
  if (!ok) return null;
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  return publicUser(row);
}

// ---------- seeding ----------
async function seedUsers() {
  const now = new Date().toISOString();

  if (!findByEmail(DEMO.email)) {
    db.prepare(`INSERT INTO users (email, name, password_hash, role, active, created_at, seeded)
                VALUES (?, ?, ?, ?, 1, ?, 'demo')`)
      .run(DEMO.email, DEMO.name, await bcrypt.hash(DEMO.password, 10), ROLE_VIEWER, now);
    console.log(`[auth] seeded demo account ${DEMO.email}`);
  }

  const existing = findByEmail(ADMIN.email);
  if (!existing) {
    const hash = ADMIN.password ? await bcrypt.hash(ADMIN.password, 10) : DEFAULT_ADMIN_HASH;
    db.prepare(`INSERT INTO users (email, name, password_hash, role, active, created_at, seeded)
                VALUES (?, ?, ?, ?, 1, ?, 'admin')`)
      .run(ADMIN.email, ADMIN.name, hash, ROLE_ADMIN, now);
    console.log(`[auth] seeded admin account ${ADMIN.email}`);
  } else if (ADMIN.password && existing.seeded === 'admin' && !(await bcrypt.compare(ADMIN.password, existing.password_hash))) {
    // Env password changed: rotate it, but leave a password set another way alone.
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .run(await bcrypt.hash(ADMIN.password, 10), existing.id);
    console.log(`[auth] rotated admin password for ${ADMIN.email}`);
  }
}

// The public demo account, used by the /demo entry point on the portfolio.
function demoAccount() {
  const row = findByEmail(DEMO.email);
  if (!row || !row.active) return null;
  return publicUser(row);
}

// ---------- user management ----------
function listUsers() {
  return db.prepare('SELECT * FROM users ORDER BY created_at ASC, id ASC').all().map(publicUser);
}

async function createUser({ name, email, password, role }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
  const cleanRole = role === ROLE_ADMIN ? ROLE_ADMIN : ROLE_VIEWER;
  if (!EMAIL_RE.test(cleanEmail)) throw httpError(400, 'اكتب إيميل صحيح');
  if (String(password || '').length < 8) throw httpError(400, 'كلمة المرور لازم 8 حروف على الأقل');
  if (findByEmail(cleanEmail)) throw httpError(409, 'الإيميل ده مستخدم بالفعل');
  const hash = await bcrypt.hash(String(password), 10);
  const info = db.prepare(`INSERT INTO users (email, name, password_hash, role, active, created_at)
                           VALUES (?, ?, ?, ?, 1, ?)`)
    .run(cleanEmail, cleanName, hash, cleanRole, new Date().toISOString());
  return publicUser(findById(info.lastInsertRowid));
}

async function updateUser(id, patch = {}, actor) {
  const row = findById(id);
  if (!row) throw httpError(404, 'المستخدم مش موجود');
  const next = { active: row.active ? 1 : 0, role: row.role, name: row.name, password_hash: row.password_hash };

  if (patch.name !== undefined) next.name = String(patch.name).trim() || row.name;
  if (patch.role !== undefined) next.role = patch.role === ROLE_ADMIN ? ROLE_ADMIN : ROLE_VIEWER;
  if (patch.active !== undefined) next.active = patch.active ? 1 : 0;
  if (patch.password) {
    if (String(patch.password).length < 8) throw httpError(400, 'كلمة المرور لازم 8 حروف على الأقل');
    next.password_hash = await bcrypt.hash(String(patch.password), 10);
  }

  if (actor && actor.id === row.id) {
    if (!next.active) throw httpError(400, 'مش تقدر توقف حسابك انت');
    if (next.role !== ROLE_ADMIN) throw httpError(400, 'مش تقدر تشيل صلاحية الأدمن من نفسك');
  }
  if (row.role === ROLE_ADMIN && (next.role !== ROLE_ADMIN || !next.active) && activeAdmins() <= 1) {
    throw httpError(400, 'لازم يفضل أدمن واحد على الأقل');
  }
  if (row.seeded === 'demo' && !next.active) {
    throw httpError(400, 'حساب الدخول التجريبي لازم يفضل شغال للبورتفوليو');
  }

  db.prepare('UPDATE users SET name = ?, role = ?, active = ?, password_hash = ? WHERE id = ?')
    .run(next.name, next.role, next.active, next.password_hash, row.id);
  return publicUser(findById(row.id));
}

function deleteUser(id, actor) {
  const row = findById(id);
  if (!row) throw httpError(404, 'المستخدم مش موجود');
  if (actor && actor.id === row.id) throw httpError(400, 'مش تقدر تحذف حسابك انت');
  if (row.seeded === 'demo') throw httpError(400, 'حساب الدخول التجريبي مينفعش يتمسح');
  if (row.role === ROLE_ADMIN && activeAdmins() <= 1) throw httpError(400, 'لازم يفضل أدمن واحد على الأقل');
  db.prepare('DELETE FROM users WHERE id = ?').run(row.id);
  return { ok: true, id: row.id };
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

module.exports = {
  DEMO,
  ADMIN,
  currentUser,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  requireAdmin,
  checkCredentials,
  seedUsers,
  demoAccount,
  listUsers,
  createUser,
  updateUser,
  deleteUser
};
