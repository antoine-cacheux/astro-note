import { scryptAsync } from '@noble/hashes/scrypt.js';
import { ValidationError } from '../domain/models';
import { BackupError } from './archive';

/**
 * Fichier .mesnotes chiffré :
 *
 *   octets  contenu
 *   0–7     « MESNOTES » (signature)
 *   8       version du conteneur (1)
 *   9       algorithme de dérivation de clé (1 = scrypt)
 *   10–12   paramètres scrypt : log2(N), r, p
 *   13–28   sel (16 octets aléatoires)
 *   29–40   nonce AES-GCM (12 octets aléatoires)
 *   41–…    archive chiffrée en AES-256-GCM, suivie du tag d'authentification (16 octets)
 *
 * L'en-tête (octets 0–40) est authentifié (« additional data ») : toute
 * modification est détectée au déchiffrement, comme un mauvais mot de passe.
 */

export interface AesGcm {
  /** Renvoie chiffré ‖ tag (16 octets). */
  encrypt(key: Uint8Array, nonce: Uint8Array, plaintext: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  /** Doit lever une erreur si l'authentification échoue. */
  decrypt(key: Uint8Array, nonce: Uint8Array, data: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
}

export interface CryptoDeps {
  aes: AesGcm;
  randomBytes: (length: number) => Uint8Array;
}

export interface KdfParams {
  logN: number;
  r: number;
  p: number;
}

/** scrypt N = 2^15, r = 8 : ~32 Mo de mémoire, quelques secondes sur téléphone. */
export const DEFAULT_KDF: KdfParams = { logN: 15, r: 8, p: 1 };
export const MIN_PASSWORD_LENGTH = 8;

const MAGIC = [0x4d, 0x45, 0x53, 0x4e, 0x4f, 0x54, 0x45, 0x53]; // MESNOTES
const CONTAINER_VERSION = 1;
const KDF_SCRYPT = 1;
const SALT_LENGTH = 16;
const NONCE_LENGTH = 12;
const HEADER_LENGTH = 8 + 1 + 1 + 3 + SALT_LENGTH + NONCE_LENGTH; // 41

export function validatePassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(
      `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
    );
  }
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
  kdf: KdfParams,
  onProgress?: (p: number) => void,
): Promise<Uint8Array> {
  return scryptAsync(password.normalize('NFC'), salt, {
    N: 2 ** kdf.logN,
    r: kdf.r,
    p: kdf.p,
    dkLen: 32,
    asyncTick: 20,
    onProgress,
  });
}

export function isEncryptedBackup(file: Uint8Array): boolean {
  return file.length > HEADER_LENGTH && MAGIC.every((b, i) => file[i] === b);
}

export async function encryptBackup(
  plaintext: Uint8Array,
  password: string,
  deps: CryptoDeps,
  options: { kdf?: KdfParams; onProgress?: (p: number) => void } = {},
): Promise<Uint8Array> {
  validatePassword(password);
  const kdf = options.kdf ?? DEFAULT_KDF;
  const salt = deps.randomBytes(SALT_LENGTH);
  const nonce = deps.randomBytes(NONCE_LENGTH);

  const header = new Uint8Array(HEADER_LENGTH);
  header.set(MAGIC, 0);
  header.set([CONTAINER_VERSION, KDF_SCRYPT, kdf.logN, kdf.r, kdf.p], 8);
  header.set(salt, 13);
  header.set(nonce, 13 + SALT_LENGTH);

  const key = await deriveKey(password, salt, kdf, options.onProgress);
  const sealed = await deps.aes.encrypt(key, nonce, plaintext, header);

  const out = new Uint8Array(HEADER_LENGTH + sealed.length);
  out.set(header, 0);
  out.set(sealed, HEADER_LENGTH);
  return out;
}

export async function decryptBackup(
  file: Uint8Array,
  password: string,
  deps: CryptoDeps,
  options: { onProgress?: (p: number) => void } = {},
): Promise<Uint8Array> {
  if (!isEncryptedBackup(file)) {
    throw new BackupError('not-a-backup', "Ce fichier n'est pas une sauvegarde Astro Note.");
  }
  const version = file[8];
  const kdfType = file[9];
  if (version !== CONTAINER_VERSION || kdfType !== KDF_SCRYPT) {
    throw new BackupError(
      'unsupported-version',
      "Cette sauvegarde vient d'une version plus récente de l'application. Mettez l'application à jour.",
    );
  }
  const kdf: KdfParams = { logN: file[10], r: file[11], p: file[12] };
  if (kdf.logN < 10 || kdf.logN > 20 || kdf.r < 1 || kdf.r > 16 || kdf.p < 1 || kdf.p > 4) {
    throw new BackupError('corrupted', 'La sauvegarde est endommagée.');
  }
  const header = file.subarray(0, HEADER_LENGTH);
  const salt = file.subarray(13, 13 + SALT_LENGTH);
  const nonce = file.subarray(13 + SALT_LENGTH, HEADER_LENGTH);
  const sealed = file.subarray(HEADER_LENGTH);

  const key = await deriveKey(password, salt, kdf, options.onProgress);
  try {
    return await deps.aes.decrypt(key, nonce, sealed, header);
  } catch (e) {
    console.warn('[backup] déchiffrement refusé', e);
    throw new BackupError(
      'wrong-password',
      'Mot de passe incorrect, ou fichier modifié depuis la sauvegarde.',
    );
  }
}
