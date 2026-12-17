import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { db } from '../db/knex.js';
import { AppError, notFound } from '../lib/errors.js';
import { clock } from '../lib/clock.js';
import { EXT, decodePhoto } from '../lib/image.js';

export const filePath = (p) => path.join(config.photoDir, `${p.id}.${EXT[p.mime]}`);
const removeFile = (p) => fs.unlink(filePath(p)).catch(() => {});

// Jalankan DB transaction yang menyimpan foto. File dihapus lagi bila transaksi gagal.
export async function photoTransaction(fn) {
  const saved = [];
  try {
    return await db.transaction((trx) => fn(trx, saved));
  } catch (e) {
    await Promise.all(saved.map(removeFile));
    throw e;
  }
}

export async function savePhoto(trx, saved, { kind, tool_id, transaction_id = null, staff_id, photo }) {
  const { data, mime } = decodePhoto(photo);
  if (kind === 'tool') await trx('photos').where({ kind, tool_id, is_active: true }).update({ is_active: false });
  const [row] = await trx('photos')
    .insert({ kind, tool_id, transaction_id, mime, size_bytes: data.length, created_by: staff_id, created_at: clock.now() })
    .returning(['id', 'mime']);
  await fs.mkdir(config.photoDir, { recursive: true });
  saved.push(row);
  await fs.writeFile(filePath(row), data, { flag: 'wx' });
  return row.id;
}

// Dipakai saat tool tanpa histori dihapus permanen. File dibuang setelah transaksi selesai.
export const deleteToolPhotos = (trx, toolId) => trx('photos').where({ tool_id: toolId }).del().returning(['id', 'mime']);
export const removeFiles = (rows) => Promise.all(rows.map(removeFile));

// Foto kondisi terakhir: foto transaksi terbaru (saat dipinjam atau dikembalikan)
export async function lastConditionPhoto(toolId, q = db) {
  const p = await q('photos as p')
    .join('transactions as x', 'x.id', 'p.transaction_id')
    .join('users as u', 'u.id', 'x.user_id')
    .where('p.tool_id', toolId)
    .whereNull('p.purged_at')
    .orderBy('p.created_at', 'desc')
    .first('p.id', 'p.kind', 'p.created_at', 'x.txn_code', 'x.return_condition', 'u.full_name as user_name');
  return p || null;
}

export async function transactionPhotos(transactionId, q = db) {
  const rows = await q('photos').where({ transaction_id: transactionId }).select('id', 'kind', 'archived_in', 'purged_at');
  const out = {};
  for (const kind of ['borrow', 'return']) {
    const p = rows.find((r) => r.kind === kind);
    out[`${kind}_photo_id`] = p && !p.purged_at ? p.id : null;
    out[`${kind}_photo_archive`] = p?.purged_at ? p.archived_in : null; // file sudah dihapus, salinan ada di arsip ini
  }
  return out;
}

export async function activeToolPhotoId(toolId, q = db) {
  return (await q('photos').where({ tool_id: toolId, kind: 'tool', is_active: true }).first('id'))?.id ?? null;
}

async function open(row) {
  if (!row) throw notFound('Foto');
  if (row.purged_at) throw new AppError('NOT_FOUND', `Foto lama sudah dihapus dari server. Salinannya ada di arsip ${row.archived_in}.`);
  const data = await fs.readFile(filePath(row)).catch(() => null);
  if (!data) throw notFound('File foto');
  return { data, mime: row.mime };
}

export const readPhoto = async (id) => open(await db('photos').where({ id }).first('id', 'mime', 'purged_at', 'archived_in'));

// Guest hanya bisa mengambil foto barang yang sedang berlaku dari tool aktif
export const readPublicToolPhoto = async (toolCode) => open(await db('photos as p')
  .join('tools as t', 't.id', 'p.tool_id')
  .where({ 't.tool_code': toolCode, 't.is_active': true, 'p.kind': 'tool', 'p.is_active': true })
  .first('p.id', 'p.mime'));
