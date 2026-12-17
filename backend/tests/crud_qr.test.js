import { describe, it, expect, beforeEach } from 'vitest';
import { resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, qrOf, PHOTO } from './helpers.js';

describe('CRUD dan QR', () => {
  let admin;
  let tm;
  let tmRow;
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    tmRow = await makeStaff('tm1');
    admin = await agentFor('admin1');
    tm = await agentFor('tm1');
  });

  it('TC-QR-01 QR dibuat otomatis dan unik saat tambah tool/user', async () => {
    const t1 = await makeTool(tm, { serial_number: 'SN-1' });
    const t2 = await makeTool(tm, { serial_number: 'SN-2' });
    const u1 = await makeUser(tm);
    expect(t1.tool_code).toBe('TL-0001');
    expect(t2.tool_code).toBe('TL-0002');
    expect(u1.user_code).toBe('USR-0001');
    const qrs = await owner('qr_codes').where({ is_active: true });
    const tokens = new Set(qrs.map((q) => q.qr_token));
    expect(tokens.size).toBe(qrs.length);
    for (const q of qrs) expect(q.qr_token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(t1.qr).toMatch(/^TMS1\./);
    const png = await tm.get(`/api/tools/${t1.id}/qr?format=png&download=1`);
    expect(png.status).toBe(200);
    expect(png.headers['content-type']).toBe('image/png');
    expect(png.headers['content-disposition']).toContain('QR_TL-0001.png');
  });

  it('TC-QR-03 Regenerate: QR lama nonaktif (410), QR baru aktif', async () => {
    const t = await makeTool(tm);
    const old = t.qr;
    const r = await tm.post(`/api/tools/${t.id}/qr/regenerate`, { reason: 'Label rusak' });
    expect(r.status).toBe(201);
    const fresh = r.body.data.qr.payload;
    expect(fresh).not.toBe(old);
    const rOld = await tm.post('/api/qr/resolve', { token: old, expected_type: 'tool' });
    expect(rOld.status).toBe(410);
    expect(rOld.body.error.code).toBe('QR_INACTIVE');
    const rNew = await tm.post('/api/qr/resolve', { token: fresh, expected_type: 'tool' });
    expect(rNew.status).toBe(200);
    expect(rNew.body.data.entity.tool_code).toBe(t.tool_code);
    expect(await owner('audit_logs').where({ action: 'QR_REGENERATED' }).first()).toBeTruthy();
  });

  it('TC-SEC-05 Pemalsuan QR: token acak, dimodifikasi, berisi nama → 404 QR_INVALID', async () => {
    const t = await makeTool(tm);
    const tampered = `${t.qr.slice(0, -2)}${t.qr.endsWith('AA') ? 'BB' : 'AA'}`;
    for (const token of ['TMS1.AAAAAAAAAAAAAAAAAAAAAA', tampered, 'Budi Santoso', 'TL-0001', '{"tool":"TL-0001"}']) {
      const r = await tm.post('/api/qr/resolve', { token });
      expect(r.status).toBe(404);
      expect(r.body.error.code).toBe('QR_INVALID');
    }
    const mismatch = await tm.post('/api/qr/resolve', { token: t.qr, expected_type: 'user' });
    expect(mismatch.status).toBe(422);
    expect(mismatch.body.error.code).toBe('QR_TYPE_MISMATCH');
  });

  it('Serial number dan email ganda ditolak 409; validasi wajib 400', async () => {
    await makeTool(tm, { serial_number: 'DUP-1' });
    const cat = await owner('categories').first('id');
    expect((await tm.post('/api/tools', { name: 'X', category_id: cat.id, serial_number: 'DUP-1', photo: PHOTO })).status).toBe(409);
    expect((await tm.post('/api/tools', { category_id: cat.id })).status).toBe(400);
    await makeUser(tm, { email: 'sama@test.local' });
    expect((await tm.post('/api/users', { full_name: 'Lain', email: 'SAMA@test.local', department: 'QC' })).status).toBe(409);
    expect((await tm.post('/api/users', { full_name: 'Lain', email: 'bukan-email', department: 'QC' })).status).toBe(400);
  });

  it('Update tool tidak mengubah status; PATCH status available↔maintenance', async () => {
    const t = await makeTool(tm);
    const u = await tm.put(`/api/tools/${t.id}`, { name: 'Multimeter Baru', current_status: 'lost' });
    expect(u.status).toBe(200);
    expect(u.body.data.name).toBe('Multimeter Baru');
    expect(u.body.data.current_status).toBe('available');
    expect((await tm.patch(`/api/tools/${t.id}/status`, { status: 'maintenance', reason: 'Kalibrasi' })).body.data.current_status).toBe('maintenance');
    expect((await tm.patch(`/api/tools/${t.id}/status`, { status: 'lost' })).status).toBe(400);
  });

  it('TC-HIS-02 / AC-11 Hapus tool/user berhistori = nonaktif; histori tetap tampil', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const b = await borrow(tm, tmRow.qr, u, t);
    const txId = b.body.data.transaction.id;
    expect((await tm.del(`/api/tools/${t.id}`)).status).toBe(409); // sedang dipinjam
    expect((await admin.del(`/api/users/${u.id}`)).status).toBe(409); // pinjaman aktif
    const v = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    await tm.post('/api/return', { transaction_id: v.body.data.transaction.id, condition: 'good', photo: PHOTO });
    const del = await tm.del(`/api/tools/${t.id}`);
    expect(del.status).toBe(200);
    expect(del.body.data.mode).toBe('deactivated');
    expect((await admin.del(`/api/users/${u.id}`)).status).toBe(204);
    expect((await owner('users').where({ id: u.id }).first()).account_status).toBe('inactive');
    expect(await owner('tools').where({ id: t.id }).first()).toBeTruthy();
    const h = await tm.get(`/api/history?tool_id=${t.id}`);
    expect(h.body.data.map((x) => x.id)).toContain(txId);
    expect((await tm.get(`/api/users/${u.id}/history`)).body.data).toHaveLength(1);
  });

  it('Tool tanpa histori benar-benar dihapus (204)', async () => {
    const t = await makeTool(tm);
    expect((await tm.del(`/api/tools/${t.id}`)).status).toBe(204);
    expect(await owner('tools').where({ id: t.id }).first()).toBeUndefined();
  });

  it('TM tidak bisa menghapus user (Admin saja); kategori unik', async () => {
    const u = await makeUser(tm);
    expect((await tm.del(`/api/users/${u.id}`)).status).toBe(403);
    expect((await tm.post('/api/categories', { name: 'Hand Tools' })).status).toBe(409);
    expect((await tm.post('/api/categories', { name: 'Kalibrasi' })).status).toBe(201);
  });

  it('Staff: password min 10, admin terakhir tidak boleh dinonaktifkan, QR TM dibuat', async () => {
    expect((await admin.post('/api/staff', { username: 'tm2', full_name: 'TM Dua', email: 'tm2@x.local', password: 'pendek', role: 'TOOL_MASTER' })).status).toBe(400);
    const c = await admin.post('/api/staff', { username: 'tm2', full_name: 'TM Dua', email: 'tm2@x.local', password: 'Password-Panjang-1', role: 'TOOL_MASTER' });
    expect(c.status).toBe(201);
    expect(await owner('qr_codes').where({ tool_master_id: c.body.data.id, is_active: true }).first()).toBeTruthy();
    const adminRow = await owner('tool_masters').where({ username: 'admin1' }).first();
    expect((await admin.patch(`/api/staff/${adminRow.id}/active`, { is_active: false })).status).toBe(409);
    expect((await admin.put(`/api/staff/${adminRow.id}`, { role: 'TOOL_MASTER' })).status).toBe(409);
  });

  it('Staff: edit profil, reset password, dan buka kunci tersimpan serta tercatat di audit tanpa password', async () => {
    const id = tmRow.id;
    const audits = () => owner('audit_logs').where({ action: 'STAFF_UPDATED', entity_id: String(id) }).orderBy('id');

    const edit = await admin.put(`/api/staff/${id}`, { full_name: 'Nama Baru' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.full_name).toBe('Nama Baru');

    await owner('tool_masters').where({ id }).update({ failed_attempts: 5, locked_until: new Date(Date.now() + 600000) });
    expect((await admin.put(`/api/staff/${id}`, { unlock: true })).status).toBe(200);
    expect(await owner('tool_masters').where({ id }).first('failed_attempts', 'locked_until')).toEqual({ failed_attempts: 0, locked_until: null });

    expect((await admin.put(`/api/staff/${id}`, { password: 'Password-Reset-99' })).status).toBe(200);

    const rows = await audits();
    expect(rows).toHaveLength(3);
    expect(rows[0].new_value).toEqual({ full_name: 'Nama Baru' });
    expect(rows[2].new_value.password).toBe('(diubah)');
    expect(JSON.stringify(rows)).not.toMatch(/Password-Reset-99|argon2/);
  });

  it('borrowing-limit dihitung dari database', async () => {
    const u = await makeUser(tm);
    const t = await makeTool(tm);
    await borrow(tm, tmRow.qr, u, t);
    const r = await tm.get(`/api/users/${u.id}/borrowing-limit`);
    expect(r.body.data).toEqual({ used: 1, max: 5, remaining: 4, allowed: true });
  });

  it('QR user dan staf bisa diunduh; QR staf hanya Admin', async () => {
    const u = await makeUser(tm);
    expect((await tm.get(`/api/users/${u.id}/qr`)).status).toBe(200);
    expect((await tm.get(`/api/staff/${tmRow.id}/qr`)).status).toBe(403);
    expect((await admin.get(`/api/staff/${tmRow.id}/qr?format=svg`)).status).toBe(200);
    expect((await tm.get('/api/staff/me/qr-payload')).body.data.payload).toBe(await qrOf('tool_master', tmRow.id));
  });
});
