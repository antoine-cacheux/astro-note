import Icon from '../ui/Icon';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoundIconButton } from '../components/RoundIconButton';
import { Chip } from '../components/Chip';
import { Fab } from '../components/Fab';
import { NoteList } from '../components/NoteList';
import { PageHeader } from '../components/PageHeader';
import { ThemeIcon } from '../components/ThemeIcon';
import { showUndo } from '../components/UndoBar';
import { onNotesChanged } from '../data/changes';
import { VaultAccessScreen } from '../components/VaultAccess';
import { useVault } from '../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../data/writeQueue';
import type { NoteSummary } from '../domain/models';
import { useDebounced } from '../hooks/useDebounced';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { lockVault, useVaultOpen } from '../vault/session';

/** Le Coffre : ouverture (ou création), puis ses notes. */
export default function VaultScreen() {
  const open = useVaultOpen();
  return open ? (
    <VaultNotes />
  ) : (
    <>
      <View style={{ paddingHorizontal: space.lg }}>
        <PageHeader title="Coffre" back />
      </View>
      <VaultAccessScreen />
    </>
  );
}

function VaultNotes() {
  const t = useTheme();
  const styles = useStyles();
  const vault = useVault();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 250);
  const [tag, setTag] = useState<string | undefined>();
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    await whenWritesIdle();
    const [n, names] = await Promise.all([vault.list({ search: debouncedSearch, tag }), vault.tagNames()]);
    // Vignettes et photos de fond : déchiffrées avant l'affichage.
    await vault.openFiles(n.flatMap((note) => [note.coverPath, note.bgImage]));
    if (id !== requestId.current) return;
    if (tag && !names.includes(tag)) setTag(undefined);
    setNotes(n);
    setTags(names);
    setLoaded(true);
  }, [vault, debouncedSearch, tag]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error('Chargement du Coffre', e));
    }, [load]),
  );
  useEffect(() => onNotesChanged(() => load().catch((e) => console.error('Chargement du Coffre', e))), [load]);

  const query = debouncedSearch.trim();
  const header = (
    <View>
      <PageHeader
        title="Coffre"
        back
        right={
          <>
            <RoundIconButton
              onPress={() => router.push({ pathname: '/trash', params: { vault: '1' } })}
              accessibilityLabel="Corbeille du Coffre"
            >
              <ThemeIcon name="trash" size={22} color={t.colors.text} />
            </RoundIconButton>
            <RoundIconButton onPress={() => lockVault()} accessibilityLabel="Verrouiller le Coffre">
              <ThemeIcon name="lock" size={22} color={t.colors.text} />
            </RoundIconButton>
          </>
        }
      />
      <View style={styles.searchBox}>
        <Icon name="search" size={20} color={t.colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher dans le Coffre"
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
          {tags.map((name) => (
            <Chip
              key={name}
              label={`#${name}`}
              selected={tag === name}
              onPress={() => setTag(tag === name ? undefined : name)}
            />
          ))}
        </ScrollView>
      )}
      <Text style={styles.hint}>
        <Icon name="lock" size={13} color={t.colors.textMuted} /> Chiffré sur le téléphone. Le Coffre se referme dès que
        vous quittez l’app.
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <NoteList
        vault
        notes={notes}
        onTogglePin={async (n) => {
          await enqueueWrite(() => vault.setPinned(n.id, !n.pinned));
          await load();
        }}
        onTrash={async (n) => {
          await enqueueWrite(() => vault.trash(n.id));
          showUndo('Note mise à la corbeille', () => enqueueWrite(() => vault.restore(n.id)));
          await load();
        }}
        loaded={loaded}
        header={header}
        selection={{
          onTrash: async (chosen) => {
            await enqueueWrite(async () => {
              for (const n of chosen) await vault.trash(n.id);
            });
            showUndo(
              chosen.length > 1 ? `${chosen.length} notes mises à la corbeille` : 'Note mise à la corbeille',
              () =>
                enqueueWrite(async () => {
                  for (const n of chosen) await vault.restore(n.id);
                }),
            );
            await load();
          },
        }}
        bottomInset={insets.bottom}
        onSelectionModeChange={setSelecting}
        emptyText={
          query
            ? `Aucune note du Coffre ne correspond à « ${query} ».`
            : tag
              ? 'Aucune note avec cette étiquette.'
              : 'Le Coffre est vide.\nAppuyez sur + pour y créer une note, ou rangez-y une note existante depuis son dossier.'
        }
      />
      {!selecting && (
        <Fab
          bottom={insets.bottom + space.xl}
          onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new', vault: '1' } })}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: t.colors.text },
  chipsRow: { flexGrow: 0, marginTop: space.sm, marginHorizontal: -space.lg },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  hint: { color: t.colors.textMuted, fontSize: 12, marginTop: space.md, marginBottom: space.sm },
}));
