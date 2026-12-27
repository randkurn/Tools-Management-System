import * as borrowService from '../services/borrowService.js';
import * as returnService from '../services/returnService.js';
import * as overdueService from '../services/overdueService.js';
import * as historyService from '../services/historyService.js';
import { ctxFrom, audit } from '../lib/audit.js';
import { ok, created, noContent, paging, pageMeta } from '../lib/response.js';
import { conflict } from '../lib/errors.js';
import { clock } from '../lib/clock.js';
import { processQueue } from '../services/emailService.js';

export const tokenValidate = async (req, res) => ok(res, await borrowService.checkUserToken(req.staff, req.valid.body.user_qr));
export const borrowValidate = async (req, res) => ok(res, await borrowService.validateBorrow(ctxFrom(req), req.staff, req.valid.body));
export const borrowConfirm = async (req, res) => created(res, { transaction: await borrowService.confirmBorrow(ctxFrom(req), req.staff, req.valid.body) });
export async function borrowCancel(req, res) {
  await borrowService.cancelBorrow(ctxFrom(req), req.staff, req.valid.params.id);
  noContent(res);
}
export const borrowActive = async (req, res) => ok(res, await borrowService.listActive(req.valid.query));

export const returnValidate = async (req, res) => ok(res, await returnService.validateReturn(req.staff, req.valid.body));
export const returnConfirm = async (req, res) => ok(res, await returnService.confirmReturn(ctxFrom(req), req.staff, req.valid.body));

export async function overdueList(req, res) {
  const p = paging(req.query);
  const { rows, total } = await overdueService.listOverdue(p);
  ok(res, rows, pageMeta(p, total));
}
export async function overdueCheck(req, res) {
  const r = await overdueService.runOverdueCheck(clock.now());
  await audit(null, ctxFrom(req), 'OVERDUE_CHECK_MANUAL', 'scheduler', null, null, r);
  ok(res, r);
}
export async function overdueWhatsapp(req, res) {
  const data = await overdueService.whatsappReminder(ctxFrom(req), req.valid.params.id);
  if (!data) throw conflict('Transaksi tidak berstatus overdue');
  if (!data.phone) throw conflict('Nomor telepon peminjam belum diisi atau tidak valid. Perbaiki di menu User.');
  res.json({ success: true, data });
}

export async function overdueResend(req, res) {
  const n = await overdueService.resendOverdueEmail(ctxFrom(req), req.valid.params.id);
  if (!n) throw conflict('Transaksi tidak berstatus overdue');
  processQueue().catch(() => {});
  res.status(202).json({ success: true, data: { notification_id: n.id } });
}

export async function historyList(req, res) {
  const p = paging(req.query);
  const { rows, total } = await historyService.listHistory(req.valid.query, p);
  ok(res, rows, pageMeta(p, total));
}
export const historyGet = async (req, res) => ok(res, await historyService.getHistory(req.valid.params.id));
export async function historyExport(req, res) {
  const format = req.valid.query.format || 'csv';
  const { buffer, count } = await historyService.exportHistory(req.valid.query, format);
  const filters = { ...req.valid.query };
  delete filters.format;
  await audit(null, ctxFrom(req), 'EXPORT', 'transactions', null, null, { format, rows: count, filters });
  const stamp = clock.now().toISOString().slice(0, 10);
  res.setHeader('Content-Type', format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="history_${stamp}.${format}"`);
  res.send(buffer);
}
export const reportOverdue = async (req, res) => ok(res, await historyService.overdueReport(req.valid.query));
export const reportLost = async (req, res) => ok(res, await historyService.lostReport(req.valid.query));
