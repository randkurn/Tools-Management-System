import { describe, it, expect, beforeEach } from 'vitest';
import ExcelJS from 'exceljs';
import { resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, PHOTO } from './helpers.js';

const binaryParser = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('History, Admin, Notifikasi', () => {
  let admin;
  let tm;
  let tmRow;
  let tm2Row;
  let tm2;
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    tmRow = await makeStaff('tm1');
    tm2Row = await makeStaff('tm2');
    admin = await agentFor('admin1');
    tm = await agentFor('tm1');
    tm2 = await agentFor('tm2');
  });

  it('TC-HIS-01 Filter history: user, tool, TM, status, q, tanggal', async () => {
    const t1 = await makeTool(tm, { name: 'Bor Makita' });
    const t2 = await makeTool(tm, { name: 'Gerinda Bosch' });
    const u1 = await makeUser(tm, { full_name: 'Andi Wijaya' });
    const u2 = await makeUser(tm, { full_name: 'Citra Lestari' });
    const b1 = await borrow(tm, tmRow.qr, u1, t1);
    await borrow(tm2, tm2Row.qr, u2, t2);
    await tm.post('/api/return', { transaction_id: b1.body.data.transaction.id, condition: 'good', photo: PHOTO });
    const ids = async (qs) => (await tm.get(`/api/history?${qs}`)).body.data.map((x) => x.tool_code);
    expect(await ids(`user_id=${u1.id}`)).toEqual([t1.tool_code]);
    expect(await ids(`tool_id=${t2.id}`)).toEqual([t2.tool_code]);
    expect(await ids(`tm_id=${tm2Row.id}`)).toEqual([t2.tool_code]);
    expect(await ids('status=returned')).toEqual([t1.tool_code]);
    expect(await ids('q=Citra')).toEqual([t2.tool_code]);
    expect(await ids('date_from=2000-01-01&date_to=2001-01-01')).toEqual([]);
    expect((await ids(`date_from=${new Date(Date.now() - 60_000).toISOString()}`)).length).toBe(2);
    const detail = await tm.get(`/api/history/${b1.body.data.transaction.id}`);
    expect(detail.body.data.user_name).toBe('Andi Wijaya');
    expect((await tm.get('/api/history?limit=1')).body.meta).toMatchObject({ total: 2, limit: 1 });
  });

  it('TC-HIS-03 History tidak dapat dihapus (405), juga oleh Admin', async () => {
    const b = await borrow(tm, tmRow.qr, await makeUser(tm), await makeTool(tm));
    const id = b.body.data.transaction.id;
    expect((await admin.del(`/api/history/${id}`)).status).toBe(405);
    expect((await admin.put(`/api/history/${id}`, { status: 'cancelled' })).status).toBe(405);
    expect(await owner('transactions').where({ id }).first()).toBeTruthy();
  });

  it('TC-HIS-04 / TC-SEC-14 Export CSV sesuai filter, tanpa injeksi rumus; audit EXPORT', async () => {
    const t = await makeTool(tm, { name: '=HYPERLINK("http://evil","x")' });
    const u = await makeUser(tm, { full_name: '+cmd|calc' });
    await borrow(tm, tmRow.qr, u, t);
    await borrow(tm, tmRow.qr, await makeUser(tm, { full_name: 'Orang Lain' }), await makeTool(tm, { name: 'Tang' }));
    const r = await tm.raw.get(`/api/history/export?format=csv&user_id=${u.id}`).buffer(true).parse(binaryParser);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/csv/);
    const csv = r.body.toString('utf8');
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`);
    expect(csv).toContain("'+cmd|calc");
    expect(csv).not.toContain('Orang Lain');
    expect(await owner('audit_logs').where({ action: 'EXPORT' }).first()).toBeTruthy();
  });

  it('Export XLSX: sel berbahaya diawali kutip', async () => {
    await borrow(tm, tmRow.qr, await makeUser(tm, { full_name: '@SUM(1+1)' }), await makeTool(tm));
    const r = await tm.raw.get('/api/history/export?format=xlsx').buffer(true).parse(binaryParser);
    expect(r.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(r.body);
    const ws = wb.getWorksheet('Riwayat transaksi');
    expect(ws.getRow(2).getCell(7).value).toBe("'@SUM(1+1)");
  });

  it('TC-ADM-02 TM mengakses Settings: 403', async () => {
    expect((await tm.get('/api/settings')).status).toBe(403);
    expect((await tm.put('/api/settings', { borrow_duration_hours: 1 })).status).toBe(403);
  });

  it('TC-ADM-03 / AC-12 Audit log mencatat siapa, apa, kapan; hanya Admin', async () => {
    const t = await makeTool(tm);
    await admin.put('/api/settings/max_active_tools', { value: 4 });
    const r = await admin.get('/api/audit-logs?action=TOOL_CREATED');
    expect(r.status).toBe(200);
    const log = r.body.data[0];
    expect(log.actor_username).toBe('tm1');
    expect(log.actor_role).toBe('TOOL_MASTER');
    expect(log.entity_id).toBe(t.id);
    expect(log.created_at).toBeTruthy();
    const s = await admin.get('/api/audit-logs?action=SETTING_UPDATED');
    expect(s.body.data[0].new_value).toEqual({ value: '4' });
    expect((await tm.get('/api/audit-logs')).status).toBe(403);
  });

  it('Settings: validasi tipe dan rentang; email penerima divalidasi', async () => {
    expect((await admin.put('/api/settings/public_borrower_info', { value: 'semua' })).status).toBe(400);
    expect((await admin.put('/api/settings/lost_email_recipient', { value: 'bukan email' })).status).toBe(400);
    expect((await admin.put('/api/settings/lost_email_recipient', { value: 'a@b.co, c@d.co' })).status).toBe(200);
    expect((await admin.put('/api/settings/email_overdue_enabled', { value: 'ya' })).status).toBe(400);
    expect((await admin.put('/api/settings/tidak_ada', { value: '1' })).status).toBe(404);
    const bulk = await admin.put('/api/settings', { borrow_duration_hours: 48, email_overdue_enabled: true });
    expect(bulk.status).toBe(200);
    const map = Object.fromEntries(bulk.body.data.map((x) => [x.key, x.value]));
    expect(map.borrow_duration_hours).toBe(48);
    expect(map.email_overdue_enabled).toBe(true);
  });

  it('TC-NTF-01 Notifikasi in-app muncul sesuai role; tandai dibaca', async () => {
    const t = await makeTool(tm);
    const b = await borrow(tm, tmRow.qr, await makeUser(tm), t);
    await tm.post('/api/return', { transaction_id: b.body.data.transaction.id, condition: 'good', photo: PHOTO });
    await owner('notifications').insert({ type: 'system', channel: 'in_app', title: 'Khusus admin', message: 'x', target_role: 'admin', delivery_status: 'sent' });
    const tmList = await tm.get('/api/notifications');
    const types = tmList.body.data.map((n) => n.type);
    expect(types).toContain('borrow');
    expect(types).toContain('return');
    expect(tmList.body.data.find((n) => n.title === 'Khusus admin')).toBeUndefined();
    const admList = await admin.get('/api/notifications');
    expect(admList.body.data.find((n) => n.title === 'Khusus admin')).toBeTruthy();
    const id = tmList.body.data[0].id;
    expect((await tm.patch(`/api/notifications/${id}/read`)).body.data.is_read).toBe(true);
    expect((await tm.get('/api/notifications?unread=true')).body.meta.unread).toBe(tmList.body.meta.unread - 1);
  });

  it('Kirim notifikasi manual (Admin) dan endpoint overdue/check manual', async () => {
    const r = await admin.post('/api/notifications/send', { type: 'system', channel: 'in_app', message: 'Stock opname Jumat' });
    expect(r.status).toBe(202);
    expect((await tm.post('/api/notifications/send', { type: 'system', channel: 'in_app', message: 'x' })).status).toBe(403);
    expect((await admin.post('/api/notifications/send', { type: 'system', channel: 'whatsapp', message: 'x' })).status).toBe(400);
    const c = await admin.post('/api/overdue/check');
    expect(c.status).toBe(200);
    expect(c.body.data).toHaveProperty('updated');
  });

  it('INT-02 Pinjam 5, ke-6 ditolak, kembalikan satu, pinjam lagi berhasil', async () => {
    const u = await makeUser(tm);
    const txns = [];
    for (let i = 0; i < 5; i += 1) txns.push((await borrow(tm, tmRow.qr, u, await makeTool(tm))).body.data.transaction);
    const sixth = await makeTool(tm);
    expect((await borrow(tm, tmRow.qr, u, sixth)).status).toBe(422);
    await tm.post('/api/return', { transaction_id: txns[0].id, condition: 'good', photo: PHOTO });
    expect((await borrow(tm, tmRow.qr, u, sixth)).status).toBe(201);
  });
});
