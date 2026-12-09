import type { Db, Deps } from '../db/types';
import { ValidationError, type Tag } from '../domain/models';
import { cleanName } from '../domain/text';

export function createTagsRepo(db: Db, deps: Deps) {
  function validName(raw: string): string {
    const name = cleanName(raw).replace(/^#+/, '');
    if (!name) throw new ValidationError("Le nom de l'étiquette ne peut pas être vide.");
    return name;
  }

  async function findByName(name: string) {
    return db.get<{ id: string; name: string }>(
      'SELECT id, name FROM tags WHERE name = ? COLLATE NOCASE',
      [name],
    );
  }

  async function touchNote(noteId: string) {
    await db.run('UPDATE notes SET updated_at = ? WHERE id = ?', [deps.now(), noteId]);
  }

  async function list(): Promise<Tag[]> {
    const rows = await db.all<{ id: string; name: string; note_count: number }>(
      `SELECT t.id, t.name,
              (SELECT count(*) FROM note_tags nt JOIN notes n ON n.id = nt.note_id
               WHERE nt.tag_id = t.id AND n.deleted_at IS NULL) AS note_count
       FROM tags t ORDER BY t.name COLLATE NOCASE`,
    );
    return rows.map((r) => ({ id: r.id, name: r.name, noteCount: r.note_count }));
  }

  /** Renvoie l'étiquette existante (sans tenir compte de la casse) ou la crée. */
  async function getOrCreate(rawName: string): Promise<{ id: string; name: string }> {
    const name = validName(rawName);
    const existing = await findByName(name);
    if (existing) return existing;
    const tag = { id: deps.newId(), name };
    await db.run('INSERT INTO tags (id, name) VALUES (?, ?)', [tag.id, tag.name]);
    return tag;
  }

  async function rename(id: string, rawName: string): Promise<void> {
    const name = validName(rawName);
    const existing = await findByName(name);
    if (existing && existing.id !== id) {
      throw new ValidationError(`Une étiquette « ${name} » existe déjà.`);
    }
    await db.run('UPDATE tags SET name = ? WHERE id = ?', [name, id]);
  }

  async function remove(id: string): Promise<void> {
    await db.run('DELETE FROM tags WHERE id = ?', [id]);
  }

  async function addToNote(noteId: string, tagId: string): Promise<void> {
    await db.run('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)', [noteId, tagId]);
    await touchNote(noteId);
  }

  async function removeFromNote(noteId: string, tagId: string): Promise<void> {
    await db.run('DELETE FROM note_tags WHERE note_id = ? AND tag_id = ?', [noteId, tagId]);
    await touchNote(noteId);
  }

  return { list, getOrCreate, rename, remove, addToNote, removeFromNote };
}

export type TagsRepo = ReturnType<typeof createTagsRepo>;
