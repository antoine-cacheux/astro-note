import type { Db, Deps, SqlValue } from '../db/types';
import type { Note, NoteImage, NoteQuery, NoteSummary } from '../domain/models';
import { extractImagePaths, htmlToPlainText } from '../domain/richText';
import { escapeLike, normalizeForSearch } from '../domain/text';

const EXCERPT_LENGTH = 140;

interface NoteRow {
  id: string;
  title: string;
  body: string;
  folder_id: string | null;
  created_at: number;
  updated_at: number;
  bg_color: string | null;
  bg_image: string | null;
  deleted_at: number | null;
  pinned: number;
}

interface SummaryRow {
  id: string;
  title: string;
  body_text: string;
  folder_id: string | null;
  updated_at: number;
  image_count: number;
  cover_path: string | null;
  tag_names: string | null;
  bg_color: string | null;
  bg_image: string | null;
  deleted_at: number | null;
  pinned: number;
}

export interface NoteInput {
  title?: string;
  /** HTML produit par l'éditeur. */
  body?: string;
  folderId?: string | null;
  /** null = retirer. */
  bgColor?: string | null;
  bgImage?: string | null;
}

/** Séparateur improbable pour agréger les noms d'étiquettes en SQL. */
const TAG_SEP = '\u001f';

/** trim() de SQLite ne retire que les espaces : on ajoute tab, \n et \r. */
const BLANK_CHARS = 'char(32, 9, 10, 13)';
const IS_EMPTY_SQL = `trim(notes.title, ${BLANK_CHARS}) = '' AND trim(notes.body_text, ${BLANK_CHARS}) = ''
  AND notes.bg_image IS NULL
  AND NOT EXISTS (SELECT 1 FROM note_images i WHERE i.note_id = notes.id)`;

/** Colonnes dérivées du HTML : texte brut et texte de recherche normalisé. */
function derived(title: string, bodyHtml: string) {
  const bodyText = htmlToPlainText(bodyHtml);
  return { bodyText, searchText: normalizeForSearch(`${title}\n${bodyText}`) };
}

export function createNotesRepo(db: Db, deps: Deps) {
  async function touch(id: string): Promise<void> {
    await db.run('UPDATE notes SET updated_at = ? WHERE id = ?', [deps.now(), id]);
  }

  async function getById(id: string): Promise<Note | null> {
    const row = await db.get<NoteRow>('SELECT * FROM notes WHERE id = ?', [id]);
    if (!row) return null;

    const tags = await db.all<{ id: string; name: string }>(
      `SELECT t.id, t.name FROM tags t
       JOIN note_tags nt ON nt.tag_id = t.id
       WHERE nt.note_id = ? ORDER BY t.name COLLATE NOCASE`,
      [id],
    );
    const images = await db.all<{
      id: string;
      note_id: string;
      file_path: string;
      width: number | null;
      height: number | null;
      position: number;
    }>('SELECT * FROM note_images WHERE note_id = ? ORDER BY position', [id]);

    return {
      id: row.id,
      title: row.title,
      body: row.body,
      folderId: row.folder_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      bgColor: row.bg_color,
      bgImage: row.bg_image,
      deletedAt: row.deleted_at,
      pinned: row.pinned === 1,
      tags,
      images: images.map(
        (i): NoteImage => ({
          id: i.id,
          noteId: i.note_id,
          filePath: i.file_path,
          width: i.width,
          height: i.height,
          position: i.position,
        }),
      ),
    };
  }

  /**
   * Aligne la table note_images sur les images présentes dans le HTML
   * (ajouts, retraits, ordre). Les fichiers ne sont pas effacés ici : une image
   * retirée peut revenir par « annuler » ; le ménage se fait au démarrage.
   */
  async function syncImages(noteId: string, html: string): Promise<void> {
    const paths = extractImagePaths(html);
    const rows = await db.all<{ id: string; file_path: string }>(
      'SELECT id, file_path FROM note_images WHERE note_id = ?',
      [noteId],
    );
    for (const row of rows) {
      if (!paths.includes(row.file_path)) {
        await db.run('DELETE FROM note_images WHERE id = ?', [row.id]);
      }
    }
    const existing = new Set(rows.map((r) => r.file_path));
    for (const [position, path] of paths.entries()) {
      if (existing.has(path)) {
        await db.run('UPDATE note_images SET position = ? WHERE note_id = ? AND file_path = ?', [
          position,
          noteId,
          path,
        ]);
      } else {
        await db.run(
          `INSERT INTO note_images (id, note_id, file_path, width, height, position, created_at)
           VALUES (?, ?, ?, NULL, NULL, ?, ?)`,
          [deps.newId(), noteId, path, position, deps.now()],
        );
      }
    }
  }

  async function create(input: NoteInput = {}): Promise<Note> {
    const id = deps.newId();
    const now = deps.now();
    const title = input.title ?? '';
    const body = input.body ?? '';
    const { bodyText, searchText } = derived(title, body);
    await db.run(
      `INSERT INTO notes (id, title, body, body_text, search_text, folder_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, title, body, bodyText, searchText, input.folderId ?? null, now, now],
    );
    if (input.bgColor !== undefined || input.bgImage !== undefined) {
      await db.run('UPDATE notes SET bg_color = ?, bg_image = ? WHERE id = ?', [
        input.bgColor ?? null,
        input.bgImage ?? null,
        id,
      ]);
    }
    await syncImages(id, body);
    return (await getById(id))!;
  }

  /** Insère une note en gardant son identifiant et ses dates (ex. sortie du Coffre). */
  async function insertExisting(note: {
    id: string;
    title: string;
    body: string;
    folderId: string | null;
    bgColor: string | null;
    bgImage: string | null;
    createdAt: number;
    updatedAt: number;
    deletedAt?: number | null;
    pinned?: boolean;
  }): Promise<void> {
    const { bodyText, searchText } = derived(note.title, note.body);
    await db.run(
      `INSERT INTO notes (id, title, body, body_text, search_text, folder_id, created_at, updated_at,
                          bg_color, bg_image, deleted_at, pinned)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        note.id,
        note.title,
        note.body,
        bodyText,
        searchText,
        note.folderId,
        note.createdAt,
        note.updatedAt,
        note.bgColor,
        note.bgImage,
        note.deletedAt ?? null,
        note.pinned ? 1 : 0,
      ],
    );
    await syncImages(note.id, note.body);
  }

  async function update(id: string, patch: NoteInput): Promise<Note> {
    const current = await db.get<NoteRow>('SELECT * FROM notes WHERE id = ?', [id]);
    if (!current) throw new Error(`Note introuvable : ${id}`);

    const title = patch.title ?? current.title;
    const body = patch.body ?? current.body;
    const folderId = patch.folderId !== undefined ? patch.folderId : current.folder_id;
    const bgColor = patch.bgColor !== undefined ? patch.bgColor : current.bg_color;
    const bgImage = patch.bgImage !== undefined ? patch.bgImage : current.bg_image;

    const { bodyText, searchText } = derived(title, body);
    await db.run(
      `UPDATE notes SET title = ?, body = ?, body_text = ?, search_text = ?, folder_id = ?,
              bg_color = ?, bg_image = ?, updated_at = ?
       WHERE id = ?`,
      [title, body, bodyText, searchText, folderId, bgColor, bgImage, deps.now(), id],
    );
    if (patch.body !== undefined) await syncImages(id, body);
    return (await getById(id))!;
  }

  /** Épingle ou désépingle une note (sans changer sa date de modification). */
  async function setPinned(id: string, pinned: boolean): Promise<void> {
    await db.run('UPDATE notes SET pinned = ? WHERE id = ?', [pinned ? 1 : 0, id]);
  }

  // --- Corbeille ------------------------------------------------------------

  /** Met la note à la corbeille (rien n'est effacé : elle peut être restaurée). */
  async function trash(id: string): Promise<void> {
    await db.run('UPDATE notes SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL', [deps.now(), id]);
  }

  /** Sort la note de la corbeille : elle retrouve son dossier (s'il existe encore). */
  async function restore(id: string): Promise<void> {
    await db.run('UPDATE notes SET deleted_at = NULL WHERE id = ?', [id]);
  }

  /**
   * Efface pour de bon les notes de la corbeille supprimées avant `before`
   * (toutes par défaut). Renvoie les fichiers images à effacer du disque.
   */
  async function purgeTrash(before: number = Number.POSITIVE_INFINITY): Promise<string[]> {
    const ids = await db.all<{ id: string }>(
      'SELECT id FROM notes WHERE deleted_at IS NOT NULL AND deleted_at < ?',
      [Number.isFinite(before) ? before : Number.MAX_SAFE_INTEGER],
    );
    const files: string[] = [];
    for (const { id } of ids) files.push(...(await remove(id)));
    return files;
  }

  /** Nombre de notes dans la corbeille. */
  async function countTrash(): Promise<number> {
    const row = await db.get<{ n: number }>('SELECT count(*) AS n FROM notes WHERE deleted_at IS NOT NULL');
    return row?.n ?? 0;
  }

  /**
   * Supprime définitivement la note (et, en cascade, ses liens d'étiquettes et d'images).
   * Renvoie les chemins des fichiers images à effacer du disque.
   */
  async function remove(id: string): Promise<string[]> {
    const files = await db.all<{ file_path: string }>(
      `SELECT file_path FROM note_images WHERE note_id = ?
       UNION SELECT bg_image FROM notes WHERE id = ? AND bg_image IS NOT NULL`,
      [id, id],
    );
    await db.run('DELETE FROM notes WHERE id = ?', [id]);
    return files.map((f) => f.file_path);
  }

  /** Une note est « vide » si elle n'a ni titre, ni texte, ni image. */
  async function isEmpty(id: string): Promise<boolean> {
    const row = await db.get<{ empty: number }>(
      `SELECT (${IS_EMPTY_SQL}) AS empty FROM notes WHERE id = ?`,
      [id],
    );
    return row?.empty === 1;
  }

  /** Supprime toutes les notes vides (créées puis abandonnées). Renvoie leur nombre. */
  async function deleteEmpty(): Promise<number> {
    const res = await db.run(`DELETE FROM notes WHERE ${IS_EMPTY_SQL}`);
    return res.changes;
  }

  async function list(query: NoteQuery = {}): Promise<NoteSummary[]> {
    const where: string[] = [];
    const params: SqlValue[] = [];

    where.push(query.trash ? 'n.deleted_at IS NOT NULL' : 'n.deleted_at IS NULL');
    const folder = query.folder ?? { kind: 'all' };
    if (folder.kind === 'none') where.push('n.folder_id IS NULL');
    if (folder.kind === 'folder') {
      where.push('n.folder_id = ?');
      params.push(folder.id);
    }

    if (query.tagId) {
      where.push('EXISTS (SELECT 1 FROM note_tags x WHERE x.note_id = n.id AND x.tag_id = ?)');
      params.push(query.tagId);
    }

    const words = normalizeForSearch(query.search ?? '')
      .split(' ')
      .filter(Boolean);
    for (const word of words) {
      where.push("n.search_text LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLike(word)}%`);
    }

    const rows = await db.all<SummaryRow>(
      `SELECT n.id, n.title, substr(n.body_text, 1, ${EXCERPT_LENGTH * 2}) AS body_text,
              n.folder_id, n.updated_at, n.bg_color, n.bg_image, n.deleted_at, n.pinned,
              (SELECT count(*) FROM note_images i WHERE i.note_id = n.id) AS image_count,
              (SELECT i.file_path FROM note_images i WHERE i.note_id = n.id
                 ORDER BY i.position LIMIT 1) AS cover_path,
              (SELECT group_concat(name, '${TAG_SEP}') FROM
                 (SELECT t.name FROM tags t JOIN note_tags nt ON nt.tag_id = t.id
                  WHERE nt.note_id = n.id ORDER BY t.name COLLATE NOCASE)) AS tag_names
       FROM notes n
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY ${query.trash ? 'n.deleted_at DESC' : 'n.pinned DESC, n.updated_at DESC'}, n.id`,
      params,
    );

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      excerpt: r.body_text.replace(/\s+/g, ' ').trim().slice(0, EXCERPT_LENGTH),
      folderId: r.folder_id,
      updatedAt: r.updated_at,
      imageCount: r.image_count,
      coverPath: r.cover_path,
      tagNames: r.tag_names ? r.tag_names.split(TAG_SEP) : [],
      bgColor: r.bg_color,
      bgImage: r.bg_image,
      deletedAt: r.deleted_at,
      pinned: r.pinned === 1,
    }));
  }

  return {
    create,
    insertExisting,
    update,
    remove,
    trash,
    restore,
    purgeTrash,
    countTrash,
    getById,
    list,
    isEmpty,
    deleteEmpty,
    touch,
    setPinned,
  };
}

export type NotesRepo = ReturnType<typeof createNotesRepo>;
