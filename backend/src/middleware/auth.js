import { db } from '../db/knex.js';
import { AppError } from '../lib/errors.js';
import { audit, ctxFrom } from '../lib/audit.js';
import { clock } from '../lib/clock.js';
import { config } from '../config.js';

// Role selalu dibaca dari database, bukan dari klien.
export async function loadStaff(req, res, next) {
  const id = req.session?.staffId;
  if (!id) return next();
  const last = req.session.lastActivity || 0;
  const now = clock.now().getTime();
  if (now - last > config.sessionIdleMinutes * 60_000) {
    return req.session.destroy(() => next());
  }
  const row = await db('tool_masters as t')
    .join('roles as r', 'r.id', 't.role_id')
    .where('t.id', id)
    .first('t.id', 't.username', 't.full_name', 't.email', 't.is_active', 'r.name as role');
  if (!row || !row.is_active) {
    return req.session.destroy(() => next());
  }
  req.session.lastActivity = now;
  req.staff = row;
  next();
}

export function authenticate(req, res, next) {
  if (!req.staff) return next(new AppError('UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
  next();
}

export function authorize(...roles) {
  return async (req, res, next) => {
    if (!req.staff) return next(new AppError('UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
    if (!roles.includes(req.staff.role)) {
      await audit(null, ctxFrom(req), 'ACCESS_DENIED', 'endpoint', `${req.method} ${req.baseUrl}${req.path}`.slice(0, 40), null, {
        method: req.method,
        path: req.originalUrl,
      });
      return next(new AppError('FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini'));
    }
    next();
  };
}

export const ADMIN = 'ADMIN';
export const TM = 'TOOL_MASTER';
export const staffOnly = authorize(ADMIN, TM);
export const adminOnly = authorize(ADMIN);
