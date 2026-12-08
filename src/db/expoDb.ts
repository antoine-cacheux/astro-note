import type { SQLiteDatabase } from 'expo-sqlite';
import type { Db } from './types';

/** Implémentation de Db sur expo-sqlite (Android / iOS). */
export function createExpoDb(sqlite: SQLiteDatabase): Db {
  return {
    async exec(sql) {
      await sqlite.execAsync(sql);
    },
    async run(sql, params = []) {
      const res = await sqlite.runAsync(sql, params);
      return { changes: res.changes };
    },
    async all<T>(sql: string, params: (string | number | null)[] = []) {
      return sqlite.getAllAsync<T>(sql, params);
    },
    async get<T>(sql: string, params: (string | number | null)[] = []) {
      return sqlite.getFirstAsync<T>(sql, params);
    },
    async transaction(task) {
      await sqlite.withTransactionAsync(task);
    },
  };
}
