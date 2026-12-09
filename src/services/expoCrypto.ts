import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import type { AesGcm, CryptoDeps } from '../backup/crypto';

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

export const cryptoDeps: CryptoDeps = { aes: expoAes, randomBytes: getRandomBytes };
