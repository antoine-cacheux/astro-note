import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  CoreBridge,
  ImageBridge,
  PlaceholderBridge,
  RichText,
  TenTapStartKit,
  useBridgeState,
  useEditorBridge,
  useEditorContent,
} from '@10play/tentap-editor';
import { Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackgroundPicker } from '../../components/BackgroundPicker';
import { Chip } from '../../components/Chip';
import {
  EDITOR_IMAGE_SCRIPT,
  IMAGE_TAP_MESSAGE,
  imageCommandScript,
  type ImageCommand,
} from '../../components/editorImageScript';
import { FolderPickerModal } from '../../components/FolderPickerModal';
import { FormatToolbar } from '../../components/FormatToolbar';
import { ImageActionsSheet, type ImageAction } from '../../components/ImageActionsSheet';
import { ImageCropper } from '../../components/ImageCropper';
import { ImageViewer } from '../../components/ImageViewer';
import { NameDialog } from '../../components/NameDialog';
import { deps, useRepos } from '../../data/RepoProvider';
import { enqueueWrite } from '../../data/writeQueue';
import { refreshNoteWidgets } from '../../widget/refresh';
import { formatNoteDate } from '../../domain/format';
import type { Folder, Tag } from '../../domain/models';
import { extractImagePaths, htmlToPlainText } from '../../domain/richText';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { deleteImageFile, imageUri, importImage } from '../../services/imageStorage';
import { photoVeil } from '../../ui/noteBackgrounds';
import { NOTE_TEXT_ON_COLOR, space, type Theme } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';

const SAVE_DELAY_MS = 500;

/**
 * Style du texte dans l'éditeur (WebView locale), selon le thème. La marge
 * latérale est sur la zone de texte, pas sur <body> : sur <body>, elle
 * s'ajoutait à une zone déjà large de 100 % et provoquait un défilement
 * horizontal. Les couleurs du texte passent par des variables CSS, mises à jour
 * quand on change le fond de la note (voir noteTextScript).
 */
function editorCss(t: Theme): string {
  return `
  :root { --text: ${t.colors.text}; --muted: ${t.colors.textMuted}; --line: ${t.colors.border}; }
  * { font-family: -apple-system, Roboto, sans-serif; box-sizing: border-box; }
  html, body { background: transparent; margin: 0; padding: 0; overflow-x: hidden; }
  .tentap-root, #root > div:nth-of-type(1) { overflow-x: hidden; }
  body { color: var(--text); caret-color: ${t.colors.accent}; font-size: 16px; line-height: 1.5; }
  .ProseMirror { padding: 0 16px 32px; overflow-wrap: anywhere; max-width: 100vw; }
  .is-editor-empty:first-child::before { color: var(--muted) !important; }
  h1 { font-size: 26px; margin: 12px 0 6px; } h2 { font-size: 21px; margin: 10px 0 4px; } h3 { font-size: 18px; margin: 8px 0 4px; }
  p { margin: 4px 0; }
  a { color: ${t.colors.accent}; }
  blockquote { border-left: 3px solid var(--line); margin: 8px 0; padding-left: 12px; color: var(--muted); }
  mark { border-radius: 3px; padding: 0 2px; }
  ul[data-type="taskList"] li[data-checked="true"] > div { text-decoration: line-through; color: var(--muted); }
  input[type="checkbox"] { accent-color: ${t.colors.accent}; }
  .ProseMirror img { display: block; max-width: 100%; height: auto; border-radius: ${t.radius.md}px; margin: 8px 0; }
  .ProseMirror img.ProseMirror-selectednode { outline: 3px solid ${t.colors.accent}; }
`;
}

/** Couleurs du texte de la note : un fond de note (toujours clair) impose un texte foncé. */
function noteTextColors(t: Theme, onLightBackground: boolean) {
  return onLightBackground
    ? { text: NOTE_TEXT_ON_COLOR, muted: '#5F5F5F', line: 'rgba(0,0,0,0.18)' }
    : { text: t.colors.text, muted: t.colors.textMuted, line: t.colors.border };
}

function noteTextScript(c: { text: string; muted: string; line: string }): string {
  return `(function(){var s=document.documentElement.style;s.setProperty('--text','${c.text}');s.setProperty('--muted','${c.muted}');s.setProperty('--line','${c.line}');})();true;`;
}

/** Dossier de l'app : les images du texte y sont référencées par chemin relatif (« images/… »). */
const DOCUMENT_BASE_URL = Paths.document.uri.endsWith('/') ? Paths.document.uri : `${Paths.document.uri}/`;

function editorExtensions(t: Theme) {
  return [
    ...TenTapStartKit.filter((bridge) => bridge !== ImageBridge && bridge !== CoreBridge && bridge !== PlaceholderBridge),
    ImageBridge.configureExtension({ inline: false, allowBase64: false }),
    CoreBridge.configureCSS(editorCss(t)),
    PlaceholderBridge.configureExtension({ placeholder: 'Écrivez votre note…' }),
  ];
}

interface Initial {
  id: string | null;
  title: string;
  body: string;
  folderId: string | null;
  bgColor: string | null;
  bgImage: string | null;
}

/** Charge la note, puis affiche l'éditeur (qui a besoin du contenu initial). */
export default function NoteScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; folderId?: string }>();
  const [initial, setInitial] = useState<Initial | null>(
    params.id === 'new'
      ? { id: null, title: '', body: '', folderId: params.folderId || null, bgColor: null, bgImage: null }
      : null,
  );

  useEffect(() => {
    if (params.id === 'new' || initial) return;
    repos.notes
      .getById(params.id)
      .then((note) => {
        if (!note) router.back();
        else
          setInitial({
            id: note.id,
            title: note.title,
            body: note.body,
            folderId: note.folderId,
            bgColor: note.bgColor,
            bgImage: note.bgImage,
          });
      })
      .catch((e) => console.error('Chargement de la note', e));
  }, [repos, router, params.id, initial]);

  if (!initial) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={t.colors.accent} />
      </View>
    );
  }
  return <NoteEditor initial={initial} />;
}

interface Meta {
  folderId: string | null;
  tags: { id: string; name: string }[];
  updatedAt: number | null;
  bgColor: string | null;
  bgImage: string | null;
}

function NoteEditor({ initial }: { initial: Initial }) {
  const t = useTheme();
  const styles = useStyles();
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
    updatedAt: null,
    bgColor: initial.bgColor,
    bgImage: initial.bgImage,
  });
  const [folders, setFolders] = useState<Folder[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [busy, setBusy] = useState(false);

  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [imageMenu, setImageMenu] = useState<{ src: string; percent: number | null } | null>(null);
  const [cropping, setCropping] = useState<string | null>(null);
  const [viewed, setViewed] = useState<string | null>(null);

  const draft = useRef({ title: initial.title, body: initial.body, dirty: false });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleted = useRef(false);
  /** Date de modification connue (pour repérer un changement fait depuis le widget). */
  const knownUpdatedAt = useRef<number | null>(null);

  // --- Éditeur riche ---------------------------------------------------------

  // Le style de l'éditeur est fixé à sa création (le thème ne change pas pendant l'édition).
  const [extensions] = useState(() => editorExtensions(t));
  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: false, // le décalage clavier est géré par useKeyboardHeight
    initialContent: initial.body,
    webviewBaseURL: DOCUMENT_BASE_URL,
    bridgeExtensions: extensions,
  });
  const editorState = useBridgeState(editor);
  const html = useEditorContent(editor, { type: 'html', debounceInterval: 150 });

  const runImageCommand = useCallback(
    (cmd: ImageCommand) => editor.webviewRef.current?.injectJavaScript(imageCommandScript(cmd)),
    [editor],
  );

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
      knownUpdatedAt.current = note.updatedAt;
      setMeta({
        folderId: note.folderId,
        tags: note.tags,
        updatedAt: note.updatedAt,
        bgColor: note.bgColor,
        bgImage: note.bgImage,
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
      const empty = !t.trim() && !htmlToPlainText(b) && extractImagePaths(b).length === 0;
      if (!noteId.current && empty) return; // rien à créer
      const id = await ensureNote();
      const saved = await repos.notes.update(id, { title: t, body: b });
      knownUpdatedAt.current = saved.updatedAt;
      setMeta((m) => ({ ...m, updatedAt: saved.updatedAt }));
      refreshNoteWidgets();
    });
  }, [ensureNote, repos]);

  /**
   * Au retour dans l'app : si la note a été modifiée ailleurs (case cochée
   * depuis le widget) et qu'aucune frappe n'est en attente, on recharge le texte
   * au lieu de l'écraser à la prochaine sauvegarde.
   */
  const reloadIfChanged = useCallback(async () => {
    const id = noteId.current;
    if (!id || draft.current.dirty || deleted.current) return;
    const note = await repos.notes.getById(id);
    if (!note || knownUpdatedAt.current === null || note.updatedAt <= knownUpdatedAt.current) return;
    if (draft.current.dirty) return; // frappe pendant la lecture
    knownUpdatedAt.current = note.updatedAt;
    draft.current.body = note.body;
    baselineReceived.current = false; // le contenu rechargé devient la référence
    editor.setContent(note.body);
    setMeta((m) => ({ ...m, updatedAt: note.updatedAt }));
  }, [editor, repos]);
  const reloadIfChangedRef = useRef(() => {
    reloadIfChanged().catch((e) => console.error('Rechargement de la note', e));
  });
  useEffect(() => {
    reloadIfChangedRef.current = () => {
      reloadIfChanged().catch((e) => console.error('Rechargement de la note', e));
    };
  }, [reloadIfChanged]);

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

  // Le contenu HTML de l'éditeur a changé (frappe, mise en forme, images…).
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
      else reloadIfChangedRef.current();
    });
    return () => {
      sub.remove();
      flushRef.current();
      // Une note vidée (ni titre, ni texte, ni image, ni photo de fond) n'est pas conservée.
      enqueueWrite(async () => {
        const id = noteId.current;
        if (id && !deleted.current && (await repos.notes.isEmpty(id))) {
          const files = await repos.notes.remove(id);
          files.forEach(deleteImageFile);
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

  // --- Images dans le texte ---------------------------------------------------

  /** Ouvre la galerie ou l'appareil photo, avec recadrage. Renvoie l'URI choisie. */
  async function pickPhoto(source: 'library' | 'camera', crop: boolean): Promise<ImagePicker.ImagePickerAsset | null> {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Appareil photo indisponible',
          "Autorisez l'accès à l'appareil photo dans les réglages du téléphone pour prendre une photo.",
        );
        return null;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85, allowsEditing: crop };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    return result.canceled ? null : (result.assets[0] ?? null);
  }

  async function insertImage(source: 'library' | 'camera') {
    try {
      const asset = await pickPhoto(source, true);
      if (!asset) return;
      setBusy(true);
      const path = await importImage(asset.uri, deps.newId());
      editor.setImage(path); // à l'emplacement du curseur
    } catch (e) {
      console.error("Ajout d'image", e);
      Alert.alert('Erreur', "L'image n'a pas pu être ajoutée.");
    } finally {
      setBusy(false);
    }
  }

  function chooseImageSource() {
    Alert.alert('Insérer une image', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Appareil photo', onPress: () => insertImage('camera') },
      { text: 'Galerie', onPress: () => insertImage('library') },
    ]);
  }

  function onWebMessage(event: WebViewMessageEvent) {
    let message: { type?: string; payload?: { src?: string; width?: number; containerWidth?: number } };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type !== IMAGE_TAP_MESSAGE || !message.payload?.src) return;
    const { src, width = 0, containerWidth = 0 } = message.payload;
    setImageMenu({ src, percent: containerWidth ? (width / containerWidth) * 100 : null });
  }

  function onImageAction(action: ImageAction) {
    const src = imageMenu?.src;
    setImageMenu(null);
    if (!src) return;
    switch (action.type) {
      case 'view':
        setViewed(src);
        break;
      case 'crop':
        setCropping(src);
        break;
      case 'width':
        runImageCommand({ action: 'width', src, percent: action.percent });
        break;
      case 'move':
        runImageCommand({ action: 'move', src, direction: action.direction });
        break;
      case 'delete':
        confirmDeleteImage(src);
        break;
    }
  }

  function confirmDeleteImage(src: string) {
    Alert.alert("Supprimer l'image ?", "L'image sera retirée de la note.", [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          setViewed(null);
          runImageCommand({ action: 'delete', src });
        },
      },
    ]);
  }

  async function onCropped(croppedUri: string) {
    const src = cropping;
    setCropping(null);
    if (!src) return;
    try {
      const newSrc = await importImage(croppedUri, deps.newId());
      runImageCommand({ action: 'replace', src, newSrc });
    } catch (e) {
      console.error('Recadrage', e);
      Alert.alert('Erreur', "L'image recadrée n'a pas pu être enregistrée.");
    }
  }

  // --- Fond de la note --------------------------------------------------------

  // Couleur du texte de l'éditeur selon le fond choisi (couleur ou photo : fond clair).
  const lightNote = !!(meta.bgColor || meta.bgImage);
  useEffect(() => {
    editor.webviewRef.current?.injectJavaScript(noteTextScript(noteTextColors(t, lightNote)));
  }, [editor, t, lightNote]);

  async function setBackground(patch: { bgColor?: string | null; bgImage?: string | null }) {
    setMeta((m) => ({ ...m, ...patch }));
    await enqueueWrite(async () => {
      const id = await ensureNote();
      await repos.notes.update(id, patch);
    });
  }

  async function pickBackgroundPhoto() {
    try {
      const asset = await pickPhoto('library', false);
      if (!asset) return;
      const path = await importImage(asset.uri, deps.newId());
      await setBackground({ bgImage: path });
    } catch (e) {
      console.error('Photo de fond', e);
      Alert.alert('Erreur', "La photo n'a pas pu être utilisée comme fond.");
    }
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
  const background = meta.bgColor ?? t.colors.bg;
  // Sur un fond de note (toujours clair), le texte et les icônes restent foncés, même en thème sombre.
  const ink = lightNote ? NOTE_TEXT_ON_COLOR : t.colors.text;
  const inkMuted = lightNote ? '#5F5F5F' : t.colors.textMuted;

  return (
    <View style={[styles.screen, { backgroundColor: background, paddingBottom: keyboardHeight }]}>
      <StatusBar style={lightNote || !t.dark ? 'dark' : 'light'} />
      <Stack.Screen
        options={{
          title: '',
          headerStyle: { backgroundColor: background },
          headerTintColor: ink,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <Pressable onPress={() => setBackgroundOpen(true)} hitSlop={10} accessibilityLabel="Fond de la note">
                <MaterialIcons name="palette" size={24} color={ink} />
              </Pressable>
              <Pressable onPress={confirmDelete} hitSlop={10} accessibilityLabel="Supprimer la note">
                <MaterialIcons name="delete-outline" size={24} color={ink} />
              </Pressable>
            </View>
          ),
        }}
      />

      {meta.bgImage && (
        <>
          <Image source={{ uri: imageUri(meta.bgImage) }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: photoVeil(meta.bgColor) }]} />
        </>
      )}

      <View style={styles.header}>
        <TextInput
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            scheduleSave({ title: v });
          }}
          placeholder="Titre"
          placeholderTextColor={inkMuted}
          style={[styles.title, { color: ink }]}
          autoFocus={isNew}
          multiline
          submitBehavior="blurAndSubmit"
          returnKeyType="next"
          onSubmitEditing={() => editor.focus('end')}
        />

        {/* En cours de saisie du texte, on libère de la place pour l'éditeur. */}
        {!editingBody && (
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
        )}
      </View>

      <View style={styles.editor}>
        <RichText
          editor={editor}
          // Android n'affiche pas toujours une WebView transparente : la couleur est
          // donc opaque, sauf avec une photo de fond (l'opacité 0,99 force alors le rendu).
          style={meta.bgImage ? { backgroundColor: 'transparent', opacity: 0.99 } : { backgroundColor: background }}
          allowFileAccess
          allowFileAccessFromFileURLs
          exclusivelyUseCustomOnMessage={false}
          onMessage={onWebMessage}
          onLoad={() => {
            editor.webviewRef.current?.injectJavaScript(EDITOR_IMAGE_SCRIPT);
            editor.webviewRef.current?.injectJavaScript(noteTextScript(noteTextColors(t, lightNote)));
          }}
        />
      </View>

      {editingBody ? (
        <FormatToolbar editor={editor} onInsertImage={chooseImageSource} />
      ) : (
        <View style={[styles.toolbar, { paddingBottom: keyboardOpen ? space.sm : Math.max(insets.bottom, space.sm) }]}>
          <Pressable
            onPress={() => insertImage('library')}
            style={styles.toolButton}
            disabled={busy}
            accessibilityLabel="Insérer une image de la galerie"
          >
            <MaterialIcons name="add-photo-alternate" size={24} color={t.colors.text} />
          </Pressable>
          <Pressable
            onPress={() => insertImage('camera')}
            style={styles.toolButton}
            disabled={busy}
            accessibilityLabel="Prendre une photo"
          >
            <MaterialIcons name="photo-camera" size={24} color={t.colors.text} />
          </Pressable>
          <Pressable onPress={() => editor.focus('end')} style={styles.toolButton} accessibilityLabel="Mettre en forme le texte">
            <MaterialIcons name="text-format" size={26} color={t.colors.text} />
          </Pressable>
          <Pressable onPress={() => setBackgroundOpen(true)} style={styles.toolButton} accessibilityLabel="Fond de la note">
            <MaterialIcons name="palette" size={24} color={t.colors.text} />
          </Pressable>
          {busy && <ActivityIndicator color={t.colors.accent} />}
          <Text style={styles.updated}>{meta.updatedAt ? `Modifiée : ${formatNoteDate(meta.updatedAt)}` : ''}</Text>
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
      <BackgroundPicker
        visible={backgroundOpen}
        bgColor={meta.bgColor}
        bgImage={meta.bgImage}
        onColor={(c) => setBackground({ bgColor: c })}
        onPickPhoto={() => {
          setBackgroundOpen(false);
          pickBackgroundPhoto();
        }}
        onRemovePhoto={() => setBackground({ bgImage: null })}
        onClose={() => setBackgroundOpen(false)}
      />
      <ImageActionsSheet
        visible={imageMenu !== null}
        currentPercent={imageMenu?.percent ?? null}
        onAction={onImageAction}
        onClose={() => setImageMenu(null)}
      />
      <ImageCropper uri={cropping ? imageUri(cropping) : null} onCancel={() => setCropping(null)} onDone={onCropped} />
      <ImageViewer
        image={
          viewed
            ? { id: viewed, noteId: noteId.current ?? '', filePath: viewed, width: null, height: null, position: 0 }
            : null
        }
        onClose={() => setViewed(null)}
        onDelete={(img) => confirmDeleteImage(img.filePath)}
      />
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bg },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  header: { paddingHorizontal: space.lg },
  title: { fontSize: 24, fontWeight: '700', color: t.colors.text, paddingVertical: space.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  editor: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.border,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sm,
  },
  toolButton: { padding: space.sm },
  updated: { flex: 1, textAlign: 'right', color: t.colors.textMuted, fontSize: 12 },
}));
