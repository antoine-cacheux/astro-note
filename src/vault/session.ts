import * as ScreenCapture from 'expo-screen-capture';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { whenWritesIdle } from '../data/writeQueue';
import type { SettingsRepo } from '../repositories/settings';
import { deleteDirectory } from '../services/imageStorage';
import { cryptoDeps } from '../services/expoCrypto';
import { OPEN_DIR } from './vaultRepo';
import { fromBase64, isMasterKeyOf, toBase64, type VaultKeyRecord } from './vaultCrypto';

/**
 * Session du Coffre : la clé maîtresse n'existe qu'en mémoire, tant que le
 * Coffre est ouvert. Il se referme dès que l'app passe en arrière-plan (sauf
 * pendant un choix de photo lancé depuis l'app), et les images déchiffrées
 * sont alors effacées.
 */

let masterKey: Uint8Array | null = null;
/** > 0 : une activité lancée par l'app (galerie, appareil photo) est au premier plan. */
let keepOpen = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getVaultKey(): Uint8Array | null {
  return masterKey;
}

export function isVaultOpen(): boolean {
  return masterKey !== null;
}

export function openVaultSession(key: Uint8Array): void {
  masterKey = key;
  // Pas de capture d'écran, et aperçu masqué dans les apps récentes (FLAG_SECURE).
  ScreenCapture.preventScreenCaptureAsync('vault').catch((e) => console.warn('Protection écran', e));
  emit();
}

/** Ferme le Coffre, après les écritures en cours (qui ont besoin de la clé). */
export async function lockVault(): Promise<void> {
  if (!masterKey) return;
  await whenWritesIdle();
  masterKey?.fill(0);
  masterKey = null;
  deleteDirectory(OPEN_DIR);
  ScreenCapture.allowScreenCaptureAsync('vault').catch((e) => console.warn('Protection écran', e));
  emit();
}

/** Garde le Coffre ouvert pendant une action qui fait passer l'app en arrière-plan (galerie…). */
export async function keepVaultOpenDuring<T>(task: () => Promise<T>): Promise<T> {
  keepOpen++;
  try {
    return await task();
  } finally {
    // Le retour au premier plan arrive juste après : on attend un peu avant de réarmer.
    setTimeout(() => {
      keepOpen--;
    }, 1000);
  }
}

let autoLockStarted = false;

/** À appeler une fois au démarrage : fermeture automatique en quittant l'app. */
export function startVaultAutoLock(): void {
  if (autoLockStarted) return;
  autoLockStarted = true;
  // Images déchiffrées laissées par un arrêt brutal de l'app.
  deleteDirectory(OPEN_DIR);
  AppState.addEventListener('change', (state) => {
    if (state !== 'background' || keepOpen > 0 || !masterKey) return;
    // Laisse d'abord les écrans enregistrer la note en cours (même tour d'événements).
    setTimeout(() => {
      lockVault().catch((e) => console.error('Fermeture du Coffre', e));
    }, 0);
  });
}

export function useVaultOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isVaultOpen,
  );
}

// --- Empreinte ------------------------------------------------------------------

const BIO_ITEM = 'astronote.vaultKey';
const BIO_OPTIONS: SecureStore.SecureStoreOptions = {
  requireAuthentication: true,
  authenticationPrompt: 'Ouvrir le Coffre',
};
/** Réglage : identifiant du Coffre dont la clé est gardée derrière l'empreinte. */
export const SETTING_VAULT_BIOMETRIC = 'vault:biometric';

export function biometricAvailable(): boolean {
  try {
    return SecureStore.canUseBiometricAuthentication();
  } catch {
    return false;
  }
}

/** Garde une copie de la clé dans le Keystore d'Android, lisible après l'empreinte. */
export async function enableBiometric(key: Uint8Array, keyId: string, settings: SettingsRepo): Promise<void> {
  // La fenêtre d'empreinte peut faire passer l'app en arrière-plan : le Coffre ouvert le reste.
  await keepVaultOpenDuring(() => SecureStore.setItemAsync(BIO_ITEM, toBase64(key), BIO_OPTIONS));
  await settings.set(SETTING_VAULT_BIOMETRIC, keyId);
}

export async function disableBiometric(settings: SettingsRepo): Promise<void> {
  await settings.remove(SETTING_VAULT_BIOMETRIC);
  try {
    await SecureStore.deleteItemAsync(BIO_ITEM, BIO_OPTIONS);
  } catch (e) {
    console.warn('Suppression de la clé (empreinte)', e);
  }
}

export async function biometricEnabled(record: VaultKeyRecord | null, settings: SettingsRepo): Promise<boolean> {
  return !!record && (await settings.get(SETTING_VAULT_BIOMETRIC)) === record.keyId;
}

/**
 * Lit la clé avec l'empreinte.
 * - « invalidated » : Android a effacé la clé (empreinte ajoutée…) ou elle ne
 *   correspond plus au Coffre (restauration d'une sauvegarde) : le code est nécessaire ;
 * - « cancelled » : l'utilisateur a annulé, ou trop d'essais.
 */
export async function readBiometricKey(
  record: VaultKeyRecord,
): Promise<{ key: Uint8Array } | { error: 'invalidated' | 'cancelled' }> {
  let value: string | null;
  try {
    value = await SecureStore.getItemAsync(BIO_ITEM, BIO_OPTIONS);
  } catch (e) {
    console.warn('Empreinte', e);
    return { error: 'cancelled' };
  }
  if (!value) return { error: 'invalidated' };
  const key = fromBase64(value);
  if (!(await isMasterKeyOf(key, record, cryptoDeps))) return { error: 'invalidated' };
  return { key };
}
