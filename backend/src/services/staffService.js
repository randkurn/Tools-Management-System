import { db } from '../db/knex.js';
import { AppError, conflict, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { createQr, activeQr } from './qrService.js';
import { hashPassword } from './authService.js';
import { destroySessionsOf } from '../middleware/session.js';
import { payloadFor } from '../lib/qrToken.js';

const COLS = ['t.id', 't.username', 't.full_name', 't.email', 't.is_active', 't.failed_attempts', 't.locked_until', 't.last_login_at', 't.created_at', 'r.name as role'];
const ROLE_ID = { ADMIN: 1, TOOL_MASTER: 2 };

export async function listStaff() {
  return db('tool_masters as t').join('roles as r', 'r.id', 't.role_id').select(COLS).orderBy('t.username');
}

export async function getStaff(id) {
  const s = await db('tool_masters as t').join('roles as r', 'r.id', 't.role_id').where('t.id', id).first(COLS);
  if (!s) throw notFound('Akun staf');
  return s;
}

export async function getStaffWithQr(id) {
  const s = await getStaff(id);
  const qr = await activeQr('tool_master', id);
  return { ...s, qr_payload: qr ? payloadFor(qr.qr_token) : null };
}

async function assertUnique(trx, { username, email }, exceptId) {
  if (username) {
    const q = trx('tool_masters').whereRaw('lower(username) = lower(?)', [username]);
    if (exceptId) q.whereNot({ id: exceptId });
    if (await q.first('id')) throw conflict('Username sudah dipakai');
  }
  if (email) {
    const q = trx('tool_masters').whereRaw('lower(email) = lower(?)', [email]);
    if (exceptId) q.whereNot({ id: exceptId });
    if (await q.first('id')) throw conflict('Email sudah dipakai akun lain');
  }
}

export async function createStaff(ctx, { username, full_name, email, password, role }, trxOuter) {
  const run = async (trx) => {
    await assertUnique(trx, { username, email });
    const [s] = await trx('tool_masters')
      .insert({ username, full_name, email, role_id: ROLE_ID[role], password_hash: await hashPassword(password) })
      .returning(['id', 'username', 'full_name', 'email', 'is_active']);
    await createQr(trx, 'tool_master', s.id);
    await audit(trx, ctx, 'STAFF_CREATED', 'tool_masters', s.id, null, { username, full_name, email, role });
    return { ...s, role };
  };
  return trxOuter ? run(trxOuter) : db.transaction(run);
}

async function adminCount(trx, exceptId) {
  const [{ count }] = await trx('tool_masters').where({ role_id: ROLE_ID.ADMIN, is_active: true }).whereNot({ id: exceptId }).count('* as count');
  return Number(count);
}

export async function updateStaff(ctx, id, data) {
  const result = await db.transaction(async (trx) => {
    const old = await trx('tool_masters').where({ id }).forUpdate().first();
    if (!old) throw notFound('Akun staf');
    await assertUnique(trx, data, id);
    const patch = {};
    for (const k of ['username', 'full_name', 'email']) if (data[k] !== undefined) patch[k] = data[k];
    if (data.role) {
      if (old.role_id === ROLE_ID.ADMIN && data.role !== 'ADMIN' && (await adminCount(trx, id)) === 0) {
        throw conflict('Admin terakhir tidak boleh diturunkan perannya');
      }
      patch.role_id = ROLE_ID[data.role];
    }
    if (data.password) {
      patch.password_hash = await hashPassword(data.password);
      patch.failed_attempts = 0;
      patch.locked_until = null;
    }
    if (data.unlock) {
      patch.failed_attempts = 0;
      patch.locked_until = null;
    }
    patch.updated_at = trx.fn.now();
    await trx('tool_masters').where({ id }).update(patch);
    const safe = { ...patch };
    delete safe.password_hash;
    if (data.password) safe.password = '(diubah)';
    await audit(trx, ctx, 'STAFF_UPDATED', 'tool_masters', id, { username: old.username, email: old.email, role_id: old.role_id }, safe);
    return { roleChanged: data.role !== undefined && patch.role_id !== old.role_id, passwordChanged: !!data.password };
  });
  if (result.roleChanged || result.passwordChanged) await destroySessionsOf(id);
  return getStaff(id);
}

export async function setStaffActive(ctx, id, isActive) {
  await db.transaction(async (trx) => {
    const old = await trx('tool_masters').where({ id }).forUpdate().first();
    if (!old) throw notFound('Akun staf');
    if (!isActive && old.role_id === ROLE_ID.ADMIN && (await adminCount(trx, id)) === 0) {
      throw conflict('Admin terakhir tidak boleh dinonaktifkan');
    }
    if (!isActive && id === ctx.actor.id) throw new AppError('CONFLICT', 'Tidak dapat menonaktifkan akun sendiri');
    await trx('tool_masters').where({ id }).update({ is_active: isActive, updated_at: trx.fn.now() });
    await audit(trx, ctx, isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED', 'tool_masters', id, { is_active: old.is_active }, { is_active: isActive });
  });
  if (!isActive) await destroySessionsOf(id);
  return getStaff(id);
}
