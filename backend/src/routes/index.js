import { Router } from 'express';
import fs from 'node:fs';
import YAML from 'yaml';
import swaggerUi from 'swagger-ui-express';
import { validate } from '../middleware/validate.js';
import { authenticate, staffOnly, adminOnly } from '../middleware/auth.js';
import { loginLimiter, photoLimiter } from '../middleware/security.js';
import { config } from '../config.js';
import * as S from './schemas.js';
import * as auth from '../controllers/authController.js';
import * as tools from '../controllers/toolController.js';
import * as users from '../controllers/userController.js';
import * as txn from '../controllers/txnController.js';
import * as photos from '../controllers/photoController.js';
import * as adm from '../controllers/adminController.js';
import { publicStream } from '../lib/sse.js';

const r = Router();
const v = validate;
const id = { params: S.uuidParam };
const page = { query: S.pageQuery };

// Auth
r.get('/auth/csrf', auth.csrf);
r.post('/auth/login', loginLimiter, v({ body: S.loginBody }), auth.login);
r.post('/auth/logout', authenticate, auth.logout);
r.get('/auth/me', authenticate, auth.me);

// Public
r.get('/public/dashboard', v({ query: S.dashboardQuery }), adm.publicDashboard);
r.get('/public/stream', publicStream);
r.get('/public/tools/:code/photo', photoLimiter, v({ params: S.toolCodeParam }), photos.publicTool);

// Foto (barang, saat dipinjam, saat dikembalikan)
r.get('/photos/:id', photoLimiter, staffOnly, v(id), photos.get);
r.get('/photo-storage', adminOnly, photos.storage);
r.post('/photo-storage/run', adminOnly, photos.runMaintenance);
r.get('/photo-storage/archives/:name', adminOnly, v({ params: S.archiveParam }), photos.downloadArchive);
r.delete('/photo-storage/archives/:name', adminOnly, v({ params: S.archiveParam }), photos.removeArchive);

// Tools & categories
r.get('/tools', staffOnly, v({ query: S.toolListQuery }), tools.list);
r.post('/tools', staffOnly, v({ body: S.toolBody }), tools.create);
r.get('/tools/:id', staffOnly, v(id), tools.get);
r.put('/tools/:id', staffOnly, v({ ...id, body: S.toolUpdateBody }), tools.update);
r.delete('/tools/:id', staffOnly, v(id), tools.remove);
r.patch('/tools/:id/status', staffOnly, v({ ...id, body: S.toolStatusBody }), tools.changeStatus);
r.get('/tools/:id/history', staffOnly, v({ ...id, ...page }), tools.history);
r.get('/tools/:id/qr', staffOnly, v({ ...id, query: S.qrFileQuery }), tools.qr);
r.post('/tools/:id/qr/regenerate', staffOnly, v({ ...id, body: S.regenerateBody }), tools.regenerate);
r.post('/tools/:id/mark-lost', staffOnly, v({ ...id, body: S.markLostBody }), tools.mark);
r.get('/categories', staffOnly, tools.listCategories);
r.post('/categories', staffOnly, v({ body: S.categoryBody }), tools.createCategory);

// Users (peminjam)
r.get('/users', staffOnly, v({ query: S.userListQuery }), users.list);
r.post('/users', staffOnly, v({ body: S.userBody }), users.create);
r.get('/users/:id', staffOnly, v(id), users.get);
r.put('/users/:id', staffOnly, v({ ...id, body: S.userUpdateBody }), users.update);
r.delete('/users/:id', adminOnly, v(id), users.remove);
r.get('/users/:id/borrowing-limit', staffOnly, v(id), users.limit);
r.get('/users/:id/history', staffOnly, v({ ...id, ...page }), users.history);
r.get('/users/:id/qr', staffOnly, v({ ...id, query: S.qrFileQuery }), users.qr);
r.post('/users/:id/qr/regenerate', staffOnly, v({ ...id, body: S.regenerateBody }), users.regenerate);

// Staff
r.get('/staff', adminOnly, users.listStaff);
r.post('/staff', adminOnly, v({ body: S.staffBody }), users.createStaff);
r.get('/staff/directory', staffOnly, users.staffDirectory);
r.get('/staff/me/qr', staffOnly, v({ query: S.qrFileQuery }), users.myQr);
r.get('/staff/me/qr-payload', staffOnly, users.myQrPayload);
r.get('/staff/:id', adminOnly, v(id), users.getStaff);
r.put('/staff/:id', adminOnly, v({ ...id, body: S.staffUpdateBody }), users.updateStaff);
r.patch('/staff/:id/active', adminOnly, v({ ...id, body: S.staffActiveBody }), users.setStaffActive);
r.get('/staff/:id/qr', adminOnly, v({ ...id, query: S.qrFileQuery }), users.staffQr);
r.post('/staff/:id/qr/regenerate', adminOnly, v({ ...id, body: S.regenerateBody }), users.regenerateStaffQr);

// QR
r.post('/qr/resolve', staffOnly, v({ body: S.qrResolveBody }), tools.resolve);

// Borrow
r.post('/borrow/token/validate', staffOnly, v({ body: S.borrowTokenBody }), txn.tokenValidate);
r.post('/borrow/validate', staffOnly, v({ body: S.borrowValidateBody }), txn.borrowValidate);
r.post('/borrow', staffOnly, v({ body: S.borrowConfirmBody }), txn.borrowConfirm);
r.get('/borrow/active', staffOnly, v({ query: S.borrowActiveQuery }), txn.borrowActive);
r.delete('/borrow/:id', staffOnly, v(id), txn.borrowCancel);

// Return
r.post('/return/validate', staffOnly, v({ body: S.returnValidateBody }), txn.returnValidate);
r.post('/return', staffOnly, v({ body: S.returnBody }), txn.returnConfirm);

// History & reports (hanya baca)
r.get('/history', staffOnly, v({ query: S.historyQuery }), txn.historyList);
r.get('/history/export', staffOnly, v({ query: S.historyQuery }), txn.historyExport);
r.get('/history/:id', staffOnly, v(id), txn.historyGet);
r.all('/history/:id', (req, res) =>
  res.status(405).set('Allow', 'GET').json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Histori hanya dapat dibaca' } }));
r.get('/overdue', staffOnly, v(page), txn.overdueList);
r.post('/overdue/check', adminOnly, txn.overdueCheck);
r.post('/overdue/:id/resend-email', staffOnly, v(id), txn.overdueResend);
r.post('/overdue/:id/whatsapp', staffOnly, v(id), txn.overdueWhatsapp);
r.get('/reports/overdue', staffOnly, v({ query: S.rangeQuery }), txn.reportOverdue);
r.get('/reports/lost', staffOnly, v({ query: S.rangeQuery }), txn.reportLost);

// Lost & replacement
r.get('/lost-reports', staffOnly, v({ query: S.lostListQuery }), adm.lostList);
r.get('/lost-reports/:id', staffOnly, v(id), adm.lostGet);
r.post('/lost-reports/:id/slot-decision', adminOnly, v({ ...id, body: S.slotDecisionBody }), adm.slotDecision);
r.get('/replacement-requests', staffOnly, v({ query: S.replacementListQuery }), adm.replacementList);
r.patch('/replacement-requests/:id/status', adminOnly, v({ ...id, body: S.replacementStatusBody }), adm.replacementStatus);
r.post('/replacement-requests/:id/resend-email', staffOnly, v(id), adm.replacementResend);

// Notifications, settings, audit
r.get('/notifications', staffOnly, v({ query: S.notificationsQuery }), adm.notifications);
r.post('/notifications/read-all', staffOnly, adm.markAllRead);
r.patch('/notifications/:id/read', staffOnly, adm.markRead);
r.post('/notifications/send', adminOnly, v({ body: S.sendNotificationBody }), adm.sendNotification);
r.get('/notifications/email-outbox', adminOnly, adm.emailOutbox);
r.get('/settings', adminOnly, adm.settingsList);
r.put('/settings', adminOnly, adm.settingsUpdate);
r.put('/settings/:key', adminOnly, v({ params: S.settingKeyParam, body: S.settingValueBody }), adm.settingUpdate);
r.get('/audit-logs', adminOnly, v({ query: S.auditQuery }), adm.auditLogs);

// Dokumentasi API (Admin)
if (fs.existsSync(config.openapiPath)) {
  const spec = YAML.parse(fs.readFileSync(config.openapiPath, 'utf8'));
  r.get('/openapi.json', adminOnly, (req, res) => res.json(spec));
  r.use('/docs', adminOnly, swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'TMS API' }));
}

export default r;
