import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, clock, PHOTO } from './helpers.js';

const LIMIT_MSG = 'Borrowing Limit Reached. You can only borrow a maximum of 5 tools at the same time. Please return an existing tool first.';

describe('Borrowing', () => {
  let tm;
  let tmRow;
  let tmB;
  let tmBRow;
  let admin;
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    tmRow = await makeStaff('tm1');
    tmBRow = await makeStaff('tm2');
    admin = await agentFor('admin1');
    tm = await agentFor('tm1');
    tmB = await agentFor('tm2');
  });

  const snapshot = async () => ({
    txns: await owner('transactions').count('* as c').first(),
    tools: await owner('tools').select('id', 'current_status').orderBy('id'),
  });

  it('TC-BOR-01 / AC-02 Berhasil meminjam: Borrowed, peminjam, otorisator, borrowed_at, due_at +24 jam, audit', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect(v.status).toBe(200);
    expect(v.body.data.status).toBe('pending');
    expect(new Date(v.body.data.expires_at) - Date.now()).toBeGreaterThan(4 * 60_000);
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('pending_authorization');
    const c = await tm.post('/api/borrow', { transaction_id: v.body.data.transaction_id, notes: 'Untuk lini 2', photo: PHOTO });
    expect(c.status).toBe(201);
    const x = c.body.data.transaction;
    expect(x.status).toBe('borrowed');
    expect(x.user_id).toBe(u.id);
    expect(x.authorized_by).toBe(tmRow.id);
    expect(new Date(x.due_at) - new Date(x.borrowed_at)).toBe(24 * 3_600_000);
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('borrowed');
    expect(await owner('audit_logs').where({ action: 'BORROW_CREATED', entity_id: x.id }).first()).toBeTruthy();
    expect(await owner('notifications').where({ type: 'borrow', transaction_id: x.id }).first()).toBeTruthy();
  });

  it('TC-BOR-02 QR User tidak valid: 404, tidak ada transaksi', async () => {
    const t = await makeTool(tm);
    const before = await snapshot();
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: 'TMS1.ZZZZZZZZZZZZZZZZZZZZZZ', tool_qr: t.qr });
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('QR_INVALID');
    expect(await snapshot()).toEqual(before);
  });

  it('TC-BOR-03 QR Tool palsu: 404, status tool tetap', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: 'TMS1.palsu' });
    expect(r.status).toBe(404);
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('available');
  });

  it('TC-BOR-04 QR Tool Master palsu ditolak', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const before = await snapshot();
    const r = await tm.post('/api/borrow/validate', { tm_qr: 'TMS1.AAAAAAAAAAAAAAAAAAAAAA', user_qr: u.qr, tool_qr: t.qr });
    expect(r.status).toBe(404);
    expect(await snapshot()).toEqual(before);
  });

  it('TC-BOR-05 QR TM milik TM lain: 403 TM_MISMATCH', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmBRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('TM_MISMATCH');
  });

  it('TC-BOR-06 / AC-05 QR user lama setelah regenerate: 410 QR_INACTIVE', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await tm.post(`/api/users/${u.id}/qr/regenerate`, { reason: 'Kartu hilang' });
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect(r.status).toBe(410);
    expect(r.body.error.code).toBe('QR_INACTIVE');
  });

  it('TC-BOR-07 Tool sudah dipinjam: 409 TOOL_NOT_AVAILABLE', async () => {
    const t = await makeTool(tm);
    const u1 = await makeUser(tm);
    const u2 = await makeUser(tm);
    expect((await borrow(tm, tmRow.qr, u1, t)).status).toBe(201);
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u2.qr, tool_qr: t.qr });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('TOOL_NOT_AVAILABLE');
  });

  it('TC-BOR-08 Tool Maintenance tidak bisa dipinjam, alasan jelas', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await tm.patch(`/api/tools/${t.id}/status`, { status: 'maintenance' });
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect(r.status).toBe(409);
    expect(r.body.error.message).toMatch(/Maintenance/);
  });

  it('TC-BOR-09 User nonaktif: 403 USER_INACTIVE', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await admin.del(`/api/users/${u.id}`);
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('USER_INACTIVE');
  });

  it('TC-BOR-10 / AC-03 Batas lima tool: 422 LIMIT_REACHED, pesan persis, tanpa perubahan data', async () => {
    const u = await makeUser(tm);
    for (let i = 0; i < 5; i += 1) expect((await borrow(tm, tmRow.qr, u, await makeTool(tm))).status).toBe(201);
    const sixth = await makeTool(tm);
    const before = await snapshot();
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: sixth.qr });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('LIMIT_REACHED');
    expect(r.body.error.message).toBe(LIMIT_MSG);
    expect(await snapshot()).toEqual(before);
  });

  it('TC-BOR-11 Overdue tetap memakai slot (4 borrowed + 1 overdue)', async () => {
    const u = await makeUser(tm);
    const first = await borrow(tm, tmRow.qr, u, await makeTool(tm));
    await owner('transactions').where({ id: first.body.data.transaction.id }).update({ status: 'overdue' });
    for (let i = 0; i < 4; i += 1) await borrow(tm, tmRow.qr, u, await makeTool(tm));
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: (await makeTool(tm)).qr });
    expect(r.status).toBe(422);
  });

  it('TC-BOR-12 Hold PENDING kedaluwarsa: 410, tool Available, slot kembali', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    clock.advance(5 * 60_000 + 1000);
    const c = await tm.post('/api/borrow', { transaction_id: v.body.data.transaction_id, photo: PHOTO });
    expect(c.status).toBe(410);
    expect(c.body.error.code).toBe('PENDING_EXPIRED');
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('available');
    expect((await owner('transactions').where({ id: v.body.data.transaction_id }).first()).status).toBe('cancelled');
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
  });

  it('TC-BOR-13 Batalkan hold: tool Available, slot kembali', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect((await tm.del(`/api/borrow/${v.body.data.transaction_id}`)).status).toBe(204);
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('available');
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
    expect((await tm.del(`/api/borrow/${v.body.data.transaction_id}`)).status).toBe(409);
  });

  it('TC-SEC-04 Konfirmasi ganda (double-click) hanya satu yang berhasil; ulangan 409', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    const id = v.body.data.transaction_id;
    const rs = await Promise.all([tm.post('/api/borrow', { transaction_id: id, photo: PHOTO }), tm.post('/api/borrow', { transaction_id: id, photo: PHOTO })]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await owner('transactions').where({ tool_id: t.id }).whereIn('status', ['borrowed']).count('* as c').first()).toEqual({ c: 1 });
  });

  it('TC-SEC-07 / AC-14 Manipulasi kuota dari frontend diabaikan', async () => {
    const u = await makeUser(tm);
    for (let i = 0; i < 5; i += 1) await borrow(tm, tmRow.qr, u, await makeTool(tm));
    const r = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: (await makeTool(tm)).qr, used: 0, max: 99, remaining: 99 });
    expect(r.status).toBe(422);
  });

  it('TC-DB-01 / AC-04 Dua borrow bersamaan untuk slot terakhir: hanya satu berhasil', async () => {
    const u = await makeUser(tm);
    for (let i = 0; i < 4; i += 1) await borrow(tm, tmRow.qr, u, await makeTool(tm));
    const a = await makeTool(tm);
    const b = await makeTool(tm);
    const rs = await Promise.all([
      tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: a.qr }),
      tmB.post('/api/borrow/validate', { tm_qr: tmBRow.qr, user_qr: u.qr, tool_qr: b.qr }),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 422]);
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(5);
  });

  it('TC-DB-02 Dua TM scan tool yang sama bersamaan: hanya satu transaksi aktif', async () => {
    const t = await makeTool(tm);
    const u1 = await makeUser(tm);
    const u2 = await makeUser(tm);
    const rs = await Promise.all([
      tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u1.qr, tool_qr: t.qr }),
      tmB.post('/api/borrow/validate', { tm_qr: tmBRow.qr, user_qr: u2.qr, tool_qr: t.qr }),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    const active = await owner('transactions').where({ tool_id: t.id }).whereIn('status', ['pending', 'borrowed', 'overdue', 'lost_open']);
    expect(active).toHaveLength(1);
  });

  it('Unique index parsial menolak transaksi aktif kedua untuk tool yang sama (BR-01)', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await borrow(tm, tmRow.qr, u, t);
    await expect(owner('transactions').insert({ txn_code: 'TRX-X', tool_id: t.id, user_id: u.id, authorized_by: tmRow.id, status: 'borrowed' }))
      .rejects.toThrow(/uq_txn_active_tool/);
  });

  it('Konfirmasi oleh TM lain ditolak; QR salah tipe di langkah user 422', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const wrongType = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: t.qr, tool_qr: t.qr });
    expect(wrongType.status).toBe(422);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    expect((await tmB.post('/api/borrow', { transaction_id: v.body.data.transaction_id, photo: PHOTO })).status).toBe(403);
  });

  it('borrow/token/validate memberi info slot awal', async () => {
    const u = await makeUser(tm);
    await borrow(tm, tmRow.qr, u, await makeTool(tm));
    const r = await tm.post('/api/borrow/token/validate', { user_qr: u.qr });
    expect(r.body.data).toMatchObject({ used: 1, max: 5, remaining: 4, allowed: true });
  });

  it('TC-ADM-01 Durasi pinjam 12 jam dari Settings', async () => {
    expect((await admin.put('/api/settings/borrow_duration_hours', { value: 12 })).status).toBe(200);
    const c = await borrow(tm, tmRow.qr, await makeUser(tm), await makeTool(tm));
    const x = c.body.data.transaction;
    expect(new Date(x.due_at) - new Date(x.borrowed_at)).toBe(12 * 3_600_000);
    expect((await admin.put('/api/settings/borrow_duration_hours', { value: 0 })).status).toBe(400);
    expect((await admin.put('/api/settings/borrow_duration_hours', { value: 'abc' })).status).toBe(400);
  });
});

describe('Returning', () => {
  let tm;
  let tmRow;
  let tmBRow;
  beforeEach(async () => {
    await resetDb();
    tmRow = await makeStaff('tm1');
    tmBRow = await makeStaff('tm2');
    tm = await agentFor('tm1');
  });

  async function borrowed() {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const b = await borrow(tm, tmRow.qr, u, t);
    return { t, u, txn: b.body.data.transaction };
  }

  it('TC-RET-01 / AC-06 Return baik: Available, returned_at, slot kembali, audit', async () => {
    const { t, u } = await borrowed();
    const v = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    expect(v.status).toBe(200);
    expect(v.body.data.transaction.user_code).toBe(u.user_code);
    const r = await tm.post('/api/return', { transaction_id: v.body.data.transaction.id, condition: 'good', photo: PHOTO });
    expect(r.status).toBe(200);
    expect(r.body.data.tool_status).toBe('available');
    expect(r.body.data.transaction.returned_at).toBeTruthy();
    expect(r.body.data.transaction.returned_to).toBe(tmRow.id);
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
    expect(await owner('audit_logs').where({ action: 'RETURN_COMPLETED' }).first()).toBeTruthy();
    expect((await tm.post('/api/return', { transaction_id: v.body.data.transaction.id, condition: 'good', photo: PHOTO })).status).toBe(409);
  });

  it('TC-RET-02 / AC-07 Return rusak: Maintenance, bukan Available; slot kembali', async () => {
    const { t, u, txn } = await borrowed();
    const r = await tm.post('/api/return', { transaction_id: txn.id, condition: 'damaged', notes: 'Layar retak', photo: PHOTO });
    expect(r.body.data.tool_status).toBe('maintenance');
    expect(r.body.data.transaction.status).toBe('returned_damaged');
    expect((await owner('tools').where({ id: t.id }).first()).condition).toBe('damaged');
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
  });

  it('Kondisi wajib dipilih sebelum konfirmasi', async () => {
    const { txn } = await borrowed();
    expect((await tm.post('/api/return', { transaction_id: txn.id, photo: PHOTO })).status).toBe(400);
  });

  it('TC-RET-03 Return tanpa transaksi aktif: 404 NO_ACTIVE_TRANSACTION', async () => {
    const t = await makeTool(tm);
    const r = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('NO_ACTIVE_TRANSACTION');
  });

  it('TC-RET-04 / INT-03 Return tool overdue: merah di Home, overdue_minutes final tersimpan', async () => {
    const { t, txn } = await borrowed();
    clock.advance(24 * 3_600_000 + 90 * 60_000);
    const { runOverdueCheck } = await import('../src/services/overdueService.js');
    await runOverdueCheck(clock.now());
    tm = await agentFor('tm1'); // sesi lama habis karena idle
    const home = await request(app).get('/api/public/dashboard');
    expect(home.body.data.overdue.map((x) => x.tool_code)).toContain(t.tool_code);
    const v = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    expect(v.body.data.overdue_minutes).toBe(90);
    const r = await tm.post('/api/return', { transaction_id: txn.id, condition: 'good', photo: PHOTO });
    expect(r.body.data.transaction.status).toBe('returned');
    expect(r.body.data.transaction.overdue_minutes).toBe(90);
  });

  it('TC-RET-05 QR TM tidak cocok saat return: 403 TM_MISMATCH', async () => {
    const { t } = await borrowed();
    const r = await tm.post('/api/return/validate', { tm_qr: tmBRow.qr, tool_qr: t.qr });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('TM_MISMATCH');
  });

  it('INT-05 Return rusak lalu dikembalikan ke Available; tidak dipinjamkan selama Maintenance', async () => {
    const { t, txn } = await borrowed();
    await tm.post('/api/return', { transaction_id: txn.id, condition: 'damaged', photo: PHOTO });
    const u2 = await makeUser(tm);
    expect((await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u2.qr, tool_qr: t.qr })).status).toBe(409);
    expect((await tm.patch(`/api/tools/${t.id}/status`, { status: 'available', reason: 'Selesai diperbaiki' })).status).toBe(200);
    expect((await borrow(tm, tmRow.qr, u2, t)).status).toBe(201);
  });
});
