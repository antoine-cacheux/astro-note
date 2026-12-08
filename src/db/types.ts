/**
 * Interface minimale d'accès à SQLite.
 * L'app l'implémente avec expo-sqlite (src/db/expoDb.ts),
 * les tests avec node:sqlite (tests/helpers/nodeDb.ts).
 * Toute la logique métier ne dépend que de cette interface.
 */
export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  transaction(task: () => Promise<void>): Promise<void>;
}

/** Dépendances injectées (pour des tests déterministes). */
export interface Deps {
  newId: () => string;
  now: () => number;
}
