'use strict';
const { db } = require('./db');

const STORE_API_URL = (process.env.STORE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const STORE_API_KEY = process.env.STORE_API_KEY || '';

const replaceAll = db.transaction((payload) => {
  db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM products;');

  const insProduct = db.prepare('INSERT INTO products (external_id, name, category, price, cost) VALUES (?, ?, ?, ?, ?)');
  const productIds = new Map();
  for (const product of payload.products || []) {
    const info = insProduct.run(product.id, product.name, product.category, product.price, product.cost || product.price * 0.62);
    productIds.set(product.id, info.lastInsertRowid);
  }

  const insOrder = db.prepare(`INSERT INTO orders (external_ref, order_date, channel, governorate, customer, status, subtotal, shipping, total)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, qty, unit_price, unit_cost) VALUES (?, ?, ?, ?, ?)');

  for (const order of payload.orders || []) {
    const orderId = insOrder.run(
      order.number,
      String(order.date).replace(' ', 'T'),
      order.channel || 'Direct',
      order.governorate || 'غير محدد',
      order.customer || '',
      order.status || 'pending',
      order.subtotal || 0,
      order.shipping || 0,
      order.total || 0
    ).lastInsertRowid;
    for (const item of order.items || []) {
      insItem.run(orderId, productIds.get(item.product_id) || null, item.qty, item.price, item.cost || item.price * 0.62);
    }
  }

  db.prepare(`INSERT INTO sync_meta (id, last_sync_at, last_error, order_count) VALUES (1, ?, NULL, ?)
    ON CONFLICT(id) DO UPDATE SET last_sync_at = excluded.last_sync_at, last_error = NULL, order_count = excluded.order_count`)
    .run(new Date().toISOString(), (payload.orders || []).length);
});

async function syncFromStore() {
  try {
    const res = await fetch(`${STORE_API_URL}/api/analytics/export`, {
      headers: STORE_API_KEY ? { 'x-analytics-key': STORE_API_KEY } : {}
    });
    if (!res.ok) throw new Error(`store responded ${res.status}`);
    const payload = await res.json();
    replaceAll(payload);
    console.log(`[sync] ${payload.orders.length} orders, ${payload.products.length} products from ${STORE_API_URL}`);
    return { ok: true, orders: payload.orders.length };
  } catch (error) {
    db.prepare(`INSERT INTO sync_meta (id, last_sync_at, last_error, order_count) VALUES (1, NULL, ?, 0)
      ON CONFLICT(id) DO UPDATE SET last_error = excluded.last_error`).run(String(error.message || error));
    console.error('[sync] failed:', error.message);
    return { ok: false, error: String(error.message || error) };
  }
}

function getSyncMeta() {
  return db.prepare('SELECT last_sync_at, last_error, order_count FROM sync_meta WHERE id = 1').get() || { last_sync_at: null, last_error: null, order_count: 0 };
}

module.exports = { syncFromStore, getSyncMeta, STORE_API_URL };
