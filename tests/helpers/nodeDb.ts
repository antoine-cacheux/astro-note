import { DatabaseSync } from 'node:sqlite';
import type { Db, Deps, SqlValue } from '../../src/db/types';
import { migrate } from '../../src/db/migrations';
import { createRepos } from '../../src/repositories';

/** Implémentation de Db sur node:sqlite (intégré à Node), base en mémoire. */
export function createNodeDb(): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  const plain = <T>(row: unknown): T => ({ ...(row as object) }) as T;

  return {
    raw,
    async exec(sql) {
      raw.exec(sql);
    },
    async run(sql, params: SqlValue[] = []) {
      const res = raw.prepare(sql).run(...params);
      return { changes: Number(res.changes) };
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return raw.prepare(sql).all(...params).map((r: unknown) => plain<T>(r));
    },
    async get<T>(sql: string, params: SqlValue[] = []) {
      const row = raw.prepare(sql).get(...params);
      return row === undefined ? null : plain<T>(row);
    },
    async transaction(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

/** Identifiants séquentiels et horloge contrôlable, pour des tests déterministes. */
export function createTestDeps(prefix = 'id'): Deps & { advance: (ms?: number) => void } {
  let id = 0;
  let time = 1_700_000_000_000;
  return {
    newId: () => `${prefix}-${++id}`,
    now: () => time,
    advance: (ms = 1000) => {
      time += ms;
    },
  };
}

/** `prefix` : à varier pour simuler deux téléphones aux identifiants distincts. */
export async function setup(prefix = 'id') {
  const db = createNodeDb();
  await migrate(db);
  const deps = createTestDeps(prefix);
  return { db, deps, repos: createRepos(db, deps) };
}
