import { imagesToHtml, plainTextToHtml } from '../domain/richText';
import type { Db } from './types';

/** Une migration est un script SQL, ou une fonction pour les conversions de données. */
export type Migration = string | ((db: Db) => Promise<void>);

/**
 * Chaque entrée est une migration ; son index + 1 est la version du schéma
 * (stockée dans PRAGMA user_version). Ne jamais modifier une migration publiée :
 * en ajouter une nouvelle à la fin.
 */
export const MIGRATIONS: Migration[] = [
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

  // v2 : texte riche. `body` devient du HTML ; `body_text` garde le texte brut
  // (recherche, extraits). Table `settings` (date de dernière sauvegarde…).
  async (db) => {
    await db.exec(`
      ALTER TABLE notes ADD COLUMN body_text TEXT NOT NULL DEFAULT '';
      CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    const rows = await db.all<{ id: string; body: string }>('SELECT id, body FROM notes');
    for (const row of rows) {
      await db.run('UPDATE notes SET body = ?, body_text = ? WHERE id = ?', [
        plainTextToHtml(row.body),
        row.body.trim(),
        row.id,
      ]);
    }
  },

  // v3 : images dans le texte (les images existantes passent en tête de la
  // note, dans leur ordre) et fond de note (couleur et/ou photo).
  async (db) => {
    await db.exec(`
      ALTER TABLE notes ADD COLUMN bg_color TEXT;
      ALTER TABLE notes ADD COLUMN bg_image TEXT;
    `);
    const images = await db.all<{ note_id: string; file_path: string }>(
      'SELECT note_id, file_path FROM note_images ORDER BY note_id, position',
    );
    const byNote = new Map<string, string[]>();
    for (const image of images) {
      byNote.set(image.note_id, [...(byNote.get(image.note_id) ?? []), image.file_path]);
    }
    for (const [noteId, paths] of byNote) {
      const note = await db.get<{ body: string }>('SELECT body FROM notes WHERE id = ?', [noteId]);
      if (!note) continue;
      await db.run('UPDATE notes SET body = ? WHERE id = ?', [imagesToHtml(paths) + note.body, noteId]);
    }
  },

  // v4 : Coffre. Chaque note du Coffre est une seule valeur chiffrée (titre,
  // texte, étiquettes, fond, dates) : rien n'y est lisible sans la clé.
  `
  CREATE TABLE vault_notes (
    id   TEXT PRIMARY KEY NOT NULL,
    data TEXT NOT NULL
  );
  `,

  // v5 : corbeille. Une note supprimée garde tout (texte, images, étiquettes)
  // avec sa date de suppression ; elle est effacée pour de bon après 30 jours.
  // Pour le Coffre, la date reste en clair (le ménage se fait Coffre fermé).
  `
  ALTER TABLE notes ADD COLUMN deleted_at INTEGER;
  CREATE INDEX idx_notes_deleted ON notes(deleted_at);
  ALTER TABLE vault_notes ADD COLUMN deleted_at INTEGER;
  `,

  // v6 : notes épinglées (affichées en tête de liste). Simple ajout de colonne.
  `
  ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Applique les migrations manquantes (jusqu'à `target`, la dernière par défaut). */
export async function migrate(db: Db, target: number = SCHEMA_VERSION): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON;');
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let v = current; v < target; v++) {
    await db.transaction(async () => {
      const migration = MIGRATIONS[v];
      if (typeof migration === 'string') await db.exec(migration);
      else await migration(db);
      await db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
