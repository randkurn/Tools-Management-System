import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/knex.js';
import { health } from '../src/lib/health.js';
import { errorHandler, isDbDown } from '../src/middleware/errorHandler.js';

const app = createApp();
const fakeRes = () => {
  const res = { statusCode: 200 };
  res.set = () => res;
  res.status = (c) => ((res.statusCode = c), res);
  res.json = (b) => ((res.body = b), res);
  return res;
};

describe('Health dan database mati', () => {
  afterEach(() => vi.restoreAllMocks());

  it('GET /api/health menjawab 200 dengan versi skema dari localhost', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(res.body.schema).toMatch(/\.mjs$/);
  });

  it('klien LAN tidak mendapat versi', async () => {
    const res = fakeRes();
    await health({ ip: '192.168.1.20' }, res);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('gagal query database menghasilkan 503', async () => {
    vi.spyOn(db.client, 'acquireConnection').mockRejectedValue(Object.assign(new Error('x'), { code: 'ECONNREFUSED' }));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.database).toBe('down');
  });

  it('error koneksi dipetakan ke DB_UNAVAILABLE', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = fakeRes();
    errorHandler(Object.assign(new Error('x'), { code: '57P01' }), {}, res);
    expect(res.statusCode).toBe(503);
    expect(res.body.error.code).toBe('DB_UNAVAILABLE');
    expect(isDbDown(Object.assign(new Error('x'), { code: '23505' }))).toBe(false);
  });
});
