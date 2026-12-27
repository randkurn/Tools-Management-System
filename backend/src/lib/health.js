import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db/knex.js';
import { ROOT_DIR } from '../config.js';

const read = (f) => {
  try {
    return fs.readFileSync(path.join(ROOT_DIR, f), 'utf8').trim();
  } catch {
    return '';
  }
};
// RELEASE ditulis oleh scripts/windows/make-release.ps1; di komputer dev pakai versi package.json
const version = read('RELEASE') || JSON.parse(read('package.json') || '{}').version || 'unknown';
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export async function health(req, res) {
  let schema = null;
  let up;
  try {
    const row = await db('knex_migrations').orderBy('id', 'desc').first('name').timeout(3000);
    schema = row?.name ?? null;
    up = Boolean(schema);
  } catch {
    up = false;
  }
  const body = { status: up ? 'ok' : 'error', database: up ? 'up' : 'down' };
  // Versi dan uptime hanya untuk pemeriksaan dari server sendiri
  if (LOOPBACK.has(req.ip)) Object.assign(body, { version, schema, uptimeSeconds: Math.round(process.uptime()) });
  res.set('Cache-Control', 'no-store').status(up ? 200 : 503).json(body);
}
