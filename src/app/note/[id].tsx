import MaterialIcons from '@expo/vector-icons/MaterialIcons';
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
import { ImageViewer } from '../../components/ImageViewer';
import { NameDialog } from '../../components/NameDialog';
import { deps, useRepos } from '../../data/RepoProvider';
import { enqueueWrite } from '../../data/writeQueue';
import { formatNoteDate } from '../../domain/format';
import type { Folder, NoteImage, Tag } from '../../domain/models';
import { deleteImageFile, imageUri, importImage } from '../../services/imageStorage';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { colors, radius, space } from '../../ui/theme';

const SAVE_DELAY_MS = 500;
const THUMB_HEIGHT = 150;

interface Meta {
  folderId: string | null;
  tags: { id: string; name: string }[];
  images: NoteImage[];
  updatedAt: number | null;
}

export default function NoteScreen() {
  const repos = useRepos();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const params = useLocalSearchParams<{ id: string; folderId?: string }>();

  // L'identifiant n'existe qu'une fois la note créée (création paresseuse :
  // ouvrir « nouvelle note » puis revenir ne crée rien).
  const [isNew] = useState(params.id === 'new');
  const noteId = useRef<string | null>(isNew ? null : params.id);
  const initialFolderId = useRef<string | null>(params.folderId || null);

  const [loading, setLoading] = useState(!isNew);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [meta, setMeta] = useState<Meta>({
    folderId: params.folderId || null,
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

  const draft = useRef({ title: '', body: '', dirty: false });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleted = useRef(false);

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
      setMeta({
        folderId: note.folderId,
        tags: note.tags,
        images: note.images,
        updatedAt: note.updatedAt,
      });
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
      if (!noteId.current && !t.trim() && !b.trim()) return; // rien à créer
      const id = await ensureNote();
      const saved = await repos.notes.update(id, { title: t, body: b });
      setMeta((m) => ({ ...m, updatedAt: saved.updatedAt }));
    });
  }, [ensureNote, repos]);

  // Chargement initial
  useEffect(() => {
    (async () => {
      if (noteId.current) {
        const note = await repos.notes.getById(noteId.current);
        if (!note) {
          router.back();
          return;
        }
        draft.current = { title: note.title, body: note.body, dirty: false };
        setTitle(note.title);
        setBody(note.body);
        setLoading(false);
      }
      await refreshMeta();
    })().catch((e) => console.error('Chargement de la note', e));
  }, [repos, router, refreshMeta]);

  // Sauvegarde quand l'app passe en arrière-plan, et en quittant l'écran.
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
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

  // --- Édition du texte -----------------------------------------------------

  function onChange(field: 'title' | 'body', value: string) {
    if (field === 'title') setTitle(value);
    else setBody(value);
    draft.current = { ...draft.current, [field]: value, dirty: true };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushRef.current(), SAVE_DELAY_MS);
  }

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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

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

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TextInput
          value={title}
          onChangeText={(v) => onChange('title', v)}
          placeholder="Titre"
          placeholderTextColor={colors.textMuted}
          style={styles.title}
          autoFocus={isNew}
          multiline
          submitBehavior="blurAndSubmit"
          returnKeyType="next"
        />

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
              const width = Math.min(280, Math.max(100, THUMB_HEIGHT * ratio));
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

        <TextInput
          value={body}
          onChangeText={(v) => onChange('body', v)}
          placeholder="Écrivez votre note…"
          placeholderTextColor={colors.textMuted}
          style={styles.body}
          multiline
          scrollEnabled={false}
          textAlignVertical="top"
        />
      </ScrollView>

      <View style={[styles.toolbar, { paddingBottom: keyboardHeight ? space.sm : Math.max(insets.bottom, space.sm) }]}>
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
        {busy && <ActivityIndicator color={colors.accent} />}
        <Text style={styles.updated}>
          {meta.updatedAt ? `Modifiée : ${formatNoteDate(meta.updatedAt)}` : ''}
        </Text>
      </View>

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
  scroll: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, paddingVertical: space.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  imagesRow: { marginHorizontal: -space.lg, marginBottom: space.md },
  images: { gap: space.sm, paddingHorizontal: space.lg },
  thumb: { height: THUMB_HEIGHT, borderRadius: radius.md, backgroundColor: colors.chipBg },
  body: { fontSize: 16, lineHeight: 24, color: colors.text, minHeight: 240, paddingVertical: space.sm },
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
