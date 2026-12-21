import Icon from '../../ui/Icon';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { PageHeader } from '../../components/PageHeader';
import { PasswordDialog } from '../../components/PasswordDialog';
import { ProgressModal } from '../../components/ProgressModal';
import { useIslandInset } from '../../components/IslandTabBar';
import { ThemePicker } from '../../components/ThemePicker';
import { VaultCodeDialog } from '../../components/VaultCodeDialog';
import { VaultUnlockModal } from '../../components/VaultUnlockModal';
import { BackupError, unpackArchive } from '../../backup/archive';
import { backupVaultInfo, type ImportMode, type ImportSummary, type VaultRekey } from '../../backup/backup';
import { deps, useDb, useRepos, useVault } from '../../data/RepoProvider';
import { cryptoDeps } from '../../services/expoCrypto';
import {
  biometricAvailable,
  biometricEnabled,
  disableBiometric,
  enableBiometric,
  getVaultKey,
  isVaultOpen,
  lockVault,
  useVaultOpen,
} from '../../vault/session';
import { parseKeyRecord, unwrapMasterKey, VaultError, type VaultKeyRecord } from '../../vault/vaultCrypto';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import { formatDaysAgo } from '../../domain/format';
import { SETTING_LAST_BACKUP } from '../../repositories/settings';
import {
  applyBackup,
  createBackupFile,
  shareBackup,
  openBackup,
  pickBackupFile,
  safetyCopyDate,
  undoLastReplace,
  type Step,
} from '../../services/backupService';
import type { BackupManifest } from '../../backup/archive';
import { space } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';

type PasswordRequest =
  | { mode: 'export' }
  | { mode: 'import'; file: Uint8Array; error?: string };

type CodeRequest =
  | { kind: 'change'; error?: string }
  | { kind: 'backup'; archive: Uint8Array; record: VaultKeyRecord; error?: string };

/** Action à reprendre une fois le Coffre ouvert. */
type AfterUnlock =
  | { kind: 'change' }
  | { kind: 'biometric' }
  | { kind: 'merge'; archive: Uint8Array; record: VaultKeyRecord };

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const s_ = (n: number) => (n > 1 ? 's' : '');

function summaryText(s: ImportSummary): string {
  if (s.mode === 'replace') {
    const base = `${plural(s.notesAdded, 'note')}, ${plural(s.foldersAdded, 'dossier')}, ${plural(s.tagsAdded, 'étiquette')} et ${plural(s.imagesAdded, 'image')} restaurés.`;
    return s.vaultNotesAdded
      ? `${base}\n${plural(s.vaultNotesAdded, 'note')} du Coffre restaurée${s_(s.vaultNotesAdded)} : le Coffre s'ouvre avec le code qu'il avait lors de la sauvegarde.`
      : base;
  }
  const lines = [`${plural(s.notesAdded, 'note')} ajoutée${s.notesAdded > 1 ? 's' : ''}.`];
  if (s.notesSkipped) lines.push(`${plural(s.notesSkipped, 'note')} déjà présente${s.notesSkipped > 1 ? 's' : ''}, ignorée${s.notesSkipped > 1 ? 's' : ''}.`);
  if (s.foldersAdded) lines.push(`${plural(s.foldersAdded, 'dossier')} créé${s.foldersAdded > 1 ? 's' : ''}.`);
  if (s.tagsAdded) lines.push(`${plural(s.tagsAdded, 'étiquette')} créée${s.tagsAdded > 1 ? 's' : ''}.`);
  if (s.vaultNotesAdded) lines.push(`${plural(s.vaultNotesAdded, 'note')} ajoutée${s_(s.vaultNotesAdded)} au Coffre.`);
  if (s.vaultNotesSkipped)
    lines.push(
      `${plural(s.vaultNotesSkipped, 'note')} du Coffre de la sauvegarde non importée${s_(s.vaultNotesSkipped)} (code non saisi).`,
    );
  return lines.join('\n');
}

export default function SettingsScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const vault = useVault();
  const vaultOpen = useVaultOpen();
  const db = useDb();
  const router = useRouter();
  const islandInset = useIslandInset();
  const [vaultState, setVaultState] = useState<{ record: VaultKeyRecord | null; count: number; biometric: boolean }>({
    record: null,
    count: 0,
    biometric: false,
  });
  const [codeRequest, setCodeRequest] = useState<CodeRequest | null>(null);
  const [afterUnlock, setAfterUnlock] = useState<AfterUnlock | null>(null);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  /** Pas de sauvegarde depuis plus de 14 jours. */
  const [stale, setStale] = useState(true);
  const [safetyDate, setSafetyDate] = useState<number | null>(null);
  const [password, setPassword] = useState<PasswordRequest | null>(null);
  const [step, setStep] = useState<Step | null>(null);

  const load = useCallback(async () => {
    await whenWritesIdle();
    const value = await repos.settings.get(SETTING_LAST_BACKUP);
    const last = value ? Number(value) : null;
    setLastBackup(last);
    setStale(!last || Date.now() - last > 14 * 86_400_000);
    setSafetyDate(safetyCopyDate());
    const [record, count] = await Promise.all([vault.keyRecord(), vault.count()]);
    setVaultState({ record, count, biometric: await biometricEnabled(record, repos.settings) });
  }, [repos, vault]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error(e));
    }, [load]),
  );

  // --- Export ---------------------------------------------------------------

  async function runExport(pw: string) {
    setPassword(null);
    try {
      const result = await enqueueWrite(() => createBackupFile(db, pw, setStep));
      await enqueueWrite(() => repos.settings.set(SETTING_LAST_BACKUP, String(Date.now())));
      setStep(null); // le menu de partage d'Android prend le relais
      await shareBackup(result.uri);
      await load();
      if (result.missingImages > 0) {
        Alert.alert(
          'Sauvegarde créée',
          `${plural(result.missingImages, 'image')} introuvable${result.missingImages > 1 ? 's' : ''} sur le téléphone n'${result.missingImages > 1 ? 'ont' : 'a'} pas pu être incluse${result.missingImages > 1 ? 's' : ''}.`,
        );
      }
    } catch (e) {
      setStep(null);
      console.error('Export', e);
      Alert.alert('Échec de la sauvegarde', "La sauvegarde n'a pas pu être créée.");
    }
  }

  // --- Import ---------------------------------------------------------------

  async function startImport() {
    let file: Uint8Array | null;
    try {
      file = await pickBackupFile();
    } catch (e) {
      console.warn('[backup] lecture du fichier impossible', e);
      Alert.alert(
        'Fichier illisible',
        e instanceof BackupError ? e.message : "Le fichier n'a pas pu être lu. Vos données n'ont pas été modifiées.",
      );
      return;
    }
    if (file) setPassword({ mode: 'import', file });
  }

  /** Déchiffre, puis montre le contenu de la sauvegarde avant tout choix. */
  async function runImport(pw: string) {
    if (password?.mode !== 'import') return;
    const request = password;
    setPassword(null);
    let opened: { archive: Uint8Array; manifest: BackupManifest };
    try {
      opened = await openBackup(request.file, pw, setStep);
    } catch (e) {
      setStep(null);
      if (e instanceof BackupError && e.code === 'wrong-password') {
        setPassword({ ...request, error: e.message }); // on redemande le mot de passe
      } else {
        console.error('Import', e);
        Alert.alert(
          "Échec de l'import",
          e instanceof BackupError ? e.message : "La sauvegarde n'a pas pu être lue. Vos données n'ont pas été modifiées.",
        );
      }
      return;
    }
    setStep(null);
    await whenWritesIdle();
    const localNotes = (await db.get<{ n: number }>('SELECT count(*) AS n FROM notes'))?.n ?? 0;
    const localVault = await vault.count(true);
    const c = opened.manifest.counts;
    /** undefined : sauvegarde antérieure à la V1.4 (le Coffre du téléphone n'est pas touché). */
    const backupVault = c.vaultNotes;
    const date = new Date(opened.manifest.createdAt);
    const description =
      `Sauvegarde du ${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} :
` +
      `${plural(c.notes, 'note')}, ${plural(c.images, 'image')}, ${plural(c.folders, 'dossier')}, ${plural(c.tags, 'étiquette')}` +
      (backupVault ? `, ${plural(backupVault, 'note')} dans le Coffre` : '') +
      `.

Ce téléphone contient actuellement ${plural(localNotes, 'note')}` +
      (localVault ? ` et ${plural(localVault, 'note')} dans le Coffre` : '') +
      '.';

    const replaceForbidden = c.notes === 0 && !backupVault && localNotes + localVault > 0;
    const vaultReplaceText =
      backupVault === undefined
        ? ''
        : localVault > 0 || backupVault > 0
          ? ' Le Coffre sera lui aussi remplacé : il s’ouvrira avec le code qu’il avait lors de la sauvegarde.'
          : '';
    Alert.alert('Importer la sauvegarde', description, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Fusionner', onPress: () => startMerge(opened.archive) },
      {
        text: 'Tout remplacer',
        style: 'destructive',
        onPress: () =>
          replaceForbidden
            ? Alert.alert(
                'Remplacement refusé',
                'Cette sauvegarde ne contient aucune note : la restaurer effacerait toutes vos notes actuelles.',
              )
            : Alert.alert(
                'Tout remplacer ?',
                `Les ${plural(localNotes, 'note')} actuelles seront remplacées par celles de la sauvegarde.${vaultReplaceText} Une copie de secours est gardée sur le téléphone : vous pourrez revenir en arrière depuis Réglages.`,
                [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Remplacer', style: 'destructive', onPress: () => apply(opened.archive, 'replace') },
                ],
              ),
      },
    ]);
  }

  /**
   * Fusion : si la sauvegarde contient un autre Coffre que celui du téléphone,
   * ses notes doivent être rechiffrées : il faut alors ouvrir le Coffre du
   * téléphone et donner le code du Coffre de la sauvegarde.
   */
  async function startMerge(archive: Uint8Array) {
    const info = backupVaultInfo(unpackArchive(archive).data);
    const phone = await vault.keyRecord();
    const record = info ? parseKeyRecord(info.key) : null;
    if (!info || !record || !phone || phone.keyId === info.keyId) {
      await apply(archive, 'merge');
      return;
    }
    if (!isVaultOpen()) setAfterUnlock({ kind: 'merge', archive, record });
    else setCodeRequest({ kind: 'backup', archive, record });
  }

  async function submitBackupCode(code: string) {
    if (codeRequest?.kind !== 'backup') return;
    const request = codeRequest;
    setCodeRequest(null);
    let from: Uint8Array;
    try {
      from = await unwrapMasterKey(code, request.record, cryptoDeps, {
        onProgress: (progress) => setStep({ label: 'Code du Coffre…', progress }),
      });
    } catch (e) {
      setStep(null);
      setCodeRequest({ ...request, error: e instanceof VaultError ? 'Code incorrect.' : 'Le code n’a pas pu être vérifié.' });
      return;
    }
    setStep(null);
    const to = getVaultKey();
    if (!to) {
      setAfterUnlock({ kind: 'merge', archive: request.archive, record: request.record });
      return;
    }
    await apply(request.archive, 'merge', { from, to, crypto: cryptoDeps });
  }

  function skipBackupVault(archive: Uint8Array) {
    setCodeRequest(null);
    Alert.alert(
      'Importer sans le Coffre ?',
      'Les autres notes seront fusionnées ; celles du Coffre de la sauvegarde ne seront pas importées.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Importer sans le Coffre', onPress: () => apply(archive, 'merge') },
      ],
    );
  }

  async function apply(archive: Uint8Array, mode: ImportMode, vaultRekey?: VaultRekey) {
    try {
      const summary = await enqueueWrite(() => applyBackup(db, deps, archive, mode, setStep, { vaultRekey }));
      // Le Coffre a pu être remplacé : on le referme (il se rouvre avec son code).
      if (mode === 'replace') await lockVault();
      setStep(null);
      await load();
      Alert.alert('Import terminé', summaryText(summary));
    } catch (e) {
      setStep(null);
      console.error('Import', e);
      Alert.alert("Échec de l'import", "La sauvegarde n'a pas pu être importée. Vos données n'ont pas été modifiées.");
    }
  }

  function confirmUndo() {
    Alert.alert(
      'Revenir à l’état précédent ?',
      'Les notes actuelles seront remplacées par celles d’avant le dernier « Tout remplacer ».',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Revenir en arrière',
          style: 'destructive',
          onPress: async () => {
            try {
              const summary = await enqueueWrite(() => undoLastReplace(db, deps, setStep));
              await lockVault();
              setStep(null);
              await load();
              Alert.alert('État précédent restauré', summaryText(summary));
            } catch (e) {
              setStep(null);
              console.error('Annulation', e);
              Alert.alert('Échec', "Le retour en arrière n'a pas pu être effectué.");
            }
          },
        },
      ],
    );
  }

  // --- Coffre ----------------------------------------------------------------

  function withOpenVault(next: AfterUnlock) {
    if (isVaultOpen()) runAfterUnlock(next);
    else setAfterUnlock(next);
  }

  function runAfterUnlock(next: AfterUnlock) {
    if (next.kind === 'change') setCodeRequest({ kind: 'change' });
    else if (next.kind === 'merge') setCodeRequest({ kind: 'backup', archive: next.archive, record: next.record });
    else turnOnBiometric().catch((e) => console.error(e));
  }

  async function changeCode(code: string) {
    setCodeRequest(null);
    try {
      await enqueueWrite(() => vault.changeCode(code, (progress) => setStep({ label: 'Nouveau code…', progress })));
      setStep(null);
      await load();
      Alert.alert('Code modifié', 'Le Coffre s’ouvre désormais avec le nouveau code.');
    } catch (e) {
      setStep(null);
      console.error('Changement de code', e);
      Alert.alert('Échec', "Le code n'a pas pu être changé. L'ancien code reste valable.");
    }
  }

  async function turnOnBiometric() {
    const key = getVaultKey();
    const record = await vault.keyRecord();
    if (!key || !record) return;
    try {
      await enableBiometric(key, record.keyId, repos.settings);
    } catch (e) {
      console.warn("Activation de l'empreinte", e);
      Alert.alert('Empreinte non activée', "L'empreinte n'a pas été confirmée.");
    }
    await load();
  }

  async function toggleBiometric(on: boolean) {
    if (on) withOpenVault({ kind: 'biometric' });
    else {
      await disableBiometric(repos.settings);
      await load();
    }
  }

  // --- Rendu ----------------------------------------------------------------

  const backupStatus = lastBackup
    ? `Dernier export : ${formatDaysAgo(lastBackup)} (${new Date(lastBackup).toLocaleDateString('fr-FR')})`
    : 'Aucun export pour l’instant.';

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: islandInset + space.xl }]}>
        <PageHeader title="Réglages" />
        <Section title="Apparence">
          <ThemePicker />
        </Section>

        <Section title="Sauvegarde">
          <View style={styles.status}>
            <Icon
              name={stale ? 'warning-amber' : 'check-circle-outline'}
              size={20}
              color={stale ? '#E8710A' : '#188038'}
            />
            <Text style={styles.statusText}>{backupStatus}</Text>
          </View>
          <Row icon="cloud-upload" label="Exporter une sauvegarde" onPress={() => setPassword({ mode: 'export' })} />
          <Row icon="cloud-download" label="Importer une sauvegarde" onPress={startImport} />
          {safetyDate !== null && (
            <Row
              icon="history"
              label={`Annuler le dernier remplacement (${new Date(safetyDate).toLocaleDateString('fr-FR')})`}
              onPress={confirmUndo}
            />
          )}
          <Text style={styles.help}>
            La sauvegarde regroupe toutes vos notes, dossiers, étiquettes et images dans un seul
            fichier chiffré par mot de passe. Enregistrez-la sur Google Drive, dans « Fichiers » ou
            ailleurs depuis le menu de partage : l’application n’envoie elle-même rien sur Internet.
            Android ne lui dit pas si le fichier a bien été enregistré : vérifiez-le dans Drive.
          </Text>
        </Section>

        <Section title="Coffre">
          {vaultState.record ? (
            <>
              <View style={styles.status}>
                <Icon name={vaultOpen ? 'lock-open' : 'lock'} size={20} color={vaultOpen ? '#E8710A' : '#188038'} />
                <Text style={styles.statusText}>
                  {plural(vaultState.count, 'note')} · {vaultOpen ? 'ouvert' : 'verrouillé'}
                </Text>
              </View>
              <Row icon="lock-outline" label="Ouvrir le Coffre" onPress={() => router.push('/vault')} chevron />
              <Row icon="password" label="Changer le code" onPress={() => withOpenVault({ kind: 'change' })} />
              {biometricAvailable() && (
                <View style={styles.row}>
                  <Icon name="fingerprint" size={22} color={t.colors.accent} />
                  <Text style={styles.rowLabel}>Ouvrir avec l’empreinte</Text>
                  <Switch
                    value={vaultState.biometric}
                    onValueChange={(on) => toggleBiometric(on).catch((e) => console.error(e))}
                    trackColor={{ true: t.colors.accent }}
                  />
                </View>
              )}
              {vaultOpen && <Row icon="lock" label="Verrouiller maintenant" onPress={() => lockVault()} />}
            </>
          ) : (
            <Row icon="enhanced-encryption" label="Créer le Coffre" onPress={() => router.push('/vault')} chevron />
          )}
          <Text style={styles.help}>
            Les notes du Coffre sont chiffrées sur le téléphone avec votre code, et le Coffre se
            referme dès que vous quittez l’app. Le code oublié, elles sont irrécupérables : la
            sauvegarde les contient (toujours chiffrées), à restaurer avec le même code.
          </Text>
        </Section>

        <Section title="Organisation">
          <Row icon="label-outline" label="Gérer les étiquettes" onPress={() => router.push('/tags')} chevron />
        </Section>

        <Section title="Confidentialité">
          <Text style={styles.help}>
            Vos notes sont stockées uniquement sur ce téléphone, dans l’espace privé de
            l’application. Aucun compte, aucune synchronisation, aucune donnée envoyée à un serveur.
          </Text>
        </Section>

        <Text style={styles.version}>Astro Note {Constants.expoConfig?.version ?? ''}</Text>
      </ScrollView>

      <PasswordDialog
        visible={password !== null}
        key={password?.mode === 'import' ? `import-${password.error ?? ''}` : 'export'}
        mode={password?.mode ?? 'export'}
        error={password?.mode === 'import' ? password.error : null}
        onSubmit={(pw) => (password?.mode === 'export' ? runExport(pw) : runImport(pw))}
        onClose={() => setPassword(null)}
      />
      <VaultCodeDialog
        visible={codeRequest !== null}
        key={`${codeRequest?.kind ?? ''}-${codeRequest?.error ?? ''}`}
        mode={codeRequest?.kind === 'change' ? 'new' : 'enter'}
        title={codeRequest?.kind === 'change' ? 'Nouveau code du Coffre' : 'Code du Coffre de la sauvegarde'}
        text={
          codeRequest?.kind === 'change'
            ? 'Les notes ne sont pas rechiffrées : seul le code change. Les sauvegardes déjà faites gardent l’ancien code.'
            : 'Cette sauvegarde contient un autre Coffre. Saisissez le code qu’il avait lors de la sauvegarde pour ajouter ses notes à votre Coffre.'
        }
        confirmLabel={codeRequest?.kind === 'change' ? 'Changer' : 'Importer'}
        error={codeRequest?.error}
        onSubmit={(code) => (codeRequest?.kind === 'change' ? changeCode(code) : submitBackupCode(code))}
        onClose={() => (codeRequest?.kind === 'backup' ? skipBackupVault(codeRequest.archive) : setCodeRequest(null))}
      />
      <VaultUnlockModal
        visible={afterUnlock !== null}
        onClose={() => {
          const pending = afterUnlock;
          setAfterUnlock(null);
          if (pending?.kind === 'merge') skipBackupVault(pending.archive);
        }}
        onOpened={() => {
          const pending = afterUnlock;
          setAfterUnlock(null);
          load().catch((e) => console.error(e));
          if (pending) runAfterUnlock(pending);
        }}
      />
      <ProgressModal label={step?.label ?? null} progress={step?.progress} />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row(props: {
  icon: keyof typeof Icon.glyphMap;
  label: string;
  onPress: () => void;
  chevron?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.colors.chipBg }]}
      accessibilityRole="button"
    >
      <Icon name={props.icon} size={22} color={t.colors.accent} />
      <Text style={styles.rowLabel}>{props.label}</Text>
      {props.chevron && <Icon name="chevron-right" size={22} color={t.colors.textMuted} />}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
  content: { padding: space.lg, paddingTop: 0, paddingBottom: space.xl * 2 },
  section: { marginBottom: space.xl },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: space.sm,
  },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    overflow: 'hidden',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.border,
  },
  statusText: { flex: 1, color: t.colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.border,
  },
  rowLabel: { flex: 1, fontSize: 16, color: t.colors.text },
  help: { padding: space.lg, color: t.colors.textMuted, lineHeight: 20 },
  version: { textAlign: 'center', color: t.colors.textMuted, fontSize: 12 },
}));
