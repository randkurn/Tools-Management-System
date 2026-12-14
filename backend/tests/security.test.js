import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import knexFactory from 'knex';
import { app, resetDb, makeStaff, agentFor, guest, owner, makeTool, makeUser, borrow, qrOf } from './helpers.js';

describe('Security', () => {
  let admin;
  let tm;
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    await makeStaff('tm1');
    admin = await agentFor('admin1');
    tm = await agentFor('tm1');
  });

  it('TC-SEC-01 Guest akses API admin: 401', async () => {
    for (const u of ['/api/staff', '/api/settings', '/api/users', '/api/audit-logs']) {
      expect((await request(app).get(u)).status).toBe(401);
    }
  });

  it('TC-SEC-02 / AC-13 TM akses fitur Admin: 403 + audit ACCESS_DENIED', async () => {
    expect((await tm.get('/api/staff')).status).toBe(403);
    expect((await tm.get('/api/settings')).status).toBe(403);
    expect((await tm.put('/api/settings/borrow_duration_hours', { value: 1 })).status).toBe(403);
    expect((await tm.post('/api/overdue/check')).status).toBe(403);
    const denied = await owner('audit_logs').where({ action: 'ACCESS_DENIED' });
    expect(denied.length).toBeGreaterThanOrEqual(3);
  });

  it('TC-SEC-03 Manipulasi role dari klien diabaikan', async () => {
    const r = await tm.raw.get('/api/staff').set('X-Role', 'ADMIN').query({ role: 'ADMIN' });
    expect(r.status).toBe(403);
    const r2 = await tm.post('/api/staff', { username: 'hacker', full_name: 'X', email: 'x@x.com', password: 'abcdefghijk', role: 'ADMIN' });
    expect(r2.status).toBe(403);
  });

  it('TC-SEC-06 SQL injection tidak berefek', async () => {
    const g = await guest();
    const r = await g.post('/api/auth/login', { username: "' OR 1=1 --", password: "' OR 1=1 --" });
    expect(r.status).toBe(401);
    await makeTool(tm, { name: 'Bor Makita' });
    const s = await tm.get(`/api/tools?q=${encodeURIComponent("'; DROP TABLE tools; --")}`);
    expect(s.status).toBe(200);
    expect(s.body.data).toHaveLength(0);
    const p = await request(app).get(`/api/public/dashboard?q=${encodeURIComponent("' OR '1'='1")}`);
    expect(p.status).toBe(200);
    expect(p.body.data.tools).toHaveLength(0);
    expect((await tm.get('/api/tools?status=available%27%20OR%201=1')).status).toBe(400);
    expect(await owner.schema.hasTable('tools')).toBe(true);
  });

  it('TC-SEC-08 XSS disimpan apa adanya sebagai teks; CSP aktif', async () => {
    const t = await makeTool(tm, { name: '<script>alert(1)</script>' });
    const r = await tm.get(`/api/tools/${t.id}`);
    expect(r.body.data.name).toBe('<script>alert(1)</script>');
    expect(r.headers['content-type']).toMatch(/application\/json/);
    expect(r.headers['content-security-policy']).toMatch(/script-src 'self'/);
    const svgRes = await tm.raw.get(`/api/tools/${t.id}/qr?format=svg`).buffer(true).parse((res, cb) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => cb(null, d)); });
    const svg = { text: svgRes.body };
    expect(svg.text).not.toContain('<script>');
    expect(svg.text).toContain('&lt;script&gt;');
  });

  it('TC-SEC-09 CSRF: POST tanpa / salah token ditolak 403', async () => {
    const cat = await owner('categories').first('id');
    const noToken = await tm.raw.post('/api/tools').send({ name: 'X', category_id: cat.id });
    expect(noToken.status).toBe(403);
    const wrong = await tm.raw.post('/api/tools').set('X-CSRF-Token', 'salah').send({ name: 'X', category_id: cat.id });
    expect(wrong.status).toBe(403);
    expect(wrong.body.error.code).toBe('FORBIDDEN');
    const loginNoCsrf = await request(app).post('/api/auth/login').send({ username: 'tm1', password: 'x' });
    expect(loginNoCsrf.status).toBe(403);
  });

  it('TC-SEC-13 Role aplikasi tidak bisa UPDATE/DELETE audit_logs', async () => {
    await admin.get('/api/settings');
    const appDb = knexFactory({ client: 'pg', connection: process.env.TEST_DATABASE_URL });
    try {
      await appDb('audit_logs').insert({ actor_role: 'SYSTEM', action: 'TEST', entity_type: 'x' });
      await expect(appDb('audit_logs').update({ action: 'HACK' })).rejects.toThrow(/permission denied/);
      await expect(appDb('audit_logs').del()).rejects.toThrow(/permission denied/);
    } finally {
      await appDb.destroy();
    }
  });

  it('TC-SEC-15 Data publik tanpa email, telepon, ID internal; peminjam sesuai setting', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm, { full_name: 'Budi Santoso', email: 'budi@corp.local', phone: '0811111111', department: 'QC' });
    const tmRow = await owner('tool_masters').where({ username: 'tm1' }).first();
    expect((await borrow(tm, await qrOf('tool_master', tmRow.id), u, t)).status).toBe(201);
    const r = await request(app).get('/api/public/dashboard');
    const text = JSON.stringify(r.body);
    expect(text).not.toContain('budi@corp.local');
    expect(text).not.toContain('0811111111');
    expect(text).not.toContain(t.id);
    expect(text).not.toContain(u.id);
    expect(text).not.toContain('TMS1.');
    const row = r.body.data.tools.find((x) => x.tool_code === t.tool_code);
    expect(row.borrower).toEqual({ name: 'Budi Santoso' });
    await admin.put('/api/settings/public_borrower_info', { value: 'none' });
    const r2 = await request(app).get('/api/public/dashboard');
    expect(r2.body.data.tools.find((x) => x.tool_code === t.tool_code).borrower).toBeNull();
    await admin.put('/api/settings/public_borrower_info', { value: 'name_department' });
    const r3 = await request(app).get('/api/public/dashboard');
    expect(r3.body.data.tools.find((x) => x.tool_code === t.tool_code).borrower).toEqual({ name: 'Budi Santoso', department: 'QC' });
  });

  it('Format respons error sesuai Bab 3.3', async () => {
    const r = await request(app).get('/api/tools');
    expect(r.body).toEqual({ success: false, error: { code: 'UNAUTHENTICATED', message: expect.any(String) } });
  });
});
