import { db, ACTIVE_TXN_STATUSES } from '../db/knex.js';
import { AppError, invalid, limitMessage, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { clock, minutes, hours } from '../lib/clock.js';
import { nextTxnCode } from '../lib/codes.js';
import { emitToolChange } from '../lib/events.js';
import { resolveToken, describeQr } from './qrService.js';
import { getSettings } from './settingsService.js';
import { photoTransaction, savePhoto, activeToolPhotoId, lastConditionPhoto } from './photoService.js';
import { notifyInApp } from './notificationService.js';

const STATUS_REASON = {
  pending_authorization: 'Tool sedang diproses peminjaman oleh Tool Master lain',
  borrowed: 'Tool sedang dipinjam',
  overdue: 'Tool sedang dipinjam dan sudah melewati batas waktu',
  lost: 'Tool berstatus Lost',
  maintenance: 'Tool sedang Maintenance/Damaged dan tidak dapat dipinjam',
};

// Validasi QR Tool Master: harus aktif, bertipe tool_master, dan sama dengan akun yang login (B6)
export async function assertTmQr(trx, payload, staff) {
  const qr = await resolveToken(payload, 'tool_master', trx);
  if (qr.tool_master_id !== staff.id) {
    throw new AppError('TM_MISMATCH', 'QR Tool Master tidak cocok dengan akun yang sedang login');
  }
  return qr;
}

// Batalkan hold pending yang kedaluwarsa (dipakai scheduler dan sebelum validasi)
export async function expirePending(trx, now = clock.now(), filter = {}) {
  const q = trx('transactions').where('status', 'pending').where('pending_expires_at', '<=', now);
  if (filter.tool_id) q.where('tool_id', filter.tool_id);
  if (filter.user_id) q.where('user_id', filter.user_id);
  if (filter.id) q.where('id', filter.id);
  const expired = await q.forUpdate().select('*');
  for (const t of expired) {
    await trx('transactions').where({ id: t.id }).update({ status: 'cancelled', notes: t.notes ?? 'Hold pending kedaluwarsa', updated_at: now });
    const [tool] = await trx('tools')
      .where({ id: t.tool_id, current_status: 'pending_authorization' })
      .update({ current_status: 'available', updated_at: now })
      .returning('*');
    await audit(trx, null, 'BORROW_PENDING_EXPIRED', 'transactions', t.id, { status: 'pending' }, { status: 'cancelled' });
    if (tool) emitToolChange(tool);
  }
  return expired.length;
}

async function countActive(trx, userId) {
  const [{ count }] = await trx('transactions').where({ user_id: userId }).whereIn('status', ACTIVE_TXN_STATUSES).count('* as count');
  return Number(count);
}

// POST /api/borrow/token/validate — pengecekan awal kuota (keputusan akhir di /validate)
export async function checkUserToken(staff, userQrPayload) {
  const qr = await resolveToken(userQrPayload, 'user');
  const user = await describeQr(qr);
  const s = await getSettings();
  const used = await countActive(db, user.id);
  const allowed = used < s.max_active_tools && user.account_status === 'active';
  return {
    user,
    used,
    max: s.max_active_tools,
    remaining: Math.max(0, s.max_active_tools - used),
    allowed,
    reason: user.account_status !== 'active' ? 'User nonaktif' : used >= s.max_active_tools ? limitMessage(s.max_active_tools) : null,
  };
}

// POST /api/borrow/validate — semua pemeriksaan + hold PENDING dalam satu DB transaction (FR-12, FR-14, FR-18)
export async function validateBorrow(ctx, staff, { tm_qr, user_qr, tool_qr }) {
  const result = await db.transaction(async (trx) => {
    const now = clock.now();
    const s = await getSettings(trx);

    await assertTmQr(trx, tm_qr, staff);

    const userQr = await resolveToken(user_qr, 'user', trx);
    // Kunci baris user: serialisasi perhitungan kuota (anti race-condition)
    const user = await trx('users').where({ id: userQr.user_id }).forUpdate().first();
    if (user.account_status !== 'active') {
      throw new AppError('USER_INACTIVE', `User ${user.full_name} berstatus ${user.account_status} dan tidak dapat meminjam`);
    }

    const toolQr = await resolveToken(tool_qr, 'tool', trx);
    await expirePending(trx, now, { tool_id: toolQr.tool_id });
    await expirePending(trx, now, { user_id: user.id });
    const tool = await trx('tools').where({ id: toolQr.tool_id }).forUpdate().first();
    if (!tool.is_active) throw new AppError('TOOL_NOT_AVAILABLE', 'Tool sudah dinonaktifkan');
    if (tool.current_status !== 'available') {
      throw new AppError('TOOL_NOT_AVAILABLE', STATUS_REASON[tool.current_status] || 'Tool tidak berstatus Available', {
        current_status: tool.current_status,
      });
    }

    const used = await countActive(trx, user.id);
    if (used >= s.max_active_tools) {
      throw new AppError('LIMIT_REACHED', limitMessage(s.max_active_tools), { used, max: s.max_active_tools });
    }

    const expiresAt = new Date(now.getTime() + minutes(s.pending_timeout_minutes));
    const [txn] = await trx('transactions')
      .insert({
        txn_code: await nextTxnCode(trx, now),
        tool_id: tool.id,
        user_id: user.id,
        authorized_by: staff.id,
        status: 'pending',
        pending_expires_at: expiresAt,
        created_at: now,
        updated_at: now,
      })
      .returning('*');
    const [updatedTool] = await trx('tools')
      .where({ id: tool.id })
      .update({ current_status: 'pending_authorization', updated_at: now })
      .returning('*');
    await audit(trx, ctx, 'BORROW_PENDING', 'transactions', txn.id, null, { tool_code: tool.tool_code, user_code: user.user_code, expires_at: expiresAt });
    return {
      transaction_id: txn.id,
      txn_code: txn.txn_code,
      status: 'pending',
      expires_at: expiresAt,
      user: { id: user.id, user_code: user.user_code, full_name: user.full_name, department: user.department },
      tool: {
        id: tool.id,
        tool_code: tool.tool_code,
        name: tool.name,
        condition: tool.condition,
        photo_id: await activeToolPhotoId(tool.id, trx),
        last_photo: await lastConditionPhoto(tool.id, trx),
      },
      slots: { used: used + 1, max: s.max_active_tools, remaining: s.max_active_tools - used - 1 },
      borrow_duration_hours: s.borrow_duration_hours,
      max_borrow_hours: s.max_borrow_hours,
      _tool: updatedTool,
    };
  });
  emitToolChange(result._tool);
  delete result._tool;
  return result;
}

// Batas kembali pilihan Tool Master: durasi, waktu tertentu, atau durasi awal dari Settings (D22)
export function resolveDueAt(now, { duration_hours, due_at }, s) {
  const due = due_at ? new Date(due_at) : new Date(now.getTime() + hours(duration_hours ?? s.borrow_duration_hours));
  if (due <= now) throw invalid('Waktu batas kembali harus setelah waktu sekarang');
  if (due.getTime() - now.getTime() > hours(s.max_borrow_hours)) throw invalid(`Durasi pinjam maksimal ${s.max_borrow_hours} jam`);
  return due;
}

// POST /api/borrow — konfirmasi hold menjadi Borrowed (idempoten: pengulangan ditolak 409)
export async function confirmBorrow(ctx, staff, { transaction_id, notes, duration_hours, due_at, photo }) {
  const now = clock.now();
  // Hold kedaluwarsa dibatalkan di transaksi tersendiri agar tetap tersimpan walau request ditolak
  const expired = await db.transaction((trx) => expirePending(trx, now, { id: transaction_id }));
  if (expired) throw new AppError('PENDING_EXPIRED', 'Waktu hold 5 menit habis. Tool dikembalikan ke Available, silakan scan ulang.');

  const out = await photoTransaction(async (trx, saved) => {
    const txn = await trx('transactions').where({ id: transaction_id }).forUpdate().first();
    if (!txn) throw notFound('Transaksi');
    if (txn.status === 'cancelled') throw new AppError('PENDING_EXPIRED', 'Transaksi sudah dibatalkan atau kedaluwarsa');
    if (txn.status !== 'pending') throw new AppError('CONFLICT', 'Transaksi ini sudah dikonfirmasi sebelumnya');
    if (txn.authorized_by !== staff.id) throw new AppError('TM_MISMATCH', 'Hanya Tool Master yang memvalidasi yang dapat mengonfirmasi transaksi ini');
    const s = await getSettings(trx);
    const dueAt = resolveDueAt(now, { duration_hours, due_at }, s);
    const [updated] = await trx('transactions')
      .where({ id: txn.id })
      .update({ status: 'borrowed', borrowed_at: now, due_at: dueAt, pending_expires_at: null, notes: notes || null, updated_at: now })
      .returning('*');
    const [tool] = await trx('tools').where({ id: txn.tool_id }).update({ current_status: 'borrowed', updated_at: now }).returning('*');
    const user = await trx('users').where({ id: txn.user_id }).first('full_name', 'user_code');
    const photoId = await savePhoto(trx, saved, { kind: 'borrow', tool_id: tool.id, transaction_id: txn.id, staff_id: staff.id, photo });
    await audit(trx, ctx, 'BORROW_CREATED', 'transactions', txn.id, { status: 'pending' }, {
      status: 'borrowed',
      tool_code: tool.tool_code,
      user_code: user.user_code,
      borrowed_at: now,
      due_at: dueAt,
      photo_id: photoId,
    });
    await notifyInApp(trx, {
      type: 'borrow',
      title: `${tool.tool_code} dipinjam`,
      message: `${tool.name} dipinjam oleh ${user.full_name} (${user.user_code}), diotorisasi ${staff.full_name}.`,
      transaction_id: txn.id,
      tool_id: tool.id,
      target_role: 'all',
    });
    return { transaction: { ...updated, tool_code: tool.tool_code, tool_name: tool.name, user_name: user.full_name, user_code: user.user_code }, tool };
  });
  emitToolChange(out.tool);
  return out.transaction;
}

// DELETE /api/borrow/:id — batalkan hold pending
export async function cancelBorrow(ctx, staff, id) {
  const tool = await db.transaction(async (trx) => {
    const txn = await trx('transactions').where({ id }).forUpdate().first();
    if (!txn) throw notFound('Transaksi');
    if (txn.status !== 'pending') throw new AppError('CONFLICT', 'Hanya transaksi pending yang dapat dibatalkan');
    const now = clock.now();
    await trx('transactions').where({ id }).update({ status: 'cancelled', notes: 'Dibatalkan Tool Master', updated_at: now });
    const [t] = await trx('tools')
      .where({ id: txn.tool_id, current_status: 'pending_authorization' })
      .update({ current_status: 'available', updated_at: now })
      .returning('*');
    await audit(trx, ctx, 'BORROW_CANCELLED', 'transactions', id, { status: 'pending' }, { status: 'cancelled' });
    return t;
  });
  emitToolChange(tool);
}

export async function listActive({ user_id, tool_id }) {
  const qb = db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('users as u', 'u.id', 'x.user_id')
    .join('tool_masters as a', 'a.id', 'x.authorized_by')
    .whereIn('x.status', ACTIVE_TXN_STATUSES);
  if (user_id) qb.where('x.user_id', user_id);
  if (tool_id) qb.where('x.tool_id', tool_id);
  return qb
    .select('x.*', 't.tool_code', 't.name as tool_name', 'u.user_code', 'u.full_name as user_name', 'a.full_name as authorized_by_name')
    .orderBy('x.created_at', 'desc');
}
