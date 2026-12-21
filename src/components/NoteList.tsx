import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Alert, BackHandler, FlatList, Text, View } from 'react-native';
import type { Folder, NoteSummary } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles } from '../ui/ThemeProvider';
import { FolderPickerModal } from './FolderPickerModal';
import { NameDialog } from './NameDialog';
import { NoteCard } from './NoteCard';
import { SelectionBar, type SelectionAction } from './SelectionBar';
import { SwipeActions } from './SwipeActions';

/** Actions sur plusieurs notes, sélectionnées par appui long. */
export interface NoteSelectionActions {
  /** Met les notes à la corbeille (après confirmation). */
  onTrash: (notes: NoteSummary[]) => Promise<unknown>;
  /** Range les notes dans un dossier (null = sans dossier). Absent : pas d'action « Déplacer ». */
  onMove?: (notes: NoteSummary[], folderId: string | null) => Promise<unknown>;
  folders?: Folder[];
  /** Crée un dossier et renvoie son id (« Nouveau dossier… » du choix de dossier). */
  onCreateFolder?: (name: string) => Promise<string>;
}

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
  /** Glisser une carte vers la droite l'épingle (ou la désépingle). */
  onTogglePin?: (note: NoteSummary) => Promise<unknown>;
  /** Place réservée en bas (îlot de navigation, bouton +). */
  bottomInset?: number;
  /** Sélection par appui long (absent : pas de sélection). */
  selection?: NoteSelectionActions;
  /** Prévenu quand le mode sélection commence ou finit (pour masquer le bouton +). */
  onSelectionModeChange?: (active: boolean) => void;
}

/** Liste de notes partagée par l'accueil et l'écran d'un dossier. */
export function NoteList({
  notes,
  loaded,
  emptyText,
  folderNameOf,
  header,
  vault,
  onTrash,
  onTogglePin,
  bottomInset = 0,
  selection,
  onSelectionModeChange,
}: Props) {
  const styles = useStyles();
  const router = useRouter();
  // Notes que l'on vient de mettre à la corbeille : masquées tout de suite,
  // sans attendre le rechargement de la liste.
  // (Valables pour la liste reçue : une nouvelle liste repart de zéro.)
  const [hidden, setHidden] = useState<{
    for: NoteSummary[];
    ids: ReadonlySet<string>;
  }>({ for: notes, ids: new Set() });
  const hiddenIds = hidden.for === notes ? hidden.ids : null;
  const visible = hiddenIds?.size ? notes.filter((n) => !hiddenIds.has(n.id)) : notes;

  function hide(ids: string[]) {
    setHidden((h) => {
      const next = new Set(h.for === notes ? h.ids : []);
      ids.forEach((id) => next.add(id));
      return { for: notes, ids: next };
    });
  }

  function trash(note: NoteSummary) {
    hide([note.id]);
    onTrash?.(note).catch((e) => {
      console.error('Mise à la corbeille', e);
      setHidden({ for: notes, ids: new Set() });
    });
  }

  // --- Sélection (appui long) ---------------------------------------------
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [movePickerOpen, setMovePickerOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  // Seules comptent les notes encore affichées (une liste rechargée peut en avoir perdu).
  const selected = useMemo(() => visible.filter((n) => selectedIds.has(n.id)), [visible, selectedIds]);
  const selecting = selected.length > 0;

  useEffect(() => {
    onSelectionModeChange?.(selecting);
  }, [selecting, onSelectionModeChange]);

  // En quittant l'écran (autre onglet), la sélection est abandonnée.
  useFocusEffect(useCallback(() => () => setSelectedIds(new Set()), []));

  // Retour Android : sort du mode sélection au lieu de quitter l'écran.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedIds(new Set());
      return true;
    });
    return () => sub.remove();
  }, [selecting]);

  function toggle(note: NoteSummary) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(note.id)) next.delete(note.id);
      else next.add(note.id);
      return next;
    });
  }

  const clearSelection = () => setSelectedIds(new Set());

  // Actions des cartes : objet stable (les cartes non modifiées ne sont pas redessinées),
  // qui appelle toujours la dernière version des fonctions de la liste.
  const latest = useRef({ selecting, toggle, trash, onTogglePin, open: (_: NoteSummary) => {} });
  useEffect(() => {
    latest.current = {
      selecting,
      toggle,
      trash,
      onTogglePin,
      open: (note) =>
        router.push({ pathname: '/note/[id]', params: vault ? { id: note.id, vault: '1' } : { id: note.id } }),
    };
  });
  const [handlers] = useState<RowHandlers>(() => ({
    press: (note) => (latest.current.selecting ? latest.current.toggle(note) : latest.current.open(note)),
    longPress: (note) => latest.current.toggle(note),
    trash: (note) => latest.current.trash(note),
    togglePin: (note) => {
      latest.current.onTogglePin?.(note).catch((e) => console.error('Épinglage', e));
    },
  }));

  function confirmTrashSelected() {
    if (!selection) return;
    const chosen = selected;
    const many = chosen.length > 1;
    Alert.alert(
      many ? `Mettre ${chosen.length} notes à la corbeille ?` : 'Mettre la note à la corbeille ?',
      `${many ? 'Elles resteront' : 'Elle restera'} ${vault ? 'dans la corbeille du Coffre' : 'dans la corbeille'} pendant 30 jours.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Corbeille',
          style: 'destructive',
          onPress: () => {
            hide(chosen.map((n) => n.id));
            clearSelection();
            selection.onTrash(chosen).catch((e) => {
              console.error('Mise à la corbeille', e);
              setHidden({ for: notes, ids: new Set() });
            });
          },
        },
      ],
    );
  }

  async function moveSelected(folderId: string | null) {
    const chosen = selected;
    setMovePickerOpen(false);
    clearSelection();
    try {
      await selection?.onMove?.(chosen, folderId);
    } catch (e) {
      console.error('Déplacement des notes', e);
      Alert.alert('Erreur', "Les notes n'ont pas pu être déplacées.");
    }
  }

  const actions: SelectionAction[] = [];
  if (selection?.onMove)
    actions.push({
      icon: 'drive-file-move',
      label: 'Déplacer',
      onPress: () => setMovePickerOpen(true),
    });
  if (selection)
    actions.push({
      icon: 'delete-outline',
      label: 'Corbeille',
      onPress: confirmTrashSelected,
      danger: true,
    });

  return (
    <View style={styles.wrap}>
      <FlatList
        data={visible}
        keyExtractor={(n) => n.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        contentContainerStyle={[styles.list, { paddingBottom: FAB_SPACE + bottomInset }]}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <NoteRow
            note={item}
            folderName={item.folderId && folderNameOf ? folderNameOf(item.folderId) : undefined}
            selecting={selecting}
            selected={selectedIds.has(item.id)}
            selectable={!!selection}
            swipeable={!!onTrash && !selecting}
            pinnable={!!onTogglePin}
            vault={!!vault}
            handlers={handlers}
          />
        )}
        ListEmptyComponent={loaded ? <EmptyText text={emptyText} /> : undefined}
      />
      {selecting && (
        <SelectionBar
          count={selected.length}
          noun="note"
          actions={actions}
          onClose={clearSelection}
          bottom={bottomInset + space.sm}
        />
      )}
      {selection?.onMove && (
        <>
          <FolderPickerModal
            visible={movePickerOpen}
            folders={selection.folders ?? []}
            onSelect={moveSelected}
            onCreateRequest={() => {
              setMovePickerOpen(false);
              setNewFolderOpen(true);
            }}
            onClose={() => setMovePickerOpen(false)}
          />
          <NameDialog
            visible={newFolderOpen}
            title="Nouveau dossier"
            placeholder="Nom du dossier"
            confirmLabel="Créer et déplacer"
            onSubmit={async (name) => {
              const id = await selection.onCreateFolder?.(name);
              if (id) await moveSelected(id);
            }}
            onClose={() => setNewFolderOpen(false)}
          />
        </>
      )}
    </View>
  );
}

function EmptyText({ text }: { text: string }) {
  const styles = useStyles();
  return <Text style={styles.empty}>{text}</Text>;
}

/** Place sous la dernière carte pour qu'elle ne reste pas sous le bouton +. */
const FAB_SPACE = 110;

const useStyles = createStyles((t) => ({
  wrap: { flex: 1 },
  list: { paddingHorizontal: space.lg },
  empty: {
    textAlign: 'center',
    color: t.colors.textMuted,
    marginTop: space.xl * 2,
    fontSize: 15,
    lineHeight: 22,
  },
}));

const Separator = () => <View style={{ height: space.sm }} />;

interface RowHandlers {
  press: (note: NoteSummary) => void;
  longPress: (note: NoteSummary) => void;
  trash: (note: NoteSummary) => void;
  togglePin: (note: NoteSummary) => void;
}

/** Une carte de la liste, redessinée seulement si sa note ou son état change. */
const NoteRow = memo(function NoteRow({
  note,
  folderName,
  selecting,
  selected,
  selectable,
  swipeable,
  pinnable,
  vault,
  handlers,
}: {
  note: NoteSummary;
  folderName?: string;
  selecting: boolean;
  selected: boolean;
  selectable: boolean;
  swipeable: boolean;
  pinnable: boolean;
  vault: boolean;
  handlers: RowHandlers;
}) {
  const card = (
    <NoteCard
      note={note}
      folderName={folderName}
      selectionMode={selecting}
      selected={selected}
      onLongPress={selectable ? () => handlers.longPress(note) : undefined}
      onPress={() => handlers.press(note)}
    />
  );
  if (!swipeable) return card;
  return (
    <SwipeActions
      pinned={note.pinned}
      onTogglePin={pinnable ? () => handlers.togglePin(note) : undefined}
      confirmTitle="Mettre à la corbeille ?"
      confirmMessage={`« ${note.title || 'Sans titre'} » sera ${vault ? 'dans la corbeille du Coffre' : 'dans la corbeille'} pendant 30 jours, puis effacée.`}
      confirmLabel="Corbeille"
      onConfirm={() => handlers.trash(note)}
    >
      {card}
    </SwipeActions>
  );
});
