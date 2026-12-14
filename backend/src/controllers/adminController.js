import * as lostService from '../services/lostService.js';
import * as notificationService from '../services/notificationService.js';
import * as settingsService from '../services/settingsService.js';
import { listAuditLogs } from '../services/historyService.js';
import { dashboard } from '../services/publicService.js';
import { processQueue } from '../services/emailService.js';
import { ctxFrom, audit } from '../lib/audit.js';
import { ok, paging, pageMeta } from '../lib/response.js';
import { invalid } from '../lib/errors.js';
import { getSettings } from '../services/settingsService.js';

export async function lostList(req, res) {
  const p = paging(req.query);
  const { rows, total } = await lostService.listLostReports(req.valid.query, p);
  ok(res, rows, pageMeta(p, total));
}
export const lostGet = async (req, res) => ok(res, await lostService.getLostReport(req.valid.params.id));
export const slotDecision = async (req, res) => ok(res, await lostService.decideSlot(ctxFrom(req), req.staff, req.valid.params.id, req.valid.body));
export const replacementList = async (req, res) => ok(res, await lostService.listReplacementRequests(req.valid.query));
export const replacementStatus = async (req, res) =>
  ok(res, await lostService.updateReplacementStatus(ctxFrom(req), req.staff, req.valid.params.id, req.valid.body));
export async function replacementResend(req, res) {
  const r = await lostService.resendLostEmail(ctxFrom(req), req.valid.params.id);
  res.status(202).json({ success: true, data: r });
}

export async function notifications(req, res) {
  const p = paging(req.query);
  const { rows, total, unread } = await notificationService.listNotifications(req.staff, req.valid.query, p);
  ok(res, rows, { ...pageMeta(p, total), unread });
}
export const markRead = async (req, res) => ok(res, await notificationService.markRead(req.staff, req.params.id));
export const markAllRead = async (req, res) => ok(res, await notificationService.markAllRead(req.staff));
export async function emailOutbox(req, res) {
  const p = paging(req.query);
  const { rows, total } = await notificationService.listEmailOutbox(req.query, p);
  ok(res, rows, pageMeta(p, total));
}

export async function sendNotification(req, res) {
  const b = req.valid.body;
  const s = await getSettings();
  if (b.channel === 'whatsapp' && !s.whatsapp_enabled) throw invalid('Channel WhatsApp belum diaktifkan di Settings');
  if (b.channel === 'whatsapp') throw invalid('Integrasi WhatsApp di luar MVP (FR-30, Could Have)');
  let n;
  if (b.channel === 'email') {
    if (!b.recipient) throw invalid('recipient wajib untuk email');
    n = await notificationService.queueEmail(null, { type: b.type, title: b.title || 'Pemberitahuan Tool Management System', message: b.message, recipient: b.recipient });
    processQueue().catch(() => {});
  } else {
    n = await notificationService.notifyInApp(null, { type: b.type, title: b.title || 'Pemberitahuan', message: b.message, target_role: 'all' });
  }
  await audit(null, ctxFrom(req), 'NOTIFICATION_SENT', 'notifications', n.id, null, { channel: b.channel, recipient: b.recipient });
  res.status(202).json({ success: true, data: { id: n.id, delivery_status: n.delivery_status } });
}

export const settingsList = async (req, res) => ok(res, await settingsService.listSettings());
export async function settingsUpdate(req, res) {
  await settingsService.updateSettings(ctxFrom(req), req.body);
  ok(res, await settingsService.listSettings());
}
export async function settingUpdate(req, res) {
  await settingsService.updateSetting(ctxFrom(req), req.valid.params.key, req.valid.body.value);
  ok(res, await settingsService.listSettings());
}

export async function auditLogs(req, res) {
  const p = paging(req.query);
  const { rows, total } = await listAuditLogs(req.valid.query, p);
  ok(res, rows, pageMeta(p, total));
}

export const publicDashboard = async (req, res) => ok(res, await dashboard(req.valid.query));
