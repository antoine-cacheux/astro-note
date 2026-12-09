import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { Animated, FlatList, Text, View } from 'react-native';
import type { NoteSummary } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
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
}

/** Liste de notes partagée par l'accueil et l'écran d'un dossier. */
export function NoteList({ notes, loaded, emptyText, folderNameOf, header, vault, onTrash }: Props) {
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
      contentContainerStyle={styles.list}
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

/** Texte de liste vide ; le thème Pixel y ajoute un curseur qui clignote. */
function EmptyText({ text }: { text: string }) {
  const styles = useStyles();
  const t = useTheme();
  const blink = t.iconSet === 'pixel';
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!blink) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0, duration: 0, delay: 530, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 0, delay: 530, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink, opacity]);
  if (!blink) return <Text style={styles.empty}>{text}</Text>;
  // Côte à côte (et non imbriqué) : Android n'anime pas l'opacité d'un texte imbriqué.
  return (
    <View style={styles.emptyRow}>
      <Text style={[styles.empty, styles.emptyInRow]}>{text}</Text>
      <Animated.Text style={[styles.empty, styles.emptyInRow, { opacity }]}> █</Animated.Text>
    </View>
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
  emptyRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginTop: space.xl * 2, paddingHorizontal: space.md },
  emptyInRow: { marginTop: 0, flexShrink: 1 },
}));
