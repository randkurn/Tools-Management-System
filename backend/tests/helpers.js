import knexFactory from 'knex';
import request from 'supertest';
import argon2 from 'argon2';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { db } from '../src/db/knex.js';
import { seedBase } from '../../db/seeds/base.mjs';
import { clock } from '../src/lib/clock.js';
import { sentTestMails, setTestTransport } from '../src/services/emailService.js';

export const app = createApp();
export const owner = knexFactory({ client: 'pg', connection: process.env.TEST_MIGRATION_DATABASE_URL, pool: { min: 0, max: 3 } });
export const PASSWORD = 'Password-Uji-123';

// PNG 1x1 yang sah
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
export const PHOTO = `data:image/png;base64,${PNG.toString('base64')}`;

const TABLES = ['photos', 'audit_logs', 'replacement_requests', 'lost_reports', 'notifications', 'transactions', 'qr_codes', 'tools', 'users',
  'tool_masters', 'categories', 'roles', 'system_settings', 'session'];

export async function resetDb() {
  clock.reset();
  sentTestMails.length = 0;
  setTestTransport(null);
  await owner.raw(`TRUNCATE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`);
  await owner.raw('ALTER SEQUENCE tool_code_seq RESTART 1; ALTER SEQUENCE user_code_seq RESTART 1; ALTER SEQUENCE txn_code_seq RESTART 1;');
  await seedBase(owner);
}

let hashCache;
export async function makeStaff(username, role = 'TOOL_MASTER', extra = {}) {
  hashCache ||= await argon2.hash(PASSWORD, { type: argon2.argon2id });
  const [s] = await owner('tool_masters')
    .insert({ username, full_name: `${username} Test`, email: `${username}@test.local`, role_id: role === 'ADMIN' ? 1 : 2, password_hash: hashCache, ...extra })
    .returning('*');
  const [qr] = await owner('qr_codes').insert({ qr_token: crypto.randomBytes(16).toString('base64url'), qr_type: 'tool_master', tool_master_id: s.id }).returning('*');
  return { ...s, qr: `TMS1.${qr.qr_token}` };
}

// Agent supertest dengan cookie sesi + header CSRF otomatis
export async function agentFor(username, password = PASSWORD) {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
  const res = await agent.post('/api/auth/login').set('X-CSRF-Token', csrf).send({ username, password });
  if (res.status !== 200) throw new Error(`login ${username} gagal: ${res.status} ${JSON.stringify(res.body)}`);
  return wrap(agent, res.body.data.csrfToken);
}

export async function guest() {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.data.csrfToken;
  return wrap(agent, csrf);
}

function wrap(agent, csrf) {
  return {
    raw: agent,
    csrf,
    get: (u) => agent.get(u),
    post: (u, b) => agent.post(u).set('X-CSRF-Token', csrf).send(b ?? {}),
    put: (u, b) => agent.put(u).set('X-CSRF-Token', csrf).send(b ?? {}),
    patch: (u, b) => agent.patch(u).set('X-CSRF-Token', csrf).send(b ?? {}),
    del: (u) => agent.delete(u).set('X-CSRF-Token', csrf),
  };
}

export async function qrOf(type, id) {
  const col = { tool: 'tool_id', user: 'user_id', tool_master: 'tool_master_id' }[type];
  const q = await owner('qr_codes').where({ [col]: id, is_active: true }).first();
  return `TMS1.${q.qr_token}`;
}

export async function makeTool(tm, data = {}) {
  const cat = await owner('categories').first('id');
  const res = await tm.post('/api/tools', { name: 'Multimeter Uji', category_id: cat.id, brand: 'Fluke', photo: PHOTO, ...data });
  if (res.status !== 201) throw new Error(`makeTool ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body.data, qr: await qrOf('tool', res.body.data.id) };
}

let userSeq = 0;
export async function makeUser(tm, data = {}) {
  userSeq += 1;
  const res = await tm.post('/api/users', { full_name: `Peminjam ${userSeq}`, email: `peminjam${userSeq}-${Date.now()}@test.local`, department: 'Maintenance', ...data });
  if (res.status !== 201) throw new Error(`makeUser ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body.data, qr: await qrOf('user', res.body.data.id) };
}

// Pinjam penuh: validate + confirm
export async function borrow(tm, tmQr, user, tool, extra = {}) {
  const v = await tm.post('/api/borrow/validate', { tm_qr: tmQr, user_qr: user.qr, tool_qr: tool.qr });
  if (v.status !== 200) return v;
  return tm.post('/api/borrow', { transaction_id: v.body.data.transaction_id, photo: PHOTO, ...extra });
}

export { db, clock };
