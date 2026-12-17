import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';
import { config } from '../config.js';
import { db, ACTIVE_TXN_STATUSES } from '../db/knex.js';
import { audit } from '../lib/audit.js';
import { clock } from '../lib/clock.js';
import { conflict, notFound } from '../lib/errors.js';
import { EXT } from '../lib/image.js';
import { filePath } from './photoService.js';
import { sanitizeCell } from './historyService.js';
import { getSetting } from './settingsService.js';
import { notifyInApp } from './notificationService.js';

const LOCK_KEY = 7340002;
const NAME_RE = /^tms-foto-\d{4}-\d{2}(-\d+)?\.zip$/;
const KIND_LABEL = { tool: 'foto-barang', borrow: 'saat-dipinjam', return: 'saat-dikembalikan' };
const MONTH = "to_char(p.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')";
const wib = (d) => new Date(d).toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' });
const archivePath = (name) => path.join(config.photoArchiveDir, name);

let lastRun = null;

async function freeName(month) {
  for (let i = 1; ; i += 1) {
    const name = `tms-foto-${month}${i > 1 ? `-${i}` : ''}.zip`;
    const used = fs.existsSync(archivePath(name)) || (await db('photos').where({ archived_in: name }).first('id'));
    if (!used) return name;
  }
}

async function writeZip(name, rows) {
  const tmp = archivePath(`.${name}.tmp`);
  const zip = new yazl.ZipFile();
  const csv = ['File,Jenis,Kode tool,Nama tool,Kode transaksi,Waktu (WIB)'];
  for (const r of rows) {
    const stamp = wib(r.created_at).replace(/[-:]/g, '').replace(' ', '-').slice(0, 13);
    const entry = [r.tool_code, stamp, r.txn_code, KIND_LABEL[r.kind], r.id.slice(0, 8)].filter(Boolean).join('_');
    const file = `${r.tool_code}/${entry}.${EXT[r.mime]}`;
    // JPG sudah terkompresi, jadi disimpan apa adanya
    zip.addFile(filePath(r), file, { compress: false, mtime: new Date(r.created_at) });
    csv.push([file, KIND_LABEL[r.kind], r.tool_code, `"${sanitizeCell(r.tool_name).replaceAll('"', '""')}"`, r.txn_code || '', wib(r.created_at)].join(','));
  }
  zip.addBuffer(Buffer.from(`\uFEFF${csv.join('\r\n')}\r\n`, 'utf8'), 'daftar-foto.csv');
  zip.end();
  try {
    await new Promise((resolve, reject) => {
      zip.on('error', reject);
      pipeline(zip.outputStream, fs.createWriteStream(tmp)).then(resolve, reject);
    });
    const { size } = await fsp.stat(tmp);
    if (size <= rows.reduce((a, r) => a + r.size_bytes, 0)) throw new Error(`Arsip ${name} tidak lengkap`);
    await fsp.rename(tmp, archivePath(name));
    return size;
  } catch (e) {
    await fsp.unlink(tmp).catch(() => {});
    throw e;
  }
}

// Satu ZIP untuk tiap bulan (WIB) yang sudah selesai dan belum diarsipkan
async function archiveMonths(trx, now) {
  const rows = await trx('photos as p')
    .join('tools as t', 't.id', 'p.tool_id')
    .leftJoin('transactions as x', 'x.id', 'p.transaction_id')
    .whereNull('p.archived_in')
    .whereRaw(`${MONTH} < to_char(?::timestamptz AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')`, [now])
    .orderBy('p.created_at')
    .select('p.id', 'p.kind', 'p.mime', 'p.size_bytes', 'p.created_at', 't.tool_code', 't.name as tool_name', 'x.txn_code', trx.raw(`${MONTH} as month`));
  const present = rows.filter((r) => fs.existsSync(filePath(r)));
  if (present.length < rows.length) console.warn(`[foto] ${rows.length - present.length} file foto tidak ditemukan dan dilewati saat mengarsipkan`);
  const archives = [];
  if (!present.length) return archives;
  await fsp.mkdir(config.photoArchiveDir, { recursive: true });
  for (const month of [...new Set(present.map((r) => r.month))]) {
    const group = present.filter((r) => r.month === month);
    const name = await freeName(month);
    const size = await writeZip(name, group);
    for (let i = 0; i < group.length; i += 1000) {
      await trx('photos').whereIn('id', group.slice(i, i + 1000).map((r) => r.id)).update({ archived_in: name });
    }
    archives.push({ name, photos: group.length, size });
  }
  return archives;
}

// Yang tidak pernah dihapus: foto barang yang berlaku, foto kondisi terakhir tiap tool, dan foto transaksi yang masih aktif
function expired(q, now, months) {
  return q('photos as p')
    .leftJoin('transactions as x', 'x.id', 'p.transaction_id')
    .whereNull('p.purged_at')
    .whereRaw('p.created_at < ?::timestamptz - make_interval(months => ?::int)', [now, months])
    .where((w) => w
      .where((a) => a.where('p.kind', 'tool').where('p.is_active', false))
      .orWhere((a) => a.whereNot('p.kind', 'tool').whereNotIn('x.status', ACTIVE_TXN_STATUSES)
        .whereExists(q('photos as n').select(q.raw('1')).whereRaw("n.tool_id = p.tool_id AND n.kind <> 'tool' AND n.created_at > p.created_at"))));
}

async function purgeOld(trx, now, months) {
  if (!months) return { photos: 0, bytes: 0 };
  const rows = await expired(trx, now, months).whereNotNull('p.archived_in').select('p.id', 'p.mime', 'p.size_bytes');
  const gone = [];
  for (const r of rows) {
    try {
      await fsp.unlink(filePath(r));
      gone.push(r);
    } catch (e) {
      if (e.code === 'ENOENT') gone.push(r);
      else console.error(`[foto] gagal menghapus ${r.id}: ${e.message}`);
    }
  }
  for (let i = 0; i < gone.length; i += 1000) {
    await trx('photos').whereIn('id', gone.slice(i, i + 1000).map((r) => r.id)).update({ purged_at: now });
  }
  return { photos: gone.length, bytes: gone.reduce((a, r) => a + r.size_bytes, 0) };
}

const monthName = (name) => new Date(`${name.slice(9, 16)}-15T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

// Dijalankan tiap hari oleh scheduler, atau oleh Admin. Arsip selalu disimpan dulu, baru foto lama dihapus.
export async function runPhotoMaintenance(ctx = null) {
  const now = clock.now();
  try {
    const step = (fn) => db.transaction(async (trx) => {
      const { rows } = await trx.raw('SELECT pg_try_advisory_xact_lock(?) AS locked', [LOCK_KEY]);
      return rows[0].locked ? fn(trx) : null;
    });
    const archives = await step(async (trx) => {
      const made = await archiveMonths(trx, now);
      for (const a of made) {
        await audit(trx, ctx, 'PHOTO_ARCHIVED', 'photos', null, null, a);
        await notifyInApp(trx, {
          type: 'system',
          title: `Arsip foto ${monthName(a.name)} tersedia`,
          message: `${a.photos} foto tersimpan di ${a.name}. ${config.photoArchiveCustom ? 'File ada di folder arsip yang diatur di server.' : 'Unduh dari halaman Penyimpanan foto, lalu simpan ke Drive.'}`,
          target_role: 'admin',
        });
      }
      return made;
    });
    if (!archives) throw conflict('Proses arsip foto sedang berjalan');
    const months = (await getSetting('photo_retention_months')) ?? 0;
    const purged = (await step(async (trx) => {
      const r = await purgeOld(trx, now, months);
      if (r.photos) await audit(trx, ctx, 'PHOTO_PURGED', 'photos', null, null, { ...r, retention_months: months });
      return r;
    })) || { photos: 0, bytes: 0 };
    lastRun = { at: now, error: null };
    return { archives, purged };
  } catch (e) {
    if (e.code !== 'CONFLICT') lastRun = { at: now, error: e.message };
    throw e;
  }
}

export async function storageInfo() {
  const now = clock.now();
  const months = (await getSetting('photo_retention_months')) ?? 0;
  const byKind = await db('photos').whereNull('purged_at').groupBy('kind').select('kind').count('* as count').sum('size_bytes as bytes');
  const grouped = await db('photos').whereNotNull('archived_in').groupBy('archived_in').select('archived_in as name').count('* as photos').count('purged_at as purged');
  const counts = Object.fromEntries(grouped.map((g) => [g.name, g]));
  const names = (await fsp.readdir(config.photoArchiveDir).catch(() => [])).filter((n) => NAME_RE.test(n)).sort().reverse();
  const archives = await Promise.all(names.map(async (name) => ({
    name, size: (await fsp.stat(archivePath(name))).size, photos: counts[name]?.photos ?? 0, purged: counts[name]?.purged ?? 0,
  })));
  const due = months ? await expired(db, now, months).count('* as count').sum('p.size_bytes as bytes').first() : { count: 0, bytes: 0 };
  const disk = await fsp.statfs(config.photoDir).catch(() => fsp.statfs(config.rootDir)).then((s) => ({ free: s.bavail * s.bsize, total: s.blocks * s.bsize }), () => null);
  const n = (k) => byKind.find((r) => r.kind === k) || { count: 0, bytes: 0 };
  return {
    kinds: Object.fromEntries(['tool', 'borrow', 'return'].map((k) => [k, { count: n(k).count, bytes: Number(n(k).bytes) }])),
    expired: { count: due.count, bytes: Number(due.bytes || 0) },
    retention_months: months,
    archive_dir: config.photoArchiveDir,
    archive_custom: config.photoArchiveCustom,
    archives,
    disk,
    last_run: lastRun,
  };
}

export async function getArchive(name) {
  if (!NAME_RE.test(name) || !fs.existsSync(archivePath(name))) throw notFound('Arsip foto');
  return archivePath(name);
}

// Hanya untuk folder bawaan. Bila folder tersinkron ke Drive, menghapus di sini ikut menghapus salinan di Drive.
export async function deleteArchive(ctx, name) {
  const file = await getArchive(name);
  if (config.photoArchiveCustom) throw conflict('Folder arsip diatur lewat PHOTO_ARCHIVE_DIR. Kelola filenya langsung di folder tersebut.');
  await fsp.unlink(file);
  await audit(null, ctx, 'PHOTO_ARCHIVE_DELETED', 'photos', null, { name }, null);
}
