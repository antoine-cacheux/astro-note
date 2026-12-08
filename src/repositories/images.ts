import type { Db, Deps } from '../db/types';
import type { NoteImage } from '../domain/models';

export interface ImageInput {
  filePath: string;
  width?: number | null;
  height?: number | null;
}

export function createImagesRepo(db: Db, deps: Deps) {
  async function add(noteId: string, input: ImageInput): Promise<NoteImage> {
    const row = await db.get<{ next: number }>(
      'SELECT coalesce(max(position), -1) + 1 AS next FROM note_images WHERE note_id = ?',
      [noteId],
    );
    const image: NoteImage = {
      id: deps.newId(),
      noteId,
      filePath: input.filePath,
      width: input.width ?? null,
      height: input.height ?? null,
      position: row?.next ?? 0,
    };
    const now = deps.now();
    await db.run(
      `INSERT INTO note_images (id, note_id, file_path, width, height, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [image.id, noteId, image.filePath, image.width, image.height, image.position, now],
    );
    await db.run('UPDATE notes SET updated_at = ? WHERE id = ?', [now, noteId]);
    return image;
  }

  /** Retire l'image de la note ; renvoie le chemin du fichier à effacer. */
  async function remove(imageId: string): Promise<string | null> {
    const row = await db.get<{ file_path: string; note_id: string }>(
      'SELECT file_path, note_id FROM note_images WHERE id = ?',
      [imageId],
    );
    if (!row) return null;
    await db.run('DELETE FROM note_images WHERE id = ?', [imageId]);
    await db.run('UPDATE notes SET updated_at = ? WHERE id = ?', [deps.now(), row.note_id]);
    return row.file_path;
  }

  /** Tous les chemins référencés (pour nettoyer les fichiers orphelins). */
  async function allPaths(): Promise<string[]> {
    const rows = await db.all<{ file_path: string }>(
      `SELECT file_path FROM note_images
       UNION SELECT bg_image AS file_path FROM notes WHERE bg_image IS NOT NULL`,
    );
    return rows.map((r) => r.file_path);
  }

  return { add, remove, allPaths };
}

export type ImagesRepo = ReturnType<typeof createImagesRepo>;
