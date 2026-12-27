import { AppError } from '../lib/errors.js';

// Kode jaringan dan SQLSTATE yang berarti database tidak bisa dipakai
const DB_DOWN = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', '57P01', '57P02', '57P03', '08001', '08006', '3D000', '28P01']);
export const isDbDown = (err) =>
  DB_DOWN.has(err?.code) ||
  err?.name === 'KnexTimeoutError' ||
  /Connection terminated|timeout exceeded when trying to connect/i.test(err?.message || '');

export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan' } });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    const body = { code: err.code, message: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json({ success: false, error: body });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Body JSON tidak valid' } });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Data terlalu besar. Ukuran foto maksimal 3 MB.' } });
  }
  if (err?.code === '23505') {
    return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'Data sudah ada (duplikat)' } });
  }
  if (err?.code === '22P02') {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Format ID tidak valid' } });
  }
  if (isDbDown(err)) {
    console.error('[db] tidak bisa dihubungi:', err.code || err.message);
    return res.status(503).json({ success: false, error: { code: 'DB_UNAVAILABLE', message: 'Database tidak bisa dihubungi. Data TIDAK tersimpan. Hubungi Admin Server.' } });
  }
  console.error('[error]', err);
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server' } });
}
