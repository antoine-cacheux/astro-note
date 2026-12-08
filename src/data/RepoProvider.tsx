import { randomUUID } from 'expo-crypto';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createExpoDb } from '../db/expoDb';
import { migrate } from '../db/migrations';
import type { Db, Deps } from '../db/types';
import { createRepos, type Repos } from '../repositories';
import { deleteOrphanImages } from '../services/imageStorage';

const DB_NAME = 'notes.db';
const deps: Deps = { newId: randomUUID, now: Date.now };

const DataContext = createContext<{ db: Db; repos: Repos } | null>(null);

async function initDatabase(sqlite: SQLiteDatabase) {
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');
  const db = createExpoDb(sqlite);
  await migrate(db);

  // Ménage au démarrage : notes restées vides (app fermée sur une note vierge)
  // et fichiers images orphelins.
  const repos = createRepos(db, deps);
  await repos.notes.deleteEmpty();
  deleteOrphanImages(await repos.images.allPaths());
}

function DataBridge({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const value = useMemo(() => {
    const db = createExpoDb(sqlite);
    return { db, repos: createRepos(db, deps) };
  }, [sqlite]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function RepoProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase}>
      <DataBridge>{children}</DataBridge>
    </SQLiteProvider>
  );
}

function useData() {
  const data = useContext(DataContext);
  if (!data) throw new Error('À utiliser dans <RepoProvider>');
  return data;
}

export function useRepos(): Repos {
  return useData().repos;
}

/** Accès direct à la base (sauvegarde / restauration). */
export function useDb(): Db {
  return useData().db;
}

export { deps };
