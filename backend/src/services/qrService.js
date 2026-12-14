import QRCode from 'qrcode';
import { db } from '../db/knex.js';
import { AppError, notFound } from '../lib/errors.js';
import { newQrToken, payloadFor, parsePayload } from '../lib/qrToken.js';
import { audit } from '../lib/audit.js';
import { clock } from '../lib/clock.js';

const OWNER_COL = { tool: 'tool_id', user: 'user_id', tool_master: 'tool_master_id' };
const TYPE_LABEL = { tool: 'Tool', user: 'User', tool_master: 'Tool Master' };

export async function createQr(trx, type, ownerId) {
  const [row] = await trx('qr_codes')
    .insert({ qr_token: newQrToken(), qr_type: type, [OWNER_COL[type]]: ownerId })
    .returning('*');
  return row;
}

export async function activeQr(type, ownerId, q = db) {
  return q('qr_codes').where({ qr_type: type, [OWNER_COL[type]]: ownerId, is_active: true }).first();
}

export async function regenerateQr(ctx, type, ownerId, reason) {
  return db.transaction(async (trx) => {
    const old = await trx('qr_codes').where({ qr_type: type, [OWNER_COL[type]]: ownerId, is_active: true }).forUpdate().first();
    if (old) {
      await trx('qr_codes').where({ id: old.id }).update({ is_active: false, deactivated_at: clock.now() });
    }
    const fresh = await createQr(trx, type, ownerId);
    await audit(trx, ctx, 'QR_REGENERATED', 'qr_codes', fresh.id, old ? { qr_id: old.id } : null, {
      qr_id: fresh.id,
      qr_type: type,
      owner_id: ownerId,
      reason,
    });
    return fresh;
  });
}

// Resolusi payload QR ke entitas (validasi ke database: ada, aktif, tipe sesuai langkah)
export async function resolveToken(payload, expectedType, q = db) {
  const token = parsePayload(payload);
  if (!token) throw new AppError('QR_INVALID', 'QR tidak dikenali. Pastikan memindai QR dari sistem ini.');
  const qr = await q('qr_codes').where({ qr_token: token }).first();
  if (!qr) throw new AppError('QR_INVALID', 'QR tidak terdaftar di sistem');
  if (!qr.is_active) throw new AppError('QR_INACTIVE', 'QR ini sudah dinonaktifkan. Gunakan QR terbaru.');
  if (expectedType && qr.qr_type !== expectedType) {
    throw new AppError(
      'QR_TYPE_MISMATCH',
      `Yang dipindai QR ${TYPE_LABEL[qr.qr_type]}, langkah ini membutuhkan QR ${TYPE_LABEL[expectedType]}`,
    );
  }
  return qr;
}

export async function describeQr(qr) {
  if (qr.qr_type === 'tool') {
    const t = await db('tools as t')
      .join('categories as c', 'c.id', 't.category_id')
      .where('t.id', qr.tool_id)
      .first('t.id', 't.tool_code', 't.name', 't.current_status', 't.condition', 't.is_active', 'c.name as category');
    return t;
  }
  if (qr.qr_type === 'user') {
    return db('users').where({ id: qr.user_id }).first('id', 'user_code', 'full_name', 'department', 'account_status');
  }
  return db('tool_masters as t')
    .join('roles as r', 'r.id', 't.role_id')
    .where('t.id', qr.tool_master_id)
    .first('t.id', 't.username', 't.full_name', 't.is_active', 'r.name as role');
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Render QR. PNG = kode saja; SVG = label berisi QR, kode, dan nama.
export async function renderQr(qr, { format = 'png', code, name }) {
  const payload = payloadFor(qr.qr_token);
  if (format === 'svg') {
    const inner = await QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M', margin: 0 });
    const m = /viewBox="0 0 (\d+) (\d+)"/.exec(inner);
    const size = m ? Number(m[1]) : 33;
    const body = inner.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const W = 240;
    const qrPx = 200;
    const scale = qrPx / size;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="292" viewBox="0 0 ${W} 292">
  <rect width="${W}" height="292" fill="#fff" stroke="#111" stroke-width="2"/>
  <g transform="translate(20 20) scale(${scale})">${body}</g>
  <text x="20" y="250" font-family="IBM Plex Mono, Consolas, monospace" font-size="20" font-weight="600" fill="#111">${esc(code)}</text>
  <text x="20" y="274" font-family="IBM Plex Sans, Segoe UI, sans-serif" font-size="13" fill="#333">${esc(String(name ?? '').slice(0, 30))}</text>
</svg>`;
  }
  return QRCode.toBuffer(payload, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 512 });
}

export async function sendQr(res, qr, { format, download, code, name }) {
  if (!qr) throw notFound('QR aktif');
  const out = await renderQr(qr, { format, code, name });
  const ext = format === 'svg' ? 'svg' : 'png';
  res.setHeader('Content-Type', format === 'svg' ? 'image/svg+xml' : 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  if (download) res.setHeader('Content-Disposition', `attachment; filename="QR_${code}.${ext}"`);
  res.send(out);
}
