import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '..', '..');
// Di server produksi .env berada di luar folder rilis (lihat scripts/windows)
dotenv.config({ path: process.env.TMS_ENV_FILE || path.join(ROOT_DIR, '.env'), quiet: true });

const env = process.env;
const isTest = env.NODE_ENV === 'test' || env.VITEST === 'true';

function bool(v, d = false) {
  if (v === undefined || v === '') return d;
  return ['1', 'true', 'yes'].includes(String(v).toLowerCase());
}
function int(v, d) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
}

export const config = {
  env: isTest ? 'test' : env.NODE_ENV || 'development',
  isTest,
  isProd: env.NODE_ENV === 'production',
  port: int(env.PORT, 3000),
  host: env.HOST || '127.0.0.1',
  databaseUrl: isTest ? env.TEST_DATABASE_URL : env.DATABASE_URL,
  migrationDatabaseUrl: isTest
    ? env.TEST_MIGRATION_DATABASE_URL || env.TEST_DATABASE_URL
    : env.MIGRATION_DATABASE_URL || env.DATABASE_URL,
  dbAppRole: env.DB_APP_ROLE || '',
  sessionSecret: env.SESSION_SECRET || (isTest ? 'test-secret' : ''),
  sessionIdleMinutes: int(env.SESSION_IDLE_MINUTES, 30),
  cookieSecure: bool(env.COOKIE_SECURE, false),
  // HSTS dimatikan di mode LAN agar http://localhost untuk development tidak ikut dipaksa HTTPS
  hsts: bool(env.HSTS, bool(env.COOKIE_SECURE, false)),
  // Diisi scripts/lan.mjs bila Node melayani HTTPS sendiri tanpa Nginx
  tlsCertFile: env.TLS_CERT_FILE || '',
  tlsKeyFile: env.TLS_KEY_FILE || '',
  trustProxy: bool(env.TRUST_PROXY, false),
  appBaseUrl: env.APP_BASE_URL || 'http://localhost:5173',
  email: {
    transport: isTest ? 'test' : env.EMAIL_TRANSPORT || 'file',
    host: env.SMTP_HOST || '',
    port: int(env.SMTP_PORT, 587),
    secure: bool(env.SMTP_SECURE, false),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.SMTP_FROM || 'Tool Management System <tms@localhost>',
    lostRecipient: env.LOST_EMAIL_RECIPIENT || '',
    outboxDir: path.join(ROOT_DIR, 'backend', 'var', 'outbox'),
  },
  rateLimitPerMinute: int(env.RATE_LIMIT_PER_MINUTE, 300),
  loginRateLimitPer15Min: int(env.LOGIN_RATE_LIMIT_PER_15MIN, 30),
  schedulerEnabled: !isTest && bool(env.SCHEDULER_ENABLED, true),
  photoDir: path.resolve(ROOT_DIR, env.PHOTO_DIR || path.join('backend', 'var', 'photos')),
  // Arahkan ke folder Google Drive for Desktop atau disk lain supaya arsip tidak memakan disk server
  photoArchiveDir: path.resolve(ROOT_DIR, env.PHOTO_ARCHIVE_DIR || path.join('backend', 'var', 'photo-archive')),
  photoArchiveCustom: !!env.PHOTO_ARCHIVE_DIR,
  rootDir: ROOT_DIR,
  frontendDist: path.join(ROOT_DIR, 'frontend', 'dist'),
  openapiPath: path.join(ROOT_DIR, 'docs', 'openapi.yaml'),
};

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL belum diatur. Salin .env.example ke .env lalu isi.');
}
if (config.isProd && (!config.sessionSecret || config.sessionSecret.length < 32)) {
  throw new Error('SESSION_SECRET wajib diisi (minimal 32 karakter) di production.');
}
