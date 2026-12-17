import { db } from '../db/knex.js';
import { AppError, invalid, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

function cast(row) {
  if (row.value_type === 'int') return Number.parseInt(row.value, 10);
  if (row.value_type === 'bool') return row.value === 'true';
  return row.value;
}

// Aturan rentang per key
const RULES = {
  borrow_duration_hours: { min: 1, max: 720 },
  max_borrow_hours: { min: 1, max: 8760 },
  photo_retention_months: { min: 0, max: 120 },
  max_active_tools: { min: 1, max: 50 },
  pending_timeout_minutes: { min: 1, max: 60 },
  overdue_check_interval_min: { min: 1, max: 60 },
  smtp_port: { min: 1, max: 65535 },
  login_max_attempts: { min: 3, max: 20 },
  login_lock_minutes: { min: 1, max: 1440 },
  public_borrower_info: { oneOf: ['none', 'name_only', 'name_department'] },
  lost_email_recipient: { email: true },
  overdue_email_recipient: { email: true },
  smtp_from: { max: 200 },
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getSettings(q = db) {
  const rows = await q('system_settings').select('*');
  const out = {};
  for (const r of rows) out[r.key] = cast(r);
  return out;
}

export async function getSetting(key, q = db) {
  const row = await q('system_settings').where({ key }).first();
  return row ? cast(row) : undefined;
}

export async function listSettings() {
  const rows = await db('system_settings').select('key', 'value', 'value_type', 'description', 'updated_at').orderBy('key');
  return rows.map((r) => ({ ...r, value: cast(r) }));
}

function normalize(row, raw) {
  const rule = RULES[row.key] || {};
  if (row.value_type === 'int') {
    const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
    if (!Number.isInteger(n)) throw invalid(`${row.key} harus bilangan bulat`);
    if (rule.min != null && n < rule.min) throw invalid(`${row.key} minimal ${rule.min}`);
    if (rule.max != null && n > rule.max) throw invalid(`${row.key} maksimal ${rule.max}`);
    return String(n);
  }
  if (row.value_type === 'bool') {
    if (typeof raw === 'boolean') return String(raw);
    if (raw === 'true' || raw === 'false') return raw;
    throw invalid(`${row.key} harus true atau false`);
  }
  if (typeof raw !== 'string') throw invalid(`${row.key} harus teks`);
  const s = raw.trim();
  if (s.length > (rule.max ?? 500)) throw invalid(`${row.key} terlalu panjang`);
  if (rule.oneOf && !rule.oneOf.includes(s)) throw invalid(`${row.key} harus salah satu dari: ${rule.oneOf.join(', ')}`);
  if (rule.email && s !== '') {
    const parts = s.split(',').map((x) => x.trim());
    if (!parts.every((p) => EMAIL_RE.test(p))) throw invalid(`${row.key} harus alamat email valid (pisahkan dengan koma)`);
    return parts.join(', ');
  }
  return s;
}

export async function updateSettings(ctx, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw invalid('Format settings tidak valid');
  const keys = Object.keys(values);
  if (!keys.length) throw invalid('Tidak ada nilai yang diubah');
  return db.transaction(async (trx) => {
    for (const key of keys) {
      const row = await trx('system_settings').where({ key }).forUpdate().first();
      if (!row) throw new AppError('NOT_FOUND', `Setting ${key} tidak dikenal`);
      const value = normalize(row, values[key]);
      if (value === row.value) continue;
      await trx('system_settings').where({ key }).update({ value, updated_by: ctx.actor.id, updated_at: trx.fn.now() });
      await audit(trx, ctx, 'SETTING_UPDATED', 'system_settings', key, { value: row.value }, { value });
    }
    const s = await getSettings(trx);
    if (s.borrow_duration_hours > s.max_borrow_hours) throw invalid('Durasi pinjam awal tidak boleh melebihi batas terlama durasi pinjam');
    return s;
  });
}

export async function updateSetting(ctx, key, value) {
  const row = await db('system_settings').where({ key }).first();
  if (!row) throw notFound('Setting');
  return updateSettings(ctx, { [key]: value });
}
