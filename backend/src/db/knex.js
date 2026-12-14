import knexFactory from 'knex';
import pg from 'pg';
import { config } from '../config.js';

// BIGINT (BIGSERIAL, COUNT) dikembalikan sebagai number
pg.types.setTypeParser(20, (v) => Number.parseInt(v, 10));

export const db = knexFactory({
  client: 'pg',
  connection: config.databaseUrl,
  pool: { min: 0, max: 15 },
});

export const ACTIVE_TXN_STATUSES = ['pending', 'borrowed', 'overdue', 'lost_open'];
