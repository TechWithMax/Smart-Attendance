// API base: empty in dev (Vite proxies /api); in production set VITE_API_URL to the Render service URL.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

// Thin fetch wrapper. Token lives in sessionStorage (cleared when the tab/app closes).
const KEY = 'att_token';
export const getToken = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export const setToken = (t) => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch { /* private mode */ } };

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(path, { method = 'GET', body, raw, headers = {}, blob } = {}) {
  const h = { ...headers };
  const token = getToken();
  if (token) h.authorization = `Bearer ${token}`;
  let payload;
  if (raw !== undefined) { payload = raw; } else if (body !== undefined) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers: h, body: payload });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the server. Check your connection.');
  }
  if (blob && res.ok) return res.blob();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data.error || {};
    if (res.status === 401 && token && e.code !== 'bad_credentials') onUnauthorized();
    throw new ApiError(res.status, e.code || 'error', e.message || `Request failed (${res.status})`, e.details);
  }
  return data;
}

const qs = (o = {}) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== '' && v != null && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => request('/auth/me'),
  myIp: () => request('/auth/my-ip'),
  changePassword: (currentPassword, newPassword) => request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),

  faceStatus: () => request('/face/status'),
  enroll: (descriptors) => request('/face/enroll', { method: 'POST', body: { consent: true, descriptors } }),

  challenge: () => request('/attendance/challenge', { method: 'POST' }),
  punch: (body) => request('/attendance/punch', { method: 'POST', body }),
  myAttendance: () => request('/attendance/me'),

  subsidiaries: () => request('/subsidiaries'),
  createSubsidiary: (b) => request('/subsidiaries', { method: 'POST', body: b }),
  updateSubsidiary: (id, b) => request(`/subsidiaries/${id}`, { method: 'PATCH', body: b }),

  offices: (q) => request(`/offices${qs(q)}`),
  createOffice: (b) => request('/offices', { method: 'POST', body: b }),
  updateOffice: (id, b) => request(`/offices/${id}`, { method: 'PATCH', body: b }),
  importOffices: (csv) => request('/offices/import', { method: 'POST', raw: csv, headers: { 'content-type': 'text/csv' } }),

  users: (q) => request(`/users${qs(q)}`),
  createUser: (b) => request('/users', { method: 'POST', body: b }),
  updateUser: (id, b) => request(`/users/${id}`, { method: 'PATCH', body: b }),
  resetPassword: (id) => request(`/users/${id}/reset-password`, { method: 'POST' }),
  eraseFace: (id) => request(`/users/${id}/face`, { method: 'DELETE' }),
  importUsers: (csv) => request('/users/import', { method: 'POST', raw: csv, headers: { 'content-type': 'text/csv' } }),

  report: (q) => request(`/attendance${qs(q)}`),
  exportCsv: (q) => request(`/attendance/export.csv${qs(q)}`, { blob: true }),
};
