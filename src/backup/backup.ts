import type { Db, Deps } from '../db/types';
import { extractImagePaths, htmlToPlainText, imagesToHtml } from '../domain/richText';
import { normalizeForSearch } from '../domain/text';
import type { CryptoDeps } from './crypto';
import { open, parseKeyRecord, seal, toBase64, fromBase64 } from '../vault/vaultCrypto';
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

/** Image chiffrée du Coffre : un fichier directement dans vault/. */
const SAFE_VAULT_PATH = /^vault\/[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}$/;

const SETTING_VAULT_KEY = 'vault:key';

/** Accès aux fichiers images (chemins relatifs « images/… »). */
export interface ImageFiles {
  read(path: string): Promise<Uint8Array | null>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  /** Noms des fichiers d'un dossier (images chiffrées du Coffre). */
  list(dir: string): Promise<string[]>;
}

/**
 * Fusion d'un Coffre différent de celui du téléphone : ses notes doivent être
 * rechiffrées avec la clé du Coffre du téléphone. `from` : clé du Coffre de la
 * sauvegarde (retrouvée avec son code), `to` : clé du Coffre ouvert.
 */
export interface VaultRekey {
  from: Uint8Array;
  to: Uint8Array;
  crypto: CryptoDeps;
}

export type ImportMode = 'replace' | 'merge';

export interface ImportSummary {
  mode: ImportMode;
  notesAdded: number;
  notesSkipped: number;
  foldersAdded: number;
  tagsAdded: number;
  imagesAdded: number;
  vaultNotesAdded: number;
  /** Notes du Coffre de la sauvegarde non importées (Coffre différent, code non donné). */
  vaultNotesSkipped: number;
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
    'SELECT id, title, body, folder_id, created_at, updated_at, bg_color, bg_image, deleted_at, pinned FROM notes',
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

  // Coffre : copié tel quel, chiffré (clé enveloppée, notes et images chiffrées).
  const vaultKey = await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [SETTING_VAULT_KEY]);
  const vaultNotes = await db.all<{ id: string; data: string; deleted_at: number | null }>(
    'SELECT id, data, deleted_at FROM vault_notes',
  );
  for (const name of await files.list('vault')) {
    const path = `vault/${name}`;
    if (!SAFE_VAULT_PATH.test(path)) continue;
    const bytes = await files.read(path);
    if (bytes) imageFiles.set(path, bytes);
  }

  const data: BackupData = {
    folders,
    tags,
    notes,
    noteTags,
    images,
    vault: { key: vaultKey?.value ?? null, notes: vaultNotes },
  };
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

/** Date de corbeille lue dans une sauvegarde : un nombre, sinon note active. */
function deletedAtOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function insertVaultNote(db: Db, n: { id: string; data: string; deleted_at?: number | null }) {
  await db.run('INSERT INTO vault_notes (id, data, deleted_at) VALUES (?, ?, ?)', [
    n.id,
    n.data,
    deletedAtOf(n.deleted_at),
  ]);
}

async function insertNote(db: Db, note: BackupNote, folderId: string | null): Promise<void> {
  const bodyText = htmlToPlainText(note.body ?? '');
  await db.run(
    `INSERT INTO notes (id, title, body, body_text, search_text, folder_id, created_at, updated_at,
                        bg_color, bg_image, deleted_at, pinned)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      deletedAtOf(note.deleted_at),
      note.pinned === 1 ? 1 : 0,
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
  options: { allowEmpty?: boolean; vaultRekey?: VaultRekey } = {},
): Promise<ImportSummary> {
  const { data, files: archiveFiles } = unpackArchive(archive);
  const summary: ImportSummary = {
    mode,
    notesAdded: 0,
    notesSkipped: 0,
    foldersAdded: 0,
    tagsAdded: 0,
    imagesAdded: 0,
    vaultNotesAdded: 0,
    vaultNotesSkipped: 0,
  };
  const vault = data.vault;
  const vaultFiles = [...archiveFiles.keys()].filter((p) => SAFE_VAULT_PATH.test(p));
  // Seules les images dont le fichier est présent dans l'archive, et dont le
  // chemin reste dans le dossier images/, sont importées (une sauvegarde
  // trafiquée ne peut pas écrire ailleurs, ex. « images/../SQLite/notes.db »).
  const images = data.images.filter((i) => isSafeImagePath(i.file_path) && archiveFiles.has(i.file_path));
  data.notes = data.notes.map((n) => upgradeNote(n, images, archiveFiles));
  const bgPaths = new Set(data.notes.map((n) => n.bg_image).filter((p): p is string => !!p));

  if (mode === 'replace') {
    // Garde-fou : une sauvegarde sans note n'efface jamais des notes existantes.
    // (notes du Coffre comprises).
    if (data.notes.length === 0 && (vault?.notes.length ?? 0) === 0 && !options.allowEmpty) {
      const existing = await db.get<{ n: number }>(
        'SELECT (SELECT count(*) FROM notes) + (SELECT count(*) FROM vault_notes) AS n',
      );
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
    if (vault) for (const path of vaultFiles) await files.write(path, archiveFiles.get(path)!);
    await db.transaction(async () => {
      // Coffre : remplacé seulement si la sauvegarde en parle (V1.4 et suivantes) ;
      // une sauvegarde plus ancienne laisse le Coffre du téléphone intact.
      if (vault) {
        await db.run('DELETE FROM vault_notes');
        const key = parseKeyRecord(vault.key) ? vault.key : null;
        if (key) {
          await db.run(
            'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            [SETTING_VAULT_KEY, key],
          );
          for (const n of vault.notes) await insertVaultNote(db, n);
          summary.vaultNotesAdded = vault.notes.length;
        } else {
          await db.run('DELETE FROM settings WHERE key = ?', [SETTING_VAULT_KEY]);
        }
      }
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

  // Coffre de la sauvegarde : préparé avant la transaction (fichiers, rechiffrement).
  const vaultPlan = await planVaultMerge(db, files, vault, archiveFiles, vaultFiles, options.vaultRekey);
  summary.vaultNotesSkipped = vaultPlan.skipped;

  await db.transaction(async () => {
    if (vaultPlan.adoptKey) {
      await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [SETTING_VAULT_KEY, vaultPlan.adoptKey]);
    }
    for (const n of vaultPlan.notes) {
      await insertVaultNote(db, n);
      summary.vaultNotesAdded++;
    }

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

/** Coffre décrit par une sauvegarde : identifiant de sa clé et nombre de notes. */
export function backupVaultInfo(data: BackupData): { keyId: string; noteCount: number; key: string } | null {
  const record = parseKeyRecord(data.vault?.key ?? null);
  if (!record || !data.vault || data.vault.notes.length === 0) return null;
  return { keyId: record.keyId, noteCount: data.vault.notes.length, key: data.vault.key! };
}

/**
 * Fusion : notes du Coffre de la sauvegarde à ajouter.
 * - pas de Coffre sur le téléphone : il est repris tel quel (même code) ;
 * - même Coffre (même clé) : notes absentes ajoutées telles quelles ;
 * - Coffre différent : notes et images rechiffrées avec la clé du téléphone si
 *   `rekey` est fourni, sinon ignorées (comptées dans `skipped`).
 * Les fichiers sont écrits ici, avant la transaction.
 */
async function planVaultMerge(
  db: Db,
  files: ImageFiles,
  vault: BackupData['vault'],
  archiveFiles: Map<string, Uint8Array>,
  vaultFiles: string[],
  rekey?: VaultRekey,
): Promise<{ adoptKey: string | null; notes: { id: string; data: string; deleted_at?: number | null }[]; skipped: number }> {
  const none = { adoptKey: null, notes: [], skipped: 0 };
  const info = vault ? backupVaultInfo({ vault } as BackupData) : null;
  if (!vault || !info) return none;

  const phone = parseKeyRecord(
    (await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [SETTING_VAULT_KEY]))?.value ?? null,
  );
  const known = new Set(
    (await db.all<{ id: string }>('SELECT id FROM vault_notes UNION SELECT id FROM notes')).map((r) => r.id),
  );
  const fresh = vault.notes.filter((n) => !known.has(n.id));

  async function writeMissingFiles(transform?: (path: string, bytes: Uint8Array) => Promise<Uint8Array | null>) {
    for (const path of vaultFiles) {
      if (await files.read(path)) continue; // déjà présent (même image)
      const bytes = archiveFiles.get(path)!;
      const out = transform ? await transform(path, bytes) : bytes;
      if (out) await files.write(path, out);
    }
  }

  if (!phone || phone.keyId === info.keyId) {
    await writeMissingFiles();
    return { adoptKey: phone ? null : info.key, notes: fresh, skipped: 0 };
  }

  if (!rekey) return { ...none, skipped: fresh.length };

  // Coffre différent : on déchiffre avec la clé de la sauvegarde, on rechiffre avec celle du téléphone.
  const { from, to, crypto } = rekey;
  const notes: { id: string; data: string; deleted_at?: number | null }[] = [];
  for (const n of fresh) {
    const context = `note:${n.id}`;
    const plain = await open(from, fromBase64(n.data), context, crypto);
    notes.push({ id: n.id, data: toBase64(await seal(to, plain, context, crypto)), deleted_at: n.deleted_at });
  }
  await writeMissingFiles(async (path, bytes) => {
    const context = `file:${path.slice('vault/'.length)}`;
    try {
      return await seal(to, await open(from, bytes, context, crypto), context, crypto);
    } catch {
      return null; // image illisible (ex. orpheline d'un autre Coffre) : ignorée
    }
  });
  return { adoptKey: null, notes, skipped: 0 };
}
