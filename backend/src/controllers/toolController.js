import * as toolService from '../services/toolService.js';
import { activeQr, regenerateQr, sendQr, resolveToken, describeQr } from '../services/qrService.js';
import { markLost } from '../services/lostService.js';
import { ctxFrom } from '../lib/audit.js';
import { ok, created, noContent, paging, pageMeta } from '../lib/response.js';
import { AppError, notFound } from '../lib/errors.js';
import { db } from '../db/knex.js';
import { payloadFor } from '../lib/qrToken.js';

export async function list(req, res) {
  const p = paging(req.query);
  const { rows, total } = await toolService.listTools(req.valid.query, p);
  ok(res, rows, pageMeta(p, total));
}
export const get = async (req, res) => ok(res, await toolService.getTool(req.valid.params.id));
export const create = async (req, res) => created(res, await toolService.createTool(ctxFrom(req), req.valid.body));
export const update = async (req, res) => ok(res, await toolService.updateTool(ctxFrom(req), req.valid.params.id, req.valid.body));

export async function remove(req, res) {
  const r = await toolService.deleteTool(ctxFrom(req), req.valid.params.id);
  if (r.mode === 'deleted') return noContent(res);
  ok(res, { mode: 'deactivated', message: 'Tool memiliki histori sehingga dinonaktifkan, bukan dihapus', tool: r.tool });
}
export const changeStatus = async (req, res) => ok(res, await toolService.changeStatus(ctxFrom(req), req.valid.params.id, req.valid.body));

export async function history(req, res) {
  const p = paging(req.query);
  const { rows, total } = await toolService.toolHistory(req.valid.params.id, p);
  ok(res, rows, pageMeta(p, total));
}

export async function qr(req, res) {
  const tool = await db('tools').where({ id: req.valid.params.id }).first('id', 'tool_code', 'name');
  if (!tool) throw notFound('Tool');
  await sendQr(res, await activeQr('tool', tool.id), { format: req.valid.query.format, download: !!req.valid.query.download, code: tool.tool_code, name: tool.name });
}

export async function regenerate(req, res) {
  const tool = await db('tools').where({ id: req.valid.params.id }).first('id');
  if (!tool) throw notFound('Tool');
  const qrRow = await regenerateQr(ctxFrom(req), 'tool', tool.id, req.valid.body.reason);
  created(res, { qr: { id: qrRow.id, qr_type: qrRow.qr_type, generated_at: qrRow.generated_at, payload: payloadFor(qrRow.qr_token) } });
}

export const mark = async (req, res) => created(res, await markLost(ctxFrom(req), req.staff, req.valid.params.id, req.valid.body));

export const listCategories = async (req, res) => ok(res, await toolService.listCategories());
export const createCategory = async (req, res) => created(res, await toolService.createCategory(ctxFrom(req), req.valid.body));

export async function resolve(req, res) {
  const qrRow = await resolveToken(req.valid.body.token, req.valid.body.expected_type);
  const entity = await describeQr(qrRow);
  if (!entity) throw new AppError('QR_INVALID', 'Pemilik QR tidak ditemukan');
  ok(res, { type: qrRow.qr_type, entity });
}
