import { db, ACTIVE_TXN_STATUSES } from '../db/knex.js';
import { AppError, conflict, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { nextUserCode } from '../lib/codes.js';
import { createQr, activeQr } from './qrService.js';
import { payloadFor } from '../lib/qrToken.js';
import { getSetting } from './settingsService.js';

const EDITABLE = ['full_name', 'email', 'phone', 'department', 'position', 'account_status'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

function activeCountSub() {
  return db('transactions').count('*').whereRaw('transactions.user_id = u.id').whereIn('status', ACTIVE_TXN_STATUSES);
}
function overdueCountSub() {
  return db('transactions').count('*').whereRaw('transactions.user_id = u.id').where('status', 'overdue');
}

export async function listUsers({ q, status }, { limit, offset }) {
  const qb = db('users as u');
  if (q) {
    const like = `%${q}%`;
    qb.where((w) => w.whereILike('u.full_name', like).orWhereILike('u.user_code', like).orWhereILike('u.email', like).orWhereILike('u.department', like));
  }
  if (status) qb.where('u.account_status', status);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb
    .select('u.*', activeCountSub().as('active_loans'), overdueCountSub().as('overdue_loans'))
    .orderBy('u.user_code')
    .limit(limit)
    .offset(offset);
  const max = await getSetting('max_active_tools');
  return { rows: rows.map((r) => ({ ...r, active_loans: Number(r.active_loans), overdue_loans: Number(r.overdue_loans), max_active_tools: max })), total: Number(count) };
}

export async function getUser(id) {
  const u = await db('users as u').where('u.id', id).first('u.*', activeCountSub().as('active_loans'), overdueCountSub().as('overdue_loans'));
  if (!u) throw notFound('User');
  const qr = await activeQr('user', id);
  const limit = await borrowingLimit(id);
  return { ...u, active_loans: Number(u.active_loans), overdue_loans: Number(u.overdue_loans), limit, qr_payload: qr ? payloadFor(qr.qr_token) : null, qr_generated_at: qr?.generated_at ?? null };
}

export async function createUser(ctx, data) {
  return db.transaction(async (trx) => {
    const dup = await trx('users').whereRaw('lower(email) = lower(?)', [data.email]).first('id');
    if (dup) throw conflict('Email sudah terdaftar');
    const user_code = await nextUserCode(trx);
    const [user] = await trx('users').insert({ ...pick(data, EDITABLE), user_code }).returning('*');
    const qr = await createQr(trx, 'user', user.id);
    await audit(trx, ctx, 'USER_CREATED', 'users', user.id, null, { ...user, qr_id: qr.id });
    return user;
  });
}

export async function updateUser(ctx, id, data) {
  return db.transaction(async (trx) => {
    const old = await trx('users').where({ id }).forUpdate().first();
    if (!old) throw notFound('User');
    const patch = pick(data, EDITABLE);
    if (patch.email && patch.email.toLowerCase() !== old.email.toLowerCase()) {
      const dup = await trx('users').whereRaw('lower(email) = lower(?)', [patch.email]).whereNot({ id }).first('id');
      if (dup) throw conflict('Email sudah terdaftar');
    }
    if (patch.account_status && patch.account_status !== 'active' && ctx.actor.role !== 'ADMIN') {
      throw new AppError('FORBIDDEN', 'Hanya Admin yang dapat menonaktifkan user');
    }
    const [user] = await trx('users').where({ id }).update({ ...patch, updated_at: trx.fn.now() }).returning('*');
    await audit(trx, ctx, 'USER_UPDATED', 'users', id, pick(old, Object.keys(patch)), patch);
    return user;
  });
}

// Nonaktifkan user (soft delete). Ditolak bila masih punya transaksi aktif.
export async function deactivateUser(ctx, id) {
  return db.transaction(async (trx) => {
    const u = await trx('users').where({ id }).forUpdate().first();
    if (!u) throw notFound('User');
    const active = await trx('transactions').where({ user_id: id }).whereIn('status', ACTIVE_TXN_STATUSES).first('id');
    if (active) throw conflict('User masih memiliki pinjaman aktif');
    if (u.account_status === 'inactive') return u;
    const [user] = await trx('users').where({ id }).update({ account_status: 'inactive', updated_at: trx.fn.now() }).returning('*');
    await audit(trx, ctx, 'USER_DEACTIVATED', 'users', id, { account_status: u.account_status }, { account_status: 'inactive' });
    return user;
  });
}

export async function borrowingLimit(userId, q = db) {
  const max = await getSetting('max_active_tools', q);
  const [{ count }] = await q('transactions').where({ user_id: userId }).whereIn('status', ACTIVE_TXN_STATUSES).count('* as count');
  const used = Number(count);
  return { used, max, remaining: Math.max(0, max - used), allowed: used < max };
}

export async function userHistory(id, { limit, offset }) {
  const qb = db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('tool_masters as a', 'a.id', 'x.authorized_by')
    .where('x.user_id', id);
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb
    .select('x.*', 't.tool_code', 't.name as tool_name', 'a.full_name as authorized_by_name')
    .orderBy('x.created_at', 'desc')
    .limit(limit)
    .offset(offset);
  return { rows, total: Number(count) };
}
