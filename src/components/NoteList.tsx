import { useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { FlatList, Text, View } from 'react-native';
import type { NoteSummary } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles } from '../ui/ThemeProvider';
import { NoteCard } from './NoteCard';
import { SwipeToDelete } from './SwipeToDelete';

interface Props {
  notes: NoteSummary[];
  loaded: boolean;
  emptyText: string;
  /** Nom du dossier à afficher sur chaque carte (absent = non affiché). */
  folderNameOf?: (folderId: string) => string | undefined;
  header?: ReactElement;
  /** Notes du Coffre : ouvertes en mode Coffre. */
  vault?: boolean;
  /** Glisser une carte jusqu'au bout la met à la corbeille (après confirmation). */
  onTrash?: (note: NoteSummary) => Promise<unknown>;
  /** Place réservée en bas (îlot de navigation, bouton +). */
  bottomInset?: number;
}

/** Liste de notes partagée par l'accueil et l'écran d'un dossier. */
export function NoteList({ notes, loaded, emptyText, folderNameOf, header, vault, onTrash, bottomInset = 0 }: Props) {
  const styles = useStyles();
  const router = useRouter();
  // Notes que l'on vient de mettre à la corbeille : masquées tout de suite,
  // sans attendre le rechargement de la liste.
  // (Valables pour la liste reçue : une nouvelle liste repart de zéro.)
  const [hidden, setHidden] = useState<{ for: NoteSummary[]; ids: ReadonlySet<string> }>({ for: notes, ids: new Set() });
  const hiddenIds = hidden.for === notes ? hidden.ids : null;
  const visible = hiddenIds?.size ? notes.filter((n) => !hiddenIds.has(n.id)) : notes;

  function trash(note: NoteSummary) {
    setHidden((h) => ({ for: notes, ids: new Set(h.for === notes ? h.ids : []).add(note.id) }));
    onTrash?.(note).catch((e) => {
      console.error('Mise à la corbeille', e);
      setHidden({ for: notes, ids: new Set() });
    });
  }

  return (
    <FlatList
      data={visible}
      keyExtractor={(n) => n.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      contentContainerStyle={[styles.list, { paddingBottom: FAB_SPACE + bottomInset }]}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => {
        const card = (
          <NoteCard
            note={item}
            folderName={item.folderId && folderNameOf ? folderNameOf(item.folderId) : undefined}
            onPress={() =>
              router.push({ pathname: '/note/[id]', params: vault ? { id: item.id, vault: '1' } : { id: item.id } })
            }
          />
        );
        if (!onTrash) return card;
        return (
          <SwipeToDelete
            confirmTitle="Mettre à la corbeille ?"
            confirmMessage={`« ${item.title || 'Sans titre'} » sera ${vault ? 'dans la corbeille du Coffre' : 'dans la corbeille'} pendant 30 jours, puis effacée.`}
            confirmLabel="Corbeille"
            onConfirm={() => trash(item)}
          >
            {card}
          </SwipeToDelete>
        );
      }}
      ListEmptyComponent={loaded ? <EmptyText text={emptyText} /> : undefined}
    />
  );
}

function EmptyText({ text }: { text: string }) {
  const styles = useStyles();
  return <Text style={styles.empty}>{text}</Text>;
}

/** Place sous la dernière carte pour qu'elle ne reste pas sous le bouton +. */
const FAB_SPACE = 110;

const useStyles = createStyles((t) => ({
  list: { paddingHorizontal: space.lg },
  empty: {
    textAlign: 'center',
    color: t.colors.textMuted,
    marginTop: space.xl * 2,
    fontSize: 15,
    lineHeight: 22,
  },
}));
