async function request(path, options = {}) {
  const res = await fetch(path, { credentials: 'same-origin', ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'حصل خطأ');
    error.status = res.status;
    throw error;
  }
  return data;
}

export const fetchMe = () => request('/api/auth/me');
export const logout = () => request('/api/auth/logout', { method: 'POST' });
export const fetchOverview = (range) => request(`/api/overview?range=${range}`);
export const fetchProducts = () => request('/api/products');
