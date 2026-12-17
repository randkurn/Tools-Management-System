import ExcelJS from 'exceljs';
import { db } from '../db/knex.js';
import { notFound } from '../lib/errors.js';
import { overdueMinutes } from '../lib/clock.js';
import { transactionPhotos } from './photoService.js';

export const EXPORT_MAX_ROWS = 50_000;

function baseQuery() {
  return db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('categories as c', 'c.id', 't.category_id')
    .join('users as u', 'u.id', 'x.user_id')
    .join('tool_masters as a', 'a.id', 'x.authorized_by')
    .leftJoin('tool_masters as r', 'r.id', 'x.returned_to');
}

const COLS = [
  'x.id', 'x.txn_code', 'x.status', 'x.created_at', 'x.borrowed_at', 'x.due_at', 'x.returned_at', 'x.overdue_minutes',
  'x.return_condition', 'x.notes', 'x.pending_expires_at',
  't.id as tool_id', 't.tool_code', 't.name as tool_name', 'c.name as category',
  'u.id as user_id', 'u.user_code', 'u.full_name as user_name', 'u.department',
  'a.id as authorized_by', 'a.full_name as authorized_by_name', 'r.full_name as returned_to_name',
];

export function applyFilters(qb, f) {
  if (f.date_from) qb.where('x.created_at', '>=', f.date_from);
  if (f.date_to) qb.where('x.created_at', '<=', f.date_to);
  if (f.user_id) qb.where('x.user_id', f.user_id);
  if (f.tool_id) qb.where('x.tool_id', f.tool_id);
  if (f.tm_id) qb.where((w) => w.where('x.authorized_by', f.tm_id).orWhere('x.returned_to', f.tm_id));
  if (f.status) qb.where('x.status', f.status);
  if (f.q) {
    const like = `%${f.q}%`;
    qb.where((w) => w.whereILike('x.txn_code', like).orWhereILike('t.tool_code', like).orWhereILike('t.name', like)
      .orWhereILike('u.full_name', like).orWhereILike('u.user_code', like));
  }
  return qb;
}

const liveOverdue = (r) => ({ ...r, overdue_minutes: r.status === 'overdue' ? overdueMinutes(r.due_at) : r.overdue_minutes });

export async function listHistory(f, { limit, offset }) {
  const qb = applyFilters(baseQuery(), f);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb.select(COLS).orderBy('x.created_at', 'desc').limit(limit).offset(offset);
  return { rows: rows.map(liveOverdue), total: Number(count) };
}

export async function getHistory(id) {
  const row = await baseQuery().where('x.id', id).first(COLS);
  if (!row) throw notFound('Transaksi');
  const lost = await db('lost_reports').where({ transaction_id: id }).first('id', 'status', 'slot_decision', 'description', 'lost_at');
  return { ...liveOverdue(row), lost_report: lost || null, ...(await transactionPhotos(id)) };
}

// Cegah CSV/Excel formula injection (TC-SEC-14)
export function sanitizeCell(v) {
  if (v == null) return '';
  const s = v instanceof Date ? v.toISOString() : String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

const wib = (d) => (d ? new Date(d).toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }) : '');
const HEADERS = ['Kode transaksi', 'Status', 'Kode tool', 'Nama tool', 'Kategori', 'Kode user', 'Nama peminjam', 'Departemen',
  'Diotorisasi', 'Diterima', 'Dibuat (WIB)', 'Dipinjam (WIB)', 'Batas kembali (WIB)', 'Dikembalikan (WIB)', 'Terlambat (menit)', 'Kondisi kembali', 'Catatan'];

function toRow(r) {
  return [r.txn_code, r.status, r.tool_code, r.tool_name, r.category, r.user_code, r.user_name, r.department, r.authorized_by_name,
    r.returned_to_name, wib(r.created_at), wib(r.borrowed_at), wib(r.due_at), wib(r.returned_at), r.overdue_minutes, r.return_condition, r.notes]
    .map(sanitizeCell);
}

export async function exportHistory(f, format) {
  const rows = (await applyFilters(baseQuery(), f).select(COLS).orderBy('x.created_at', 'desc').limit(EXPORT_MAX_ROWS)).map(liveOverdue);
  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Riwayat transaksi');
    ws.addRow(HEADERS).font = { bold: true };
    // Semua sel ditulis sebagai teks agar tidak pernah dievaluasi sebagai rumus
    for (const r of rows) ws.addRow(toRow(r));
    ws.columns.forEach((c) => { c.width = 18; });
    return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), count: rows.length };
  }
  const esc = (s) => (/[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const lines = [HEADERS.map(esc).join(','), ...rows.map((r) => toRow(r).map(esc).join(','))];
  // BOM UTF-8 agar Excel membaca karakter non-ASCII dengan benar
  const BOM = '﻿';
  return { buffer: Buffer.from(`${BOM}${lines.join('\r\n')}\r\n`, 'utf8'), count: rows.length };
}

export async function overdueReport({ date_from, date_to }) {
  const qb = db('transactions as x').join('users as u', 'u.id', 'x.user_id').join('tools as t', 't.id', 'x.tool_id')
    .where((w) => w.where('x.status', 'overdue').orWhere('x.overdue_minutes', '>', 0));
  if (date_from) qb.where('x.due_at', '>=', date_from);
  if (date_to) qb.where('x.due_at', '<=', date_to);
  const rows = (await qb.select('x.id', 'x.txn_code', 'x.status', 'x.due_at', 'x.returned_at', 'x.overdue_minutes', 't.tool_code', 't.name as tool_name', 'u.user_code', 'u.full_name as user_name', 'u.department'))
    .map(liveOverdue);
  const byUser = {};
  for (const r of rows) {
    byUser[r.user_code] ||= { user_code: r.user_code, user_name: r.user_name, department: r.department, count: 0, total_minutes: 0 };
    byUser[r.user_code].count += 1;
    byUser[r.user_code].total_minutes += r.overdue_minutes;
  }
  return {
    total: rows.length,
    still_overdue: rows.filter((r) => r.status === 'overdue').length,
    returned_late: rows.filter((r) => r.status !== 'overdue').length,
    average_minutes: rows.length ? Math.round(rows.reduce((a, r) => a + r.overdue_minutes, 0) / rows.length) : 0,
    by_user: Object.values(byUser).sort((a, b) => b.total_minutes - a.total_minutes),
    items: rows,
  };
}

export async function lostReport({ date_from, date_to }) {
  const qb = db('lost_reports as lr').join('tools as t', 't.id', 'lr.tool_id').join('categories as c', 'c.id', 't.category_id')
    .leftJoin('replacement_requests as rr', 'rr.lost_report_id', 'lr.id');
  if (date_from) qb.where('lr.lost_at', '>=', date_from);
  if (date_to) qb.where('lr.lost_at', '<=', date_to);
  const rows = await qb.select('lr.id', 'lr.lost_at', 'lr.status', 'lr.slot_decision', 't.tool_code', 't.name as tool_name', 'c.name as category', 'rr.status as replacement_status', 'rr.email_status');
  const count = (key) => rows.reduce((acc, r) => ({ ...acc, [r[key] ?? 'none']: (acc[r[key] ?? 'none'] || 0) + 1 }), {});
  return { total: rows.length, by_category: count('category'), by_replacement_status: count('replacement_status'), by_slot_decision: count('slot_decision'), items: rows };
}

export async function listAuditLogs(f, { limit, offset }) {
  const qb = db('audit_logs as l').leftJoin('tool_masters as t', 't.id', 'l.actor_id');
  if (f.actor) qb.where((w) => w.whereILike('t.username', `%${f.actor}%`).orWhereILike('t.full_name', `%${f.actor}%`).orWhere('l.actor_role', f.actor.toUpperCase()));
  if (f.action) qb.whereILike('l.action', `%${f.action}%`);
  if (f.entity) qb.where('l.entity_type', f.entity);
  if (f.date_from) qb.where('l.created_at', '>=', f.date_from);
  if (f.date_to) qb.where('l.created_at', '<=', f.date_to);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb.select('l.*', 't.username as actor_username', 't.full_name as actor_name').orderBy('l.id', 'desc').limit(limit).offset(offset);
  return { rows, total: Number(count) };
}
