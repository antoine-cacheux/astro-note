import { randomUUID } from 'expo-crypto';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createExpoDb } from '../db/expoDb';
import { migrate } from '../db/migrations';
import type { Deps } from '../db/types';
import { createRepos, type Repos } from '../repositories';
import { deleteOrphanImages } from '../services/imageStorage';

const DB_NAME = 'notes.db';
const deps: Deps = { newId: randomUUID, now: Date.now };

const ReposContext = createContext<Repos | null>(null);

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

function ReposBridge({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const repos = useMemo(() => createRepos(createExpoDb(sqlite), deps), [sqlite]);
  return <ReposContext.Provider value={repos}>{children}</ReposContext.Provider>;
}

export function RepoProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDatabase}>
      <ReposBridge>{children}</ReposBridge>
    </SQLiteProvider>
  );
}

export function useRepos(): Repos {
  const repos = useContext(ReposContext);
  if (!repos) throw new Error('useRepos doit être utilisé dans <RepoProvider>');
  return repos;
}

export { deps };
