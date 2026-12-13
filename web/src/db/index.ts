import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type DB = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB['transaction']>[0]>[0] | DB;

const g = globalThis as unknown as { __pool?: Pool };

function pool() {
  if (!g.__pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    g.__pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL || 5), idleTimeoutMillis: 10_000 });
    // a sleeping free-tier database may drop idle connections; the pool replaces them
    g.__pool.on('error', () => {});
  }
  return g.__pool;
}
let made: DB | undefined;
export const db: DB = new Proxy({} as DB, {
  get(_, key) {
    made ??= drizzle(pool(), { schema });
    const v = (made as any)[key];
    return typeof v === 'function' ? v.bind(made) : v;
  }
});
export const closeDb = async () => { await g.__pool?.end(); g.__pool = undefined; made = undefined; };
export * from './schema';
