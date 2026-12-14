import fs from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { db } from '../db/knex.js';
import { config } from '../config.js';
import { getSettings } from './settingsService.js';
import { notifyInApp } from './notificationService.js';
import { audit } from '../lib/audit.js';
import { clock } from '../lib/clock.js';

export const MAX_EMAIL_RETRY = 3;

// Transport dapat diganti saat test (mis. untuk mensimulasikan SMTP mati)
let testTransport = null;
export const sentTestMails = [];
export function setTestTransport(t) {
  testTransport = t;
}

async function buildTransport() {
  if (config.email.transport === 'test') {
    return testTransport || { sendMail: async (m) => { sentTestMails.push(m); return { messageId: `test-${sentTestMails.length}` }; } };
  }
  if (config.email.transport === 'disabled') {
    return { sendMail: async () => { throw new Error('Email dinonaktifkan (EMAIL_TRANSPORT=disabled)'); } };
  }
  if (config.email.transport === 'file') {
    return {
      async sendMail(m) {
        await fs.mkdir(config.email.outboxDir, { recursive: true });
        const name = `${clock.now().toISOString().replaceAll(':', '-')}_${Math.random().toString(36).slice(2, 8)}.txt`;
        const text = `From: ${m.from}\nTo: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`;
        await fs.writeFile(path.join(config.email.outboxDir, name), text, 'utf8');
        return { messageId: name };
      },
    };
  }
  const s = await getSettings();
  const host = config.email.host || s.smtp_host;
  if (!host) throw new Error('SMTP belum dikonfigurasi (SMTP_HOST kosong)');
  return nodemailer.createTransport({
    host,
    port: config.email.host ? config.email.port : s.smtp_port,
    secure: config.email.secure,
    auth: config.email.user || s.smtp_user ? { user: config.email.user || s.smtp_user, pass: config.email.pass } : undefined,
    connectionTimeout: 10_000,
  });
}

async function fromAddress() {
  if (config.email.host) return config.email.from;
  const s = await getSettings();
  return s.smtp_from || config.email.from;
}

// Proses satu email: kirim, atau naikkan retry. Setelah 3x gagal -> failed + notifikasi Admin.
export async function deliver(notificationId) {
  const n = await db('notifications').where({ id: notificationId, channel: 'email' }).first();
  if (!n || n.delivery_status !== 'pending') return n;
  let error = null;
  try {
    if (!n.recipient) throw new Error('Penerima email belum diatur (lost_email_recipient)');
    const transport = await buildTransport();
    await transport.sendMail({ from: await fromAddress(), to: n.recipient, subject: n.title, text: n.message });
  } catch (e) {
    error = e;
  }
  if (!error) {
    const [row] = await db('notifications').where({ id: n.id }).update({ delivery_status: 'sent', sent_at: clock.now() }).returning('*');
    await syncReplacement(n, 'sent');
    return row;
  }
  const retry = n.retry_count + 1;
  const failed = retry >= MAX_EMAIL_RETRY;
  const [row] = await db('notifications')
    .where({ id: n.id })
    .update({ retry_count: retry, delivery_status: failed ? 'failed' : 'pending' })
    .returning('*');
  if (failed) {
    await syncReplacement(n, 'failed');
    await notifyInApp(null, {
      type: 'system',
      title: 'Email gagal terkirim',
      message: `Email "${n.title}" ke ${n.recipient || '(penerima kosong)'} gagal setelah ${MAX_EMAIL_RETRY} percobaan: ${error.message}. Gunakan Resend setelah konfigurasi diperbaiki.`,
      tool_id: n.tool_id,
      target_role: 'admin',
    });
    await audit(null, null, 'EMAIL_FAILED', 'notifications', n.id, null, { error: error.message });
  }
  return row;
}

async function syncReplacement(n, status) {
  if (n.type !== 'lost' || !n.tool_id) return;
  const rr = await db('replacement_requests as rr')
    .join('lost_reports as lr', 'lr.id', 'rr.lost_report_id')
    .where('lr.tool_id', n.tool_id)
    .orderBy('rr.created_at', 'desc')
    .first('rr.id');
  if (!rr) return;
  await db('replacement_requests')
    .where({ id: rr.id })
    .update({ email_status: status, email_sent_at: status === 'sent' ? clock.now() : null, updated_at: db.fn.now() });
}

// Jalankan sampai semua email pending sudah dicoba hingga terkirim atau gagal final
export async function processQueue({ untilSettled = false } = {}) {
  let rounds = 0;
  do {
    const pending = await db('notifications').where({ channel: 'email', delivery_status: 'pending' }).orderBy('id').limit(50).select('id');
    if (!pending.length) break;
    for (const p of pending) await deliver(p.id);
    rounds += 1;
  } while (untilSettled && rounds < MAX_EMAIL_RETRY + 1);
}
