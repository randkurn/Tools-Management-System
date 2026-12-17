import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const helmetMw = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'", 'blob:'],
      'connect-src': ["'self'"],
      'upgrade-insecure-requests': config.cookieSecure ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
  strictTransportSecurity: config.cookieSecure ? { maxAge: 31536000 } : false,
});

const limitHandler = (req, res) =>
  res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Terlalu banyak request. Coba lagi sebentar lagi.' } });

// Satu halaman bisa memuat puluhan foto, jadi foto punya batas sendiri yang lebih longgar
const isPhoto = (req) => req.method === 'GET' && /^\/(photos\/[^/]+|public\/tools\/[^/]+\/photo)$/.test(req.path);
export const photoLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimitPerMinute * 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitHandler,
});

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimitPerMinute,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => req.path === '/public/stream' || isPhoto(req),
  handler: limitHandler,
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.loginRateLimitPer15Min,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: limitHandler,
});
