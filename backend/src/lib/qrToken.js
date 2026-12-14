import crypto from 'node:crypto';

export const QR_PREFIX = 'TMS1.';
const TOKEN_RE = /^TMS1\.([A-Za-z0-9_-]{22})$/;

// Token acak 128-bit (base64url, 22 karakter). Tanpa data sensitif.
export function newQrToken() {
  return crypto.randomBytes(16).toString('base64url');
}
export const payloadFor = (token) => `${QR_PREFIX}${token}`;

export function parsePayload(payload) {
  if (typeof payload !== 'string') return null;
  const m = TOKEN_RE.exec(payload.trim());
  return m ? m[1] : null;
}
