import { db } from '../db/knex.js';
import { config } from '../config.js';
import { AppError, conflict, invalid, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { clock } from '../lib/clock.js';
import { emitToolChange } from '../lib/events.js';
import { getSettings } from './settingsService.js';
import { notifyInApp, queueEmail } from './notificationService.js';
import { deliver } from './emailService.js';

const wib = (d) => (d ? `${new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })} WIB` : '-');

export const LOST_EMAIL_SUBJECT = 'Tool Lost – Replacement Purchase Request';

export function buildLostEmail({ report, tool, category, borrower, reporter, txn }) {
  return [
    'Laporan kehilangan alat dan permintaan pengadaan pengganti.',
    '',
    `Nomor laporan     : ${report.id}`,
    `Kode tool         : ${tool.tool_code}`,
    `Nama tool         : ${tool.name}`,
    `Kategori          : ${category}`,
    `Brand / Model     : ${tool.brand || '-'} / ${tool.model || '-'}`,
    `Serial number     : ${tool.serial_number || '-'}`,
    `Waktu hilang      : ${wib(report.lost_at)}`,
    `Peminjam terakhir : ${borrower ? `${borrower.full_name} (${borrower.user_code}, ${borrower.department})` : '-'}`,
    `Transaksi terkait : ${txn ? txn.txn_code : '-'}`,
    `Dilaporkan oleh   : ${reporter.full_name}`,
    `Waktu laporan     : ${wib(report.created_at)}`,
    '',
    'Keterangan kejadian:',
    report.description,
    '',
    'Status permintaan pengadaan: Pending',
    `Detail: ${config.appBaseUrl}/management/lost`,
  ].join('\n');
}

// POST /api/tools/:id/mark-lost (FR-21–23). Slot peminjam tidak dilepas otomatis (B7).
export async function markLost(ctx, staff, toolId, { description, lost_at, confirm }) {
  if (confirm !== true) throw invalid('Konfirmasi wajib (confirm: true)');
  const now = clock.now();
  const lostAt = lost_at ? new Date(lost_at) : now;
  if (Number.isNaN(lostAt.getTime())) throw invalid('lost_at tidak valid');
  if (lostAt > new Date(now.getTime() + 60_000)) throw invalid('Waktu hilang tidak boleh di masa depan');

  const out = await db.transaction(async (trx) => {
    const tool = await trx('tools').where({ id: toolId }).forUpdate().first();
    if (!tool) throw notFound('Tool');
    if (!tool.is_active) throw conflict('Tool nonaktif');
    if (tool.current_status === 'lost') throw conflict('Tool sudah berstatus Lost');
    if (tool.current_status === 'pending_authorization') throw conflict('Tool sedang menunggu otorisasi peminjaman. Batalkan hold terlebih dahulu.');

    const active = await trx('transactions').where({ tool_id: toolId }).whereIn('status', ['borrowed', 'overdue']).forUpdate().first();
    let txn = null;
    let borrowerId;
    if (active) {
      [txn] = await trx('transactions').where({ id: active.id }).update({ status: 'lost_open', updated_at: now }).returning('*');
      borrowerId = active.user_id;
    } else {
      const last = await trx('transactions').where({ tool_id: toolId }).whereNotNull('borrowed_at').orderBy('borrowed_at', 'desc').first('user_id');
      borrowerId = last?.user_id ?? null;
    }

    const [report] = await trx('lost_reports')
      .insert({
        tool_id: toolId,
        transaction_id: txn?.id ?? null,
        last_borrower_id: borrowerId,
        reported_by: staff.id,
        lost_at: lostAt,
        description,
        status: 'open',
        // Tanpa transaksi aktif tidak ada slot yang perlu diputuskan
        slot_decision: txn ? 'pending' : 'released',
        created_at: now,
      })
      .returning('*');
    const [request] = await trx('replacement_requests')
      .insert({ lost_report_id: report.id, requested_by: staff.id, status: 'pending', email_status: 'pending', created_at: now, updated_at: now })
      .returning('*');
    const [updatedTool] = await trx('tools').where({ id: toolId }).update({ current_status: 'lost', updated_at: now }).returning('*');

    const category = (await trx('categories').where({ id: tool.category_id }).first('name')).name;
    const borrower = borrowerId ? await trx('users').where({ id: borrowerId }).first('full_name', 'user_code', 'department') : null;
    const s = await getSettings(trx);
    const recipient = config.email.lostRecipient || s.lost_email_recipient;
    const email = await queueEmail(trx, {
      type: 'lost',
      title: LOST_EMAIL_SUBJECT,
      message: buildLostEmail({ report, tool, category, borrower, reporter: staff, txn }),
      recipient,
      transaction_id: txn?.id ?? null,
      tool_id: toolId,
    });
    await notifyInApp(trx, {
      type: 'lost',
      title: `${tool.tool_code} dilaporkan hilang`,
      message: `${tool.name} dilaporkan hilang oleh ${staff.full_name}.${txn ? ' Slot peminjam menunggu keputusan Admin.' : ''}`,
      transaction_id: txn?.id ?? null,
      tool_id: toolId,
      target_role: 'all',
    });
    await audit(trx, ctx, 'TOOL_MARKED_LOST', 'tools', toolId, { current_status: tool.current_status }, {
      current_status: 'lost',
      lost_report_id: report.id,
      replacement_request_id: request.id,
      transaction_id: txn?.id ?? null,
    });
    return { report, request, tool: updatedTool, emailId: email.id };
  });
  emitToolChange(out.tool);
  // Percobaan kirim pertama langsung; sisanya lewat worker (retry 3x)
  await deliver(out.emailId).catch(() => {});
  const request = await db('replacement_requests').where({ id: out.request.id }).first();
  return { lost_report: out.report, replacement_request: request };
}

const REPORT_COLS = [
  'lr.*', 't.tool_code', 't.name as tool_name', 't.brand', 't.model', 't.serial_number', 'c.name as category',
  'u.full_name as last_borrower_name', 'u.user_code as last_borrower_code', 'u.department as last_borrower_department',
  'rb.full_name as reported_by_name', 'db.full_name as decided_by_name', 'x.txn_code', 'x.status as transaction_status',
  'rr.id as replacement_request_id', 'rr.status as replacement_status', 'rr.email_status',
];

function reportQuery() {
  return db('lost_reports as lr')
    .join('tools as t', 't.id', 'lr.tool_id')
    .join('categories as c', 'c.id', 't.category_id')
    .join('tool_masters as rb', 'rb.id', 'lr.reported_by')
    .leftJoin('tool_masters as db', 'db.id', 'lr.decided_by')
    .leftJoin('users as u', 'u.id', 'lr.last_borrower_id')
    .leftJoin('transactions as x', 'x.id', 'lr.transaction_id')
    .leftJoin('replacement_requests as rr', 'rr.lost_report_id', 'lr.id');
}

export async function listLostReports({ status }, { limit, offset }) {
  const qb = reportQuery();
  if (status) qb.where('lr.status', status);
  const [{ count }] = await qb.clone().clearSelect().count('* as count');
  const rows = await qb.select(REPORT_COLS).orderBy('lr.created_at', 'desc').limit(limit).offset(offset);
  return { rows, total: Number(count) };
}

export async function getLostReport(id) {
  const r = await reportQuery().where('lr.id', id).first(REPORT_COLS);
  if (!r) throw notFound('Laporan kehilangan');
  return r;
}

// POST /api/lost-reports/:id/slot-decision — Admin saja (FR-24)
export async function decideSlot(ctx, staff, id, { decision, note }) {
  await db.transaction(async (trx) => {
    const r = await trx('lost_reports').where({ id }).forUpdate().first();
    if (!r) throw notFound('Laporan kehilangan');
    if (r.slot_decision !== 'pending') throw conflict('Keputusan slot sudah dibuat');
    const now = clock.now();
    if (r.transaction_id && decision === 'released') {
      await trx('transactions').where({ id: r.transaction_id, status: 'lost_open' }).update({ status: 'lost_closed', updated_at: now });
    }
    await trx('lost_reports').where({ id }).update({
      slot_decision: decision,
      decided_by: staff.id,
      decided_at: now,
      status: decision === 'released' ? 'closed' : 'open',
    });
    await audit(trx, ctx, 'LOST_SLOT_DECIDED', 'lost_reports', id, { slot_decision: 'pending' }, { slot_decision: decision, note: note || null });
  });
  return getLostReport(id);
}

const TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['purchased'],
  purchased: ['received'],
  rejected: [],
  received: [],
};

export async function listReplacementRequests({ status }) {
  const qb = db('replacement_requests as rr')
    .join('lost_reports as lr', 'lr.id', 'rr.lost_report_id')
    .join('tools as t', 't.id', 'lr.tool_id')
    .join('tool_masters as q', 'q.id', 'rr.requested_by')
    .leftJoin('tool_masters as ub', 'ub.id', 'rr.updated_by');
  if (status) qb.where('rr.status', status);
  return qb
    .select('rr.*', 't.tool_code', 't.name as tool_name', 'lr.lost_at', 'lr.slot_decision', 'q.full_name as requested_by_name', 'ub.full_name as updated_by_name')
    .orderBy('rr.created_at', 'desc');
}

// PATCH /api/replacement-requests/:id/status — Pending→Approved/Rejected; Approved→Purchased→Received
export async function updateReplacementStatus(ctx, staff, id, { status, purchase_notes }) {
  return db.transaction(async (trx) => {
    const rr = await trx('replacement_requests').where({ id }).forUpdate().first();
    if (!rr) throw notFound('Permintaan pengadaan');
    if (!TRANSITIONS[rr.status].includes(status)) {
      throw new AppError('VALIDATION_ERROR', `Transisi status ${rr.status} → ${status} tidak diizinkan`);
    }
    const [row] = await trx('replacement_requests')
      .where({ id })
      .update({ status, purchase_notes: purchase_notes ?? rr.purchase_notes, updated_by: staff.id, updated_at: clock.now() })
      .returning('*');
    await audit(trx, ctx, 'REPLACEMENT_STATUS_CHANGED', 'replacement_requests', id, { status: rr.status }, { status, purchase_notes });
    return row;
  });
}

// POST /api/replacement-requests/:id/resend-email — hanya bila email pending/failed
export async function resendLostEmail(ctx, id) {
  const rr = await db('replacement_requests').where({ id }).first();
  if (!rr) throw notFound('Permintaan pengadaan');
  if (rr.email_status === 'sent') throw conflict('Email sudah terkirim');
  const report = await db('lost_reports').where({ id: rr.lost_report_id }).first();
  const tool = await db('tools').where({ id: report.tool_id }).first();
  const category = (await db('categories').where({ id: tool.category_id }).first('name')).name;
  const borrower = report.last_borrower_id ? await db('users').where({ id: report.last_borrower_id }).first('full_name', 'user_code', 'department') : null;
  const reporter = await db('tool_masters').where({ id: report.reported_by }).first('full_name');
  const txn = report.transaction_id ? await db('transactions').where({ id: report.transaction_id }).first('txn_code') : null;
  const s = await getSettings();
  const n = await queueEmail(null, {
    type: 'lost',
    title: LOST_EMAIL_SUBJECT,
    message: buildLostEmail({ report, tool, category, borrower, reporter, txn }),
    recipient: config.email.lostRecipient || s.lost_email_recipient,
    transaction_id: report.transaction_id,
    tool_id: report.tool_id,
  });
  await db('replacement_requests').where({ id }).update({ email_status: 'pending', updated_at: db.fn.now() });
  await audit(null, ctx, 'LOST_EMAIL_RESENT', 'replacement_requests', id, { email_status: rr.email_status }, { notification_id: n.id });
  await deliver(n.id).catch(() => {});
  return db('replacement_requests').where({ id }).first();
}
