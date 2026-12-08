import type { Db, Deps } from '../db/types';
import { extractImagePaths, htmlToPlainText, imagesToHtml } from '../domain/richText';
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

/** Chemin d'image accepté depuis une sauvegarde : un fichier directement dans images/. */
const SAFE_IMAGE_PATH = /^images\/[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}$/;

export function isSafeImagePath(path: string): boolean {
  return SAFE_IMAGE_PATH.test(path);
}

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
    'SELECT id, title, body, folder_id, created_at, updated_at, bg_color, bg_image FROM notes',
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

  // Photos de fond : fichiers à joindre (ils ne sont pas dans note_images).
  for (const note of notes) {
    if (!note.bg_image || imageFiles.has(note.bg_image)) continue;
    const bytes = await files.read(note.bg_image);
    if (bytes) imageFiles.set(note.bg_image, bytes);
    else note.bg_image = null;
  }

  const data: BackupData = { folders, tags, notes, noteTags, images };
  return { archive: packArchive(data, imageFiles, now), missingImages, noteCount: notes.length };
}


/**
 * Prépare une note de la sauvegarde pour la base actuelle : les images d'une
 * sauvegarde antérieure à la V1.2 (affichées sous le titre) passent en tête du
 * texte ; une photo de fond absente de l'archive est ignorée.
 */
function upgradeNote(note: BackupNote, images: BackupImage[], archiveFiles: Map<string, Uint8Array>): BackupNote {
  const inBody = extractImagePaths(note.body ?? '');
  const missing = images
    .filter((i) => i.note_id === note.id && !inBody.includes(i.file_path))
    .sort((a, b) => a.position - b.position)
    .map((i) => i.file_path);
  const bgImage =
    note.bg_image && isSafeImagePath(note.bg_image) && archiveFiles.has(note.bg_image) ? note.bg_image : null;
  return { ...note, body: imagesToHtml(missing) + (note.body ?? ''), bg_image: bgImage };
}

async function insertNote(db: Db, note: BackupNote, folderId: string | null): Promise<void> {
  const bodyText = htmlToPlainText(note.body ?? '');
  await db.run(
    `INSERT INTO notes (id, title, body, body_text, search_text, folder_id, created_at, updated_at,
                        bg_color, bg_image)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      note.id,
      note.title ?? '',
      note.body ?? '',
      bodyText,
      normalizeForSearch(`${note.title ?? ''}\n${bodyText}`),
      folderId,
      note.created_at ?? Date.now(),
      note.updated_at ?? Date.now(),
      note.bg_color ?? null,
      note.bg_image ?? null,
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
  options: { allowEmpty?: boolean } = {},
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
  // Seules les images dont le fichier est présent dans l'archive, et dont le
  // chemin reste dans le dossier images/, sont importées (une sauvegarde
  // trafiquée ne peut pas écrire ailleurs, ex. « images/../SQLite/notes.db »).
  const images = data.images.filter((i) => isSafeImagePath(i.file_path) && archiveFiles.has(i.file_path));
  data.notes = data.notes.map((n) => upgradeNote(n, images, archiveFiles));
  const bgPaths = new Set(data.notes.map((n) => n.bg_image).filter((p): p is string => !!p));

  if (mode === 'replace') {
    // Garde-fou : une sauvegarde sans note n'efface jamais des notes existantes.
    if (data.notes.length === 0 && !options.allowEmpty) {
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
    for (const path of bgPaths) await files.write(path, archiveFiles.get(path)!);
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

  // Fichiers des nouvelles notes, écrits avant la transaction. Les noms
  // (identifiants aléatoires) sont conservés : le texte des notes y fait référence.
  const plannedImages = images.filter((i) => newNoteIds.has(i.note_id));
  for (const image of plannedImages) {
    await files.write(image.file_path, archiveFiles.get(image.file_path)!);
  }
  for (const note of newNotes) {
    if (note.bg_image) await files.write(note.bg_image, archiveFiles.get(note.bg_image)!);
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
    for (const image of plannedImages) {
      // Même image déjà présente (ex. import répété) : on garde la ligne existante.
      const known = await db.get('SELECT 1 FROM note_images WHERE id = ?', [image.id]);
      if (!known) {
        await insertImage(db, image);
        summary.imagesAdded++;
      }
    }
  });
  return summary;
}
