import argon2 from 'argon2';
import { db } from '../db/knex.js';
import { AppError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { clock, minutes } from '../lib/clock.js';
import { getSettings } from './settingsService.js';

const GENERIC = 'Username atau password salah';
let dummyHash;

export const hashPassword = (pw) => argon2.hash(pw, { type: argon2.argon2id });

export async function verifyPassword(hash, pw) {
  try {
    return await argon2.verify(hash, pw);
  } catch {
    return false;
  }
}

export async function login({ username, password }, ctx) {
  const now = clock.now();
  const s = await getSettings();
  const maxAttempts = s.login_max_attempts ?? 5;
  const lockMinutes = s.login_lock_minutes ?? 15;

  const staff = await db('tool_masters as t')
    .join('roles as r', 'r.id', 't.role_id')
    .whereRaw('lower(t.username) = lower(?)', [username])
    .first('t.*', 'r.name as role');

  if (!staff) {
    dummyHash ||= await hashPassword('dummy-password-for-timing');
    await verifyPassword(dummyHash, password);
    await audit(null, ctx, 'LOGIN_FAILED', 'auth', null, null, { username, reason: 'unknown_user' });
    throw new AppError('UNAUTHENTICATED', GENERIC);
  }

  if (staff.locked_until && new Date(staff.locked_until) > now) {
    const left = Math.ceil((new Date(staff.locked_until) - now) / 60_000);
    await audit(null, ctx, 'LOGIN_BLOCKED', 'tool_masters', staff.id, null, { reason: 'locked' });
    throw new AppError('ACCOUNT_LOCKED', `Akun terkunci sementara. Coba lagi dalam ${left} menit.`, { locked_until: staff.locked_until });
  }

  const valid = await verifyPassword(staff.password_hash, password);
  if (!valid || !staff.is_active) {
    const attempts = (staff.locked_until && new Date(staff.locked_until) <= now ? 0 : staff.failed_attempts) + 1;
    const lock = attempts >= maxAttempts;
    await db('tool_masters')
      .where({ id: staff.id })
      .update({
        failed_attempts: lock ? 0 : attempts,
        locked_until: lock ? new Date(now.getTime() + minutes(lockMinutes)) : staff.locked_until && new Date(staff.locked_until) <= now ? null : staff.locked_until,
      });
    await audit(null, ctx, lock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED', 'tool_masters', staff.id, null, {
      attempts,
      reason: staff.is_active ? 'wrong_password' : 'inactive',
    });
    if (lock) throw new AppError('ACCOUNT_LOCKED', `Akun terkunci ${lockMinutes} menit karena ${maxAttempts} kali gagal login.`);
    throw new AppError('UNAUTHENTICATED', GENERIC);
  }

  await db('tool_masters').where({ id: staff.id }).update({ failed_attempts: 0, locked_until: null, last_login_at: now });
  await audit(null, { ...ctx, actor: { id: staff.id, role: staff.role } }, 'LOGIN', 'tool_masters', staff.id, null, null);
  return publicStaff(staff);
}

export function publicStaff(s) {
  return { id: s.id, username: s.username, full_name: s.full_name, email: s.email, role: s.role };
}
