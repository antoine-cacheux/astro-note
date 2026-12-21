import type { CryptoDeps } from '../backup/crypto';
import type { Db, Deps } from '../db/types';
import type { Note, NoteSummary } from '../domain/models';
import { extractImagePaths, htmlToPlainText } from '../domain/richText';
import { cleanName, normalizeForSearch } from '../domain/text';
import type { NoteInput } from '../repositories/notes';
import { createNotesRepo } from '../repositories/notes';
import { createSettingsRepo } from '../repositories/settings';
import { createTagsRepo } from '../repositories/tags';
import {
  createMasterKey,
  open,
  openJson,
  parseKeyRecord,
  seal,
  sealJson,
  unwrapMasterKey,
  VaultError,
  wrapMasterKey,
  type VaultKeyRecord,
} from './vaultCrypto';

/**
 * Notes du Coffre.
 *
 * En base (table vault_notes), chaque note est une seule valeur chiffrée.
 * Les images sont chiffrées dans « vault/<nom> ». Pendant que le Coffre est
 * ouvert, celles dont on a besoin sont déchiffrées dans « vault-open/<nom> »
 * (dossier privé de l'app, effacé à la fermeture du Coffre et au démarrage) :
 * l'éditeur et les listes les affichent depuis là, et le texte des notes y
 * fait référence.
 */

export const SEALED_DIR = 'vault';
export const OPEN_DIR = 'vault-open';
export const SETTING_VAULT_KEY = 'vault:key';

const EXCERPT_LENGTH = 140;

/** Accès aux fichiers du dossier privé de l'app (chemins relatifs). */
export interface VaultFiles {
  read(path: string): Promise<Uint8Array | null>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  remove(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  /** Noms des fichiers d'un dossier (vide s'il n'existe pas). */
  list(dir: string): Promise<string[]>;
}

/** Contenu chiffré d'une note du Coffre. */
export interface VaultPayload {
  title: string;
  /** HTML ; images en « vault-open/<nom> ». */
  body: string;
  tags: string[];
  bgColor: string | null;
  bgImage: string | null;
  createdAt: number;
  updatedAt: number;
  /** Épinglée en tête de liste (absent des notes antérieures à la V1.13). */
  pinned?: boolean;
}

const SAFE_NAME = /^[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}$/;

export function fileName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}
export const openPath = (name: string) => `${OPEN_DIR}/${name}`;
export const sealedPath = (name: string) => `${SEALED_DIR}/${name}`;

/** Remplace le dossier des images référencées dans le texte (images/ ↔ vault-open/). */
function moveImageRefs(html: string, paths: string[], toDir: string): string {
  let out = html;
  for (const path of paths) out = out.split(`"${path}"`).join(`"${toDir}/${fileName(path)}"`);
  return out;
}

/** Fichiers images (déchiffrés) d'une note du Coffre : texte puis fond. */
function payloadImages(p: VaultPayload): string[] {
  const paths = extractImagePaths(p.body, OPEN_DIR);
  if (p.bgImage && !paths.includes(p.bgImage)) paths.push(p.bgImage);
  return paths;
}

export function createVaultRepo(
  db: Db,
  deps: Deps,
  crypto: CryptoDeps,
  files: VaultFiles,
  getKey: () => Uint8Array | null,
) {
  const settings = createSettingsRepo(db);
  const notes = createNotesRepo(db, deps);
  const tags = createTagsRepo(db, deps);

  function key(): Uint8Array {
    const k = getKey();
    if (!k) throw new VaultError('locked', 'Le Coffre est verrouillé.');
    return k;
  }

  // --- Clé et code ----------------------------------------------------------

  async function keyRecord(): Promise<VaultKeyRecord | null> {
    return parseKeyRecord(await settings.get(SETTING_VAULT_KEY));
  }

  async function exists(): Promise<boolean> {
    return (await keyRecord()) !== null;
  }

  /** Crée le Coffre avec son code ; renvoie la clé maîtresse (Coffre ouvert). */
  async function setup(code: string, onProgress?: (p: number) => void): Promise<Uint8Array> {
    if (await exists()) throw new Error('Le Coffre existe déjà.');
    const { masterKey, record } = await createMasterKey(code, crypto, { onProgress });
    await settings.set(SETTING_VAULT_KEY, JSON.stringify(record));
    return masterKey;
  }

  async function unlockWithCode(code: string, onProgress?: (p: number) => void): Promise<Uint8Array> {
    const record = await keyRecord();
    if (!record) throw new VaultError('no-vault', "Le Coffre n'existe pas encore.");
    return unwrapMasterKey(code, record, crypto, { onProgress });
  }

  /** Nouveau code (le Coffre doit être ouvert). Les notes ne sont pas rechiffrées. */
  async function changeCode(newCode: string, onProgress?: (p: number) => void): Promise<void> {
    const record = await keyRecord();
    if (!record) throw new VaultError('no-vault', "Le Coffre n'existe pas encore.");
    const next = await wrapMasterKey(key(), record.keyId, newCode, crypto, { onProgress });
    await settings.set(SETTING_VAULT_KEY, JSON.stringify(next));
  }

  // --- Lecture / écriture des notes ----------------------------------------

  async function readPayload(id: string): Promise<VaultPayload | null> {
    const row = await db.get<{ data: string }>('SELECT data FROM vault_notes WHERE id = ?', [id]);
    return row ? openJson<VaultPayload>(key(), row.data, `note:${id}`, crypto) : null;
  }

  async function writePayload(id: string, payload: VaultPayload, insert = false): Promise<void> {
    const data = await sealJson(key(), payload, `note:${id}`, crypto);
    if (insert) await db.run('INSERT INTO vault_notes (id, data) VALUES (?, ?)', [id, data]);
    else await db.run('UPDATE vault_notes SET data = ? WHERE id = ?', [data, id]);
  }

  /** Toutes les notes du Coffre déchiffrées, corbeille comprise. */
  async function allPayloads(): Promise<{ id: string; payload: VaultPayload; deletedAt: number | null }[]> {
    const k = key();
    const rows = await db.all<{ id: string; data: string; deleted_at: number | null }>(
      'SELECT id, data, deleted_at FROM vault_notes',
    );
    const out: { id: string; payload: VaultPayload; deletedAt: number | null }[] = [];
    for (const row of rows) {
      out.push({
        id: row.id,
        payload: await openJson<VaultPayload>(k, row.data, `note:${row.id}`, crypto),
        deletedAt: row.deleted_at,
      });
    }
    return out;
  }

  function toNote(id: string, p: VaultPayload, deletedAt: number | null = null): Note {
    return {
      id,
      title: p.title,
      body: p.body,
      folderId: null,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      // Les étiquettes du Coffre n'existent que dans la note chiffrée : leur nom sert d'identifiant.
      tags: [...p.tags].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })).map((name) => ({ id: name, name })),
      images: extractImagePaths(p.body, OPEN_DIR).map((filePath, position) => ({
        id: filePath,
        noteId: id,
        filePath,
        width: null,
        height: null,
        position,
      })),
      bgColor: p.bgColor,
      bgImage: p.bgImage,
      deletedAt,
      pinned: p.pinned === true,
    };
  }

  /** Nombre de notes du Coffre, hors corbeille sauf demande (lisible sans ouvrir le Coffre). */
  async function count(includeTrash = false): Promise<number> {
    const row = await db.get<{ n: number }>(
      `SELECT count(*) AS n FROM vault_notes${includeTrash ? '' : ' WHERE deleted_at IS NULL'}`,
    );
    return row?.n ?? 0;
  }

  /** Nombre de notes dans la corbeille du Coffre (lisible sans ouvrir le Coffre). */
  async function countTrash(): Promise<number> {
    const row = await db.get<{ n: number }>('SELECT count(*) AS n FROM vault_notes WHERE deleted_at IS NOT NULL');
    return row?.n ?? 0;
  }

  /**
   * Notes du Coffre, les plus récentes d'abord (ou celles de sa corbeille, les
   * dernières supprimées d'abord) ; recherche faite en mémoire.
   */
  async function list(query: { search?: string; tag?: string; trash?: boolean } = {}): Promise<NoteSummary[]> {
    const words = normalizeForSearch(query.search ?? '')
      .split(' ')
      .filter(Boolean);
    const items = (await allPayloads())
      .filter(({ deletedAt }) => (query.trash ? deletedAt !== null : deletedAt === null))
      .map(({ id, payload: p, deletedAt }) => ({ id, p, deletedAt, text: htmlToPlainText(p.body) }))
      .filter(({ p, text }) => {
        if (query.tag && !p.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) return false;
        const haystack = normalizeForSearch(`${p.title}\n${text}`);
        return words.every((w) => haystack.includes(w));
      })
      .sort((a, b) =>
        query.trash
          ? (b.deletedAt ?? 0) - (a.deletedAt ?? 0) || a.id.localeCompare(b.id)
          : Number(b.p.pinned === true) - Number(a.p.pinned === true) ||
            b.p.updatedAt - a.p.updatedAt ||
            a.id.localeCompare(b.id),
      );
    return items.map(({ id, p, deletedAt, text }) => {
      const images = extractImagePaths(p.body, OPEN_DIR);
      return {
        id,
        title: p.title,
        excerpt: text.replace(/\s+/g, ' ').trim().slice(0, EXCERPT_LENGTH),
        folderId: null,
        updatedAt: p.updatedAt,
        imageCount: images.length,
        coverPath: images[0] ?? null,
        tagNames: [...p.tags].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })),
        bgColor: p.bgColor,
        bgImage: p.bgImage,
        deletedAt,
        pinned: p.pinned === true,
      };
    });
  }

  async function getById(id: string): Promise<Note | null> {
    const row = await db.get<{ data: string; deleted_at: number | null }>(
      'SELECT data, deleted_at FROM vault_notes WHERE id = ?',
      [id],
    );
    if (!row) return null;
    return toNote(id, await openJson<VaultPayload>(key(), row.data, `note:${id}`, crypto), row.deleted_at);
  }

  async function create(input: NoteInput = {}): Promise<Note> {
    const id = deps.newId();
    const now = deps.now();
    const payload: VaultPayload = {
      title: input.title ?? '',
      body: input.body ?? '',
      tags: [],
      bgColor: input.bgColor ?? null,
      bgImage: input.bgImage ?? null,
      createdAt: now,
      updatedAt: now,
    };
    await writePayload(id, payload, true);
    return toNote(id, payload);
  }

  async function update(id: string, patch: NoteInput): Promise<Note> {
    const current = await readPayload(id);
    if (!current) throw new Error(`Note du Coffre introuvable : ${id}`);
    const next: VaultPayload = {
      ...current,
      title: patch.title ?? current.title,
      body: patch.body ?? current.body,
      bgColor: patch.bgColor !== undefined ? patch.bgColor : current.bgColor,
      bgImage: patch.bgImage !== undefined ? patch.bgImage : current.bgImage,
      updatedAt: deps.now(),
    };
    await writePayload(id, next);
    return toNote(id, next);
  }

  /** Épingle ou désépingle une note (sans changer sa date de modification). */
  async function setPinned(id: string, pinned: boolean): Promise<void> {
    const current = await readPayload(id);
    if (!current) return;
    await writePayload(id, { ...current, pinned });
  }

  /** Supprime la note ; renvoie les fichiers à effacer (chiffrés et déchiffrés). */
  async function remove(id: string): Promise<string[]> {
    const p = await readPayload(id);
    await db.run('DELETE FROM vault_notes WHERE id = ?', [id]);
    if (!p) return [];
    return payloadImages(p).flatMap((path) => [sealedPath(fileName(path)), openPath(fileName(path))]);
  }

  // --- Corbeille du Coffre --------------------------------------------------------

  /** Met la note à la corbeille du Coffre (elle reste chiffrée). */
  async function trash(id: string): Promise<void> {
    await db.run('UPDATE vault_notes SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL', [deps.now(), id]);
  }

  async function restore(id: string): Promise<void> {
    await db.run('UPDATE vault_notes SET deleted_at = NULL WHERE id = ?', [id]);
  }

  /**
   * Efface pour de bon les notes de la corbeille du Coffre supprimées avant
   * `before` (toutes par défaut). Coffre ouvert, renvoie leurs fichiers à
   * effacer ; Coffre fermé (ménage au démarrage), seules les notes sont
   * effacées : leurs images chiffrées partiront au prochain ménage du Coffre.
   */
  async function purgeTrash(before: number = Number.POSITIVE_INFINITY): Promise<string[]> {
    const ids = await db.all<{ id: string }>(
      'SELECT id FROM vault_notes WHERE deleted_at IS NOT NULL AND deleted_at < ?',
      [Number.isFinite(before) ? before : Number.MAX_SAFE_INTEGER],
    );
    const out: string[] = [];
    for (const { id } of ids) {
      if (getKey()) out.push(...(await remove(id)));
      else await db.run('DELETE FROM vault_notes WHERE id = ?', [id]);
    }
    return out;
  }

  function payloadIsEmpty(p: VaultPayload): boolean {
    return (
      !p.title.trim() && !htmlToPlainText(p.body).trim() && !p.bgImage && extractImagePaths(p.body, OPEN_DIR).length === 0
    );
  }

  async function isEmpty(id: string): Promise<boolean> {
    const p = await readPayload(id);
    return !!p && payloadIsEmpty(p);
  }

  async function changeTags(id: string, change: (tags: string[]) => string[]): Promise<void> {
    const p = await readPayload(id);
    if (!p) throw new Error(`Note du Coffre introuvable : ${id}`);
    await writePayload(id, { ...p, tags: change(p.tags), updatedAt: deps.now() });
  }

  async function addTag(id: string, rawName: string): Promise<void> {
    const name = cleanName(rawName).replace(/^#+/, '');
    if (!name) return;
    await changeTags(id, (t) => (t.some((x) => x.toLowerCase() === name.toLowerCase()) ? t : [...t, name]));
  }

  async function removeTag(id: string, name: string): Promise<void> {
    await changeTags(id, (t) => t.filter((x) => x !== name));
  }

  /** Noms des étiquettes utilisées dans le Coffre (suggestions). */
  async function tagNames(): Promise<string[]> {
    const names = new Map<string, string>();
    for (const { payload } of await allPayloads()) {
      for (const t of payload.tags) names.set(t.toLowerCase(), t);
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
  }

  // --- Images -----------------------------------------------------------------

  /** Chiffre une image placée dans vault-open/ (ajout ou recadrage dans une note du Coffre). */
  async function sealOpenFile(path: string): Promise<void> {
    const name = fileName(path);
    const bytes = await files.read(openPath(name));
    if (!bytes) throw new Error(`Image introuvable : ${path}`);
    await files.write(sealedPath(name), await seal(key(), bytes, `file:${name}`, crypto));
  }

  /** Déchiffre dans vault-open/ les images demandées qui n'y sont pas encore. */
  async function openFiles(paths: (string | null)[]): Promise<void> {
    const k = key();
    for (const path of paths) {
      if (!path) continue;
      const name = fileName(path);
      if (!SAFE_NAME.test(name) || (await files.exists(openPath(name)))) continue;
      const sealed = await files.read(sealedPath(name));
      if (!sealed) continue; // image manquante : l'éditeur affichera un cadre vide
      await files.write(openPath(name), await open(k, sealed, `file:${name}`, crypto));
    }
  }

  /** Efface les images chiffrées qui ne sont plus utilisées par aucune note du Coffre. */
  async function deleteOrphanFiles(): Promise<number> {
    const used = new Set<string>();
    for (const { payload } of await allPayloads()) payloadImages(payload).forEach((p) => used.add(fileName(p)));
    let removed = 0;
    for (const name of await files.list(SEALED_DIR)) {
      if (!used.has(name)) {
        await files.remove(sealedPath(name));
        removed++;
      }
    }
    return removed;
  }

  // --- Entrer dans le Coffre / en sortir ----------------------------------------

  /**
   * Range une note dans le Coffre (même identifiant) : ses images sont chiffrées,
   * puis la note en clair et ses fichiers sont supprimés.
   */
  async function moveIn(noteId: string): Promise<void> {
    const k = key();
    const note = await notes.getById(noteId);
    if (!note) throw new Error(`Note introuvable : ${noteId}`);

    const paths = extractImagePaths(note.body);
    if (note.bgImage && !paths.includes(note.bgImage)) paths.push(note.bgImage);
    // Fichiers d'abord : si une écriture échoue, la note reste intacte hors du Coffre.
    const present = new Set<string>();
    for (const path of paths) {
      const bytes = await files.read(path);
      if (!bytes) continue;
      const name = fileName(path);
      await files.write(sealedPath(name), await seal(k, bytes, `file:${name}`, crypto));
      await files.write(openPath(name), bytes);
      present.add(path);
    }

    const payload: VaultPayload = {
      title: note.title,
      body: moveImageRefs(note.body, paths, OPEN_DIR),
      tags: note.tags.map((t) => t.name),
      bgColor: note.bgColor,
      bgImage: note.bgImage && present.has(note.bgImage) ? openPath(fileName(note.bgImage)) : null,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      ...(note.pinned ? { pinned: true } : {}),
    };
    await db.transaction(async () => {
      await writePayload(noteId, payload, true);
      await db.run('DELETE FROM notes WHERE id = ?', [noteId]);
    });
    for (const path of present) await files.remove(path);
  }

  /** Sort une note du Coffre (même identifiant), vers un dossier ou « Sans dossier ». */
  async function moveOut(id: string, folderId: string | null): Promise<void> {
    const k = key();
    const p = await readPayload(id);
    if (!p) throw new Error(`Note du Coffre introuvable : ${id}`);

    const paths = payloadImages(p);
    const present = new Set<string>();
    for (const path of paths) {
      const name = fileName(path);
      const sealed = await files.read(sealedPath(name));
      if (!sealed) continue;
      await files.write(`images/${name}`, await open(k, sealed, `file:${name}`, crypto));
      present.add(path);
    }

    await db.transaction(async () => {
      await notes.insertExisting({
        id,
        title: p.title,
        body: moveImageRefs(p.body, extractImagePaths(p.body, OPEN_DIR), 'images'),
        folderId,
        bgColor: p.bgColor,
        bgImage: p.bgImage && present.has(p.bgImage) ? `images/${fileName(p.bgImage)}` : null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        pinned: p.pinned === true,
      });
      for (const name of p.tags) {
        const tag = await tags.getOrCreate(name);
        await db.run('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)', [id, tag.id]);
      }
      await db.run('DELETE FROM vault_notes WHERE id = ?', [id]);
    });
    for (const path of paths) {
      await files.remove(sealedPath(fileName(path)));
      await files.remove(openPath(fileName(path)));
    }
  }

  return {
    keyRecord,
    exists,
    setup,
    unlockWithCode,
    changeCode,
    count,
    countTrash,
    trash,
    restore,
    purgeTrash,
    list,
    getById,
    create,
    update,
    setPinned,
    remove,
    isEmpty,
    addTag,
    removeTag,
    tagNames,
    sealOpenFile,
    openFiles,
    deleteOrphanFiles,
    moveIn,
    moveOut,
  };
}

export type VaultRepo = ReturnType<typeof createVaultRepo>;
