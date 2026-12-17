import { db } from '../db/knex.js';
import { AppError, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { clock, overdueMinutes } from '../lib/clock.js';
import { emitToolChange } from '../lib/events.js';
import { resolveToken } from './qrService.js';
import { assertTmQr } from './borrowService.js';
import { photoTransaction, savePhoto, transactionPhotos } from './photoService.js';
import { notifyInApp } from './notificationService.js';

// POST /api/return/validate — scan QR TM dan Tool, cari transaksi aktif borrowed/overdue (FR-15)
export async function validateReturn(staff, { tm_qr, tool_qr }) {
  await assertTmQr(db, tm_qr, staff);
  const qr = await resolveToken(tool_qr, 'tool');
  const txn = await db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('users as u', 'u.id', 'x.user_id')
    .join('tool_masters as a', 'a.id', 'x.authorized_by')
    .where('x.tool_id', qr.tool_id)
    .whereIn('x.status', ['borrowed', 'overdue'])
    .first('x.*', 't.tool_code', 't.name as tool_name', 't.condition as tool_condition', 'u.user_code', 'u.full_name as user_name',
      'u.department as user_department', 'a.full_name as authorized_by_name');
  if (!txn) {
    const tool = await db('tools').where({ id: qr.tool_id }).first('tool_code', 'current_status');
    throw new AppError('NO_ACTIVE_TRANSACTION', `Tool ${tool.tool_code} tidak memiliki peminjaman aktif (status: ${tool.current_status})`);
  }
  const om = overdueMinutes(txn.due_at);
  const { borrow_photo_id } = await transactionPhotos(txn.id);
  return { transaction: { ...txn, overdue_minutes: om, borrow_photo_id }, overdue_minutes: om };
}

// POST /api/return — good -> Available, damaged -> Maintenance (FR-16); simpan overdue_minutes final (BR-04)
export async function confirmReturn(ctx, staff, { transaction_id, condition, notes, photo }) {
  const out = await photoTransaction(async (trx, saved) => {
    const now = clock.now();
    const txn = await trx('transactions').where({ id: transaction_id }).forUpdate().first();
    if (!txn) throw notFound('Transaksi');
    if (!['borrowed', 'overdue'].includes(txn.status)) {
      throw new AppError('CONFLICT', 'Transaksi ini tidak aktif atau sudah dikembalikan');
    }
    const om = overdueMinutes(txn.due_at, now);
    const damaged = condition === 'damaged';
    const status = damaged ? 'returned_damaged' : 'returned';
    const mergedNotes = [txn.notes, notes].filter(Boolean).join(' | ') || null;
    const [updated] = await trx('transactions')
      .where({ id: txn.id })
      .update({ status, returned_at: now, returned_to: staff.id, return_condition: condition, overdue_minutes: om, notes: mergedNotes, updated_at: now })
      .returning('*');
    const [tool] = await trx('tools')
      .where({ id: txn.tool_id })
      .update({ current_status: damaged ? 'maintenance' : 'available', condition: damaged ? 'damaged' : trx.raw('condition'), updated_at: now })
      .returning('*');
    const user = await trx('users').where({ id: txn.user_id }).first('full_name', 'user_code');
    const photoId = await savePhoto(trx, saved, { kind: 'return', tool_id: tool.id, transaction_id: txn.id, staff_id: staff.id, photo });
    await audit(trx, ctx, 'RETURN_COMPLETED', 'transactions', txn.id, { status: txn.status }, {
      status,
      condition,
      returned_at: now,
      overdue_minutes: om,
      tool_status: tool.current_status,
      photo_id: photoId,
    });
    await notifyInApp(trx, {
      type: 'return',
      title: `${tool.tool_code} dikembalikan${damaged ? ' (rusak)' : ''}`,
      message: `${tool.name} dikembalikan oleh ${user.full_name} (${user.user_code}). Kondisi: ${damaged ? 'rusak, masuk Maintenance' : 'baik'}${om ? `, terlambat ${om} menit` : ''}.`,
      transaction_id: txn.id,
      tool_id: tool.id,
      target_role: 'all',
    });
    return { transaction: updated, tool };
  });
  emitToolChange(out.tool);
  return { transaction: out.transaction, tool_status: out.tool.current_status };
}
