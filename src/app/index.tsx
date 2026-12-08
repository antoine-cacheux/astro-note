import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '../components/Chip';
import { NoteCard } from '../components/NoteCard';
import { useRepos } from '../data/RepoProvider';
import { whenWritesIdle } from '../data/writeQueue';
import type { Folder, FolderFilter, NoteSummary, Tag } from '../domain/models';
import { useDebounced } from '../hooks/useDebounced';
import { colors, radius, space } from '../ui/theme';

export default function NotesListScreen() {
  const repos = useRepos();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 250);
  const [folder, setFolder] = useState<FolderFilter>({ kind: 'all' });
  const [tagId, setTagId] = useState<string | undefined>();

  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loaded, setLoaded] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    await whenWritesIdle();
    const [n, f, t] = await Promise.all([
      repos.notes.list({ folder, tagId, search: debouncedSearch }),
      repos.folders.list(),
      repos.tags.list(),
    ]);
    if (id !== requestId.current) return; // une requête plus récente a été lancée

    // Le dossier ou l'étiquette filtré a pu être supprimé entre-temps.
    if (folder.kind === 'folder' && !f.some((x) => x.id === folder.id)) setFolder({ kind: 'all' });
    if (tagId && !t.some((x) => x.id === tagId)) setTagId(undefined);

    setNotes(n);
    setFolders(f);
    setTags(t);
    setLoaded(true);
  }, [repos, folder, tagId, debouncedSearch]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error('Chargement des notes', e));
    }, [load]),
  );

  const folderNames = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);

  function openNewNote() {
    router.push({
      pathname: '/note/[id]',
      params: { id: 'new', folderId: folder.kind === 'folder' ? folder.id : '' },
    });
  }

  const isFiltered = !!debouncedSearch.trim() || folder.kind !== 'all' || !!tagId;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/organize')}
              hitSlop={10}
              accessibilityLabel="Gérer les dossiers et étiquettes"
            >
              <MaterialIcons name="folder-special" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />

      <View style={styles.searchBox}>
        <MaterialIcons name="search" size={20} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher dans les notes"
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Effacer la recherche">
            <MaterialIcons name="close" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filtersRow}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          label="Toutes"
          selected={folder.kind === 'all'}
          onPress={() => setFolder({ kind: 'all' })}
        />
        <Chip
          label="Sans dossier"
          icon="inbox"
          selected={folder.kind === 'none'}
          onPress={() => setFolder({ kind: 'none' })}
        />
        {folders.map((f) => (
          <Chip
            key={f.id}
            label={`${f.name} (${f.noteCount})`}
            icon="folder-open"
            selected={folder.kind === 'folder' && folder.id === f.id}
            onPress={() => setFolder({ kind: 'folder', id: f.id })}
          />
        ))}
      </ScrollView>

      {tags.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          style={styles.filtersRow}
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

      <FlatList
        data={notes}
        keyExtractor={(n) => n.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 96 }]}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => (
          <NoteCard
            note={item}
            folderName={folder.kind === 'all' && item.folderId ? folderNames.get(item.folderId) : undefined}
            onPress={() => router.push({ pathname: '/note/[id]', params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={
          loaded ? (
            <Text style={styles.empty}>
              {debouncedSearch.trim()
                ? `Aucune note ne correspond à « ${debouncedSearch.trim()} ».`
                : isFiltered
                  ? 'Aucune note ici.'
                  : 'Aucune note pour l’instant.\nAppuyez sur + pour en créer une.'}
            </Text>
          ) : undefined
        }
      />

      <Pressable
        onPress={openNewNote}
        style={({ pressed }) => [
          styles.fab,
          { bottom: insets.bottom + space.xl },
          pressed && { opacity: 0.85 },
        ]}
        accessibilityLabel="Nouvelle note"
      >
        <MaterialIcons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    marginTop: space.xs,
    paddingHorizontal: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: colors.text },
  filtersRow: { flexGrow: 0, marginTop: space.sm },
  filters: { gap: space.sm, paddingHorizontal: space.lg },
  list: { padding: space.lg },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: space.xl * 2,
    fontSize: 15,
    lineHeight: 22,
  },
  fab: {
    position: 'absolute',
    right: space.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
