// npm run seed       -> roles, categories, system_settings default
// npm run seed:demo  -> seed dasar + data demo (3 staf, 10 user, 30 tool, transaksi)
import knexFactory from 'knex';
import { config } from '../backend/src/config.js';
import { seedBase } from '../db/seeds/base.mjs';
import { seedDemo } from '../db/seeds/demo.mjs';

const mode = process.argv[2] || 'base';
if (mode === 'demo' && config.isProd) {
  console.error('Seed demo ditolak: NODE_ENV=production.');
  process.exit(1);
}
const knex = knexFactory({ client: 'pg', connection: config.migrationDatabaseUrl });
try {
  await seedBase(knex);
  console.log('Seed dasar selesai (roles, categories, settings).');
  if (mode === 'demo') await seedDemo(knex);
} catch (e) {
  console.error('Seed gagal:', e.message);
  process.exitCode = 1;
} finally {
  await knex.destroy();
}
