import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NoteCard } from '../components/NoteCard';
import { VaultAccess } from '../components/VaultAccess';
import { useRepos, useVault } from '../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../data/writeQueue';
import { TRASH_RETENTION_DAYS, trashDaysLeft, type Folder, type NoteSummary } from '../domain/models';
import { deleteImageFile } from '../services/imageStorage';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { useVaultOpen } from '../vault/session';
import { refreshNoteWidgets } from '../widget/refresh';

/**
 * Corbeille : notes supprimées depuis moins de 30 jours, à restaurer ou à
 * effacer pour de bon. `?vault=1` : corbeille du Coffre (Coffre ouvert).
 */
export default function TrashScreen() {
  const { vault } = useLocalSearchParams<{ vault?: string }>();
  const inVault = vault === '1';
  const open = useVaultOpen();
  if (inVault && !open) {
    return (
      <>
        <Stack.Screen options={{ title: 'Corbeille du Coffre' }} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <VaultAccess />
          </ScrollView>
        </KeyboardAvoidingView>
      </>
    );
  }
  return <TrashList inVault={inVault} />;
}

function TrashList({ inVault }: { inVault: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const vault = useVault();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const store = useMemo(
    () =>
      inVault
        ? {
            list: async () => {
              const n = await vault.list({ trash: true });
              await vault.openFiles(n.flatMap((note) => [note.coverPath, note.bgImage]));
              return n;
            },
            restore: (id: string) => vault.restore(id),
            remove: (id: string) => vault.remove(id),
            empty: () => vault.purgeTrash(),
          }
        : {
            list: () => repos.notes.list({ trash: true }),
            restore: (id: string) => repos.notes.restore(id),
            remove: (id: string) => repos.notes.remove(id),
            empty: () => repos.notes.purgeTrash(),
          },
    [inVault, repos, vault],
  );

  const load = useCallback(async () => {
    await whenWritesIdle();
    const [n, f] = await Promise.all([store.list(), inVault ? Promise.resolve([]) : repos.folders.list()]);
    setNotes(n);
    setFolders(f);
    setNow(Date.now());
    setLoaded(true);
  }, [store, inVault, repos]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error('Chargement de la corbeille', e));
    }, [load]),
  );

  async function write(task: () => Promise<string[] | void>) {
    const files = await enqueueWrite(task);
    if (files) files.forEach(deleteImageFile);
    if (!inVault) refreshNoteWidgets();
    await load();
  }

  function openActions(note: NoteSummary) {
    const name = `« ${note.title || 'Sans titre'} »`;
    Alert.alert(name, undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer définitivement',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Supprimer définitivement ?', `${name} sera effacée, avec ses images. Impossible de revenir en arrière.`, [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Supprimer', style: 'destructive', onPress: () => write(() => store.remove(note.id)) },
          ]),
      },
      { text: 'Restaurer', onPress: () => write(() => store.restore(note.id)) },
    ]);
  }

  function confirmEmpty() {
    Alert.alert(
      'Vider la corbeille ?',
      `${notes.length === 1 ? 'La note sera effacée' : `Les ${notes.length} notes seront effacées`} pour de bon, avec leurs images. Impossible de revenir en arrière.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Vider', style: 'destructive', onPress: () => write(() => store.empty()) },
      ],
    );
  }

  const folderNames = new Map(folders.map((f) => [f.id, f.name]));

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: inVault ? 'Corbeille du Coffre' : 'Corbeille',
          headerRight:
            notes.length > 0
              ? () => (
                  <Pressable onPress={confirmEmpty} hitSlop={10} accessibilityLabel="Vider la corbeille">
                    <MaterialIcons name="delete-sweep" size={26} color={t.colors.danger} />
                  </Pressable>
                )
              : undefined,
        }}
      />
      <FlatList
        data={notes}
        keyExtractor={(n) => n.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xl }]}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListHeaderComponent={
          <Text style={styles.hint}>
            Les notes sont effacées pour de bon {TRASH_RETENTION_DAYS} jours après leur suppression. Touchez une note
            pour la restaurer.
          </Text>
        }
        renderItem={({ item }) => {
          const days = trashDaysLeft(item.deletedAt ?? now, now);
          return (
            <NoteCard
              note={item}
              folderName={item.folderId ? folderNames.get(item.folderId) : undefined}
              dateText={days <= 1 ? 'Effacée dans moins d’un jour' : `Effacée dans ${days} jours`}
              onPress={() => openActions(item)}
            />
          );
        }}
        ListEmptyComponent={loaded ? <Text style={styles.empty}>La corbeille est vide.</Text> : undefined}
      />
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 },
  list: { paddingHorizontal: space.lg },
  hint: { color: t.colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: space.sm, marginBottom: space.md },
  empty: { textAlign: 'center', color: t.colors.textMuted, marginTop: space.xl * 2, fontSize: 15 },
}));
