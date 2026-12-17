import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, db, PHOTO, PNG } from './helpers.js';
import { config } from '../src/config.js';
import { runPhotoMaintenance } from '../src/services/photoArchiveService.js';

config.photoArchiveDir = path.join(os.tmpdir(), 'tms-test-arsip');
config.photoArchiveCustom = false;

let admin;
let tm;
let tmRow;
beforeEach(async () => {
  fs.rmSync(config.photoDir, { recursive: true, force: true });
  fs.rmSync(config.photoArchiveDir, { recursive: true, force: true });
  config.photoArchiveCustom = false;
  await resetDb();
  await makeStaff('admin1', 'ADMIN');
  tmRow = await makeStaff('tm1');
  admin = await agentFor('admin1');
  tm = await agentFor('tm1');
});

const onDisk = (id) => fs.existsSync(path.join(config.photoDir, `${id}.png`));
const zips = () => (fs.existsSync(config.photoArchiveDir) ? fs.readdirSync(config.photoArchiveDir).sort() : []);
const monthsAgo = (n) => { const d = new Date(); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() - n); return d; };
const ym = (d) => d.toISOString().slice(0, 7);

// Mundurkan tanggal foto. Trigger pelindung dimatikan hanya di koneksi uji ini.
async function backdate(where, date) {
  await owner.transaction(async (trx) => {
    await trx.raw('SET LOCAL session_replication_role = replica');
    await trx('photos').where(where).update({ created_at: date });
  });
}

async function cycle(tool, date, { returned = true } = {}) {
  const b = await borrow(tm, tmRow.qr, await makeUser(tm), tool);
  const id = b.body.data.transaction.id;
  if (returned) expect((await tm.post('/api/return', { transaction_id: id, condition: 'good', photo: PHOTO })).status).toBe(200);
  await backdate({ transaction_id: id, kind: 'borrow' }, date);
  await backdate({ transaction_id: id, kind: 'return' }, new Date(date.getTime() + 60_000));
  const of = async (kind) => (await owner('photos').where({ transaction_id: id, kind }).first())?.id;
  return { id, borrow: await of('borrow'), ret: await of('return') };
}

describe('Arsip bulanan dan hapus foto lama', () => {
  it('Foto di atas 6 bulan diarsipkan lalu dihapus; histori menunjuk ke arsip', async () => {
    const t = await makeTool(tm, { name: '=Tang, "besar"' });
    const old = await cycle(t, monthsAgo(8));
    const recent = await cycle(t, monthsAgo(2));
    const r = await runPhotoMaintenance();
    expect(r.archives.map((a) => a.name)).toEqual([`tms-foto-${ym(monthsAgo(8))}.zip`, `tms-foto-${ym(monthsAgo(2))}.zip`]);
    expect(r.purged.photos).toBe(2);
    expect([onDisk(old.borrow), onDisk(old.ret)]).toEqual([false, false]);
    expect([onDisk(recent.borrow), onDisk(recent.ret)]).toEqual([true, true]);

    const zip = await JSZip.loadAsync(fs.readFileSync(path.join(config.photoArchiveDir, r.archives[0].name)));
    const imgs = Object.keys(zip.files).filter((n) => n.endsWith('.png'));
    expect(imgs).toHaveLength(2);
    expect(Buffer.compare(await zip.file(imgs[0]).async('nodebuffer'), PNG)).toBe(0);
    const csv = await zip.file('daftar-foto.csv').async('string');
    expect(csv.trim().split('\r\n')).toHaveLength(3);
    expect(csv).toContain(`"'=Tang, ""besar"""`);

    const h = (await tm.get(`/api/history/${old.id}`)).body.data;
    expect(h).toMatchObject({ borrow_photo_id: null, borrow_photo_archive: r.archives[0].name, return_photo_id: null });
    const gone = await tm.get(`/api/photos/${old.borrow}`);
    expect(gone.status).toBe(404);
    expect(gone.body.error.message).toContain(r.archives[0].name);
    expect(await owner('transactions').where({ id: old.id }).first()).toBeTruthy();
    expect((await owner('audit_logs').whereIn('action', ['PHOTO_ARCHIVED', 'PHOTO_PURGED'])).length).toBe(3);

    const again = await runPhotoMaintenance();
    expect(again).toEqual({ archives: [], purged: { photos: 0, bytes: 0 } });
  });

  it('Tidak pernah dihapus: foto barang berlaku, kondisi terakhir, dan foto pinjaman aktif', async () => {
    const idle = await makeTool(tm);
    const last = await cycle(idle, monthsAgo(12));
    const lent = await makeTool(tm);
    const before = await cycle(lent, monthsAgo(14));
    const active = await cycle(lent, monthsAgo(10), { returned: false });
    await backdate({ kind: 'tool' }, monthsAgo(15));
    await runPhotoMaintenance();
    const tool = (await tm.get(`/api/tools/${idle.id}`)).body.data;
    expect(onDisk(tool.photo_id)).toBe(true);
    expect(tool.last_photo.id).toBe(last.ret);
    expect(onDisk(last.ret)).toBe(true);
    expect(onDisk(active.borrow)).toBe(true);
    expect([onDisk(last.borrow), onDisk(before.borrow), onDisk(before.ret)]).toEqual([false, false, false]);
  });

  it('Foto barang yang sudah diganti ikut dihapus setelah lama', async () => {
    const t = await makeTool(tm);
    const first = (await tm.get(`/api/tools/${t.id}`)).body.data.photo_id;
    await tm.put(`/api/tools/${t.id}`, { photo: PHOTO });
    await backdate({ id: first }, monthsAgo(9));
    expect((await runPhotoMaintenance()).purged.photos).toBe(1);
    expect(onDisk(first)).toBe(false);
  });

  it('Bila arsip gagal dibuat, tidak ada foto yang dihapus', async () => {
    const t = await makeTool(tm);
    const old = await cycle(t, monthsAgo(8));
    await cycle(t, new Date());
    fs.writeFileSync(config.photoArchiveDir, 'bukan folder');
    await expect(runPhotoMaintenance()).rejects.toThrow();
    expect([onDisk(old.borrow), onDisk(old.ret)]).toEqual([true, true]);
    expect((await admin.get('/api/photo-storage')).body.data.last_run.error).toBeTruthy();
    fs.rmSync(config.photoArchiveDir, { force: true });
    expect((await runPhotoMaintenance()).purged.photos).toBe(2);
  });

  it('Retensi 0 mematikan penghapusan; bulan berjalan belum diarsipkan', async () => {
    const t = await makeTool(tm);
    await cycle(t, monthsAgo(20));
    await cycle(t, new Date());
    expect((await admin.put('/api/settings/photo_retention_months', { value: 0 })).status).toBe(200);
    const r = await runPhotoMaintenance();
    expect(r.archives).toHaveLength(1);
    expect(r.purged.photos).toBe(0);
    expect((await admin.put('/api/settings/photo_retention_months', { value: -1 })).status).toBe(400);
  });

  it('Foto yang terlambat masuk mendapat arsip baru, arsip lama tidak ditimpa', async () => {
    const t = await makeTool(tm);
    await cycle(t, monthsAgo(1));
    await runPhotoMaintenance();
    await cycle(t, monthsAgo(1));
    await runPhotoMaintenance();
    const m = ym(monthsAgo(1));
    expect(zips()).toEqual([`tms-foto-${m}-2.zip`, `tms-foto-${m}.zip`]);
  });

  it('Pelindung foto transaksi tetap berlaku selain penanda arsip', async () => {
    const t = await makeTool(tm);
    const c = await cycle(t, monthsAgo(1));
    await runPhotoMaintenance();
    await expect(db('photos').where({ id: c.ret }).update({ archived_in: 'lain.zip' })).rejects.toThrow(/tidak dapat diubah/);
    await expect(db('photos').where({ id: c.ret }).update({ tool_id: t.id, mime: 'image/jpeg' })).rejects.toThrow(/tidak dapat diubah/);
    await expect(db('photos').where({ id: c.ret }).del()).rejects.toThrow(/tidak dapat diubah/);
  });

  it('Halaman penyimpanan hanya untuk Admin: info, jalankan, unduh, hapus', async () => {
    await cycle(await makeTool(tm), monthsAgo(1));
    for (const r of [await tm.get('/api/photo-storage'), await tm.post('/api/photo-storage/run'), await tm.get('/api/photo-storage/archives/x.zip')]) expect(r.status).toBe(403);
    expect((await admin.post('/api/photo-storage/run')).body.data.archives).toHaveLength(1);
    const info = (await admin.get('/api/photo-storage')).body.data;
    expect(info.kinds.borrow.count).toBe(1);
    expect(info.archives[0]).toMatchObject({ photos: 2, purged: 0 });
    const url = `/api/photo-storage/archives/${info.archives[0].name}`;
    const dl = await admin.get(url).buffer().parse((res, cb) => { const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => cb(null, Buffer.concat(b))); });
    expect(dl.status).toBe(200);
    expect(dl.body.length).toBe(info.archives[0].size);
    expect((await admin.get('/api/photo-storage/archives/..%2F..%2F.env')).status).toBe(404);
    config.photoArchiveCustom = true;
    expect((await admin.del(url)).status).toBe(409);
    config.photoArchiveCustom = false;
    expect((await admin.del(url)).status).toBe(204);
    expect(zips()).toEqual([]);
  });

  it('Galeri: daftar tool memuat foto terakhir dan bisa disaring yang belum punya foto', async () => {
    const a = await makeTool(tm);
    const c = await cycle(a, monthsAgo(1));
    const b = await makeTool(tm);
    await owner('photos').where({ tool_id: b.id }).del();
    const all = (await tm.get('/api/tools')).body.data;
    expect(all.find((x) => x.id === a.id).last_photo_id).toBe(c.ret);
    const missing = await tm.get('/api/tools?photo=missing');
    expect(missing.body.data.map((x) => x.id)).toEqual([b.id]);
    expect(missing.body.meta.total).toBe(1);
  });
});
