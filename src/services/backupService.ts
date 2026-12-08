import * as DocumentPicker from 'expo-document-picker';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BackupError, unpackArchive, type BackupManifest } from '../backup/archive';
import {
  exportArchive,
  importArchive,
  type ImageFiles,
  type ImportMode,
  type ImportSummary,
} from '../backup/backup';
import { decryptBackup, encryptBackup, isEncryptedBackup, type AesGcm, type CryptoDeps } from '../backup/crypto';
import type { Db, Deps } from '../db/types';
import { deleteOrphanImages } from './imageStorage';

/** AES-256-GCM natif (expo-crypto). Format : chiffré ‖ tag de 16 octets. */
const expoAes: AesGcm = {
  async encrypt(key, nonce, plaintext, aad) {
    const k = await AESEncryptionKey.import(key);
    const sealed = await aesEncryptAsync(plaintext, k, {
      nonce: { bytes: nonce },
      tagLength: 16,
      additionalData: aad,
    });
    return sealed.ciphertext({ includeTag: true });
  },
  async decrypt(key, nonce, data, aad) {
    const k = await AESEncryptionKey.import(key);
    const sealed = AESSealedData.fromParts(nonce, data, 16);
    return aesDecryptAsync(sealed, k, { output: 'bytes', additionalData: aad });
  },
};

const cryptoDeps: CryptoDeps = { aes: expoAes, randomBytes: getRandomBytes };

/** Accès aux images dans le dossier privé de l'app. */
const appImageFiles: ImageFiles = {
  async read(path) {
    const file = new File(Paths.document, path);
    return file.exists ? file.bytes() : null;
  },
  async write(path, bytes) {
    const file = new File(Paths.document, path);
    file.create({ intermediates: true, overwrite: true });
    await file.write(bytes);
  },
};

/** Étape affichée à l'écran ; null = rien à afficher (ex. menu de partage ouvert). */
export type Step = { label: string; progress?: number } | null;

function exportsDir(): Directory {
  const dir = new Directory(Paths.cache, 'exports');
  if (dir.exists) dir.delete(); // on ne garde jamais d'anciennes sauvegardes en cache
  dir.create({ intermediates: true });
  return dir;
}

function fileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `astro-note-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.mesnotes`;
}

/**
 * Exporte toutes les données dans un fichier chiffré, puis ouvre le menu de
 * partage Android / iOS (Google Drive, Fichiers, e-mail…). L'app elle-même
 * n'envoie rien : c'est l'app choisie par l'utilisateur qui reçoit le fichier.
 */
/**
 * Crée le fichier de sauvegarde chiffré. Le partage se fait ensuite avec
 * shareBackup, en dehors de la file d'écriture : tant que le menu de partage
 * est ouvert, les notes doivent pouvoir continuer à s'enregistrer.
 */
export async function createBackupFile(
  db: Db,
  password: string,
  onStep: (step: Step) => void,
): Promise<{ uri: string; noteCount: number; missingImages: number }> {
  onStep({ label: 'Préparation des notes et des images…' });
  const { archive, missingImages, noteCount } = await exportArchive(db, appImageFiles, Date.now());

  onStep({ label: 'Chiffrement…', progress: 0 });
  const encrypted = await encryptBackup(archive, password, cryptoDeps, {
    onProgress: (progress) => onStep({ label: 'Chiffrement…', progress }),
  });

  const file = new File(exportsDir(), fileName(new Date()));
  file.create();
  await file.write(encrypted);

  return { uri: file.uri, noteCount, missingImages };
}

/** Ouvre le menu de partage d'Android (Drive, Fichiers…) pour le fichier créé. */
export async function shareBackup(uri: string): Promise<void> {
  await Sharing.shareAsync(uri, {
    mimeType: 'application/octet-stream',
    dialogTitle: 'Enregistrer la sauvegarde',
  });
}

/**
 * Ouvre le sélecteur de fichiers. Renvoie le contenu, ou null si annulé.
 * Le fichier est lu là où l'app qui le fournit (Drive, Fichiers…) le met à
 * disposition (URI content://), sans copie : dans Expo Go, la copie faite par le
 * sélecteur atterrit hors du dossier du projet et sa lecture est refusée.
 * Ne jamais supprimer ce fichier : c'est l'original de l'utilisateur.
 */
export async function pickBackupFile(): Promise<Uint8Array | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
  if (result.canceled || result.assets.length === 0) return null;
  const bytes = await new File(result.assets[0].uri).bytes();
  if (!isEncryptedBackup(bytes)) {
    throw new BackupError('not-a-backup', "Ce fichier n'est pas une sauvegarde Astro Note.");
  }
  return bytes;
}

/** Déchiffre une sauvegarde et lit son contenu, sans rien modifier. */
export async function openBackup(
  fileBytes: Uint8Array,
  password: string,
  onStep: (step: Step) => void,
): Promise<{ archive: Uint8Array; manifest: BackupManifest }> {
  onStep({ label: 'Déchiffrement…', progress: 0 });
  const archive = await decryptBackup(fileBytes, password, cryptoDeps, {
    onProgress: (progress) => onStep({ label: 'Déchiffrement…', progress }),
  });
  return { archive, manifest: unpackArchive(archive).manifest };
}

/** Copie de secours de l'état d'avant le dernier « Tout remplacer » (dossier privé de l'app). */
function safetyFile(): File {
  return new File(Paths.document, 'securite', 'avant-dernier-import.zip');
}

/** Date de la copie de secours, ou null s'il n'y en a pas. */
export function safetyCopyDate(): number | null {
  const file = safetyFile();
  return file.exists ? (file.modificationTime ?? null) : null;
}

async function replaceFrom(db: Db, deps: Deps, archive: Uint8Array, allowEmpty = false) {
  const summary = await importArchive(db, appImageFiles, archive, 'replace', deps, { allowEmpty });
  // Fichiers à garder : images du texte ET photos de fond.
  const rows = await db.all<{ path: string }>(
    'SELECT file_path AS path FROM note_images UNION SELECT bg_image AS path FROM notes WHERE bg_image IS NOT NULL',
  );
  deleteOrphanImages(rows.map((r) => r.path));
  return summary;
}

/**
 * Importe une sauvegarde déjà ouverte. Avant « Tout remplacer », l'état actuel
 * est copié dans le dossier privé de l'app pour pouvoir l'annuler.
 */
export async function applyBackup(
  db: Db,
  deps: Deps,
  archive: Uint8Array,
  mode: ImportMode,
  onStep: (step: Step) => void,
): Promise<ImportSummary> {
  if (mode === 'merge') {
    onStep({ label: 'Fusion…' });
    return importArchive(db, appImageFiles, archive, 'merge', deps);
  }
  onStep({ label: 'Copie de secours des notes actuelles…' });
  const current = await exportArchive(db, appImageFiles, Date.now());
  const file = safetyFile();
  file.create({ intermediates: true, overwrite: true });
  await file.write(current.archive);
  onStep({ label: 'Restauration…' });
  return replaceFrom(db, deps, archive);
}

/** Revient à l'état d'avant le dernier « Tout remplacer ». */
export async function undoLastReplace(db: Db, deps: Deps, onStep: (step: Step) => void) {
  onStep({ label: 'Retour à l’état précédent…' });
  const archive = await safetyFile().bytes();
  // La copie de secours peut ne contenir aucune note (téléphone vide avant le
  // remplacement) : y revenir est alors voulu.
  const summary = await replaceFrom(db, deps, archive, true);
  safetyFile().delete();
  return summary;
}
