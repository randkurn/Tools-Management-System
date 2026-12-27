import QRCode from 'qrcode';
import { db } from '../db/knex.js';
import { audit } from '../lib/audit.js';
import { clock, overdueMinutes } from '../lib/clock.js';
import { emitToolChange } from '../lib/events.js';
import { expirePending } from './borrowService.js';
import { notifyInApp, queueEmail } from './notificationService.js';
import { getSettings } from './settingsService.js';

const LOCK_KEY = 7340001; // advisory lock scheduler overdue

export function formatDuration(mins) {
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  return [d ? `${d} hari` : '', h ? `${h} jam` : '', `${m} menit`].filter(Boolean).join(' ');
}

// Deteksi overdue: now > due_at (BR-04). Tepat pada due_at belum overdue.
export async function runOverdueCheck(now = clock.now()) {
  const tools = [];
  const result = await db.transaction(async (trx) => {
    const { rows } = await trx.raw('SELECT pg_try_advisory_xact_lock(?) AS locked', [LOCK_KEY]);
    if (!rows[0].locked) return { updated: 0, expired: 0, skipped: true };
    const expired = await expirePending(trx, now);
    const due = await trx('transactions as x')
      .join('tools as t', 't.id', 'x.tool_id')
      .join('users as u', 'u.id', 'x.user_id')
      .where('x.status', 'borrowed')
      .where('x.due_at', '<', now)
      .forUpdate('x')
      .select('x.id', 'x.tool_id', 'x.due_at', 't.tool_code', 't.name as tool_name', 'u.full_name', 'u.user_code', 'u.email');
    const s = due.length ? await getSettings(trx) : {};
    for (const x of due) {
      await trx('transactions').where({ id: x.id }).update({ status: 'overdue', updated_at: now });
      const [tool] = await trx('tools').where({ id: x.tool_id }).update({ current_status: 'overdue', updated_at: now }).returning('*');
      tools.push(tool);
      const mins = overdueMinutes(x.due_at, now);
      await audit(trx, null, 'OVERDUE_DETECTED', 'transactions', x.id, { status: 'borrowed' }, { status: 'overdue', due_at: x.due_at });
      const msg = `${x.tool_code} ${x.tool_name} dipinjam ${x.full_name} (${x.user_code}) melewati batas waktu. Terlambat ${formatDuration(mins)}.`;
      await notifyInApp(trx, { type: 'overdue', title: `${x.tool_code} terlambat dikembalikan`, message: msg, transaction_id: x.id, tool_id: x.tool_id, target_role: 'all' });
      if (s.email_overdue_enabled) {
        const recipients = [x.email, s.overdue_email_recipient].filter(Boolean).join(', ');
        await queueEmail(trx, {
          type: 'overdue',
          title: `Pengingat: ${x.tool_code} melewati batas pengembalian`,
          message: `${msg}\nBatas kembali: ${new Date(x.due_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB.\nSegera kembalikan ke Tool Master.`,
          recipient: recipients,
          transaction_id: x.id,
          tool_id: x.tool_id,
        });
      }
    }
    return { updated: due.length, expired, skipped: false };
  });
  tools.forEach(emitToolChange);
  return result;
}

export async function listOverdue({ limit, offset }) {
  const qb = db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('users as u', 'u.id', 'x.user_id')
    .where('x.status', 'overdue');
  const [{ count }] = await qb.clone().count('* as count');
  const rows = await qb
    .select('x.id', 'x.txn_code', 'x.borrowed_at', 'x.due_at', 't.id as tool_id', 't.tool_code', 't.name as tool_name',
      'u.id as user_id', 'u.user_code', 'u.full_name as user_name', 'u.department', 'u.email', 'u.phone')
    .orderBy('x.due_at')
    .limit(limit)
    .offset(offset);
  return { rows: rows.map((r) => ({ ...r, overdue_minutes: overdueMinutes(r.due_at) })), total: Number(count) };
}

// Kirim ulang pengingat overdue lewat email (tombol di Overdue Alert)
export async function resendOverdueEmail(ctx, transactionId) {
  const x = await db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('users as u', 'u.id', 'x.user_id')
    .where('x.id', transactionId)
    .where('x.status', 'overdue')
    .first('x.id', 'x.tool_id', 'x.due_at', 't.tool_code', 't.name as tool_name', 'u.full_name', 'u.user_code', 'u.email');
  if (!x) return null;
  const s = await getSettings();
  const mins = overdueMinutes(x.due_at);
  const n = await queueEmail(null, {
    type: 'overdue',
    title: `Pengingat: ${x.tool_code} melewati batas pengembalian`,
    message: `${x.tool_code} ${x.tool_name} dipinjam ${x.full_name} (${x.user_code}) terlambat ${formatDuration(mins)}.\nSegera kembalikan ke Tool Master.`,
    recipient: [x.email, s.overdue_email_recipient].filter(Boolean).join(', '),
    transaction_id: x.id,
    tool_id: x.tool_id,
  });
  await audit(null, ctx, 'OVERDUE_EMAIL_QUEUED', 'transactions', x.id, null, { notification_id: n.id });
  return n;
}

// 0812..., +62 812..., 62812..., 812... menjadi 62812... (format wa.me)
export function waNumber(phone) {
  let n = String(phone || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = `62${n.slice(1)}`;
  else if (n.startsWith('8')) n = `62${n}`;
  return /^\d{10,15}$/.test(n) ? n : null;
}

// Pesan tidak dikirim server: Tool Master memindai QR atau membuka link, lalu menekan kirim di WhatsApp-nya
export async function whatsappReminder(ctx, transactionId) {
  const x = await db('transactions as x')
    .join('tools as t', 't.id', 'x.tool_id')
    .join('users as u', 'u.id', 'x.user_id')
    .where('x.id', transactionId)
    .where('x.status', 'overdue')
    .first('x.id', 'x.due_at', 't.tool_code', 't.name as tool_name', 'u.full_name', 'u.phone');
  if (!x) return null;
  const phone = waNumber(x.phone);
  if (!phone) return { phone: null };
  const due = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(x.due_at));
  const message = `Halo ${x.full_name}, pengingat dari Tool Master: ${x.tool_code} ${x.tool_name} sudah melewati batas pengembalian (${due} WIB), terlambat ${formatDuration(overdueMinutes(x.due_at))}. Mohon segera dikembalikan. Terima kasih.`;
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  await audit(null, ctx, 'OVERDUE_WA_PREPARED', 'transactions', x.id, null, { tool_code: x.tool_code });
  return { phone, message, url, qr: await QRCode.toDataURL(url, { errorCorrectionLevel: 'L', margin: 2, width: 320 }) };
}
