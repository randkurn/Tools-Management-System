import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, resetDb, makeStaff, agentFor, guest, owner, clock, PASSWORD } from './helpers.js';

describe('Authentication', () => {
  beforeEach(async () => {
    await resetDb();
    await makeStaff('admin1', 'ADMIN');
    await makeStaff('tm1');
  });

  it('TC-AUT-01 Admin berhasil login, audit LOGIN', async () => {
    const a = await agentFor('admin1');
    const me = await a.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.role).toBe('ADMIN');
    const log = await owner('audit_logs').where({ action: 'LOGIN' }).first();
    expect(log).toBeTruthy();
    expect((await a.get('/api/settings')).status).toBe(200);
  });

  it('TC-AUT-02 Tool Master login; Settings/Staff ditolak', async () => {
    const t = await agentFor('tm1');
    expect((await t.get('/api/auth/me')).body.data.role).toBe('TOOL_MASTER');
    expect((await t.get('/api/settings')).status).toBe(403);
    expect((await t.get('/api/staff')).status).toBe(403);
  });

  it('TC-AUT-03 Password salah: 401 generik, failed_attempts +1, audit', async () => {
    const g = await guest();
    const r = await g.post('/api/auth/login', { username: 'tm1', password: 'salah-sekali' });
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('Username atau password salah');
    const s = await owner('tool_masters').where({ username: 'tm1' }).first();
    expect(s.failed_attempts).toBe(1);
    expect(await owner('audit_logs').where({ action: 'LOGIN_FAILED' }).first()).toBeTruthy();
    const unknown = await g.post('/api/auth/login', { username: 'tidakada', password: 'x' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(r.body.error.message);
  });

  it('TC-AUT-04 / TC-SEC-10 Lockout setelah 5 kali gagal (423, 15 menit)', async () => {
    const g = await guest();
    const codes = [];
    for (let i = 0; i < 6; i += 1) codes.push((await g.post('/api/auth/login', { username: 'tm1', password: 'salah' })).status);
    expect(codes.slice(0, 4)).toEqual([401, 401, 401, 401]);
    expect(codes[4]).toBe(423);
    expect(codes[5]).toBe(423);
    // password benar pun ditolak selama terkunci
    expect((await g.post('/api/auth/login', { username: 'tm1', password: PASSWORD })).status).toBe(423);
    const s = await owner('tool_masters').where({ username: 'tm1' }).first();
    const lockMin = (new Date(s.locked_until) - Date.now()) / 60000;
    expect(lockMin).toBeGreaterThan(14);
    expect(lockMin).toBeLessThanOrEqual(15);
    clock.advance(16 * 60_000);
    expect((await g.post('/api/auth/login', { username: 'tm1', password: PASSWORD })).status).toBe(200);
  });

  it('TC-AUT-05 Guest mengakses Home publik', async () => {
    const r = await request(app).get('/api/public/dashboard');
    expect(r.status).toBe(200);
    expect(r.body.data.summary).toHaveProperty('total');
  });

  it('TC-AUT-06 Guest mengakses API internal: 401', async () => {
    for (const u of ['/api/tools', '/api/users', '/api/history']) {
      expect((await request(app).get(u)).status).toBe(401);
    }
  });

  it('TC-AUT-07 Logout mencabut sesi; cookie lama 401', async () => {
    const t = await agentFor('tm1');
    const cookie = (await t.get('/api/auth/me')).request.cookies;
    expect((await t.post('/api/auth/logout')).status).toBe(204);
    expect((await t.get('/api/auth/me')).status).toBe(401);
    expect(cookie).toBeDefined();
  });

  it('TC-AUT-07b Cookie lama dipakai ulang setelah logout tetap 401', async () => {
    const agent = request.agent(app);
    const csrf = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
    const login = await agent.post('/api/auth/login').set('X-CSRF-Token', csrf).send({ username: 'tm1', password: PASSWORD });
    const setCookie = login.headers['set-cookie'][0].split(';')[0];
    await agent.post('/api/auth/logout').set('X-CSRF-Token', login.body.data.csrfToken);
    const r = await request(app).get('/api/auth/me').set('Cookie', setCookie);
    expect(r.status).toBe(401);
  });

  it('TC-AUT-08 Idle timeout: sesi habis setelah melewati batas', async () => {
    const t = await agentFor('tm1');
    clock.advance(29 * 60_000);
    expect((await t.get('/api/auth/me')).status).toBe(200);
    clock.advance(31 * 60_000);
    expect((await t.get('/api/auth/me')).status).toBe(401);
  });

  it('TC-SEC-11 Cookie sesi HttpOnly dan SameSite=Lax', async () => {
    const r = await request(app).get('/api/auth/csrf');
    const c = r.headers['set-cookie'][0];
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/SameSite=Lax/);
  });

  it('Akun nonaktif tidak bisa login dan sesinya dicabut', async () => {
    const adm = await agentFor('admin1');
    const t = await agentFor('tm1');
    const tm = await owner('tool_masters').where({ username: 'tm1' }).first();
    expect((await adm.patch(`/api/staff/${tm.id}/active`, { is_active: false })).status).toBe(200);
    expect((await t.get('/api/auth/me')).status).toBe(401);
    const g = await guest();
    expect((await g.post('/api/auth/login', { username: 'tm1', password: PASSWORD })).status).toBe(401);
  });
});
