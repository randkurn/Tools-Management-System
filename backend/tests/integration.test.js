import { describe, it, expect, beforeEach } from 'vitest';
import http from 'node:http';
import request from 'supertest';
import { app, resetDb, makeStaff, agentFor, owner, makeTool, makeUser, borrow, PHOTO } from './helpers.js';

describe('Integrasi', () => {
  let tm;
  let tmRow;
  beforeEach(async () => {
    await resetDb();
    tmRow = await makeStaff('tm1');
    tm = await agentFor('tm1');
  });

  it('INT-01 Tambah tool+user, unduh QR, pinjam, kembalikan: Home, History, audit konsisten', async () => {
    const t = await makeTool(tm, { name: 'Torque Wrench' });
    const u = await makeUser(tm, { full_name: 'Rina Kartika' });
    expect((await tm.get(`/api/tools/${t.id}/qr?download=1`)).status).toBe(200);
    expect((await tm.get(`/api/users/${u.id}/qr?format=svg`)).status).toBe(200);
    const b = await borrow(tm, tmRow.qr, u, t);
    expect(b.status).toBe(201);
    let home = await request(app).get('/api/public/dashboard');
    expect(home.body.data.tools.find((x) => x.tool_code === t.tool_code).status).toBe('borrowed');
    expect(home.body.data.summary.borrowed).toBe(1);
    const v = await tm.post('/api/return/validate', { tm_qr: tmRow.qr, tool_qr: t.qr });
    await tm.post('/api/return', { transaction_id: v.body.data.transaction.id, condition: 'good', photo: PHOTO });
    home = await request(app).get('/api/public/dashboard');
    expect(home.body.data.tools.find((x) => x.tool_code === t.tool_code).status).toBe('available');
    const h = await tm.get(`/api/history/${b.body.data.transaction.id}`);
    expect(h.body.data.status).toBe('returned');
    expect(h.body.data.borrowed_at).toBeTruthy();
    expect(h.body.data.returned_at).toBeTruthy();
    const actions = (await owner('audit_logs').select('action')).map((a) => a.action);
    for (const a of ['TOOL_CREATED', 'USER_CREATED', 'BORROW_PENDING', 'BORROW_CREATED', 'RETURN_COMPLETED']) expect(actions).toContain(a);
    expect((await tm.get(`/api/users/${u.id}/borrowing-limit`)).body.data.used).toBe(0);
  });

  it('INT-08 / FR-34 SSE /api/public/stream mengirim tool.updated saat transaksi terjadi', async () => {
    const t = await makeTool(tm);
    const u = await makeUser(tm);
    const server = app.listen(0);
    const { port } = server.address();
    const events = [];
    const req = http.get(`http://127.0.0.1:${port}/api/public/stream`, (res) => {
      expect(res.headers['content-type']).toMatch(/text\/event-stream/);
      res.setEncoding('utf8');
      res.on('data', (chunk) => events.push(chunk));
    });
    await new Promise((r) => setTimeout(r, 200));
    await borrow(tm, tmRow.qr, u, t);
    await new Promise((r) => setTimeout(r, 300));
    req.destroy();
    server.close();
    const text = events.join('');
    expect(text).toContain('event: tool.updated');
    expect(text).toContain(t.tool_code);
    expect(text).toContain('event: summary.updated');
    expect(text).not.toContain(u.full_name);
  });
});
