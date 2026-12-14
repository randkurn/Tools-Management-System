import * as userService from '../services/userService.js';
import * as staffService from '../services/staffService.js';
import { activeQr, regenerateQr, sendQr } from '../services/qrService.js';
import { ctxFrom } from '../lib/audit.js';
import { ok, created, noContent, paging, pageMeta } from '../lib/response.js';
import { notFound } from '../lib/errors.js';
import { db } from '../db/knex.js';
import { payloadFor } from '../lib/qrToken.js';

export async function list(req, res) {
  const p = paging(req.query);
  const { rows, total } = await userService.listUsers(req.valid.query, p);
  ok(res, rows, pageMeta(p, total));
}
export const get = async (req, res) => ok(res, await userService.getUser(req.valid.params.id));
export const create = async (req, res) => created(res, await userService.createUser(ctxFrom(req), req.valid.body));
export const update = async (req, res) => ok(res, await userService.updateUser(ctxFrom(req), req.valid.params.id, req.valid.body));
export async function remove(req, res) {
  await userService.deactivateUser(ctxFrom(req), req.valid.params.id);
  noContent(res);
}
export async function limit(req, res) {
  const u = await db('users').where({ id: req.valid.params.id }).first('id');
  if (!u) throw notFound('User');
  ok(res, await userService.borrowingLimit(u.id));
}
export async function history(req, res) {
  const p = paging(req.query);
  const { rows, total } = await userService.userHistory(req.valid.params.id, p);
  ok(res, rows, pageMeta(p, total));
}
export async function qr(req, res) {
  const u = await db('users').where({ id: req.valid.params.id }).first('id', 'user_code', 'full_name');
  if (!u) throw notFound('User');
  await sendQr(res, await activeQr('user', u.id), { format: req.valid.query.format, download: !!req.valid.query.download, code: u.user_code, name: u.full_name });
}
export async function regenerate(req, res) {
  const u = await db('users').where({ id: req.valid.params.id }).first('id');
  if (!u) throw notFound('User');
  const q = await regenerateQr(ctxFrom(req), 'user', u.id, req.valid.body.reason);
  created(res, { qr: { id: q.id, qr_type: q.qr_type, generated_at: q.generated_at, payload: payloadFor(q.qr_token) } });
}

// Staff
// Direktori nama staf untuk filter History (TM tidak boleh membuka /api/staff)
export async function staffDirectory(req, res) {
  ok(res, await db('tool_masters').select('id', 'full_name').orderBy('full_name'));
}
export const listStaff = async (req, res) => ok(res, await staffService.listStaff());
export const getStaff = async (req, res) => ok(res, await staffService.getStaffWithQr(req.valid.params.id));
export const createStaff = async (req, res) => created(res, await staffService.createStaff(ctxFrom(req), req.valid.body));
export const updateStaff = async (req, res) => ok(res, await staffService.updateStaff(ctxFrom(req), req.valid.params.id, req.valid.body));
export const setStaffActive = async (req, res) => ok(res, await staffService.setStaffActive(ctxFrom(req), req.valid.params.id, req.valid.body.is_active));
export async function staffQr(req, res) {
  const s = await staffService.getStaff(req.valid.params.id);
  await sendQr(res, await activeQr('tool_master', s.id), { format: req.valid.query.format, download: !!req.valid.query.download, code: s.username, name: s.full_name });
}
export async function regenerateStaffQr(req, res) {
  const s = await staffService.getStaff(req.valid.params.id);
  const q = await regenerateQr(ctxFrom(req), 'tool_master', s.id, req.valid.body.reason);
  created(res, { qr: { id: q.id, qr_type: q.qr_type, generated_at: q.generated_at, payload: payloadFor(q.qr_token) } });
}
// QR milik staf yang sedang login (Profile)
export async function myQr(req, res) {
  await sendQr(res, await activeQr('tool_master', req.staff.id), { format: req.valid.query.format, download: !!req.valid.query.download, code: req.staff.username, name: req.staff.full_name });
}
export async function myQrPayload(req, res) {
  const q = await activeQr('tool_master', req.staff.id);
  ok(res, { payload: q ? payloadFor(q.qr_token) : null, generated_at: q?.generated_at ?? null });
}
