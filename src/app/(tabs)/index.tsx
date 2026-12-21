import Icon from '../../ui/Icon';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Chip } from '../../components/Chip';
import { Fab } from '../../components/Fab';
import { useIslandInset } from '../../components/IslandTabBar';
import { NoteList } from '../../components/NoteList';
import { PageHeader } from '../../components/PageHeader';
import { noteSelectionActions } from '../../components/noteSelection';
import { showUndo } from '../../components/UndoBar';
import { onNotesChanged } from '../../data/changes';
import { useRepos } from '../../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import type { Folder, NoteSummary, Tag } from '../../domain/models';
import { useDebounced } from '../../hooks/useDebounced';
import { space } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';
import { refreshNoteWidgets } from '../../widget/refresh';

/** Accueil : recherche, filtres par étiquette, notes les plus récentes en premier. */
export default function HomeScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const router = useRouter();
  const islandInset = useIslandInset();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 250);
  const [tagId, setTagId] = useState<string | undefined>();

  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    await whenWritesIdle();
    const [n, f, t] = await Promise.all([
      repos.notes.list({ tagId, search: debouncedSearch }),
      repos.folders.list(),
      repos.tags.list(),
    ]);
    if (id !== requestId.current) return; // une requête plus récente a été lancée
    if (tagId && !t.some((x) => x.id === tagId)) setTagId(undefined);
    setNotes(n);
    setFolders(f);
    setTags(t);
    setLoaded(true);
  }, [repos, tagId, debouncedSearch]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error('Chargement des notes', e));
    }, [load]),
  );
  useEffect(() => onNotesChanged(() => load().catch((e) => console.error('Chargement des notes', e))), [load]);

  const folderNames = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const query = debouncedSearch.trim();
  const filtered = !!query || !!tagId;

  const header = (
    <View>
      <PageHeader title={`Mes notes${t.titleMark ?? ''}`} />
      <View style={styles.searchBox}>
        <Icon name="search" size={20} color={t.colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher dans les notes"
          placeholderTextColor={t.colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Effacer la recherche">
            <Icon name="close" size={20} color={t.colors.textMuted} />
          </Pressable>
        )}
      </View>

      {tags.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipsRow}
          keyboardShouldPersistTaps="handled"
        >
          {tags.map((t) => (
            <Chip
              key={t.id}
              label={`#${t.name}`}
              selected={tagId === t.id}
              onPress={() => setTagId(tagId === t.id ? undefined : t.id)}
            />
          ))}
        </ScrollView>
      )}

      {loaded && (notes.length > 0 || filtered) && (
        <Text style={styles.section}>
          {filtered ? `Résultats (${notes.length})` : 'Récentes'}
        </Text>
      )}
    </View>
  );

  // Actions de la sélection (appui long) : corbeille, déplacer vers un dossier.
  const selection = useMemo(() => noteSelectionActions(repos, folders), [repos, folders]);

  return (
    <View style={styles.screen}>
      <NoteList
        notes={notes}
        loaded={loaded}
        header={header}
        folderNameOf={(id) => folderNames.get(id)}
        bottomInset={islandInset}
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
          query
            ? `Aucune note ne correspond à « ${query} ».`
            : tagId
              ? 'Aucune note avec cette étiquette.'
              : 'Aucune note pour l’instant.\nAppuyez sur + pour en créer une.'
        }
      />
      {!selecting && (
        <Fab
          bottom={islandInset + space.md}
          onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new' } })}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xs,
    paddingHorizontal: space.lg,
    minHeight: 52,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.pill,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: t.colors.text },
  chipsRow: { flexGrow: 0, marginTop: space.sm, marginHorizontal: -space.lg },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  section: {
    fontSize: 13,
    fontWeight: '700',
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: space.lg,
    marginBottom: space.sm,
  },
}));
