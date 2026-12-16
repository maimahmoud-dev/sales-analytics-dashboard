'use strict';
const { db, DB_PATH } = require('./db');

const PRODUCTS = [
  ['سماعات لاسلكية برو', 'إلكترونيات', 2350, 1500],
  ['ساعة ذكية', 'ساعات', 2900, 1850],
  ['شنطة ظهر جلد', 'شنط', 1850, 1100],
  ['حذاء رياضي', 'أحذية', 2150, 1250],
  ['تيشيرت قطني', 'أزياء', 390, 160],
  ['نظارة شمسية', 'إكسسوارات', 890, 400],
  ['لابتوب 14 بوصة', 'إلكترونيات', 24500, 20000],
  ['ساعة كلاسيك جلد', 'ساعات', 3200, 1900],
  ['شنطة يد صغيرة', 'شنط', 1290, 700],
  ['حذاء جلد كلاسيك', 'أحذية', 1990, 1150],
  ['أقراط حجر كريم', 'إكسسوارات', 1150, 520],
  ['ماوس لاسلكي', 'إلكترونيات', 690, 380]
];

const CHANNELS = [
  { name: 'Instagram', weight: 0.34, conversion: 0.028 },
  { name: 'Facebook', weight: 0.24, conversion: 0.019 },
  { name: 'Google', weight: 0.18, conversion: 0.034 },
  { name: 'WhatsApp', weight: 0.14, conversion: 0.052 },
  { name: 'Direct', weight: 0.10, conversion: 0.041 }
];

const GOVERNORATES = [
  ['القاهرة', 0.31], ['الجيزة', 0.18], ['الإسكندرية', 0.14], ['الدقهلية', 0.11],
  ['الشرقية', 0.08], ['الغربية', 0.06], ['أسيوط', 0.05], ['أسوان', 0.04], ['مطروح', 0.03]
];

const NAMES = ['سارة', 'محمد', 'نورهان', 'أحمد', 'هبة', 'كريم', 'مريم', 'يوسف', 'دعاء', 'عمر', 'رنا', 'طارق', 'منة', 'خالد', 'إيمان', 'زياد'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(random, entries) {
  const r = random();
  let acc = 0;
  for (const entry of entries) {
    acc += entry[1];
    if (r <= acc) return entry[0];
  }
  return entries[entries.length - 1][0];
}

const DAYS = Number(process.env.SEED_DAYS || 540);

function seed(force = false) {
  const existing = db.prepare('SELECT COUNT(*) AS c FROM orders').get().c;
  if (existing > 0 && !force) return false;

  const random = mulberry32(20261216);
  const iso = (date) => date.toISOString().slice(0, 10);
  const today = new Date();
  today.setUTCHours(12, 0, 0, 0);

  const tx = db.transaction(() => {
    db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM traffic; DELETE FROM products;');
    const insProduct = db.prepare('INSERT INTO products (name, category, price, cost) VALUES (?, ?, ?, ?)');
    const productIds = PRODUCTS.map((p) => ({ id: insProduct.run(...p).lastInsertRowid, price: p[2], cost: p[3], category: p[1] }));
    const insOrder = db.prepare('INSERT INTO orders (order_date, channel, governorate, customer, status) VALUES (?, ?, ?, ?, ?)');
    const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, qty, unit_price, unit_cost) VALUES (?, ?, ?, ?, ?)');
    const insTraffic = db.prepare('INSERT INTO traffic (day, channel, visits) VALUES (?, ?, ?)');

    const govEntries = GOVERNORATES.map(([name, weight]) => [name, weight]);
    const channelEntries = CHANNELS.map((c) => [c.name, c.weight]);

    for (let offset = DAYS - 1; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setUTCDate(date.getUTCDate() - offset);
      const day = iso(date);
      const weekday = date.getUTCDay();
      const month = date.getUTCMonth();
      const growth = 1 + (DAYS - offset) / DAYS * 0.9;
      const weekend = weekday === 5 || weekday === 6 ? 1.18 : 1;
      const season = month === 10 || month === 11 ? 1.35 : month === 6 || month === 7 ? 0.82 : 1;
      const noise = 0.85 + random() * 0.3;
      const baseOrders = 9 * growth * weekend * season * noise;

      for (const channel of CHANNELS) {
        const visits = Math.round(baseOrders * (channel.weight / 0.028) * (0.8 + random() * 0.4) * 10);
        insTraffic.run(day, channel.name, Math.max(30, visits));
      }

      const orderCount = Math.max(2, Math.round(baseOrders));
      for (let i = 0; i < orderCount; i += 1) {
        const channel = pickWeighted(random, channelEntries);
        const governorate = pickWeighted(random, govEntries);
        const customer = `${NAMES[Math.floor(random() * NAMES.length)]} ${['عبد الرحمن', 'سمير', 'فتحي', 'الشريف', 'مصطفى', 'عادل', 'حسن', 'إبراهيم'][Math.floor(random() * 8)]}`;
        const statusRoll = random();
        const status = statusRoll > 0.12 ? 'delivered' : statusRoll > 0.06 ? 'shipped' : statusRoll > 0.03 ? 'pending' : 'cancelled';
        const orderId = insOrder.run(day, channel, governorate, customer, status).lastInsertRowid;
        const lines = 1 + Math.floor(random() * 3);
        for (let line = 0; line < lines; line += 1) {
          const product = productIds[Math.floor(random() * productIds.length)];
          const qty = 1 + Math.floor(random() * 2);
          insItem.run(orderId, product.id, qty, product.price, product.cost);
        }
      }
    }
  });
  tx();
  return true;
}

if (require.main === module) {
  const created = seed(process.argv.includes('--force'));
  console.log(created ? `Seeded ${DAYS} days of data into ${DB_PATH}` : `Database already seeded at ${DB_PATH}`);
}

module.exports = { seed };
