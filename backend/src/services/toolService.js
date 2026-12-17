import { db, ACTIVE_TXN_STATUSES } from '../db/knex.js';
import { AppError, conflict, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { nextToolCode } from '../lib/codes.js';
import { createQr, activeQr } from './qrService.js';
import { payloadFor } from '../lib/qrToken.js';
import { emitToolChange } from '../lib/events.js';
import { overdueMinutes } from '../lib/clock.js';
import { photoTransaction, savePhoto, lastConditionPhoto, deleteToolPhotos, removeFiles } from './photoService.js';

const EDITABLE = ['name', 'category_id', 'brand', 'model', 'serial_number', 'condition', 'description'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

function baseQuery(q = db) {
  return q('tools as t')
    .join('categories as c', 'c.id', 't.category_id')
    .leftJoin('transactions as x', function joinActive() {
      this.on('x.tool_id', 't.id').andOnIn('x.status', ACTIVE_TXN_STATUSES);
    })
    .leftJoin('users as u', 'u.id', 'x.user_id')
    .leftJoin('photos as p', function joinPhoto() {
      this.on('p.tool_id', 't.id').andOnVal('p.kind', 'tool').andOnVal('p.is_active', true);
    });
}

const LIST_COLS = [
  't.id', 't.tool_code', 't.name', 't.category_id', 'c.name as category', 't.brand', 't.model', 't.serial_number',
  't.condition', 't.current_status', 't.is_active', 't.description', 't.created_at', 't.updated_at',
  'x.id as active_transaction_id', 'x.status as transaction_status', 'x.due_at', 'x.borrowed_at', 'p.id as photo_id',
  db.raw("(SELECT l.id FROM photos l WHERE l.tool_id = t.id AND l.kind <> 'tool' AND l.purged_at IS NULL ORDER BY l.created_at DESC LIMIT 1) AS last_photo_id"),
  'u.id as borrower_id', 'u.full_name as borrower_name', 'u.user_code as borrower_code', 'u.department as borrower_department',
];

function withOverdue(r) {
  return { ...r, overdue_minutes: r.transaction_status === 'overdue' ? overdueMinutes(r.due_at) : 0 };
}

export function applyToolFilters(qb, { q, category, status, include_inactive, photo }) {
  if (!include_inactive) qb.where('t.is_active', true);
  if (q) {
    const like = `%${q}%`;
    qb.where((w) => w.whereILike('t.name', like).orWhereILike('t.tool_code', like).orWhereILike('t.brand', like)
      .orWhereILike('t.model', like).orWhereILike('t.serial_number', like));
  }
  if (category) qb.where('t.category_id', category);
  if (status) qb.where('t.current_status', status);
  if (photo === 'missing') qb.whereNull('p.id');
  return qb;
}

export async function listTools(filters, { limit, offset }) {
  const qb = applyToolFilters(baseQuery(), filters);
  const [{ count }] = await qb.clone().clearSelect().count('* as count');
  const rows = await qb.select(LIST_COLS).orderBy('t.tool_code').limit(limit).offset(offset);
  return { rows: rows.map(withOverdue), total: Number(count) };
}

export async function getTool(id) {
  const row = await baseQuery().where('t.id', id).first(LIST_COLS);
  if (!row) throw notFound('Tool');
  const qr = await activeQr('tool', id);
  const [{ count }] = await db('transactions').where({ tool_id: id }).count('* as count');
  return { ...withOverdue(row), qr_payload: qr ? payloadFor(qr.qr_token) : null, qr_generated_at: qr?.generated_at ?? null, transaction_count: Number(count), last_photo: await lastConditionPhoto(id) };
}

async function ensureCategory(trx, id) {
  const cat = await trx('categories').where({ id }).first();
  if (!cat || !cat.is_active) throw new AppError('VALIDATION_ERROR', 'Kategori tidak ditemukan atau nonaktif');
}

export async function createTool(ctx, data) {
  return photoTransaction(async (trx, saved) => {
    await ensureCategory(trx, data.category_id);
    if (data.serial_number) {
      const dup = await trx('tools').where({ serial_number: data.serial_number }).first('id');
      if (dup) throw conflict('Serial number sudah dipakai tool lain');
    }
    const tool_code = await nextToolCode(trx);
    const [tool] = await trx('tools')
      .insert({ ...pick(data, EDITABLE), tool_code, created_by: ctx.actor.id })
      .returning('*');
    const qr = await createQr(trx, 'tool', tool.id);
    const photo_id = await savePhoto(trx, saved, { kind: 'tool', tool_id: tool.id, staff_id: ctx.actor.id, photo: data.photo });
    await audit(trx, ctx, 'TOOL_CREATED', 'tools', tool.id, null, { ...tool, qr_id: qr.id, photo_id });
    emitToolChange(tool);
    return tool;
  });
}

export async function updateTool(ctx, id, data) {
  return photoTransaction(async (trx, saved) => {
    const old = await trx('tools').where({ id }).forUpdate().first();
    if (!old) throw notFound('Tool');
    const patch = pick(data, EDITABLE);
    if (patch.category_id && patch.category_id !== old.category_id) await ensureCategory(trx, patch.category_id);
    if (patch.serial_number && patch.serial_number !== old.serial_number) {
      const dup = await trx('tools').where({ serial_number: patch.serial_number }).whereNot({ id }).first('id');
      if (dup) throw conflict('Serial number sudah dipakai tool lain');
    }
    const [tool] = await trx('tools').where({ id }).update({ ...patch, updated_at: trx.fn.now() }).returning('*');
    const changes = { ...patch };
    if (data.photo) changes.photo_id = await savePhoto(trx, saved, { kind: 'tool', tool_id: id, staff_id: ctx.actor.id, photo: data.photo });
    await audit(trx, ctx, 'TOOL_UPDATED', 'tools', id, pick(old, Object.keys(patch)), changes);
    emitToolChange(tool);
    return tool;
  });
}

// Hapus = nonaktif bila punya histori (BR-08, A12)
export async function deleteTool(ctx, id) {
  let photos = [];
  const result = await db.transaction(async (trx) => {
    const tool = await trx('tools').where({ id }).forUpdate().first();
    if (!tool) throw notFound('Tool');
    const active = await trx('transactions').where({ tool_id: id }).whereIn('status', ACTIVE_TXN_STATUSES).first('id');
    if (active || ['borrowed', 'overdue', 'pending_authorization'].includes(tool.current_status)) {
      throw conflict('Tool sedang dalam transaksi aktif dan tidak dapat dihapus');
    }
    const [{ count: txns }] = await trx('transactions').where({ tool_id: id }).count('* as count');
    const [{ count: losts }] = await trx('lost_reports').where({ tool_id: id }).count('* as count');
    const [{ count: notifs }] = await trx('notifications').where({ tool_id: id }).count('* as count');
    if (Number(txns) + Number(losts) + Number(notifs) > 0) {
      if (!tool.is_active) return { mode: 'deactivated', tool };
      const [updated] = await trx('tools').where({ id }).update({ is_active: false, updated_at: trx.fn.now() }).returning('*');
      await audit(trx, ctx, 'TOOL_DEACTIVATED', 'tools', id, { is_active: true }, { is_active: false });
      emitToolChange(updated);
      return { mode: 'deactivated', tool: updated };
    }
    photos = await deleteToolPhotos(trx, id);
    await trx('qr_codes').where({ tool_id: id }).del();
    await trx('tools').where({ id }).del();
    await audit(trx, ctx, 'TOOL_DELETED', 'tools', id, tool, null);
    emitToolChange({ ...tool, current_status: 'deleted' });
    return { mode: 'deleted' };
  });
  await removeFiles(photos);
  return result;
}

// Ubah status manual: available <-> maintenance; lost -> available (tool ditemukan, Admin)
export async function changeStatus(ctx, id, { status, reason }) {
  return db.transaction(async (trx) => {
    const tool = await trx('tools').where({ id }).forUpdate().first();
    if (!tool) throw notFound('Tool');
    if (!tool.is_active) throw conflict('Tool nonaktif');
    const from = tool.current_status;
    if (['borrowed', 'overdue', 'pending_authorization'].includes(from)) {
      throw conflict('Status tool tidak dapat diubah saat sedang dipinjam atau menunggu otorisasi');
    }
    if (from === status) throw conflict(`Tool sudah berstatus ${status}`);
    if (from === 'lost') {
      if (ctx.actor.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'Hanya Admin yang dapat memulihkan tool berstatus Lost');
      const openTxn = await trx('transactions').where({ tool_id: id, status: 'lost_open' }).first('id');
      if (openTxn) throw conflict('Putuskan slot peminjam pada laporan kehilangan terlebih dahulu');
    }
    const patch = { current_status: status, updated_at: trx.fn.now() };
    if (status === 'available' && tool.condition === 'damaged') patch.condition = 'good';
    const [updated] = await trx('tools').where({ id }).update(patch).returning('*');
    await audit(trx, ctx, 'TOOL_STATUS_CHANGED', 'tools', id, { current_status: from }, { current_status: status, reason });
    emitToolChange(updated);
    return updated;
  });
}

export async function toolHistory(id, { limit, offset }) {
  const qb = db('transactions as x')
    .join('users as u', 'u.id', 'x.user_id')
    .join('tool_masters as a', 'a.id', 'x.authorized_by')
    .leftJoin('tool_masters as r', 'r.id', 'x.returned_to')
    .where('x.tool_id', id);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb
    .select('x.*', 'u.full_name as user_name', 'u.user_code', 'a.full_name as authorized_by_name', 'r.full_name as returned_to_name')
    .orderBy('x.created_at', 'desc')
    .limit(limit)
    .offset(offset);
  return { rows, total: Number(count) };
}

export async function listCategories() {
  return db('categories').select('*').orderBy('name');
}

export async function createCategory(ctx, { name, description }) {
  const dup = await db('categories').whereRaw('lower(name) = lower(?)', [name]).first('id');
  if (dup) throw conflict('Nama kategori sudah ada');
  const [cat] = await db('categories').insert({ name, description }).returning('*');
  await audit(null, ctx, 'CATEGORY_CREATED', 'categories', cat.id, null, cat);
  return cat;
}
