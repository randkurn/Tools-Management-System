// Buat akun Admin pertama secara interaktif. Password tidak pernah ditulis di kode.
import readline from 'node:readline';
import { Writable } from 'node:stream';
import knexFactory from 'knex';
import argon2 from 'argon2';
import crypto from 'node:crypto';
import { config } from '../backend/src/config.js';
import { seedBase } from '../db/seeds/base.mjs';

let muted = false;
const out = new Writable({ write(chunk, enc, cb) { if (!muted) process.stdout.write(chunk, enc); cb(); } });
const rl = readline.createInterface({ input: process.stdin, output: out, terminal: true });
const ask = (q) => new Promise((res) => rl.question(q, res));
async function askHidden(q) {
  process.stdout.write(q);
  muted = true;
  const a = await ask('');
  muted = false;
  process.stdout.write('\n');
  return a;
}

const knex = knexFactory({ client: 'pg', connection: config.migrationDatabaseUrl });
try {
  await seedBase(knex);
  const username = (await ask('Username admin: ')).trim();
  const full_name = (await ask('Nama lengkap: ')).trim();
  const email = (await ask('Email: ')).trim().toLowerCase();
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(username)) throw new Error('Username 3–50 karakter (huruf, angka, titik, garis)');
  if (!full_name) throw new Error('Nama wajib diisi');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email tidak valid');
  const pw = await askHidden('Password (min 10 karakter): ');
  const pw2 = await askHidden('Ulangi password: ');
  if (pw.length < 10) throw new Error('Password minimal 10 karakter');
  if (pw !== pw2) throw new Error('Password tidak sama');
  const exists = await knex('tool_masters').whereRaw('lower(username)=lower(?) or lower(email)=lower(?)', [username, email]).first('id');
  if (exists) throw new Error('Username atau email sudah dipakai');
  await knex.transaction(async (trx) => {
    const [s] = await trx('tool_masters')
      .insert({ role_id: 1, username, full_name, email, password_hash: await argon2.hash(pw, { type: argon2.argon2id }) })
      .returning('id');
    await trx('qr_codes').insert({ qr_token: crypto.randomBytes(16).toString('base64url'), qr_type: 'tool_master', tool_master_id: s.id });
    await trx('audit_logs').insert({ actor_role: 'SYSTEM', action: 'ADMIN_CREATED_CLI', entity_type: 'tool_masters', entity_id: s.id, new_value: JSON.stringify({ username, email }) });
  });
  console.log(`Akun Admin "${username}" dibuat. Silakan login.`);
} catch (e) {
  console.error('Gagal:', e.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await knex.destroy();
}
