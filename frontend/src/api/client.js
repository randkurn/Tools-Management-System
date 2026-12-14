// Klien API: cookie sesi + header X-CSRF-Token untuk method non-GET.
let csrfToken = null;
export const setCsrf = (t) => { csrfToken = t; };

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  const r = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
  const b = await r.json();
  csrfToken = b.data.csrfToken;
  return csrfToken;
}

const listeners = new Set();
export const onUnauthenticated = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export async function api(path, { method = 'GET', body, query, raw = false } = {}) {
  const url = new URL(`/api${path}`, window.location.origin);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  const headers = {};
  if (method !== 'GET') {
    headers['X-CSRF-Token'] = await ensureCsrf();
    if (body !== undefined) headers['Content-Type'] = 'application/json';
  }
  let res;
  try {
    res = await fetch(url, { method, headers, credentials: 'same-origin', body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Server tidak dapat dihubungi. Periksa jaringan LAN.');
  }
  if (raw && res.ok) return res;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = data.error || {};
    if (res.status === 401 && path !== '/auth/login') listeners.forEach((fn) => fn());
    if (res.status === 403 && /CSRF/.test(err.message || '')) csrfToken = null;
    throw new ApiError(res.status, err.code || 'ERROR', err.message || `Request gagal (${res.status})`, err.details);
  }
  return { data: data.data, meta: data.meta };
}

export const get = (p, query) => api(p, { query });
export const post = (p, body) => api(p, { method: 'POST', body });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });

export async function download(path, query) {
  const res = await api(path, { query, raw: true });
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const name = /filename="([^"]+)"/.exec(cd)?.[1] || 'download';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
