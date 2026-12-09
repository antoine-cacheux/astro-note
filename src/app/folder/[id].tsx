import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fab } from '../../components/Fab';
import { openFolderMenu } from '../../components/folderActions';
import { NameDialog } from '../../components/NameDialog';
import { NoteList } from '../../components/NoteList';
import { showUndo } from '../../components/UndoBar';
import { onNotesChanged } from '../../data/changes';
import { useRepos } from '../../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import type { Folder, NoteSummary } from '../../domain/models';
import { space } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';
import { refreshNoteWidgets } from '../../widget/refresh';

/** Notes d'un dossier (id « none » = notes sans dossier). */
export default function FolderScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const unfiled = id === 'none';

  const [folder, setFolder] = useState<Folder | null>(null);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [renaming, setRenaming] = useState(false);

  const load = useCallback(async () => {
    await whenWritesIdle();
    if (unfiled) {
      setNotes(await repos.notes.list({ folder: { kind: 'none' } }));
    } else {
      const f = await repos.folders.getById(id);
      if (!f) {
        router.back(); // dossier supprimé
        return;
      }
      setFolder(f);
      setNotes(await repos.notes.list({ folder: { kind: 'folder', id } }));
    }
    setLoaded(true);
  }, [repos, router, id, unfiled]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error(e));
    }, [load]),
  );
  useEffect(() => onNotesChanged(() => load().catch((e) => console.error(e))), [load]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: unfiled ? 'Sans dossier' : (folder?.name ?? ''),
          headerRight: folder
            ? () => (
                <Pressable
                  hitSlop={10}
                  accessibilityLabel="Options du dossier"
                  onPress={() =>
                    openFolderMenu(folder, {
                      onRename: () => setRenaming(true),
                      onDelete: async () => {
                        await enqueueWrite(() => repos.folders.remove(folder.id));
                        router.back();
                      },
                    })
                  }
                >
                  <MaterialIcons name="more-vert" size={24} color={t.colors.text} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <NoteList
        notes={notes}
        loaded={loaded}
        header={<View style={{ height: space.sm }} />}
        onTrash={async (n) => {
          await enqueueWrite(() => repos.notes.trash(n.id));
          refreshNoteWidgets();
          showUndo('Note mise à la corbeille', async () => {
            await enqueueWrite(() => repos.notes.restore(n.id));
            refreshNoteWidgets();
          });
          await load();
        }}
        emptyText={unfiled ? 'Toutes vos notes sont rangées.' : 'Ce dossier est vide.\nAppuyez sur + pour y créer une note.'}
      />
      <Fab
        bottom={insets.bottom + space.xl}
        onPress={() =>
          router.push({ pathname: '/note/[id]', params: { id: 'new', folderId: unfiled ? '' : id } })
        }
      />
      {folder && (
        <NameDialog
          visible={renaming}
          title="Renommer le dossier"
          placeholder="Nom du dossier"
          confirmLabel="Renommer"
          initialValue={folder.name}
          onSubmit={async (name) => {
            await enqueueWrite(() => repos.folders.rename(folder.id, name));
            await load();
          }}
          onClose={() => setRenaming(false)}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
}));
