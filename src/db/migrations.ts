import type { Db } from './types';

/**
 * Chaque entrée est une migration ; son index + 1 est la version du schéma
 * (stockée dans PRAGMA user_version). Ne jamais modifier une migration publiée :
 * en ajouter une nouvelle à la fin.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE folders (
    id         TEXT PRIMARY KEY NOT NULL,
    name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE notes (
    id          TEXT PRIMARY KEY NOT NULL,
    title       TEXT NOT NULL DEFAULT '',
    body        TEXT NOT NULL DEFAULT '',
    search_text TEXT NOT NULL DEFAULT '',
    folder_id   TEXT REFERENCES folders(id) ON DELETE SET NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  CREATE INDEX idx_notes_folder ON notes(folder_id);
  CREATE INDEX idx_notes_updated ON notes(updated_at);

  CREATE TABLE tags (
    id   TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE
  );

  CREATE TABLE note_tags (
    note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    tag_id  TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (note_id, tag_id)
  );
  CREATE INDEX idx_note_tags_tag ON note_tags(tag_id);

  CREATE TABLE note_images (
    id         TEXT PRIMARY KEY NOT NULL,
    note_id    TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    file_path  TEXT NOT NULL,
    width      INTEGER,
    height     INTEGER,
    position   INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_note_images_note ON note_images(note_id);
  `,
];

export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON;');
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[v]);
      await db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
