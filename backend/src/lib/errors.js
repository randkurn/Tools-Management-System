// Kode error mengikuti Phase 3 Bab 3.3
export const ERRORS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  QR_INVALID: 404,
  QR_INACTIVE: 410,
  QR_TYPE_MISMATCH: 422,
  TM_MISMATCH: 403,
  USER_INACTIVE: 403,
  TOOL_NOT_AVAILABLE: 409,
  LIMIT_REACHED: 422,
  NO_ACTIVE_TRANSACTION: 404,
  PENDING_EXPIRED: 410,
  CONFLICT: 409,
  ACCOUNT_LOCKED: 423,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.status = ERRORS[code] ?? 500;
    this.details = details;
  }
}

export const LIMIT_MESSAGE =
  'Borrowing Limit Reached. You can only borrow a maximum of 5 tools at the same time. Please return an existing tool first.';

export function limitMessage(max) {
  return LIMIT_MESSAGE.replace('5', String(max));
}

export const notFound = (what = 'Data') => new AppError('NOT_FOUND', `${what} tidak ditemukan`);
export const conflict = (msg) => new AppError('CONFLICT', msg);
export const invalid = (msg, details) => new AppError('VALIDATION_ERROR', msg, details);
