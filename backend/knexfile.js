import path from 'node:path';
import { config, ROOT_DIR } from './src/config.js';

export default {
  client: 'pg',
  connection: config.migrationDatabaseUrl,
  migrations: {
    directory: path.join(ROOT_DIR, 'db', 'migrations'),
    tableName: 'knex_migrations',
    loadExtensions: ['.cjs', '.js', '.mjs'],
  },
};
