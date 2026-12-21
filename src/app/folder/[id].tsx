import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fab } from '../../components/Fab';
import { RoundIconButton } from '../../components/RoundIconButton';
import { openFolderMenu } from '../../components/folderActions';
import { NameDialog } from '../../components/NameDialog';
import { NoteList } from '../../components/NoteList';
import { PageHeader } from '../../components/PageHeader';
import { noteSelectionActions } from '../../components/noteSelection';
import { showUndo } from '../../components/UndoBar';
import { onNotesChanged } from '../../data/changes';
import { useRepos } from '../../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import type { Folder, NoteSummary } from '../../domain/models';
import { space } from '../../ui/theme';
import { createStyles } from '../../ui/ThemeProvider';
import { refreshNoteWidgets } from '../../widget/refresh';

/** Notes d'un dossier (id « none » = notes sans dossier). */
export default function FolderScreen() {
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
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selecting, setSelecting] = useState(false);

  const load = useCallback(async () => {
    await whenWritesIdle();
    setFolders(await repos.folders.list());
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

  // Actions de la sélection (appui long) : corbeille, déplacer vers un dossier.
  const selection = useMemo(() => noteSelectionActions(repos, folders), [repos, folders]);

  return (
    <View style={styles.screen}>
      <NoteList
        notes={notes}
        loaded={loaded}
        header={
          <View style={{ marginBottom: space.sm }}>
            <PageHeader
              title={unfiled ? 'Sans dossier' : (folder?.name ?? '')}
              back
              right={
                folder && (
                  <RoundIconButton
                    icon="edit"
                    accessibilityLabel="Renommer ou supprimer le dossier"
                    onPress={() =>
                      openFolderMenu(folder, {
                        onRename: () => setRenaming(true),
                        onDelete: async () => {
                          await enqueueWrite(() => repos.folders.remove(folder.id));
                          router.back();
                        },
                      })
                    }
                  />
                )
              }
            />
          </View>
        }
        bottomInset={insets.bottom}
        selection={selection}
        onSelectionModeChange={setSelecting}
        onTogglePin={async (n) => {
          await enqueueWrite(() => repos.notes.setPinned(n.id, !n.pinned));
          await load();
        }}
        onTrash={async (n) => {
          await enqueueWrite(() => repos.notes.trash(n.id));
          refreshNoteWidgets();
          showUndo('Note mise à la corbeille', async () => {
            await enqueueWrite(() => repos.notes.restore(n.id));
            refreshNoteWidgets();
          });
          await load();
        }}
        emptyText={
          unfiled ? 'Toutes vos notes sont rangées.' : 'Ce dossier est vide.\nAppuyez sur + pour y créer une note.'
        }
      />
      {!selecting && (
        <Fab
          bottom={insets.bottom + space.xl}
          onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new', folderId: unfiled ? '' : id } })}
        />
      )}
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
