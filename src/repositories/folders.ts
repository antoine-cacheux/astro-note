import type { Db, Deps } from '../db/types';
import { ValidationError, type Folder } from '../domain/models';
import { cleanName } from '../domain/text';

export function createFoldersRepo(db: Db, deps: Deps) {
  async function assertNameFree(name: string, exceptId?: string): Promise<void> {
    const existing = await db.get<{ id: string }>(
      'SELECT id FROM folders WHERE name = ? COLLATE NOCASE',
      [name],
    );
    if (existing && existing.id !== exceptId) {
      throw new ValidationError(`Un dossier « ${name} » existe déjà.`);
    }
  }

  function validName(raw: string): string {
    const name = cleanName(raw);
    if (!name) throw new ValidationError('Le nom du dossier ne peut pas être vide.');
    return name;
  }

  async function list(): Promise<Folder[]> {
    const rows = await db.all<{ id: string; name: string; created_at: number; note_count: number }>(
      `SELECT f.id, f.name, f.created_at,
              (SELECT count(*) FROM notes n WHERE n.folder_id = f.id AND n.deleted_at IS NULL) AS note_count
       FROM folders f ORDER BY f.name COLLATE NOCASE`,
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      createdAt: r.created_at,
      noteCount: r.note_count,
    }));
  }

  async function create(rawName: string): Promise<Folder> {
    const name = validName(rawName);
    await assertNameFree(name);
    const folder = { id: deps.newId(), name, createdAt: deps.now(), noteCount: 0 };
    await db.run('INSERT INTO folders (id, name, created_at) VALUES (?, ?, ?)', [
      folder.id,
      folder.name,
      folder.createdAt,
    ]);
    return folder;
  }

  async function rename(id: string, rawName: string): Promise<void> {
    const name = validName(rawName);
    await assertNameFree(name, id);
    await db.run('UPDATE folders SET name = ? WHERE id = ?', [name, id]);
  }

  /** Supprime le dossier ; ses notes passent « Sans dossier » (ON DELETE SET NULL). */
  async function remove(id: string): Promise<void> {
    await db.run('DELETE FROM folders WHERE id = ?', [id]);
  }

  /** Nombre de notes rangées dans aucun dossier. */
  async function countUnfiled(): Promise<number> {
    const row = await db.get<{ n: number }>('SELECT count(*) AS n FROM notes WHERE folder_id IS NULL AND deleted_at IS NULL');
    return row?.n ?? 0;
  }

  async function getById(id: string): Promise<Folder | null> {
    return (await list()).find((f) => f.id === id) ?? null;
  }

  return { list, create, rename, remove, countUnfiled, getById };
}

export type FoldersRepo = ReturnType<typeof createFoldersRepo>;
