export async function fetchOverview(range) {
  const res = await fetch(`/api/overview?range=${range}`);
  if (!res.ok) throw new Error('تعذر تحميل البيانات');
  return res.json();
}

export async function fetchProducts() {
  const res = await fetch('/api/products');
  if (!res.ok) throw new Error('تعذر تحميل المنتجات');
  return res.json();
}
