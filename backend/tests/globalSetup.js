import knexFactory from 'knex';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(root, '.env'), quiet: true });

// Rollback total lalu migrasi ulang database test (membuktikan migrate/rollback bersih)
export async function setup() {
  const knex = knexFactory({
    client: 'pg',
    connection: process.env.TEST_MIGRATION_DATABASE_URL,
    migrations: { directory: path.join(root, 'db', 'migrations'), loadExtensions: ['.mjs'] },
  });
  await knex.migrate.rollback(undefined, true);
  await knex.migrate.latest();
  await knex.destroy();
}
