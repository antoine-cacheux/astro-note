import { webcrypto } from 'node:crypto';
import type { ImageFiles } from '../../src/backup/backup';
import type { AesGcm, CryptoDeps } from '../../src/backup/crypto';
import type { VaultFiles } from '../../src/vault/vaultRepo';

/** Copie dans un ArrayBuffer « classique », attendu par les types de WebCrypto. */
const buf = (u: Uint8Array) => new Uint8Array(u) as Uint8Array<ArrayBuffer>;

/** AES-GCM de Node (WebCrypto) : même format que expo-crypto (chiffré ‖ tag 16 octets). */
export const nodeAes: AesGcm = {
  async encrypt(key, nonce, plaintext, aad) {
    const k = await webcrypto.subtle.importKey('raw', buf(key), 'AES-GCM', false, ['encrypt']);
    return new Uint8Array(
      await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv: buf(nonce), additionalData: buf(aad) }, k, buf(plaintext)),
    );
  },
  async decrypt(key, nonce, data, aad) {
    const k = await webcrypto.subtle.importKey('raw', buf(key), 'AES-GCM', false, ['decrypt']);
    return new Uint8Array(
      await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: buf(nonce), additionalData: buf(aad) }, k, buf(data)),
    );
  },
};

export const cryptoDeps: CryptoDeps = {
  aes: nodeAes,
  randomBytes: (n) => webcrypto.getRandomValues(new Uint8Array(n)),
};

/** Paramètres scrypt allégés pour que les tests restent rapides. */
export const FAST_KDF = { logN: 10, r: 8, p: 1 };

/** Système de fichiers en mémoire (chemins relatifs « dossier/nom »). */
export function memoryFiles(
  initial: Record<string, number[]> = {},
): ImageFiles & VaultFiles & { store: Map<string, Uint8Array> } {
  const store = new Map<string, Uint8Array>(Object.entries(initial).map(([k, v]) => [k, new Uint8Array(v)]));
  return {
    store,
    async read(path) {
      return store.get(path) ?? null;
    },
    async write(path, bytes) {
      store.set(path, bytes);
    },
    async remove(path) {
      store.delete(path);
    },
    async exists(path) {
      return store.has(path);
    },
    async list(dir) {
      return [...store.keys()].filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1));
    },
  };
}
