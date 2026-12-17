import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import request from 'supertest';
import { app, resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, clock, db, PHOTO, PNG } from './helpers.js';
import { config } from '../src/config.js';

const H = 3_600_000;
const JPG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 7)]).toString('base64')}`;
const files = () => (fs.existsSync(config.photoDir) ? fs.readdirSync(config.photoDir) : []);

let admin;
let tm;
let tmRow;
beforeEach(async () => {
  fs.rmSync(config.photoDir, { recursive: true, force: true });
  await resetDb();
  await makeStaff('admin1', 'ADMIN');
  tmRow = await makeStaff('tm1');
  admin = await agentFor('admin1');
  tm = await agentFor('tm1');
});

const validate = (u, t) => tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });

describe('Foto', () => {
  it('Tool baru wajib punya foto; foto bisa diganti dan yang lama tetap tersimpan', async () => {
    const cat = await owner('categories').first('id');
    const no = await tm.post('/api/tools', { name: 'X', category_id: cat.id });
    expect(no.status).toBe(400);
    expect(JSON.stringify(no.body.error)).toMatch(/Foto wajib/);

    const t = await makeTool(tm);
    const before = (await tm.get(`/api/tools/${t.id}`)).body.data.photo_id;
    expect(before).toBeTruthy();
    expect((await tm.put(`/api/tools/${t.id}`, { name: 'Nama baru' })).status).toBe(200);
    expect((await tm.get(`/api/tools/${t.id}`)).body.data.photo_id).toBe(before);
    expect((await tm.put(`/api/tools/${t.id}`, { photo: JPG })).status).toBe(200);
    const after = (await tm.get(`/api/tools/${t.id}`)).body.data.photo_id;
    expect(after).not.toBe(before);
    expect((await tm.get(`/api/photos/${before}`)).status).toBe(200);
    expect(files()).toHaveLength(2);
    const logs = JSON.stringify(await owner('audit_logs').whereIn('action', ['TOOL_CREATED', 'TOOL_UPDATED']));
    expect(logs).toContain(after);
    expect(logs).not.toContain('base64');
  });

  it('Peminjaman tanpa foto ditolak dan hold tetap bisa dikonfirmasi', async () => {
    const t = await makeTool(tm);
    const v = await validate(await makeUser(tm), t);
    const id = v.body.data.transaction_id;
    expect((await tm.post('/api/borrow', { transaction_id: id })).status).toBe(400);
    expect((await owner('transactions').where({ id }).first()).status).toBe('pending');
    expect((await tm.post('/api/borrow', { transaction_id: id, photo: PHOTO })).status).toBe(201);
  });

  it.each(['good', 'damaged'])('Pengembalian kondisi %s tanpa foto ditolak, data tidak berubah', async (condition) => {
    const t = await makeTool(tm);
    const b = await borrow(tm, tmRow.qr, await makeUser(tm), t);
    const id = b.body.data.transaction.id;
    expect((await tm.post('/api/return', { transaction_id: id, condition })).status).toBe(400);
    expect((await owner('transactions').where({ id }).first()).status).toBe('borrowed');
    expect((await tm.post('/api/return', { transaction_id: id, condition, photo: PHOTO })).status).toBe(200);
  });

  it('Foto pinjam dan kembali tampil di return, History, dan sebagai kondisi terakhir', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const first = await validate(u, t);
    expect(first.body.data.tool.photo_id).toBeTruthy();
    expect(first.body.data.tool.last_photo).toBeNull();
    const id = first.body.data.transaction_id;
    await tm.post('/api/borrow', { transaction_id: id, photo: PHOTO });
    const rv = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    const borrowPhoto = rv.body.data.transaction.borrow_photo_id;
    expect(borrowPhoto).toBeTruthy();
    clock.advance(60_000);
    await tm.post('/api/return', { transaction_id: id, condition: 'good', photo: JPG });
    const h = (await tm.get(`/api/history/${id}`)).body.data;
    expect(h.borrow_photo_id).toBe(borrowPhoto);
    expect(h.return_photo_id).toBeTruthy();
    const last = (await tm.get(`/api/tools/${t.id}`)).body.data.last_photo;
    expect(last).toMatchObject({ id: h.return_photo_id, kind: 'return', return_condition: 'good', user_name: u.full_name });
    const img = await tm.get(`/api/photos/${borrowPhoto}`);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.compare(img.body, PNG)).toBe(0);
  });

  it('Isi yang bukan gambar ditolak walau labelnya gambar; tidak ada file tersisa', async () => {
    const t = await makeTool(tm);
    const n = files().length;
    const html = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
    expect((await tm.put(`/api/tools/${t.id}`, { photo: html })).status).toBe(400);
    expect((await tm.put(`/api/tools/${t.id}`, { photo: 'data:image/svg+xml;base64,PHN2Zz4=' })).status).toBe(400);
    expect((await tm.put(`/api/tools/${t.id}`, { photo: `data:image/png;base64,${'A'.repeat(5_000_000)}` })).status).toBe(413);
    expect(files()).toHaveLength(n);
  });

  it('Konfirmasi ganda hanya menyimpan satu foto', async () => {
    const v = await validate(await makeUser(tm), await makeTool(tm));
    const n = files().length;
    const body = { transaction_id: v.body.data.transaction_id, photo: PHOTO };
    const rs = await Promise.all([tm.post('/api/borrow', body), tm.post('/api/borrow', body)]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(files()).toHaveLength(n + 1);
  });

  it('Foto transaksi tidak bisa diubah atau dihapus lewat koneksi aplikasi', async () => {
    await borrow(tm, tmRow.qr, await makeUser(tm), await makeTool(tm));
    await expect(db('photos').where({ kind: 'borrow' }).del()).rejects.toThrow(/tidak dapat diubah/);
    await expect(db('photos').where({ kind: 'borrow' }).update({ is_active: false })).rejects.toThrow(/tidak dapat diubah/);
  });

  it('Guest melihat foto barang saja, tanpa ID internal; foto transaksi butuh login', async () => {
    const t = await makeTool(tm);
    const b = await borrow(tm, tmRow.qr, await makeUser(tm), t);
    const p = await owner('photos').where({ transaction_id: b.body.data.transaction.id }).first();
    expect((await request(app).get(`/api/photos/${p.id}`)).status).toBe(401);
    const row = (await request(app).get('/api/public/dashboard')).body.data.tools[0];
    expect(row.photo_url).toMatch(new RegExp(`^/api/public/tools/${t.tool_code}/photo\\?v=\\d+$`));
    expect((await request(app).get(row.photo_url)).headers['content-type']).toBe('image/png');
    expect((await request(app).get('/api/public/tools/TL-9999/photo')).status).toBe(404);
    expect((await request(app).get('/api/public/tools/..%2F..%2F.env/photo')).status).toBe(400);
  });

  it('Tool tanpa histori yang dihapus ikut menghapus file fotonya', async () => {
    const t = await makeTool(tm);
    expect(files()).toHaveLength(1);
    expect((await tm.del(`/api/tools/${t.id}`)).status).toBe(204);
    expect(files()).toHaveLength(0);
  });
});

describe('Batas kembali dipilih saat peminjaman', () => {
  const pinjam = async (extra) => borrow(tm, tmRow.qr, await makeUser(tm), await makeTool(tm), extra);
  const span = (r) => new Date(r.body.data.transaction.due_at) - new Date(r.body.data.transaction.borrowed_at);

  it('Durasi dalam jam', async () => {
    const r = await pinjam({ duration_hours: 72 });
    expect(r.status).toBe(201);
    expect(span(r)).toBe(72 * H);
  });

  it('Sampai tanggal dan jam tertentu, lalu overdue mengikuti waktu itu', async () => {
    const due = new Date(Date.now() + 5 * H);
    const r = await pinjam({ due_at: due.toISOString() });
    expect(r.body.data.transaction.due_at).toBe(due.toISOString());
    const { runOverdueCheck } = await import('../src/services/overdueService.js');
    await runOverdueCheck(new Date(due.getTime() - 60_000));
    expect((await owner('transactions').first()).status).toBe('borrowed');
    await runOverdueCheck(new Date(due.getTime() + 60_000));
    expect((await owner('transactions').first()).status).toBe('overdue');
  });

  it('Ditolak: waktu lampau, durasi 0, pecahan, dua-duanya diisi; hold tetap ada', async () => {
    const v = await validate(await makeUser(tm), await makeTool(tm));
    const id = v.body.data.transaction_id;
    const n = files().length;
    const past = new Date(Date.now() - H).toISOString();
    for (const bad of [{ due_at: past }, { duration_hours: 0 }, { duration_hours: 1.5 }, { duration_hours: 2, due_at: new Date(Date.now() + H).toISOString() }]) {
      expect((await tm.post('/api/borrow', { transaction_id: id, photo: PHOTO, ...bad })).status).toBe(400);
    }
    expect((await owner('transactions').where({ id }).first()).status).toBe('pending');
    expect(files()).toHaveLength(n);
  });

  it('Batas terlama diatur Admin dan ditegakkan server', async () => {
    expect((await admin.put('/api/settings/max_borrow_hours', { value: 48 })).status).toBe(200);
    expect((await pinjam({ duration_hours: 48 })).status).toBe(201);
    const r = await pinjam({ duration_hours: 49 });
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/maksimal 48 jam/);
    expect((await pinjam({ due_at: new Date(Date.now() + 50 * H).toISOString() })).status).toBe(400);
    expect((await admin.put('/api/settings/borrow_duration_hours', { value: 60 })).status).toBe(400);
    expect((await admin.put('/api/settings', { borrow_duration_hours: 60, max_borrow_hours: 100 })).status).toBe(200);
  });
});
