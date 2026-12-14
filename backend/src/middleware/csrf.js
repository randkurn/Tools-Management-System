import crypto from 'node:crypto';
import { AppError } from '../lib/errors.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueCsrf(req) {
  req.session.csrfToken = crypto.randomBytes(24).toString('base64url');
  return req.session.csrfToken;
}

export function csrfMw(req, res, next) {
  if (SAFE.has(req.method)) return next();
  const sent = req.get('X-CSRF-Token') || '';
  const expected = req.session?.csrfToken || '';
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError('FORBIDDEN', 'Token CSRF tidak valid. Muat ulang halaman lalu coba lagi.'));
  }
  next();
}
