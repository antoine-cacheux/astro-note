import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PasswordDialog } from '../../components/PasswordDialog';
import { ProgressModal } from '../../components/ProgressModal';
import { ThemePicker } from '../../components/ThemePicker';
import { BackupError } from '../../backup/archive';
import type { ImportMode, ImportSummary } from '../../backup/backup';
import { deps, useDb, useRepos } from '../../data/RepoProvider';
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

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

function summaryText(s: ImportSummary): string {
  if (s.mode === 'replace') {
    return `${plural(s.notesAdded, 'note')}, ${plural(s.foldersAdded, 'dossier')}, ${plural(s.tagsAdded, 'étiquette')} et ${plural(s.imagesAdded, 'image')} restaurés.`;
  }
  const lines = [`${plural(s.notesAdded, 'note')} ajoutée${s.notesAdded > 1 ? 's' : ''}.`];
  if (s.notesSkipped) lines.push(`${plural(s.notesSkipped, 'note')} déjà présente${s.notesSkipped > 1 ? 's' : ''}, ignorée${s.notesSkipped > 1 ? 's' : ''}.`);
  if (s.foldersAdded) lines.push(`${plural(s.foldersAdded, 'dossier')} créé${s.foldersAdded > 1 ? 's' : ''}.`);
  if (s.tagsAdded) lines.push(`${plural(s.tagsAdded, 'étiquette')} créée${s.tagsAdded > 1 ? 's' : ''}.`);
  return lines.join('\n');
}

export default function SettingsScreen() {
  const styles = useStyles();
  const repos = useRepos();
  const db = useDb();
  const router = useRouter();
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
  }, [repos]);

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
    const c = opened.manifest.counts;
    const date = new Date(opened.manifest.createdAt);
    const description =
      `Sauvegarde du ${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} :
` +
      `${plural(c.notes, 'note')}, ${plural(c.images, 'image')}, ${plural(c.folders, 'dossier')}, ${plural(c.tags, 'étiquette')}.

` +
      `Ce téléphone contient actuellement ${plural(localNotes, 'note')}.`;

    const replaceForbidden = c.notes === 0 && localNotes > 0;
    Alert.alert('Importer la sauvegarde', description, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Fusionner', onPress: () => apply(opened.archive, 'merge') },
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
                `Les ${plural(localNotes, 'note')} actuelles seront remplacées par celles de la sauvegarde. Une copie de secours est gardée sur le téléphone : vous pourrez revenir en arrière depuis Réglages.`,
                [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Remplacer', style: 'destructive', onPress: () => apply(opened.archive, 'replace') },
                ],
              ),
      },
    ]);
  }

  async function apply(archive: Uint8Array, mode: ImportMode) {
    try {
      const summary = await enqueueWrite(() => applyBackup(db, deps, archive, mode, setStep));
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

  // --- Rendu ----------------------------------------------------------------

  const backupStatus = lastBackup
    ? `Dernier export : ${formatDaysAgo(lastBackup)} (${new Date(lastBackup).toLocaleDateString('fr-FR')})`
    : 'Aucun export pour l’instant.';

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Section title="Apparence">
          <ThemePicker />
        </Section>

        <Section title="Sauvegarde">
          <View style={styles.status}>
            <MaterialIcons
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
  icon: keyof typeof MaterialIcons.glyphMap;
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
      <MaterialIcons name={props.icon} size={22} color={t.colors.accent} />
      <Text style={styles.rowLabel}>{props.label}</Text>
      {props.chevron && <MaterialIcons name="chevron-right" size={22} color={t.colors.textMuted} />}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
  content: { padding: space.lg, paddingBottom: space.xl * 2 },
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.colors.border,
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
