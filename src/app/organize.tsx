import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NameDialog } from '../components/NameDialog';
import { useRepos } from '../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../data/writeQueue';
import type { Folder, Tag } from '../domain/models';
import { colors, radius, space } from '../ui/theme';

type Dialog =
  | { kind: 'newFolder' }
  | { kind: 'renameFolder'; folder: Folder }
  | { kind: 'newTag' }
  | { kind: 'renameTag'; tag: Tag }
  | null;

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export default function OrganizeScreen() {
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    await whenWritesIdle();
    const [f, t] = await Promise.all([repos.folders.list(), repos.tags.list()]);
    setFolders(f);
    setTags(t);
  }, [repos]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error(e));
    }, [load]),
  );

  async function write(task: () => Promise<unknown>) {
    await enqueueWrite(task);
    await load();
  }

  function confirmDeleteFolder(f: Folder) {
    Alert.alert(
      `Supprimer « ${f.name} » ?`,
      f.noteCount > 0
        ? `Les notes ne sont pas supprimées : ${plural(f.noteCount, 'note')} passer${f.noteCount > 1 ? 'ont' : 'a'} dans « Sans dossier ».`
        : 'Ce dossier est vide.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => write(() => repos.folders.remove(f.id)) },
      ],
    );
  }

  function confirmDeleteTag(t: Tag) {
    Alert.alert(
      `Supprimer l'étiquette « ${t.name} » ?`,
      t.noteCount > 0
        ? `Elle sera retirée de ${plural(t.noteCount, 'note')}. Les notes ne sont pas supprimées.`
        : "Elle n'est utilisée par aucune note.",
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => write(() => repos.tags.remove(t.id)) },
      ],
    );
  }

  const dialogProps = (() => {
    switch (dialog?.kind) {
      case 'newFolder':
        return {
          title: 'Nouveau dossier',
          placeholder: 'Nom du dossier',
          confirmLabel: 'Créer',
          initialValue: '',
          onSubmit: (v: string) => write(() => repos.folders.create(v)),
        };
      case 'renameFolder':
        return {
          title: 'Renommer le dossier',
          placeholder: 'Nom du dossier',
          confirmLabel: 'Renommer',
          initialValue: dialog.folder.name,
          onSubmit: (v: string) => write(() => repos.folders.rename(dialog.folder.id, v)),
        };
      case 'newTag':
        return {
          title: 'Nouvelle étiquette',
          placeholder: "Nom de l'étiquette",
          confirmLabel: 'Créer',
          initialValue: '',
          onSubmit: (v: string) => write(() => repos.tags.getOrCreate(v)),
        };
      case 'renameTag':
        return {
          title: "Renommer l'étiquette",
          placeholder: "Nom de l'étiquette",
          confirmLabel: 'Renommer',
          initialValue: dialog.tag.name,
          onSubmit: (v: string) => write(() => repos.tags.rename(dialog.tag.id, v)),
        };
      default:
        return null;
    }
  })();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xl }}
    >
      <Section title="Dossiers" onAdd={() => setDialog({ kind: 'newFolder' })} addLabel="Nouveau dossier">
        {folders.length === 0 && <Text style={styles.empty}>Aucun dossier.</Text>}
        {folders.map((f) => (
          <Row
            key={f.id}
            icon="folder-open"
            label={f.name}
            count={f.noteCount}
            onRename={() => setDialog({ kind: 'renameFolder', folder: f })}
            onDelete={() => confirmDeleteFolder(f)}
          />
        ))}
      </Section>

      <Section title="Étiquettes" onAdd={() => setDialog({ kind: 'newTag' })} addLabel="Nouvelle étiquette">
        {tags.length === 0 && <Text style={styles.empty}>Aucune étiquette.</Text>}
        {tags.map((t) => (
          <Row
            key={t.id}
            icon="label-outline"
            label={t.name}
            count={t.noteCount}
            onRename={() => setDialog({ kind: 'renameTag', tag: t })}
            onDelete={() => confirmDeleteTag(t)}
          />
        ))}
      </Section>

      {dialogProps && (
        <NameDialog visible {...dialogProps} onClose={() => setDialog(null)} />
      )}
    </ScrollView>
  );
}

function Section(props: { title: string; addLabel: string; onAdd: () => void; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{props.title}</Text>
        <Pressable onPress={props.onAdd} hitSlop={8} style={styles.addButton} accessibilityLabel={props.addLabel}>
          <MaterialIcons name="add" size={20} color={colors.accent} />
          <Text style={styles.addText}>Ajouter</Text>
        </Pressable>
      </View>
      <View style={styles.card}>{props.children}</View>
    </View>
  );
}

function Row(props: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  count: number;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.row}>
      <MaterialIcons name={props.icon} size={20} color={colors.textMuted} />
      <Text style={styles.rowLabel} numberOfLines={1}>
        {props.label}
      </Text>
      <Text style={styles.count}>{props.count}</Text>
      <Pressable onPress={props.onRename} hitSlop={8} style={styles.iconButton} accessibilityLabel={`Renommer ${props.label}`}>
        <MaterialIcons name="edit" size={20} color={colors.textMuted} />
      </Pressable>
      <Pressable onPress={props.onDelete} hitSlop={8} style={styles.iconButton} accessibilityLabel={`Supprimer ${props.label}`}>
        <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  section: { marginBottom: space.xl },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
  },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  addText: { color: colors.accent, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  empty: { padding: space.lg, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  count: { color: colors.textMuted, minWidth: 20, textAlign: 'right' },
  iconButton: { padding: space.sm },
});
