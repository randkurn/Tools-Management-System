import knexFactory from 'knex';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(root, '.env'), quiet: true });

// Rollback total lalu migrasi ulang database test (membuktikan migrate/rollback bersih)
export async function setup() {
  // Test menghapus seluruh tabel. Tolak database yang namanya tidak mengandung "test".
  for (const key of ['TEST_DATABASE_URL', 'TEST_MIGRATION_DATABASE_URL']) {
    const value = process.env[key] || (key === 'TEST_MIGRATION_DATABASE_URL' ? process.env.TEST_DATABASE_URL : '');
    const name = value ? decodeURIComponent(new URL(value).pathname.slice(1)) : '';
    if (!/test/i.test(name)) throw new Error(`${key} harus menunjuk database test (nama mengandung "test"), bukan "${name}"`);
  }
  const knex = knexFactory({
    client: 'pg',
    connection: process.env.TEST_MIGRATION_DATABASE_URL,
    migrations: { directory: path.join(root, 'db', 'migrations'), loadExtensions: ['.mjs'] },
  });
  await knex.migrate.rollback(undefined, true);
  await knex.migrate.latest();
  await knex.destroy();
}
