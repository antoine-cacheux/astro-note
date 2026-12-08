import type { Db, Deps } from '../db/types';
import { htmlToPlainText } from '../domain/richText';
import { normalizeForSearch } from '../domain/text';
import {
  packArchive,
  unpackArchive,
  type BackupData,
  type BackupFolder,
  type BackupImage,
  type BackupNote,
  type BackupTag,
  BackupError,
} from './archive';

/** Accès aux fichiers images (chemins relatifs « images/… »). */
export interface ImageFiles {
  read(path: string): Promise<Uint8Array | null>;
  write(path: string, bytes: Uint8Array): Promise<void>;
}

export type ImportMode = 'replace' | 'merge';

export interface ImportSummary {
  mode: ImportMode;
  notesAdded: number;
  notesSkipped: number;
  foldersAdded: number;
  tagsAdded: number;
  imagesAdded: number;
}

/** Exporte toute la base et les images dans une archive (non chiffrée). */
export async function exportArchive(
  db: Db,
  files: ImageFiles,
  now: number,
): Promise<{ archive: Uint8Array; missingImages: number; noteCount: number }> {
  const folders = await db.all<BackupFolder>('SELECT id, name, created_at FROM folders');
  const tags = await db.all<BackupTag>('SELECT id, name FROM tags');
  const notes = await db.all<BackupNote>(
    'SELECT id, title, body, folder_id, created_at, updated_at FROM notes',
  );
  const noteTags = await db.all<{ note_id: string; tag_id: string }>(
    'SELECT note_id, tag_id FROM note_tags',
  );
  const allImages = await db.all<BackupImage>(
    'SELECT id, note_id, file_path, width, height, position, created_at FROM note_images',
  );

  const imageFiles = new Map<string, Uint8Array>();
  const images: BackupImage[] = [];
  let missingImages = 0;
  for (const image of allImages) {
    const bytes = await files.read(image.file_path);
    if (!bytes) {
      missingImages++;
      continue;
    }
    imageFiles.set(image.file_path, bytes);
    images.push(image);
  }

  const data: BackupData = { folders, tags, notes, noteTags, images };
  return { archive: packArchive(data, imageFiles, now), missingImages, noteCount: notes.length };
}

function extensionOf(path: string): string {
  const match = /\.([a-z0-9]{2,5})$/i.exec(path);
  return match ? match[1].toLowerCase() : 'jpg';
}

async function insertNote(db: Db, note: BackupNote, folderId: string | null): Promise<void> {
  const bodyText = htmlToPlainText(note.body ?? '');
  await db.run(
    `INSERT INTO notes (id, title, body, body_text, search_text, folder_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      note.id,
      note.title ?? '',
      note.body ?? '',
      bodyText,
      normalizeForSearch(`${note.title ?? ''}\n${bodyText}`),
      folderId,
      note.created_at ?? Date.now(),
      note.updated_at ?? Date.now(),
    ],
  );
}

async function insertImage(db: Db, image: BackupImage, overrides: Partial<BackupImage> = {}) {
  const i = { ...image, ...overrides };
  await db.run(
    `INSERT INTO note_images (id, note_id, file_path, width, height, position, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [i.id, i.note_id, i.file_path, i.width ?? null, i.height ?? null, i.position ?? 0, i.created_at ?? 0],
  );
}

/**
 * Importe une archive.
 * - replace : efface les données actuelles et restaure la sauvegarde à l'identique.
 * - merge   : ajoute les notes absentes (même identifiant = déjà présente, ignorée) ;
 *             dossiers et étiquettes rapprochés par identifiant puis par nom.
 * Les fichiers images devenus orphelins (mode replace) sont à nettoyer par l'appelant.
 */
export async function importArchive(
  db: Db,
  files: ImageFiles,
  archive: Uint8Array,
  mode: ImportMode,
  deps: Deps,
): Promise<ImportSummary> {
  const { data, files: archiveFiles } = unpackArchive(archive);
  const summary: ImportSummary = {
    mode,
    notesAdded: 0,
    notesSkipped: 0,
    foldersAdded: 0,
    tagsAdded: 0,
    imagesAdded: 0,
  };
  // Seules les images dont le fichier est présent dans l'archive sont importées.
  const images = data.images.filter((i) => archiveFiles.has(i.file_path));

  if (mode === 'replace') {
    // Garde-fou : une sauvegarde sans note n'efface jamais des notes existantes.
    if (data.notes.length === 0) {
      const existing = await db.get<{ n: number }>('SELECT count(*) AS n FROM notes');
      if ((existing?.n ?? 0) > 0) {
        throw new BackupError(
          'empty-backup',
          'Cette sauvegarde ne contient aucune note : la restaurer effacerait toutes vos notes actuelles.',
        );
      }
    }
    // Fichiers d'abord : si l'écriture échoue, la base n'a pas encore été touchée.
    for (const image of images) {
      await files.write(image.file_path, archiveFiles.get(image.file_path)!);
    }
    await db.transaction(async () => {
      await db.exec(
        'DELETE FROM note_tags; DELETE FROM note_images; DELETE FROM notes; DELETE FROM tags; DELETE FROM folders;',
      );
      for (const f of data.folders) {
        await db.run('INSERT INTO folders (id, name, created_at) VALUES (?, ?, ?)', [
          f.id,
          f.name,
          f.created_at ?? 0,
        ]);
      }
      for (const t of data.tags) {
        await db.run('INSERT INTO tags (id, name) VALUES (?, ?)', [t.id, t.name]);
      }
      const folderIds = new Set(data.folders.map((f) => f.id));
      for (const n of data.notes) {
        await insertNote(db, n, n.folder_id && folderIds.has(n.folder_id) ? n.folder_id : null);
      }
      const noteIds = new Set(data.notes.map((n) => n.id));
      const tagIds = new Set(data.tags.map((t) => t.id));
      for (const nt of data.noteTags) {
        if (noteIds.has(nt.note_id) && tagIds.has(nt.tag_id)) {
          await db.run('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)', [
            nt.note_id,
            nt.tag_id,
          ]);
        }
      }
      for (const image of images) {
        if (noteIds.has(image.note_id)) await insertImage(db, image);
      }
    });
    summary.notesAdded = data.notes.length;
    summary.foldersAdded = data.folders.length;
    summary.tagsAdded = data.tags.length;
    summary.imagesAdded = images.filter((i) => data.notes.some((n) => n.id === i.note_id)).length;
    return summary;
  }

  // --- Fusion ---------------------------------------------------------------
  const existingNoteIds = new Set(
    (await db.all<{ id: string }>('SELECT id FROM notes')).map((r) => r.id),
  );
  const newNotes = data.notes.filter((n) => !existingNoteIds.has(n.id));
  const newNoteIds = new Set(newNotes.map((n) => n.id));
  summary.notesSkipped = data.notes.length - newNotes.length;

  // Images des nouvelles notes : nouveaux noms de fichiers, écrits avant la transaction.
  const plannedImages: { image: BackupImage; id: string; path: string }[] = [];
  for (const image of images) {
    if (!newNoteIds.has(image.note_id)) continue;
    const id = deps.newId();
    const path = `images/${id}.${extensionOf(image.file_path)}`;
    await files.write(path, archiveFiles.get(image.file_path)!);
    plannedImages.push({ image, id, path });
  }

  await db.transaction(async () => {
    async function resolve(table: 'folders' | 'tags', item: { id: string; name: string }) {
      const byId = await db.get<{ id: string }>(`SELECT id FROM ${table} WHERE id = ?`, [item.id]);
      if (byId) return byId.id;
      const byName = await db.get<{ id: string }>(
        `SELECT id FROM ${table} WHERE name = ? COLLATE NOCASE`,
        [item.name],
      );
      if (byName) return byName.id;
      return null;
    }

    const folderMap = new Map<string, string>();
    for (const f of data.folders) {
      const existing = await resolve('folders', f);
      if (existing) {
        folderMap.set(f.id, existing);
      } else {
        await db.run('INSERT INTO folders (id, name, created_at) VALUES (?, ?, ?)', [
          f.id,
          f.name,
          f.created_at ?? deps.now(),
        ]);
        folderMap.set(f.id, f.id);
        summary.foldersAdded++;
      }
    }

    const tagMap = new Map<string, string>();
    for (const t of data.tags) {
      const existing = await resolve('tags', t);
      if (existing) {
        tagMap.set(t.id, existing);
      } else {
        await db.run('INSERT INTO tags (id, name) VALUES (?, ?)', [t.id, t.name]);
        tagMap.set(t.id, t.id);
        summary.tagsAdded++;
      }
    }

    for (const n of newNotes) {
      await insertNote(db, n, n.folder_id ? (folderMap.get(n.folder_id) ?? null) : null);
      summary.notesAdded++;
    }
    for (const nt of data.noteTags) {
      const tagId = tagMap.get(nt.tag_id);
      if (newNoteIds.has(nt.note_id) && tagId) {
        await db.run('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)', [
          nt.note_id,
          tagId,
        ]);
      }
    }
    for (const { image, id, path } of plannedImages) {
      await insertImage(db, image, { id, file_path: path });
      summary.imagesAdded++;
    }
  });
  return summary;
}
