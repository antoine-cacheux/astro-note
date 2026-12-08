import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  CoreBridge,
  PlaceholderBridge,
  RichText,
  TenTapStartKit,
  useBridgeState,
  useEditorBridge,
  useEditorContent,
} from '@10play/tentap-editor';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip } from '../../components/Chip';
import { FolderPickerModal } from '../../components/FolderPickerModal';
import { FormatToolbar } from '../../components/FormatToolbar';
import { ImageViewer } from '../../components/ImageViewer';
import { NameDialog } from '../../components/NameDialog';
import { deps, useRepos } from '../../data/RepoProvider';
import { enqueueWrite } from '../../data/writeQueue';
import { formatNoteDate } from '../../domain/format';
import type { Folder, NoteImage, Tag } from '../../domain/models';
import { htmlToPlainText } from '../../domain/richText';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { deleteImageFile, imageUri, importImage } from '../../services/imageStorage';
import { colors, radius, space } from '../../ui/theme';

const SAVE_DELAY_MS = 500;
const THUMB_HEIGHT = 110;

/** Style du texte dans l'éditeur (WebView locale). */
const EDITOR_CSS = `
  * { font-family: -apple-system, Roboto, sans-serif; }
  body { background: ${colors.bg}; color: ${colors.text}; font-size: 16px; line-height: 1.5; padding: 0 16px; }
  h1 { font-size: 26px; margin: 12px 0 6px; } h2 { font-size: 21px; margin: 10px 0 4px; } h3 { font-size: 18px; margin: 8px 0 4px; }
  p { margin: 4px 0; }
  blockquote { border-left: 3px solid ${colors.border}; margin: 8px 0; padding-left: 12px; color: ${colors.textMuted}; }
  mark { border-radius: 3px; padding: 0 2px; }
  ul[data-type="taskList"] li[data-checked="true"] > div { text-decoration: line-through; color: ${colors.textMuted}; }
`;

interface Initial {
  id: string | null;
  title: string;
  body: string;
  folderId: string | null;
}

/** Charge la note, puis affiche l'éditeur (qui a besoin du contenu initial). */
export default function NoteScreen() {
  const repos = useRepos();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; folderId?: string }>();
  const [initial, setInitial] = useState<Initial | null>(
    params.id === 'new' ? { id: null, title: '', body: '', folderId: params.folderId || null } : null,
  );

  useEffect(() => {
    if (params.id === 'new' || initial) return;
    repos.notes
      .getById(params.id)
      .then((note) => {
        if (!note) router.back();
        else setInitial({ id: note.id, title: note.title, body: note.body, folderId: note.folderId });
      })
      .catch((e) => console.error('Chargement de la note', e));
  }, [repos, router, params.id, initial]);

  if (!initial) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  return <NoteEditor initial={initial} />;
}

interface Meta {
  folderId: string | null;
  tags: { id: string; name: string }[];
  images: NoteImage[];
  updatedAt: number | null;
}

function NoteEditor({ initial }: { initial: Initial }) {
  const repos = useRepos();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const isNew = initial.id === null;

  // La note n'est créée en base qu'au premier contenu (ouvrir puis revenir ne crée rien).
  const noteId = useRef<string | null>(initial.id);
  const initialFolderId = useRef<string | null>(initial.folderId);

  const [title, setTitle] = useState(initial.title);
  const [meta, setMeta] = useState<Meta>({
    folderId: initial.folderId,
    tags: [],
    images: [],
    updatedAt: null,
  });
  const [folders, setFolders] = useState<Folder[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [busy, setBusy] = useState(false);

  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [viewed, setViewed] = useState<NoteImage | null>(null);

  const draft = useRef({ title: initial.title, body: initial.body, dirty: false });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleted = useRef(false);

  // --- Éditeur riche ---------------------------------------------------------

  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: false, // le décalage clavier est géré par useKeyboardHeight
    initialContent: initial.body,
    bridgeExtensions: [
      ...TenTapStartKit,
      CoreBridge.configureCSS(EDITOR_CSS),
      PlaceholderBridge.configureExtension({ placeholder: 'Écrivez votre note…' }),
    ],
  });
  const editorState = useBridgeState(editor);
  const html = useEditorContent(editor, { type: 'html', debounceInterval: 150 });

  // --- Accès base -----------------------------------------------------------

  /** Crée la note au premier besoin. À n'appeler que depuis enqueueWrite. */
  const ensureNote = useCallback(async (): Promise<string> => {
    if (noteId.current) return noteId.current;
    const note = await repos.notes.create({
      title: draft.current.title,
      body: draft.current.body,
      folderId: initialFolderId.current,
    });
    noteId.current = note.id;
    return note.id;
  }, [repos]);

  const refreshMeta = useCallback(async () => {
    const [f, t] = await Promise.all([repos.folders.list(), repos.tags.list()]);
    setFolders(f);
    setAllTags(t);
    if (!noteId.current) return;
    const note = await repos.notes.getById(noteId.current);
    if (note) {
      setMeta({ folderId: note.folderId, tags: note.tags, images: note.images, updatedAt: note.updatedAt });
    }
  }, [repos]);

  /** Enregistre immédiatement le titre et le texte s'ils ont changé. */
  const flush = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!draft.current.dirty || deleted.current) return Promise.resolve();
    draft.current.dirty = false;
    const { title: t, body: b } = draft.current;
    return enqueueWrite(async () => {
      if (deleted.current) return;
      if (!noteId.current && !t.trim() && !htmlToPlainText(b)) return; // rien à créer
      const id = await ensureNote();
      const saved = await repos.notes.update(id, { title: t, body: b });
      setMeta((m) => ({ ...m, updatedAt: saved.updatedAt }));
    });
  }, [ensureNote, repos]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const scheduleSave = useCallback((patch: Partial<{ title: string; body: string }>) => {
    draft.current = { ...draft.current, ...patch, dirty: true };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushRef.current(), SAVE_DELAY_MS);
  }, []);

  useEffect(() => {
    Promise.resolve()
      .then(refreshMeta)
      .catch((e) => console.error(e));
  }, [refreshMeta]);

  // Le contenu HTML de l'éditeur a changé (frappe, mise en forme…).
  // Le premier envoi est le contenu initial, normalisé par l'éditeur : il sert
  // de référence sans être enregistré (ouvrir une note ne la modifie pas).
  const baselineReceived = useRef(false);
  useEffect(() => {
    if (html === undefined) return;
    if (!baselineReceived.current) {
      baselineReceived.current = true;
      // Texte différent : une frappe a eu lieu avant ce premier envoi.
      const typed = htmlToPlainText(html) !== htmlToPlainText(draft.current.body);
      if (typed) scheduleSave({ body: html });
      else if (!draft.current.dirty) draft.current.body = html;
      return;
    }
    if (html !== draft.current.body) scheduleSave({ body: html });
  }, [html, scheduleSave]);

  // Sauvegarde quand l'app passe en arrière-plan, et en quittant l'écran.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushRef.current();
    });
    return () => {
      sub.remove();
      flushRef.current();
      // Une note vidée (ni titre, ni texte, ni image) n'est pas conservée.
      enqueueWrite(async () => {
        const id = noteId.current;
        if (id && !deleted.current && (await repos.notes.isEmpty(id))) {
          await repos.notes.remove(id);
        }
      });
    };
  }, [repos]);

  // --- Dossier et étiquettes ------------------------------------------------

  async function setFolder(folderId: string | null) {
    setFolderPickerOpen(false);
    initialFolderId.current = folderId; // utilisé si la note n'existe pas encore
    setMeta((m) => ({ ...m, folderId }));
    await enqueueWrite(async () => {
      const id = await ensureNote();
      await repos.notes.update(id, { folderId });
    });
    await refreshMeta();
  }

  async function createFolderAndAssign(name: string) {
    const folder = await enqueueWrite(() => repos.folders.create(name));
    await setFolder(folder.id);
  }

  async function addTag(name: string) {
    await enqueueWrite(async () => {
      const tag = await repos.tags.getOrCreate(name);
      const id = await ensureNote();
      await repos.tags.addToNote(id, tag.id);
    });
    await refreshMeta();
  }

  async function removeTag(tagId: string) {
    const id = noteId.current;
    if (!id) return;
    await enqueueWrite(() => repos.tags.removeFromNote(id, tagId));
    await refreshMeta();
  }

  // --- Images ---------------------------------------------------------------

  async function addImages(source: 'library' | 'camera') {
    try {
      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Appareil photo indisponible',
            "Autorisez l'accès à l'appareil photo dans les réglages du téléphone pour prendre une photo.",
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: 10,
          quality: 0.8,
        });
      }
      if (result.canceled || result.assets.length === 0) return;

      setBusy(true);
      const assets = result.assets;
      await enqueueWrite(async () => {
        const id = await ensureNote();
        for (const asset of assets) {
          const path = await importImage(asset.uri, deps.newId());
          try {
            await repos.images.add(id, { filePath: path, width: asset.width, height: asset.height });
          } catch (e) {
            deleteImageFile(path);
            throw e;
          }
        }
      });
      await refreshMeta();
    } catch (e) {
      console.error("Ajout d'image", e);
      Alert.alert('Erreur', "L'image n'a pas pu être ajoutée.");
    } finally {
      setBusy(false);
    }
  }

  function confirmRemoveImage(image: NoteImage) {
    Alert.alert("Supprimer l'image ?", "L'image sera retirée de la note.", [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setViewed(null);
          await enqueueWrite(async () => {
            const path = await repos.images.remove(image.id);
            if (path) deleteImageFile(path);
          });
          await refreshMeta();
        },
      },
    ]);
  }

  // --- Suppression de la note -----------------------------------------------

  function confirmDelete() {
    Alert.alert('Supprimer la note ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleted.current = true;
          if (saveTimer.current) clearTimeout(saveTimer.current);
          enqueueWrite(async () => {
            const id = noteId.current;
            if (!id) return;
            const files = await repos.notes.remove(id);
            files.forEach(deleteImageFile);
          });
          router.back();
        },
      },
    ]);
  }

  // --- Rendu ----------------------------------------------------------------

  const folderName = meta.folderId
    ? (folders.find((f) => f.id === meta.folderId)?.name ?? 'Dossier')
    : 'Sans dossier';
  const noteTagIds = new Set(meta.tags.map((t) => t.id));
  const tagSuggestions = allTags.filter((t) => !noteTagIds.has(t.id)).map((t) => t.name);
  const keyboardOpen = keyboardHeight > 0;
  const editingBody = keyboardOpen && editorState.isFocused;

  return (
    <View style={[styles.screen, { paddingBottom: keyboardHeight }]}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable onPress={confirmDelete} hitSlop={10} accessibilityLabel="Supprimer la note">
              <MaterialIcons name="delete-outline" size={24} color={colors.text} />
            </Pressable>
          ),
        }}
      />

      <View style={styles.header}>
        <TextInput
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            scheduleSave({ title: v });
          }}
          placeholder="Titre"
          placeholderTextColor={colors.textMuted}
          style={styles.title}
          autoFocus={isNew}
          multiline
          submitBehavior="blurAndSubmit"
          returnKeyType="next"
          onSubmitEditing={() => editor.focus('end')}
        />

        {/* En cours de saisie du texte, on libère de la place pour l'éditeur. */}
        {!editingBody && (
          <>
            <View style={styles.metaRow}>
              <Chip
                label={folderName}
                icon={meta.folderId ? 'folder-open' : 'inbox'}
                selected={!!meta.folderId}
                onPress={() => setFolderPickerOpen(true)}
              />
              {meta.tags.map((t) => (
                <Chip key={t.id} label={`#${t.name}`} onRemove={() => removeTag(t.id)} />
              ))}
              <Chip label="Étiquette" icon="add" onPress={() => setTagDialogOpen(true)} />
            </View>

            {meta.images.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.images}
                style={styles.imagesRow}
              >
                {meta.images.map((img) => {
                  const ratio = img.width && img.height ? img.width / img.height : 1;
                  const width = Math.min(220, Math.max(80, THUMB_HEIGHT * ratio));
                  return (
                    <Pressable
                      key={img.id}
                      onPress={() => setViewed(img)}
                      onLongPress={() => confirmRemoveImage(img)}
                      accessibilityLabel="Agrandir l'image"
                    >
                      <Image
                        source={{ uri: imageUri(img.filePath) }}
                        style={[styles.thumb, { width }]}
                        contentFit="cover"
                        transition={150}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}
      </View>

      <View style={styles.editor}>
        <RichText editor={editor} style={{ backgroundColor: colors.bg }} />
      </View>

      {editingBody ? (
        <FormatToolbar editor={editor} />
      ) : (
        <View style={[styles.toolbar, { paddingBottom: keyboardOpen ? space.sm : Math.max(insets.bottom, space.sm) }]}>
          <Pressable
            onPress={() => addImages('library')}
            style={styles.toolButton}
            disabled={busy}
            accessibilityLabel="Ajouter une image de la galerie"
          >
            <MaterialIcons name="photo-library" size={24} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => addImages('camera')}
            style={styles.toolButton}
            disabled={busy}
            accessibilityLabel="Prendre une photo"
          >
            <MaterialIcons name="photo-camera" size={24} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => editor.focus('end')}
            style={styles.toolButton}
            accessibilityLabel="Mettre en forme le texte"
          >
            <MaterialIcons name="text-format" size={26} color={colors.text} />
          </Pressable>
          {busy && <ActivityIndicator color={colors.accent} />}
          <Text style={styles.updated}>
            {meta.updatedAt ? `Modifiée : ${formatNoteDate(meta.updatedAt)}` : ''}
          </Text>
        </View>
      )}

      <FolderPickerModal
        visible={folderPickerOpen}
        folders={folders}
        selectedId={meta.folderId}
        onSelect={setFolder}
        onCreateRequest={() => {
          setFolderPickerOpen(false);
          setNewFolderOpen(true);
        }}
        onClose={() => setFolderPickerOpen(false)}
      />
      <NameDialog
        visible={newFolderOpen}
        title="Nouveau dossier"
        placeholder="Nom du dossier"
        confirmLabel="Créer"
        onSubmit={createFolderAndAssign}
        onClose={() => setNewFolderOpen(false)}
      />
      <NameDialog
        visible={tagDialogOpen}
        title="Ajouter une étiquette"
        placeholder="Nouvelle ou existante"
        confirmLabel="Ajouter"
        suggestions={tagSuggestions}
        onSubmit={addTag}
        onClose={() => setTagDialogOpen(false)}
      />
      <ImageViewer image={viewed} onClose={() => setViewed(null)} onDelete={confirmRemoveImage} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  header: { paddingHorizontal: space.lg },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, paddingVertical: space.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  imagesRow: { marginHorizontal: -space.lg, marginBottom: space.sm, flexGrow: 0 },
  images: { gap: space.sm, paddingHorizontal: space.lg },
  thumb: { height: THUMB_HEIGHT, borderRadius: radius.md, backgroundColor: colors.chipBg },
  editor: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  toolButton: { padding: space.sm },
  updated: { flex: 1, textAlign: 'right', color: colors.textMuted, fontSize: 12 },
});
