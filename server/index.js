'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const { db } = require('./db');
const { seed } = require('./seed');

const app = express();
const PORT = process.env.PORT || 4100;

const RANGES = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '12m': 365
};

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

const totalsFor = (from, to) => db.prepare(`
  SELECT
    COUNT(DISTINCT o.id) AS orders,
    COALESCE(SUM(oi.qty * oi.unit_price), 0) AS revenue,
    COALESCE(SUM(oi.qty * oi.unit_cost), 0) AS cost,
    COALESCE(SUM(oi.qty), 0) AS units
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
`).get(from, to);

const visitsFor = (from, to) => db.prepare('SELECT COALESCE(SUM(visits), 0) AS visits FROM traffic WHERE day BETWEEN ? AND ?').get(from, to).visits;

const delta = (current, previous) => {
  if (!previous) return current ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'sales-analytics-dashboard', time: new Date().toISOString() }));

app.get('/api/overview', (req, res) => {
  const range = String(req.query.range || '30d');
  const { days, start, end, prevStart, prevEnd } = periodBounds(range);

  const current = totalsFor(start, end);
  const previous = totalsFor(prevStart, prevEnd);
  const visits = visitsFor(start, end);
  const prevVisits = visitsFor(prevStart, prevEnd);

  const aov = current.orders ? current.revenue / current.orders : 0;
  const prevAov = previous.orders ? previous.revenue / previous.orders : 0;
  const conversion = visits ? (current.orders / visits) * 100 : 0;
  const prevConversion = prevVisits ? (previous.orders / prevVisits) * 100 : 0;
  const margin = current.revenue ? ((current.revenue - current.cost) / current.revenue) * 100 : 0;

  const bucket = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
  const series = db.prepare(`
    SELECT
      CASE ?
        WHEN 'day' THEN o.order_date
        WHEN 'week' THEN date(o.order_date, 'weekday 0', '-6 days')
        ELSE substr(o.order_date, 1, 7)
      END AS bucket,
      COUNT(DISTINCT o.id) AS orders,
      SUM(oi.qty * oi.unit_price) AS revenue,
      SUM(oi.qty * oi.unit_cost) AS cost
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
    GROUP BY bucket ORDER BY bucket
  `).all(bucket, start, end);

  const byChannel = db.prepare(`
    SELECT o.channel AS channel, COUNT(DISTINCT o.id) AS orders, SUM(oi.qty * oi.unit_price) AS revenue
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
    GROUP BY o.channel ORDER BY revenue DESC
  `).all(start, end);

  const visitsByChannel = db.prepare('SELECT channel, SUM(visits) AS visits FROM traffic WHERE day BETWEEN ? AND ? GROUP BY channel').all(start, end);
  const visitsMap = Object.fromEntries(visitsByChannel.map((row) => [row.channel, row.visits]));

  const byCategory = db.prepare(`
    SELECT p.category AS category, SUM(oi.qty) AS units, SUM(oi.qty * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
    GROUP BY p.category ORDER BY revenue DESC
  `).all(start, end);

  const byGovernorate = db.prepare(`
    SELECT o.governorate AS governorate, COUNT(DISTINCT o.id) AS orders, SUM(oi.qty * oi.unit_price) AS revenue
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
    GROUP BY o.governorate ORDER BY revenue DESC LIMIT 6
  `).all(start, end);

  const topProducts = db.prepare(`
    SELECT p.name AS name, p.category AS category, SUM(oi.qty) AS units,
      SUM(oi.qty * oi.unit_price) AS revenue,
      SUM(oi.qty * (oi.unit_price - oi.unit_cost)) AS profit
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    WHERE o.status != 'cancelled' AND o.order_date BETWEEN ? AND ?
    GROUP BY p.id ORDER BY revenue DESC LIMIT 6
  `).all(start, end);

  const statusSplit = db.prepare(`
    SELECT status, COUNT(*) AS count FROM orders WHERE order_date BETWEEN ? AND ? GROUP BY status
  `).all(start, end);

  const recentOrders = db.prepare(`
    SELECT o.id, o.order_date AS date, o.channel, o.governorate, o.customer, o.status,
      (SELECT SUM(oi.qty * oi.unit_price) FROM order_items oi WHERE oi.order_id = o.id) AS total
    FROM orders o ORDER BY o.order_date DESC, o.id DESC LIMIT 8
  `).all();

  res.json({
    range,
    period: { start, end, days, previous: { start: prevStart, end: prevEnd } },
    kpis: {
      revenue: { value: current.revenue, delta: delta(current.revenue, previous.revenue) },
      orders: { value: current.orders, delta: delta(current.orders, previous.orders) },
      aov: { value: aov, delta: delta(aov, prevAov) },
      conversion: { value: Number(conversion.toFixed(2)), delta: Number((conversion - prevConversion).toFixed(2)) },
      margin: { value: Number(margin.toFixed(1)), delta: delta(margin, previous.revenue ? ((previous.revenue - previous.cost) / previous.revenue) * 100 : 0) },
      units: { value: current.units, delta: delta(current.units, previous.units) }
    },
    series,
    bucket,
    byChannel: byChannel.map((row) => ({
      ...row,
      visits: visitsMap[row.channel] || 0,
      conversion: visitsMap[row.channel] ? Number(((row.orders / visitsMap[row.channel]) * 100).toFixed(2)) : 0
    })),
    byCategory,
    byGovernorate,
    topProducts,
    statusSplit,
    recentOrders
  });
});

app.get('/api/products', (req, res) => {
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

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

seed(false);

app.listen(PORT, () => console.log(`Sales dashboard running on http://localhost:${PORT}`));
