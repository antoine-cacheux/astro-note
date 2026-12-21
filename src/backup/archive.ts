import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';

/**
 * Contenu d'une sauvegarde (avant chiffrement) : une archive zip avec
 *   manifest.json  — format, version, date, compteurs
 *   data.json      — dossiers, étiquettes, notes, liens, images (métadonnées)
 *   images/…       — les fichiers images, aux chemins référencés dans data.json
 *   vault/…        — les images du Coffre, restées chiffrées avec la clé du Coffre
 *
 * Le Coffre (V1.4) est exporté tel quel, chiffré : sa clé enveloppée par le
 * code du Coffre et ses notes chiffrées. Le restaurer demande donc le mot de
 * passe de la sauvegarde PUIS le code du Coffre.
 */

export const BACKUP_FORMAT = 'mesnotes-backup';
export const BACKUP_VERSION = 1;

export interface BackupFolder {
  id: string;
  name: string;
  created_at: number;
}
export interface BackupTag {
  id: string;
  name: string;
}
export interface BackupNote {
  id: string;
  title: string;
  /** HTML */
  body: string;
  folder_id: string | null;
  created_at: number;
  updated_at: number;
  /** Absents des sauvegardes antérieures à la V1.2. */
  bg_color?: string | null;
  bg_image?: string | null;
  /** Date de mise à la corbeille ; absente des sauvegardes antérieures à la V1.5. */
  deleted_at?: number | null;
  /** 1 = note épinglée (absent des sauvegardes antérieures à la V1.13). */
  pinned?: number | null;
}
export interface BackupNoteTag {
  note_id: string;
  tag_id: string;
}
export interface BackupImage {
  id: string;
  note_id: string;
  file_path: string;
  width: number | null;
  height: number | null;
  position: number;
  created_at: number;
}

/** Coffre tel que stocké sur le téléphone : tout y est chiffré. */
export interface BackupVault {
  /** Réglage « vault:key » (JSON de VaultKeyRecord), ou null s'il n'y avait pas de Coffre. */
  key: string | null;
  /** deleted_at : corbeille du Coffre (absente des sauvegardes antérieures à la V1.5). */
  notes: { id: string; data: string; deleted_at?: number | null }[];
}

export interface BackupData {
  folders: BackupFolder[];
  tags: BackupTag[];
  notes: BackupNote[];
  noteTags: BackupNoteTag[];
  images: BackupImage[];
  /** Absent des sauvegardes antérieures à la V1.4. */
  vault?: BackupVault;
}

export interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: number;
  /** vaultNotes : absent des sauvegardes antérieures à la V1.4. */
  counts: { notes: number; folders: number; tags: number; images: number; vaultNotes?: number };
}

export type BackupErrorCode =
  | 'not-a-backup'
  | 'unsupported-version'
  | 'wrong-password'
  | 'corrupted'
  | 'empty-backup';

export class BackupError extends Error {
  constructor(
    public readonly code: BackupErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

export function packArchive(
  data: BackupData,
  files: Map<string, Uint8Array>,
  createdAt: number,
): Uint8Array {
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt,
    counts: {
      notes: data.notes.length,
      folders: data.folders.length,
      tags: data.tags.length,
      images: data.images.length,
      vaultNotes: data.vault?.notes.length ?? 0,
    },
  };
  const entries: Zippable = {
    'manifest.json': strToU8(JSON.stringify(manifest)),
    'data.json': strToU8(JSON.stringify(data)),
  };
  for (const [path, bytes] of files) {
    // Les images sont déjà compressées (JPEG…) : on les stocke telles quelles.
    entries[path] = [bytes, { level: 0 }];
  }
  return zipSync(entries, { level: 6 });
}

function isArrayOf(value: unknown, keys: string[]): boolean {
  return (
    Array.isArray(value) &&
    value.every((item) => item && typeof item === 'object' && keys.every((k) => k in item))
  );
}

export function unpackArchive(zip: Uint8Array): {
  manifest: BackupManifest;
  data: BackupData;
  files: Map<string, Uint8Array>;
} {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zip);
  } catch {
    throw new BackupError('corrupted', 'Le contenu de la sauvegarde est illisible.');
  }

  let manifest: BackupManifest;
  let data: BackupData;
  try {
    manifest = JSON.parse(strFromU8(entries['manifest.json']));
    data = JSON.parse(strFromU8(entries['data.json']));
  } catch {
    throw new BackupError('corrupted', 'La sauvegarde est incomplète ou endommagée.');
  }

  if (manifest?.format !== BACKUP_FORMAT) {
    throw new BackupError('not-a-backup', "Ce fichier n'est pas une sauvegarde Astro Note.");
  }
  if (manifest.version > BACKUP_VERSION) {
    throw new BackupError(
      'unsupported-version',
      "Cette sauvegarde vient d'une version plus récente de l'application. Mettez l'application à jour.",
    );
  }
  const valid =
    isArrayOf(data?.folders, ['id', 'name']) &&
    isArrayOf(data?.tags, ['id', 'name']) &&
    isArrayOf(data?.notes, ['id', 'title', 'body']) &&
    isArrayOf(data?.noteTags, ['note_id', 'tag_id']) &&
    isArrayOf(data?.images, ['id', 'note_id', 'file_path']) &&
    (data?.vault === undefined ||
      ((data.vault.key === null || typeof data.vault.key === 'string') && isArrayOf(data.vault.notes, ['id', 'data'])));
  if (!valid) throw new BackupError('corrupted', 'La sauvegarde est incomplète ou endommagée.');

  const files = new Map<string, Uint8Array>();
  for (const [path, bytes] of Object.entries(entries)) {
    if (path.startsWith('images/') || path.startsWith('vault/')) files.set(path, bytes);
  }
  return { manifest, data, files };
}
