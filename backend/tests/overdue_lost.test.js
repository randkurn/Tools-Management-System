import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, clock } from './helpers.js';
import { runOverdueCheck } from '../src/services/overdueService.js';
import { processQueue, sentTestMails, setTestTransport } from '../src/services/emailService.js';
import { waNumber } from '../src/services/overdueService.js';
import { startScheduler } from '../src/jobs/scheduler.js';


describe('Overdue', () => {
  let tm;
  let tmRow;
  beforeEach(async () => {
    await resetDb();
    tmRow = await makeStaff('tm1');
    tm = await agentFor('tm1');
  });

  it('nomor HP dinormalkan ke format wa.me', () => {
    for (const p of ['0812-3456-7890', '+62 812 3456 7890', '81234567890']) expect(waNumber(p)).toBe('6281234567890');
    expect(waNumber('123')).toBeNull();
    expect(waNumber(null)).toBeNull();
  });

  it('pengingat WhatsApp berisi link wa.me dan QR, hanya untuk yang overdue', async () => {
    const { txn, u } = await borrowAt(new Date('2026-03-01T01:00:00Z'));
    expect((await tm.post(`/api/overdue/${txn.id}/whatsapp`)).status).toBe(409);
    await owner('users').where({ id: u.id }).update({ phone: '081234567890' });
    clock.set(new Date('2026-03-05T01:00:00Z'));
    tm = await agentFor('tm1');
    await runOverdueCheck(clock.now());
    const res = await tm.post(`/api/overdue/${txn.id}/whatsapp`);
    expect(res.status).toBe(200);
    expect(res.body.data.url).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=Halo%20/);
    expect(res.body.data.qr).toMatch(/^data:image\/png;base64,/);
  });

  async function borrowAt(date) {
    clock.set(date);
    tm = await agentFor('tm1');
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const b = await borrow(tm, tmRow.qr, u, t);
    return { t, u, txn: b.body.data.transaction };
  }
  const status = async (id) => (await owner('transactions').where({ id }).first()).status;

  it('TC-OVD-01 Belum melewati due_at: tetap Borrowed', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    await runOverdueCheck(new Date(new Date(txn.due_at).getTime() - 60_000));
    expect(await status(txn.id)).toBe('borrowed');
  });

  it('TC-OVD-02 / AC-09 Tepat pada due_at: belum Overdue', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    await runOverdueCheck(new Date(txn.due_at));
    expect(await status(txn.id)).toBe('borrowed');
  });

  it('TC-OVD-03 Melewati due_at: Overdue, merah di Home (status overdue), notifikasi in-app', async () => {
    const { t, txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    const r = await runOverdueCheck(new Date(new Date(txn.due_at).getTime() + 60_000));
    expect(r.updated).toBe(1);
    expect(await status(txn.id)).toBe('overdue');
    clock.set(new Date(new Date(txn.due_at).getTime() + 60_000));
    const d = await request(app).get('/api/public/dashboard');
    const row = d.body.data.tools.find((x) => x.tool_code === t.tool_code);
    expect(row.status).toBe('overdue');
    expect(row.overdue_minutes).toBe(1);
    expect(d.body.data.overdue).toHaveLength(1);
    expect(d.body.data.summary.overdue).toBe(1);
    expect(await owner('notifications').where({ type: 'overdue', channel: 'in_app', transaction_id: txn.id }).first()).toBeTruthy();
    expect(await owner('audit_logs').where({ action: 'OVERDUE_DETECTED', actor_role: 'SYSTEM' }).first()).toBeTruthy();
  });

  it('TC-OVD-04 / AC-08 Durasi: borrow 10 Nov 09.00, due 11 Nov 09.00, now 12 Nov 09.00 = 24 jam', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z')); // 09.00 WIB
    expect(new Date(txn.due_at).toISOString()).toBe('2026-11-11T02:00:00.000Z');
    const now = new Date('2026-11-12T02:00:00Z');
    await runOverdueCheck(now);
    clock.set(now);
    tm = await agentFor('tm1');
    const o = await tm.get('/api/overdue');
    expect(o.body.data[0].overdue_minutes).toBe(24 * 60);
  });

  it('TC-OVD-05 Scheduler berjalan tanpa sesi/browser (proses backend)', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    await owner('session').del();
    clock.set(new Date(new Date(txn.due_at).getTime() + 5 * 60_000));
    const task = await startScheduler(); // catch-up langsung + cron tiap menit
    task.stop();
    expect(await status(txn.id)).toBe('overdue');
  });

  it('TC-OVD-06 Catch-up saat start: overdue yang terlewat saat server mati terdeteksi', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    clock.set(new Date('2026-11-15T02:00:00Z')); // server "mati" beberapa hari
    const task = await startScheduler();
    task.stop();
    expect(await status(txn.id)).toBe('overdue');
  });

  it('Scheduler membatalkan hold pending yang kedaluwarsa', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const v = await tm.post('/api/borrow/validate', { tm_qr: tmRow.qr, user_qr: u.qr, tool_qr: t.qr });
    const r = await runOverdueCheck(new Date(Date.now() + 6 * 60_000));
    expect(r.expired).toBe(1);
    expect(await status(v.body.data.transaction_id)).toBe('cancelled');
  });

  it('Advisory lock: dua eksekusi paralel tidak menggandakan update', async () => {
    const { txn } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    const after = new Date(new Date(txn.due_at).getTime() + 60_000);
    const rs = await Promise.all([runOverdueCheck(after), runOverdueCheck(after)]);
    expect(rs.reduce((a, r) => a + r.updated, 0)).toBe(1);
    expect(await owner('notifications').where({ type: 'overdue' }).count('* as c').first()).toEqual({ c: 1 });
  });

  it('Email overdue diantrekan bila diaktifkan (FR-29)', async () => {
    await owner('system_settings').where({ key: 'email_overdue_enabled' }).update({ value: 'true' });
    const { txn, u } = await borrowAt(new Date('2026-11-10T02:00:00Z'));
    await runOverdueCheck(new Date(new Date(txn.due_at).getTime() + 60_000));
    await processQueue({ untilSettled: true });
    expect(sentTestMails.some((m) => m.to.includes(u.email))).toBe(true);
  });
});

describe('Lost tool dan Replacement Request', () => {
  let tm;
  let tmRow;
  let admin;
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    tmRow = await makeStaff('tm1');
    admin = await agentFor('admin1');
    tm = await agentFor('tm1');
    await owner('system_settings').where({ key: 'lost_email_recipient' }).update({ value: 'pengadaan@auto.local' });
  });

  it('TC-LST-01 / AC-10 Mark Lost: status Lost, lost_report, replacement Pending, audit', async () => {
    const t = await makeTool(tm, { serial_number: 'SN-LOST-1', model: '87V' });
    const r = await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang di area lini 3', confirm: true });
    expect(r.status).toBe(201);
    expect(r.body.data.lost_report.status).toBe('open');
    expect(r.body.data.replacement_request.status).toBe('pending');
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('lost');
    expect(await owner('audit_logs').where({ action: 'TOOL_MARKED_LOST' }).first()).toBeTruthy();
    expect((await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'lagi lagi', confirm: true })).status).toBe(409);
  });

  it('TC-LST-02 Keterangan kosong / tanpa konfirmasi: 400, tidak ada perubahan', async () => {
    const t = await makeTool(tm);
    expect((await tm.post(`/api/tools/${t.id}/mark-lost`, { description: '', confirm: true })).status).toBe(400);
    expect((await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang di gudang', confirm: false })).status).toBe(400);
    expect((await owner('tools').where({ id: t.id }).first()).current_status).toBe('available');
    expect(await owner('lost_reports').count('* as c').first()).toEqual({ c: 0 });
  });

  it('TC-LST-03 Email "Tool Lost – Replacement Purchase Request" berisi seluruh field wajib', async () => {
    const t = await makeTool(tm, { name: 'Clamp Meter', serial_number: 'SN-CM-9', model: '376', brand: 'Fluke' });
    const u = await makeUser(tm, { full_name: 'Bayu Nugroho' });
    await borrow(tm, tmRow.qr, u, t);
    const r = await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Tertinggal di site customer', confirm: true });
    expect(r.body.data.replacement_request.email_status).toBe('sent');
    const mail = sentTestMails.at(-1);
    expect(mail.subject).toBe('Tool Lost – Replacement Purchase Request');
    expect(mail.to).toBe('pengadaan@auto.local');
    for (const s of [t.tool_code, 'Clamp Meter', 'SN-CM-9', 'Fluke', '376', 'Bayu Nugroho', 'Tertinggal di site customer', 'tm1 Test', r.body.data.lost_report.id]) {
      expect(mail.text).toContain(s);
    }
  });

  it('TC-LST-04 SMTP gagal: request tetap tercatat, email failed setelah 3x retry, Admin dinotifikasi, Resend tersedia', async () => {
    setTestTransport({ sendMail: async () => { throw new Error('SMTP connection refused'); } });
    const t = await makeTool(tm);
    const r = await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang saat shift malam', confirm: true });
    expect(r.status).toBe(201);
    await processQueue({ untilSettled: true });
    const rr = await owner('replacement_requests').where({ id: r.body.data.replacement_request.id }).first();
    expect(rr.email_status).toBe('failed');
    const n = await owner('notifications').where({ channel: 'email', type: 'lost' }).first();
    expect(n.retry_count).toBe(3);
    expect(n.delivery_status).toBe('failed');
    expect(await owner('notifications').where({ channel: 'in_app', target_role: 'admin', title: 'Email gagal terkirim' }).first()).toBeTruthy();
    setTestTransport(null);
    const resend = await tm.post(`/api/replacement-requests/${rr.id}/resend-email`);
    expect(resend.status).toBe(202);
    expect(resend.body.data.email_status).toBe('sent');
    expect((await tm.post(`/api/replacement-requests/${rr.id}/resend-email`)).status).toBe(409);
  });

  it('TC-LST-05 Lost saat dipinjam: transaksi lost_open, slot tetap terpakai', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await borrow(tm, tmRow.qr, u, t);
    await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang di lokasi proyek', confirm: true });
    expect((await owner('transactions').where({ tool_id: t.id }).first()).status).toBe('lost_open');
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(1);
  });

  it('TC-LST-06 Admin melepas slot: slot kembali, histori tetap; TM tidak boleh', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    await borrow(tm, tmRow.qr, u, t);
    const r = await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang di lokasi proyek', confirm: true });
    const id = r.body.data.lost_report.id;
    expect((await tm.post(`/api/lost-reports/${id}/slot-decision`, { decision: 'released' })).status).toBe(403);
    const d = await admin.post(`/api/lost-reports/${id}/slot-decision`, { decision: 'released', note: 'Bukan kelalaian' });
    expect(d.status).toBe(200);
    expect(d.body.data.slot_decision).toBe('released');
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
    expect((await owner('transactions').where({ tool_id: t.id }).first()).status).toBe('lost_closed');
    expect((await tm.get(`/api/history?tool_id=${t.id}`)).body.data).toHaveLength(1);
    expect((await admin.post(`/api/lost-reports/${id}/slot-decision`, { decision: 'retained' })).status).toBe(409);
  });

  it('TC-LST-07 Transisi pengadaan tidak valid (Pending → Received): 400; alur lengkap INT-04', async () => {
    const t = await makeTool(tm);
    const r = await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang saat kalibrasi', confirm: true });
    const id = r.body.data.replacement_request.id;
    expect((await admin.patch(`/api/replacement-requests/${id}/status`, { status: 'received' })).status).toBe(400);
    expect((await tm.patch(`/api/replacement-requests/${id}/status`, { status: 'approved' })).status).toBe(403);
    for (const s of ['approved', 'purchased', 'received']) {
      expect((await admin.patch(`/api/replacement-requests/${id}/status`, { status: s, purchase_notes: `step ${s}` })).body.data.status).toBe(s);
    }
    expect((await admin.patch(`/api/replacement-requests/${id}/status`, { status: 'approved' })).status).toBe(400);
  });

  it('Tool Lost dipulihkan ke Available hanya oleh Admin setelah slot diputuskan', async () => {
    const t = await makeTool(tm);
    await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang sementara', confirm: true });
    expect((await tm.patch(`/api/tools/${t.id}/status`, { status: 'available', reason: 'ditemukan' })).status).toBe(403);
    expect((await admin.patch(`/api/tools/${t.id}/status`, { status: 'available', reason: 'ditemukan' })).status).toBe(200);
  });

  it('Laporan overdue dan lost (FR-33)', async () => {
    const t = await makeTool(tm);
    await tm.post(`/api/tools/${t.id}/mark-lost`, { description: 'Hilang di lab', confirm: true });
    const l = await tm.get('/api/reports/lost');
    expect(l.body.data.total).toBe(1);
    const o = await tm.get('/api/reports/overdue');
    expect(o.status).toBe(200);
  });
});
