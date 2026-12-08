import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { FlatList, Text, View } from 'react-native';
import type { NoteSummary } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles } from '../ui/ThemeProvider';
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
  const styles = useStyles();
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

const useStyles = createStyles((t) => ({
  list: { paddingHorizontal: space.lg, paddingBottom: 110 },
  empty: {
    textAlign: 'center',
    color: t.colors.textMuted,
    marginTop: space.xl * 2,
    fontSize: 15,
    lineHeight: 22,
  },
}));
