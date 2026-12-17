import { z } from 'zod';

const trimmed = (max) => z.string().trim().max(max);
const optText = (max) => z.preprocess((v) => (v === '' || v === null ? undefined : v), trimmed(max).optional());
const nullableText = (max) => z.preprocess((v) => (v === '' ? null : v), trimmed(max).nullable().optional());

export const uuidParam = z.object({ id: z.string().uuid('ID tidak valid') });
export const qrPayload = z.string().trim().min(1, 'QR wajib dipindai').max(200);
const dateStr = z.preprocess((v) => (v === '' ? undefined : v), z.string().datetime({ offset: true }).or(z.string().date()).optional());

export const archiveParam = z.object({ name: z.string().max(60) });
export const toolCodeParam = z.object({ code: z.string().regex(/^[A-Z0-9-]{1,20}$/, 'Kode tool tidak valid') });
const photo = z.string({ message: 'Foto wajib dilampirkan' }).max(4_200_000, 'Ukuran foto maksimal 3 MB')
  .regex(/^data:image\/(jpeg|png|webp);base64,/, 'Format foto harus JPG, PNG, atau WebP');

export const pageQuery = z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(100).optional() }).passthrough();

export const loginBody = z.object({ username: trimmed(50).min(1, 'Username wajib diisi'), password: z.string().min(1, 'Password wajib diisi').max(200) });

const TOOL_STATUS = ['available', 'pending_authorization', 'borrowed', 'overdue', 'lost', 'maintenance'];
export const dashboardQuery = z.object({
  q: optText(100),
  category: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().positive().optional()),
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(TOOL_STATUS).optional()),
});
export const toolListQuery = dashboardQuery.extend({ photo: z.enum(['missing']).optional(), include_inactive: z.preprocess((v) => v === 'true' || v === '1', z.boolean()).optional() }).passthrough();

export const toolBody = z.object({
  name: trimmed(120).min(1, 'Nama tool wajib diisi'),
  category_id: z.coerce.number().int().positive('Kategori wajib dipilih'),
  brand: nullableText(80),
  model: nullableText(80),
  serial_number: nullableText(80),
  condition: z.enum(['good', 'fair', 'damaged']).optional(),
  description: nullableText(2000),
  photo,
});
export const toolUpdateBody = toolBody.partial();
export const toolStatusBody = z.object({ status: z.enum(['available', 'maintenance']), reason: optText(500) });
export const regenerateBody = z.object({ reason: trimmed(300).min(3, 'Alasan regenerate wajib diisi') });
export const qrFileQuery = z.object({ format: z.enum(['png', 'svg']).optional(), download: z.string().optional() });
export const categoryBody = z.object({ name: trimmed(80).min(2, 'Nama kategori wajib diisi'), description: nullableText(500) });

const email = trimmed(120).toLowerCase().pipe(z.string().email('Format email tidak valid'));
export const userBody = z.object({
  full_name: trimmed(100).min(2, 'Nama lengkap wajib diisi'),
  email,
  phone: z.preprocess((v) => (v === '' ? null : v), z.string().trim().regex(/^[0-9+\-\s()]{6,20}$/, 'Nomor telepon tidak valid').nullable().optional()),
  department: trimmed(80).min(1, 'Departemen wajib diisi'),
  position: nullableText(80),
});
export const userUpdateBody = userBody.partial().extend({ account_status: z.enum(['active', 'inactive', 'suspended']).optional() });
export const userListQuery = z.object({ q: optText(100), status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive', 'suspended']).optional()) }).passthrough();

const password = z.string().min(10, 'Password minimal 10 karakter').max(200);
export const staffBody = z.object({
  username: trimmed(50).regex(/^[a-zA-Z0-9._-]{3,50}$/, 'Username 3–50 karakter: huruf, angka, titik, garis'),
  full_name: trimmed(100).min(2),
  email,
  password,
  role: z.enum(['ADMIN', 'TOOL_MASTER']),
});
export const staffUpdateBody = z.object({
  username: staffBody.shape.username.optional(),
  full_name: trimmed(100).min(2).optional(),
  email: email.optional(),
  password: password.optional(),
  role: z.enum(['ADMIN', 'TOOL_MASTER']).optional(),
  unlock: z.boolean().optional(),
});
export const staffActiveBody = z.object({ is_active: z.boolean() });

export const qrResolveBody = z.object({ token: qrPayload, expected_type: z.enum(['tool', 'user', 'tool_master']).optional() });
// Field selain QR (mis. used/max dari klien) diabaikan: strip (TC-SEC-07)
export const borrowValidateBody = z.object({ tm_qr: qrPayload, user_qr: qrPayload, tool_qr: qrPayload });
// Batas kembali: isi salah satu dari duration_hours atau due_at. Bila kosong dipakai durasi awal dari Settings.
export const borrowConfirmBody = z.object({
  transaction_id: z.string().uuid('transaction_id tidak valid'),
  notes: optText(1000),
  duration_hours: z.number().int('Durasi harus bilangan bulat').min(1, 'Durasi minimal 1 jam').optional(),
  due_at: z.string().datetime({ offset: true, message: 'Waktu batas kembali tidak valid' }).optional(),
  photo,
}).refine((b) => b.duration_hours === undefined || b.due_at === undefined, { message: 'Pilih durasi atau waktu batas kembali, tidak keduanya', path: ['due_at'] });
export const borrowTokenBody = z.object({ user_qr: qrPayload });
export const borrowActiveQuery = z.object({ user_id: z.string().uuid().optional(), tool_id: z.string().uuid().optional() });
export const returnValidateBody = z.object({ tm_qr: qrPayload, tool_qr: qrPayload });
export const returnBody = z.object({
  transaction_id: z.string().uuid('transaction_id tidak valid'),
  condition: z.enum(['good', 'damaged'], { message: 'Kondisi wajib dipilih: good atau damaged' }),
  notes: optText(1000),
  photo,
});

const TXN_STATUS = ['pending', 'borrowed', 'overdue', 'returned', 'returned_damaged', 'lost_open', 'lost_closed', 'cancelled'];
export const historyQuery = z.object({
  date_from: dateStr,
  date_to: dateStr,
  user_id: z.preprocess((v) => (v === '' ? undefined : v), z.string().uuid().optional()),
  tool_id: z.preprocess((v) => (v === '' ? undefined : v), z.string().uuid().optional()),
  tm_id: z.preprocess((v) => (v === '' ? undefined : v), z.string().uuid().optional()),
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(TXN_STATUS).optional()),
  q: optText(100),
  format: z.enum(['csv', 'xlsx']).optional(),
}).passthrough();
export const rangeQuery = z.object({ date_from: dateStr, date_to: dateStr });

export const markLostBody = z.object({
  description: trimmed(2000).min(5, 'Keterangan kejadian wajib diisi (minimal 5 karakter)'),
  lost_at: z.preprocess((v) => (v === '' ? undefined : v), z.string().datetime({ offset: true }).optional()),
  confirm: z.literal(true, { message: 'Konfirmasi wajib (confirm: true)' }),
});
export const lostListQuery = z.object({ status: z.enum(['open', 'closed']).optional() }).passthrough();
export const slotDecisionBody = z.object({ decision: z.enum(['released', 'retained']), note: optText(500) });
export const replacementListQuery = z.object({ status: z.enum(['pending', 'approved', 'rejected', 'purchased', 'received']).optional() });
export const replacementStatusBody = z.object({ status: z.enum(['approved', 'rejected', 'purchased', 'received']), purchase_notes: optText(1000) });

export const notificationsQuery = z.object({ unread: z.preprocess((v) => v === 'true' || v === '1', z.boolean()).optional() }).passthrough();
export const sendNotificationBody = z.object({
  type: z.enum(['overdue', 'lost', 'borrow', 'return', 'system']),
  channel: z.enum(['in_app', 'email', 'whatsapp']),
  recipient: optText(150),
  title: optText(150),
  message: trimmed(2000).min(1),
});
export const settingKeyParam = z.object({ key: z.string().regex(/^[a-z_]{2,60}$/) });
export const settingValueBody = z.object({ value: z.union([z.string(), z.number(), z.boolean()]) });
export const auditQuery = z.object({ actor: optText(50), action: optText(60), entity: optText(40), date_from: dateStr, date_to: dateStr }).passthrough();
