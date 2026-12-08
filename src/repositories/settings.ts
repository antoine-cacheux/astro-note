import type { Db } from '../db/types';

/** Petits réglages clé / valeur (ex. date de la dernière sauvegarde). */
export function createSettingsRepo(db: Db) {
  async function get(key: string): Promise<string | null> {
    const row = await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return row?.value ?? null;
  }

  async function set(key: string, value: string): Promise<void> {
    await db.run(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value],
    );
  }

  async function remove(key: string): Promise<void> {
    await db.run('DELETE FROM settings WHERE key = ?', [key]);
  }

  return { get, set, remove };
}

export const SETTING_LAST_BACKUP = 'lastBackupAt';

export type SettingsRepo = ReturnType<typeof createSettingsRepo>;
