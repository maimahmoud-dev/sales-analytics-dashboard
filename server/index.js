'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const { db } = require('./db');
const { syncFromStore, getSyncMeta, STORE_API_URL } = require('./sync');
const {
  currentUser, setSessionCookie, clearSessionCookie, requireAuth, requireAdmin, checkCredentials,
  seedUsers, demoAccount, listUsers, createUser, updateUser, deleteUser
} = require('./auth');

const app = express();
const PORT = process.env.PORT || 4100;
app.use(express.json({ limit: '20kb' }));
const SYNC_INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS || 120000);

const RANGES = { '7d': 7, '30d': 30, '90d': 90, '12m': 366 };
const rangeDays = (range) => RANGES[range] || 30;

function periodBounds(range) {
  const days = rangeDays(range);
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const prevEnd = new Date(start);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - (days - 1));
  const iso = (date) => date.toISOString().slice(0, 10);
  return { days, start: iso(start), end: iso(end), prevStart: iso(prevStart), prevEnd: iso(prevEnd) };
}

const dayOf = "substr(o.order_date, 1, 10)";

const orderTotals = (from, to) => db.prepare(`
  SELECT
    COUNT(*) AS orders_total,
    COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN 1 ELSE 0 END), 0) AS orders,
    COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS revenue,
    COALESCE(SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled
  FROM orders o
  WHERE ${dayOf} BETWEEN ? AND ?
`).get(from, to);

const itemTotals = (from, to) => db.prepare(`
  SELECT COALESCE(SUM(oi.qty), 0) AS units,
         COALESCE(SUM(oi.qty * oi.unit_price), 0) AS item_revenue,
         COALESCE(SUM(oi.qty * oi.unit_cost), 0) AS cost
  FROM order_items oi JOIN orders o ON o.id = oi.order_id
  WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
`).get(from, to);

const delta = (current, previous) => {
  if (!previous) return current ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
};


// ---------- auth ----------
const attempts = new Map();
function throttle(ip) {
  const now = Date.now();
  const entry = attempts.get(ip) || { count: 0, reset: now + 60000 };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + 60000; }
  entry.count += 1;
  attempts.set(ip, entry);
  return entry.count > 10;
}

app.post('/api/auth/login', async (req, res) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  if (throttle(ip)) return res.status(429).json({ error: 'محاولات كتير، استنى دقيقة وجرب تاني' });
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'اكتب الإيميل وكلمة المرور' });
  try {
    const user = await checkCredentials(email, password);
    if (!user) return res.status(401).json({ error: 'الإيميل أو كلمة المرور غير صحيحة' });
    setSessionCookie(res, user);
    res.json({ ok: true, user });
  } catch (error) {
    console.error('[auth] login failed', error);
    res.status(500).json({ error: 'مش قادر أسجل الدخول دلوقتي، جرب تاني' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ authenticated: false });
  res.json({ authenticated: true, user });
});

// ---------- users (admin only) ----------
const userRoutes = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error('[users]', error);
    res.status(status).json({ error: error.message || 'حصل خطأ' });
  }
};

app.get('/api/users', requireAuth, requireAdmin, (req, res) => {
  res.json({ users: listUsers(), me: req.user });
});

app.post('/api/users', requireAuth, requireAdmin, userRoutes(async (req, res) => {
  const { name, email, password, role } = req.body || {};
  const user = await createUser({ name, email, password, role });
  res.status(201).json({ ok: true, user });
}));

app.patch('/api/users/:id', requireAuth, requireAdmin, userRoutes(async (req, res) => {
  const user = await updateUser(req.params.id, req.body || {}, req.user);
  res.json({ ok: true, user });
}));

app.delete('/api/users/:id', requireAuth, requireAdmin, (req, res) => {
  try {
    res.json(deleteUser(req.params.id, req.user));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'حصل خطأ' });
  }
});

app.get('/api/health', (req, res) => {
  const meta = getSyncMeta();
  res.json({ ok: true, service: 'sales-analytics-dashboard', source: STORE_API_URL, last_sync_at: meta.last_sync_at, orders: meta.order_count, time: new Date().toISOString() });
});

app.post('/api/refresh', requireAuth, requireAdmin, async (req, res) => {
  const result = await syncFromStore();
  res.json({ ...result, meta: getSyncMeta() });
});

app.get('/api/overview', requireAuth, (req, res) => {
  const range = String(req.query.range || '30d');
  const { days, start, end, prevStart, prevEnd } = periodBounds(range);

  const current = orderTotals(start, end);
  const previous = orderTotals(prevStart, prevEnd);
  const items = itemTotals(start, end);
  const prevItems = itemTotals(prevStart, prevEnd);

  const aov = current.orders ? current.revenue / current.orders : 0;
  const prevAov = previous.orders ? previous.revenue / previous.orders : 0;
  const margin = items.item_revenue ? ((items.item_revenue - items.cost) / items.item_revenue) * 100 : 0;
  const prevMargin = prevItems.item_revenue ? ((prevItems.item_revenue - prevItems.cost) / prevItems.item_revenue) * 100 : 0;
  const cancelRate = current.orders_total ? (current.cancelled / current.orders_total) * 100 : 0;
  const prevCancelRate = previous.orders_total ? (previous.cancelled / previous.orders_total) * 100 : 0;

  const bucket = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
  const series = db.prepare(`
    SELECT
      CASE ?
        WHEN 'day' THEN ${dayOf}
        WHEN 'week' THEN date(${dayOf}, 'weekday 0', '-6 days')
        ELSE substr(${dayOf}, 1, 7)
      END AS bucket,
      COUNT(*) AS orders,
      SUM(o.total) AS revenue,
      SUM(o.subtotal) AS items_revenue
    FROM orders o
    WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
    GROUP BY bucket ORDER BY bucket
  `).all(bucket, start, end);

  const byChannel = db.prepare(`
    SELECT o.channel AS channel, COUNT(*) AS orders, SUM(o.total) AS revenue
    FROM orders o
    WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
    GROUP BY o.channel ORDER BY revenue DESC
  `).all(start, end);

  const byCategory = db.prepare(`
    SELECT p.category AS category, SUM(oi.qty) AS units, SUM(oi.qty * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
    GROUP BY p.category ORDER BY revenue DESC
  `).all(start, end);

  const byGovernorate = db.prepare(`
    SELECT o.governorate AS governorate, COUNT(*) AS orders, SUM(o.total) AS revenue
    FROM orders o
    WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
    GROUP BY o.governorate ORDER BY revenue DESC LIMIT 6
  `).all(start, end);

  const topProducts = db.prepare(`
    SELECT p.name AS name, p.category AS category, SUM(oi.qty) AS units,
      SUM(oi.qty * oi.unit_price) AS revenue,
      SUM(oi.qty * (oi.unit_price - oi.unit_cost)) AS profit
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    WHERE o.status != 'cancelled' AND ${dayOf} BETWEEN ? AND ?
    GROUP BY p.id ORDER BY revenue DESC LIMIT 6
  `).all(start, end);

  const statusSplit = db.prepare(`
    SELECT o.status AS status, COUNT(*) AS count FROM orders o WHERE ${dayOf} BETWEEN ? AND ? GROUP BY o.status
  `).all(start, end);

  // The public /demo session is a viewer: it must not see a customer's name.
  // The label keeps the order number so the row is still identifiable.
  const recentOrders = db.prepare(`
    SELECT o.id, o.external_ref AS ref, ${dayOf} AS date, o.channel, o.governorate, o.customer, o.status, o.total
    FROM orders o ORDER BY o.order_date DESC, o.id DESC LIMIT 8
  `).all().map((row) => {
    const { ref, ...order } = row;
    if (req.user.role === 'viewer') order.customer = `عميل #${ref || row.id}`;
    return order;
  });

  const meta = getSyncMeta();

  res.json({
    range,
    source: { store: STORE_API_URL, last_sync_at: meta.last_sync_at, last_error: meta.last_error, synced_orders: meta.order_count },
    period: { start, end, days, previous: { start: prevStart, end: prevEnd } },
    kpis: {
      revenue: { value: current.revenue, delta: delta(current.revenue, previous.revenue) },
      orders: { value: current.orders_total, delta: delta(current.orders_total, previous.orders_total) },
      aov: { value: aov, delta: delta(aov, prevAov) },
      cancelRate: { value: Number(cancelRate.toFixed(1)), delta: Number((cancelRate - prevCancelRate).toFixed(1)) },
      margin: { value: Number(margin.toFixed(1)), delta: delta(margin, prevMargin) },
      units: { value: items.units, delta: delta(items.units, prevItems.units) }
    },
    series,
    bucket,
    byChannel,
    byCategory,
    byGovernorate,
    topProducts,
    statusSplit,
    recentOrders
  });
});

app.get('/api/products', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, p.category, p.price, p.cost,
      COALESCE(SUM(oi.qty), 0) AS units,
      COALESCE(SUM(oi.qty * oi.unit_price), 0) AS revenue
    FROM products p
    LEFT JOIN order_items oi ON oi.product_id = p.id
    LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'cancelled'
    GROUP BY p.id ORDER BY revenue DESC
  `).all();
  res.json({ products: rows });
});

// Public read-only demo for the portfolio link: opens the dashboard signed in as
// the demo viewer account. It never signs anyone in as an admin, and an existing
// session is left alone.
app.get('/demo', (req, res) => {
  if (currentUser(req)) return res.redirect(302, '/');
  const demo = demoAccount();
  if (!demo) return res.redirect(302, '/');
  setSessionCookie(res, demo);
  res.redirect(302, '/');
});

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, async () => {
  console.log(`Sales dashboard running on http://localhost:${PORT}`);
  await seedUsers();
  let result = await syncFromStore();
  let attempts = 0;
  while (!result.ok && attempts < 20) {
    attempts += 1;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    result = await syncFromStore();
  }
  setInterval(syncFromStore, SYNC_INTERVAL_MS);
});
