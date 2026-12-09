import { scryptAsync } from '@noble/hashes/scrypt.js';
import type { CryptoDeps, KdfParams } from '../backup/crypto';
import { ValidationError } from '../domain/models';

/**
 * Clés du Coffre.
 *
 * Une clé maîtresse aléatoire (32 octets) chiffre les notes et les images du
 * Coffre (AES-256-GCM). Elle n'est jamais stockée en clair : elle est
 * « enveloppée » (chiffrée) par une clé dérivée du code du Coffre (scrypt).
 * Changer de code ne fait donc que ré-envelopper la clé maîtresse, sans
 * rechiffrer les notes.
 *
 * Une copie de la clé maîtresse peut aussi être gardée dans le Keystore
 * d'Android, lisible seulement après l'empreinte (voir biometric.ts).
 */

export const MIN_VAULT_CODE_LENGTH = 6;

/** scrypt N = 2^15, r = 8 : comme les sauvegardes (~32 Mo, quelques secondes). */
export const VAULT_KDF: KdfParams = { logN: 15, r: 8, p: 1 };

const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const NONCE_LENGTH = 12;
const CHECK_TEXT = 'astro-note-coffre';

/** Enregistrement stocké en base (réglage « vault:key ») : rien n'y est en clair. */
export interface VaultKeyRecord {
  v: 1;
  /** Identifiant aléatoire du Coffre : deux Coffres différents ont deux clés différentes. */
  keyId: string;
  kdf: KdfParams;
  salt: string;
  /** nonce ‖ clé maîtresse chiffrée ‖ tag, en base64. */
  wrapped: string;
  /** Texte connu chiffré avec la clé maîtresse : vérifie qu'une clé est la bonne. */
  check: string;
}

export class VaultError extends Error {
  constructor(
    public readonly code: 'wrong-code' | 'locked' | 'no-vault' | 'corrupted',
    message: string,
  ) {
    super(message);
    this.name = 'VaultError';
  }
}

// --- base64 (sans dépendance : Hermes et Node n'ont pas la même API) --------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Map([...B64].map((c, i) => [c, i]));

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let j = 0;
  for (const char of clean) {
    const value = B64_INDEX.get(char);
    if (value === undefined) throw new VaultError('corrupted', 'Données du Coffre illisibles.');
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (buffer >> bits) & 0xff;
    }
  }
  return out;
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// --- Chiffrement de données avec la clé maîtresse ---------------------------

/**
 * Chiffre des octets : nonce (12) ‖ chiffré ‖ tag (16).
 * `context` (ex. identifiant de la note) est authentifié : un chiffré déplacé
 * vers une autre note ou un autre fichier est refusé.
 */
export async function seal(
  key: Uint8Array,
  plaintext: Uint8Array,
  context: string,
  deps: CryptoDeps,
): Promise<Uint8Array> {
  const nonce = deps.randomBytes(NONCE_LENGTH);
  const sealed = await deps.aes.encrypt(key, nonce, plaintext, encoder.encode(context));
  const out = new Uint8Array(NONCE_LENGTH + sealed.length);
  out.set(nonce, 0);
  out.set(sealed, NONCE_LENGTH);
  return out;
}

export async function open(
  key: Uint8Array,
  data: Uint8Array,
  context: string,
  deps: CryptoDeps,
): Promise<Uint8Array> {
  if (data.length < NONCE_LENGTH + 16) throw new VaultError('corrupted', 'Données du Coffre endommagées.');
  try {
    return await deps.aes.decrypt(key, data.subarray(0, NONCE_LENGTH), data.subarray(NONCE_LENGTH), encoder.encode(context));
  } catch {
    throw new VaultError('corrupted', 'Données du Coffre endommagées ou clé incorrecte.');
  }
}

export async function sealJson(key: Uint8Array, value: unknown, context: string, deps: CryptoDeps): Promise<string> {
  return toBase64(await seal(key, encoder.encode(JSON.stringify(value)), context, deps));
}

export async function openJson<T>(key: Uint8Array, data: string, context: string, deps: CryptoDeps): Promise<T> {
  return JSON.parse(decoder.decode(await open(key, fromBase64(data), context, deps))) as T;
}

// --- Code du Coffre et clé maîtresse ----------------------------------------

export function validateVaultCode(code: string): void {
  if (code.length < MIN_VAULT_CODE_LENGTH) {
    throw new ValidationError(`Le code du Coffre doit contenir au moins ${MIN_VAULT_CODE_LENGTH} caractères.`);
  }
}

async function deriveWrappingKey(
  code: string,
  salt: Uint8Array,
  kdf: KdfParams,
  onProgress?: (p: number) => void,
): Promise<Uint8Array> {
  return scryptAsync(code.normalize('NFC'), salt, {
    N: 2 ** kdf.logN,
    r: kdf.r,
    p: kdf.p,
    dkLen: KEY_LENGTH,
    asyncTick: 20,
    onProgress,
  });
}

/** Enveloppe une clé maîtresse existante avec un (nouveau) code. */
export async function wrapMasterKey(
  masterKey: Uint8Array,
  keyId: string,
  code: string,
  deps: CryptoDeps,
  options: { kdf?: KdfParams; onProgress?: (p: number) => void } = {},
): Promise<VaultKeyRecord> {
  validateVaultCode(code);
  const kdf = options.kdf ?? VAULT_KDF;
  const salt = deps.randomBytes(SALT_LENGTH);
  const wrappingKey = await deriveWrappingKey(code, salt, kdf, options.onProgress);
  return {
    v: 1,
    keyId,
    kdf,
    salt: toBase64(salt),
    wrapped: toBase64(await seal(wrappingKey, masterKey, `vault-key:${keyId}`, deps)),
    check: toBase64(await seal(masterKey, encoder.encode(CHECK_TEXT), `vault-check:${keyId}`, deps)),
  };
}

/** Crée un nouveau Coffre : clé maîtresse aléatoire, enveloppée par le code. */
export async function createMasterKey(
  code: string,
  deps: CryptoDeps,
  options: { kdf?: KdfParams; onProgress?: (p: number) => void } = {},
): Promise<{ masterKey: Uint8Array; record: VaultKeyRecord }> {
  validateVaultCode(code);
  const masterKey = deps.randomBytes(KEY_LENGTH);
  const keyId = toHex(deps.randomBytes(8));
  return { masterKey, record: await wrapMasterKey(masterKey, keyId, code, deps, options) };
}

/** Retrouve la clé maîtresse à partir du code. Code faux : VaultError « wrong-code ». */
export async function unwrapMasterKey(
  code: string,
  record: VaultKeyRecord,
  deps: CryptoDeps,
  options: { onProgress?: (p: number) => void } = {},
): Promise<Uint8Array> {
  const wrappingKey = await deriveWrappingKey(code, fromBase64(record.salt), record.kdf, options.onProgress);
  try {
    return await open(wrappingKey, fromBase64(record.wrapped), `vault-key:${record.keyId}`, deps);
  } catch {
    throw new VaultError('wrong-code', 'Code incorrect.');
  }
}

/** Vérifie qu'une clé (ex. lue dans le Keystore) est bien celle de ce Coffre. */
export async function isMasterKeyOf(key: Uint8Array, record: VaultKeyRecord, deps: CryptoDeps): Promise<boolean> {
  try {
    const text = await open(key, fromBase64(record.check), `vault-check:${record.keyId}`, deps);
    return decoder.decode(text) === CHECK_TEXT;
  } catch {
    return false;
  }
}

export function parseKeyRecord(json: string | null): VaultKeyRecord | null {
  if (!json) return null;
  try {
    const r = JSON.parse(json) as VaultKeyRecord;
    if (r?.v !== 1 || !r.keyId || !r.salt || !r.wrapped || !r.check || !r.kdf) return null;
    const { logN, r: blockSize, p } = r.kdf;
    // Paramètres raisonnables seulement (un enregistrement trafiqué ne doit pas bloquer l'app).
    if (!(logN >= 10 && logN <= 20 && blockSize >= 1 && blockSize <= 16 && p >= 1 && p <= 4)) return null;
    return r;
  } catch {
    return null;
  }
}
