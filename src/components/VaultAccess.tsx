import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRepos, useVault } from '../data/RepoProvider';
import { enqueueWrite } from '../data/writeQueue';
import { ValidationError } from '../domain/models';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { ThemeIcon } from './ThemeIcon';
import {
  biometricAvailable,
  biometricEnabled,
  enableBiometric,
  openVaultSession,
  readBiometricKey,
} from '../vault/session';
import { MIN_VAULT_CODE_LENGTH, VaultError, type VaultKeyRecord } from '../vault/vaultCrypto';

type State =
  | { kind: 'loading' }
  | { kind: 'setup' }
  | { kind: 'unlock'; record: VaultKeyRecord; biometric: boolean };

/**
 * Ouverture du Coffre (empreinte ou code), ou création au premier usage.
 * `onOpened` est appelé une fois le Coffre ouvert.
 */
export function VaultAccess({ onOpened, compact = false }: { onOpened?: () => void; compact?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const vault = useVault();
  const repos = useRepos();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  /** L'empreinte a été refusée par Android (clé effacée) : la réactiver après le code. */
  const bioInvalidated = useRef(false);
  const autoTried = useRef(false);

  const opened = useCallback(
    (key: Uint8Array) => {
      openVaultSession(key);
      // Ménage des images chiffrées devenues inutiles (supprimées d'une note…).
      enqueueWrite(() => vault.deleteOrphanFiles()).catch((e) => console.warn('Ménage du Coffre', e));
      onOpened?.();
    },
    [vault, onOpened],
  );

  const tryBiometric = useCallback(
    async (record: VaultKeyRecord) => {
      const result = await readBiometricKey(record);
      if ('key' in result) {
        opened(result.key);
        return;
      }
      if (result.error === 'invalidated') {
        bioInvalidated.current = true;
        setError("L'empreinte doit être réactivée (empreintes modifiées sur le téléphone) : saisissez votre code.");
      }
    },
    [opened],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const record = await vault.keyRecord();
      if (cancelled) return;
      if (!record) {
        setState({ kind: 'setup' });
        return;
      }
      const biometric = biometricAvailable() && (await biometricEnabled(record, repos.settings));
      if (cancelled) return;
      setState({ kind: 'unlock', record, biometric });
      if (biometric && !autoTried.current) {
        autoTried.current = true;
        await tryBiometric(record);
      }
    })().catch((e) => console.error('Coffre', e));
    return () => {
      cancelled = true;
    };
  }, [vault, repos, tryBiometric]);

  async function unlockWithCode() {
    if (state.kind !== 'unlock' || !code || progress !== null) return;
    setError(null);
    setProgress(0);
    try {
      const key = await vault.unlockWithCode(code, setProgress);
      setProgress(null);
      if (state.biometric && bioInvalidated.current) {
        try {
          await enableBiometric(key, state.record.keyId, repos.settings);
        } catch (e) {
          console.warn("Réactivation de l'empreinte", e);
        }
      }
      opened(key);
    } catch (e) {
      setProgress(null);
      setCode('');
      if (e instanceof VaultError && e.code === 'wrong-code') setError('Code incorrect.');
      else {
        console.error('Ouverture du Coffre', e);
        setError("Le Coffre n'a pas pu être ouvert.");
      }
    }
  }

  async function create() {
    if (progress !== null) return;
    if (code.length < MIN_VAULT_CODE_LENGTH) {
      setError(`Au moins ${MIN_VAULT_CODE_LENGTH} caractères.`);
      return;
    }
    if (code !== confirm) {
      setError('Les deux codes ne sont pas identiques.');
      return;
    }
    setError(null);
    setProgress(0);
    try {
      const key = await enqueueWrite(() => vault.setup(code, setProgress));
      const record = (await vault.keyRecord())!;
      setProgress(null);
      openVaultSession(key);
      const done = () => onOpened?.();
      if (biometricAvailable()) {
        Alert.alert(
          "Ouvrir avec l'empreinte ?",
          "Le Coffre pourra s'ouvrir avec votre empreinte. Le code restera nécessaire si vous ajoutez une empreinte au téléphone.",
          [
            { text: 'Plus tard', style: 'cancel', onPress: done },
            {
              text: 'Activer',
              onPress: () =>
                enableBiometric(key, record.keyId, repos.settings)
                  .catch((e) => console.warn("Activation de l'empreinte", e))
                  .finally(done),
            },
          ],
        );
      } else done();
    } catch (e) {
      setProgress(null);
      console.error('Création du Coffre', e);
      setError(e instanceof ValidationError ? e.message : "Le Coffre n'a pas pu être créé.");
    }
  }

  if (state.kind === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={t.colors.accent} />
      </View>
    );
  }

  const setup = state.kind === 'setup';
  const busy = progress !== null;

  return (
    <View style={[styles.box, compact && { paddingTop: 0 }]}>
      <View style={styles.iconCircle}>
        {t.iconSet === 'material' ? (
          <MaterialIcons name={setup ? 'enhanced-encryption' : 'lock'} size={36} color={t.colors.accent} />
        ) : (
          <ThemeIcon name="lock" size={40} color={t.colors.accent} />
        )}
      </View>
      <Text style={styles.title}>{setup ? 'Créer le Coffre' : 'Coffre verrouillé'}</Text>
      {setup ? (
        <Text style={styles.text}>
          Les notes rangées dans le Coffre sont chiffrées sur le téléphone avec ce code (au moins{' '}
          {MIN_VAULT_CODE_LENGTH} caractères).{' '}
          <Text style={styles.warning}>
            Si vous oubliez le code, les notes du Coffre sont perdues, sauf à restaurer une sauvegarde
            dont vous connaissez le code.
          </Text>
        </Text>
      ) : (
        <Text style={styles.text}>Saisissez le code du Coffre{state.biometric ? ' ou utilisez votre empreinte' : ''}.</Text>
      )}

      <View style={styles.inputRow}>
        <TextInput
          autoFocus={!(state.kind === 'unlock' && state.biometric)}
          value={code}
          onChangeText={(v) => {
            setCode(v);
            setError(null);
          }}
          placeholder={setup ? 'Nouveau code' : 'Code du Coffre'}
          placeholderTextColor={t.colors.textMuted}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          style={styles.input}
          returnKeyType={setup ? 'next' : 'done'}
          onSubmitEditing={setup ? undefined : unlockWithCode}
        />
        <Pressable onPress={() => setVisible((v) => !v)} hitSlop={8} accessibilityLabel="Afficher le code">
          <MaterialIcons name={visible ? 'visibility-off' : 'visibility'} size={22} color={t.colors.textMuted} />
        </Pressable>
      </View>
      {setup && (
        <View style={styles.inputRow}>
          <TextInput
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setError(null);
            }}
            placeholder="Confirmer le code"
            placeholderTextColor={t.colors.textMuted}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={create}
          />
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}

      {busy ? (
        <View style={styles.progress}>
          <ActivityIndicator color={t.colors.accent} />
          <Text style={styles.text}>{setup ? 'Création' : 'Ouverture'}… {Math.round((progress ?? 0) * 100)} %</Text>
        </View>
      ) : (
        <Pressable
          onPress={setup ? create : unlockWithCode}
          style={({ pressed }) => [styles.primary, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>{setup ? 'Créer le Coffre' : 'Ouvrir'}</Text>
        </Pressable>
      )}
      {state.kind === 'unlock' && state.biometric && !busy && (
        <Pressable
          onPress={() => tryBiometric(state.record).catch((e) => console.error(e))}
          style={styles.secondary}
          accessibilityRole="button"
        >
          <MaterialIcons name="fingerprint" size={24} color={t.colors.accent} />
          <Text style={styles.secondaryText}>Utiliser l’empreinte</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  center: { padding: space.xl, alignItems: 'center' },
  box: { padding: space.xl, gap: space.md, alignItems: 'stretch' },
  iconCircle: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentSoft,
  },
  title: { fontSize: 20, fontWeight: '700', color: t.colors.text, textAlign: 'center', fontFamily: t.fonts.bold },
  text: { color: t.colors.textMuted, lineHeight: 20 },
  warning: { color: t.colors.danger, fontWeight: '600' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.sm,
    paddingRight: space.md,
    backgroundColor: t.colors.surface,
  },
  input: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: 16, color: t.colors.text },
  error: { color: t.colors.danger },
  progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.sm },
  primary: {
    backgroundColor: t.colors.accent,
    borderRadius: t.radius.md,
    paddingVertical: space.md,
    alignItems: 'center',
  },
  primaryText: { color: t.colors.onAccent, fontSize: 16, fontWeight: '600' },
  secondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.sm },
  secondaryText: { color: t.colors.accent, fontSize: 15, fontWeight: '600' },
}));

/**
 * Écran plein de création / ouverture du Coffre. Le clavier ne cache jamais le
 * bouton : le contenu est décalé de sa hauteur et défile jusqu'en bas (sur
 * Android bord à bord, KeyboardAvoidingView ne suffit pas).
 */
export function VaultAccessScreen() {
  const keyboard = useKeyboardHeight();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (keyboard === 0) return;
    const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [keyboard]);
  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: keyboard }}
    >
      <VaultAccess />
    </ScrollView>
  );
}
