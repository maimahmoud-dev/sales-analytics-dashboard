export const money = (value, compact = false) => {
  const number = Number(value) || 0;
  if (compact) {
    if (number >= 1000000) return `${(number / 1000000).toFixed(1)}م`;
    if (number >= 1000) return `${(number / 1000).toFixed(0)}ك`;
    return String(Math.round(number));
  }
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(number));
};

export const egp = (value) => `${money(value)} ج.م`;

export const pct = (value, digits = 1) => `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(digits)}%`;

export const bucketLabel = (bucket, mode) => {
  if (mode === 'month') {
    const [year, month] = bucket.split('-');
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'short', year: '2-digit' }).format(new Date(`${year}-${month}-01T00:00:00Z`));
  }
  const date = new Date(`${bucket}T00:00:00Z`);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'short' }).format(date);
};

export const dayLabel = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'short' }).format(date);
};

export const STATUS_LABELS = {
  delivered: 'تم التسليم',
  shipped: 'تم الشحن',
  preparing: 'جاري التجهيز',
  confirmed: 'تم التأكيد',
  pending: 'قيد الانتظار',
  cancelled: 'ملغي'
};
