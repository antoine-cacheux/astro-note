import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import type { NoteSummary } from '../domain/models';
import { colors, space } from '../ui/theme';
import { NoteCard } from './NoteCard';

interface Props {
  notes: NoteSummary[];
  loaded: boolean;
  emptyText: string;
  /** Nom du dossier à afficher sur chaque carte (absent = non affiché). */
  folderNameOf?: (folderId: string) => string | undefined;
  header?: ReactElement;
}

/** Liste de notes partagée par l'accueil et l'écran d'un dossier. */
export function NoteList({ notes, loaded, emptyText, folderNameOf, header }: Props) {
  const router = useRouter();
  return (
    <FlatList
      data={notes}
      keyExtractor={(n) => n.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => (
        <NoteCard
          note={item}
          folderName={item.folderId && folderNameOf ? folderNameOf(item.folderId) : undefined}
          onPress={() => router.push({ pathname: '/note/[id]', params: { id: item.id } })}
        />
      )}
      ListEmptyComponent={loaded ? <Text style={styles.empty}>{emptyText}</Text> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.lg, paddingBottom: 110 },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: space.xl * 2,
    fontSize: 15,
    lineHeight: 22,
  },
});
