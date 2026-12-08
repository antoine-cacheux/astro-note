import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { openFolderMenu } from '../../components/folderActions';
import { NameDialog } from '../../components/NameDialog';
import { useRepos } from '../../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import type { Folder } from '../../domain/models';
import { colors, radius, space } from '../../ui/theme';

type Dialog = { kind: 'new' } | { kind: 'rename'; folder: Folder } | null;

/** Onglet Dossiers : naviguer dans les dossiers et les gérer. */
export default function FoldersScreen() {
  const repos = useRepos();
  const router = useRouter();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [unfiled, setUnfiled] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    await whenWritesIdle();
    const [f, u] = await Promise.all([repos.folders.list(), repos.folders.countUnfiled()]);
    setFolders(f);
    setUnfiled(u);
    setLoaded(true);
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

  const open = (id: string) => router.push({ pathname: '/folder/[id]', params: { id } });

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Row icon="inbox" label="Sans dossier" count={unfiled} onPress={() => open('none')} />
          {folders.map((f) => (
            <Row
              key={f.id}
              icon="folder-open"
              label={f.name}
              count={f.noteCount}
              onPress={() => open(f.id)}
              onMenu={() =>
                openFolderMenu(f, {
                  onRename: () => setDialog({ kind: 'rename', folder: f }),
                  onDelete: () => write(() => repos.folders.remove(f.id)),
                })
              }
            />
          ))}
        </View>

        {loaded && folders.length === 0 && (
          <Text style={styles.hint}>
            Créez des dossiers pour classer vos notes (Maison, Travail…).
          </Text>
        )}

        <Pressable
          onPress={() => setDialog({ kind: 'new' })}
          style={({ pressed }) => [styles.newButton, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <MaterialIcons name="create-new-folder" size={22} color={colors.accent} />
          <Text style={styles.newText}>Nouveau dossier</Text>
        </Pressable>
      </ScrollView>

      <NameDialog
        visible={dialog !== null}
        title={dialog?.kind === 'rename' ? 'Renommer le dossier' : 'Nouveau dossier'}
        placeholder="Nom du dossier"
        confirmLabel={dialog?.kind === 'rename' ? 'Renommer' : 'Créer'}
        initialValue={dialog?.kind === 'rename' ? dialog.folder.name : ''}
        onSubmit={(name) =>
          dialog?.kind === 'rename'
            ? write(() => repos.folders.rename(dialog.folder.id, name))
            : write(() => repos.folders.create(name))
        }
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function Row(props: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  count: number;
  onPress: () => void;
  onMenu?: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onMenu}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chipBg }]}
      accessibilityRole="button"
    >
      <MaterialIcons name={props.icon} size={22} color={colors.textMuted} />
      <Text style={styles.rowLabel} numberOfLines={1}>
        {props.label}
      </Text>
      <Text style={styles.count}>{props.count}</Text>
      {props.onMenu ? (
        <Pressable onPress={props.onMenu} hitSlop={8} style={styles.menu} accessibilityLabel={`Options de ${props.label}`}>
          <MaterialIcons name="more-vert" size={20} color={colors.textMuted} />
        </Pressable>
      ) : (
        <View style={styles.menu} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xl * 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  count: { color: colors.textMuted, minWidth: 20, textAlign: 'right' },
  menu: { padding: space.sm, width: 36 },
  hint: { color: colors.textMuted, marginTop: space.lg, textAlign: 'center', lineHeight: 20 },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    borderStyle: 'dashed',
  },
  newText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
});
