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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, Linking, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { NoteToolbar, type AstroEditor } from '../../components/FormatToolbar';
import { ImageActionsSheet, type ImageAction } from '../../components/ImageActionsSheet';
import { ImageCropper } from '../../components/ImageCropper';
import { ImageViewer } from '../../components/ImageViewer';
import { NameDialog } from '../../components/NameDialog';
import { TopFade } from '../../components/TopFade';
import { NoteSearchBar } from '../../components/NoteSearchBar';
import { PageHeader } from '../../components/PageHeader';
import { RoundIconButton } from '../../components/RoundIconButton';
import { TableMenuSheet } from '../../components/TableMenuSheet';
import { showUndo } from '../../components/UndoBar';
import { VaultAccessScreen } from '../../components/VaultAccess';
import { VaultUnlockModal } from '../../components/VaultUnlockModal';
import { ThemeIcon } from '../../components/ThemeIcon';
import { useNoteSource, type NoteSource } from '../../data/noteSource';
import { useRepos, useVault } from '../../data/RepoProvider';
import { enqueueWrite } from '../../data/writeQueue';
import { refreshNoteWidgets } from '../../widget/refresh';
import { formatNoteDate } from '../../domain/format';
import { AstroBridge, astroState } from '../../editor/AstroBridge';
import { ASTRO_EVENT, type AstroEvent } from '../../editor/astroProtocol';
import { editorHtml } from '../../editor/editorHtml';
import type { Folder } from '../../domain/models';
import { extractImagePaths, htmlToPlainText } from '../../domain/richText';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { deleteImageFile, imageCachePolicy, imageUri } from '../../services/imageStorage';
import { photoVeil } from '../../ui/noteBackgrounds';
import { NOTE_TEXT_ON_COLOR, space, type Theme } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';
import { isVaultOpen, keepVaultOpenDuring, useVaultOpen } from '../../vault/session';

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
  :root { --text: ${t.colors.text}; --muted: ${t.colors.textMuted}; --line: ${t.colors.border}; --accent: ${t.colors.accent}; --surface: ${t.colors.surface}; }
  * { font-family: -apple-system, Roboto, sans-serif; box-sizing: border-box; }
  html, body { background: transparent; margin: 0; padding: 0; overflow-x: hidden; }
  .tentap-root, #root > div:nth-of-type(1) { overflow-x: hidden; }
  body { color: var(--text); caret-color: ${t.colors.accent}; font-size: 16px; line-height: 1.5; }
  .ProseMirror { padding: 0 16px 32px; overflow-wrap: anywhere; max-width: 100vw; }
  .is-editor-empty:first-child::before { color: var(--muted) !important; }
  h1 { font-size: 26px; margin: 12px 0 6px; } h2 { font-size: 21px; margin: 10px 0 4px; } h3 { font-size: 18px; margin: 8px 0 4px; } h4 { font-size: 16px; margin: 8px 0 4px; }
  p { margin: 4px 0; }
  a { color: var(--accent); }
  blockquote { border-left: 3px solid var(--line); margin: 8px 0; padding-left: 12px; color: var(--muted); }
  mark { border-radius: 3px; padding: 0 2px; }
  ul[data-type="taskList"] li[data-checked="true"] > div { text-decoration: line-through; color: var(--muted); }
  input[type="checkbox"] { accent-color: ${t.colors.accent}; }
  /* Case à cocher de taille fixe, suivie d'un écart de 10 px ; le texte d'aide d'une liste
     vide (posé sur la liste, donc au niveau de la case) est décalé d'autant pour ne pas
     passer dessous. */
  .ProseMirror ul[data-type="taskList"] li > label { flex: 0 0 22px; width: 22px; height: 24px; margin-right: 10px; display: flex; align-items: center; justify-content: center; }
  .ProseMirror ul[data-type="taskList"] li > label > input { width: 20px; height: 20px; margin: 0; padding: 0; }
  .ProseMirror ul[data-type="taskList"].is-editor-empty::before { margin-left: 32px; }
  .ProseMirror img { display: block; max-width: 100%; height: auto; border-radius: ${t.radius.md}px; margin: 8px 0; }
  .ProseMirror img.ProseMirror-selectednode { outline: 3px solid ${t.colors.accent}; }
`;
}

/** Couleurs du texte de la note : un fond de note (toujours clair) impose un texte foncé. */
function noteTextColors(t: Theme, onLightBackground: boolean) {
  return onLightBackground
    ? { text: NOTE_TEXT_ON_COLOR, muted: '#5F5F5F', line: 'rgba(0,0,0,0.18)', accent: t.noteAccent, surface: '#FFFFFF' }
    : {
        text: t.colors.text,
        muted: t.colors.textMuted,
        line: t.colors.border,
        accent: t.colors.accent,
        surface: t.colors.surface,
      };
}

function noteTextScript(c: Record<string, string>): string {
  const sets = Object.entries(c)
    .map(([k, v]) => `s.setProperty('--${k}','${v}');`)
    .join('');
  return `(function(){var s=document.documentElement.style;${sets}})();true;`;
}

/** Message de la page de l'éditeur : position du texte (défilement). */
const SCROLL_MESSAGE = 'astro-scroll';

/** Signale le défilement du texte à l'app (au plus toutes les 80 ms). */
const SCROLL_SCRIPT = `(function(){
  var last = -1, timer = null, scroller = null;
  function send(){
    timer = null;
    var el = scroller || document.scrollingElement || document.documentElement;
    var y = Math.round(el.scrollTop), max = Math.round(el.scrollHeight - el.clientHeight);
    if (y === last) return;
    last = y;
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: '${SCROLL_MESSAGE}', payload: { y: y, max: max } }));
  }
  // Capture : reçoit aussi le défilement d'un bloc intérieur (celui qui défile, pas un tableau).
  document.addEventListener('scroll', function(e){
    var t = e.target === document ? null : e.target;
    if (t && t.closest && t.closest('.tableWrapper')) return;
    scroller = t;
    if (!timer) timer = setTimeout(send, 80);
  }, { passive: true, capture: true });
})();true;`;

/** Dossier de l'app : les images du texte y sont référencées par chemin relatif (« images/… »). */
const DOCUMENT_BASE_URL = Paths.document.uri.endsWith('/') ? Paths.document.uri : `${Paths.document.uri}/`;

function editorExtensions(t: Theme) {
  return [
    ...TenTapStartKit.filter(
      (bridge) => bridge !== ImageBridge && bridge !== CoreBridge && bridge !== PlaceholderBridge,
    ),
    ImageBridge.configureExtension({ inline: false, allowBase64: false }),
    CoreBridge.configureCSS(editorCss(t)),
    PlaceholderBridge.configureExtension({ placeholder: 'Écrivez votre note…' }),
    AstroBridge,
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

/**
 * Note ordinaire, ou note du Coffre (paramètre vault=1) : celle-ci n'est
 * affichée que Coffre ouvert, et l'éditeur est démonté dès qu'il se referme.
 */
export default function NoteScreen() {
  const params = useLocalSearchParams<{ id: string; folderId?: string; vault?: string }>();
  const vaultMode = params.vault === '1';
  const open = useVaultOpen();
  if (vaultMode && !open) {
    return <LockedNote />;
  }
  return <NoteLoader key={`${params.id}-${vaultMode}`} vaultMode={vaultMode} />;
}

/** Note du Coffre, Coffre fermé : retour et écran d'ouverture du Coffre. */
function LockedNote() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: space.lg }}>
        <PageHeader title="" back />
      </View>
      <VaultAccessScreen />
    </View>
  );
}

/** Charge la note, puis affiche l'éditeur (qui a besoin du contenu initial). */
function NoteLoader({ vaultMode }: { vaultMode: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const source = useNoteSource(vaultMode);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; folderId?: string }>();
  const [initial, setInitial] = useState<Initial | null>(
    params.id === 'new'
      ? { id: null, title: '', body: '', folderId: params.folderId || null, bgColor: null, bgImage: null }
      : null,
  );

  useEffect(() => {
    if (params.id === 'new' || initial) return;
    source
      .getById(params.id)
      .then(async (note) => {
        if (!note) {
          router.back();
          return;
        }
        await source.prepare(note); // images du Coffre déchiffrées avant l'affichage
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
  }, [source, router, params.id, initial]);

  if (!initial) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={t.colors.accent} />
      </View>
    );
  }
  return <NoteEditor initial={initial} source={source} />;
}

interface Meta {
  folderId: string | null;
  tags: { id: string; name: string }[];
  updatedAt: number | null;
  bgColor: string | null;
  bgImage: string | null;
}

function NoteEditor({ initial, source }: { initial: Initial; source: NoteSource }) {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const vault = useVault();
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
  const [allTags, setAllTags] = useState<string[]>([]);
  const [vaultUnlock, setVaultUnlock] = useState(false);
  const [busy, setBusy] = useState(false);

  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [imageMenu, setImageMenu] = useState<{ src: string; percent: number | null } | null>(null);
  const [cropping, setCropping] = useState<string | null>(null);
  const [viewed, setViewed] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tableMenuOpen, setTableMenuOpen] = useState(false);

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
    // Page de l'éditeur compilée depuis editor-web/ (TenTap + tableaux, recherche, listes…).
    customSource: editorHtml,
  }) as AstroEditor;
  const editorState = useBridgeState(editor);

  // Aperçu immédiat : l'éditeur (une page web) met un instant à démarrer. En
  // attendant, le texte de la note est affiché tel quel, puis s'efface en
  // fondu quand l'éditeur est prêt (au plus tard après 1,5 s).
  const [webLoaded, setWebLoaded] = useState(false);
  const [previewGone, setPreviewGone] = useState(false);
  const [previewOpacity] = useState(() => new Animated.Value(1));
  const [previewText] = useState(() => htmlToPlainText(initial.body).slice(0, 3000));
  const editorReady = webLoaded && editorState.isReady;
  useEffect(() => {
    if (previewGone) return;
    const hide = () =>
      Animated.timing(previewOpacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() =>
        setPreviewGone(true),
      );
    if (editorReady) {
      // Une image de rendu pour laisser la page web se dessiner avant le fondu.
      const frame = requestAnimationFrame(hide);
      return () => cancelAnimationFrame(frame);
    }
    const fallback = setTimeout(hide, 1500);
    return () => clearTimeout(fallback);
  }, [editorReady, previewGone, previewOpacity]);
  const html = useEditorContent(editor, { type: 'html', debounceInterval: 150 });

  const runImageCommand = useCallback(
    (cmd: ImageCommand) => editor.webviewRef.current?.injectJavaScript(imageCommandScript(cmd)),
    [editor],
  );

  // --- Accès base -----------------------------------------------------------

  /** Crée la note au premier besoin. À n'appeler que depuis enqueueWrite. */
  const ensureNote = useCallback(async (): Promise<string> => {
    if (noteId.current) return noteId.current;
    const note = await source.create({
      title: draft.current.title,
      body: draft.current.body,
      folderId: initialFolderId.current,
    });
    noteId.current = note.id;
    return note.id;
  }, [source]);

  const refreshMeta = useCallback(async () => {
    const [f, t] = await Promise.all([repos.folders.list(), source.tagSuggestions()]);
    setFolders(f);
    setAllTags(t);
    if (!noteId.current) return;
    const note = await source.getById(noteId.current);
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
  }, [repos, source]);

  /** Enregistre immédiatement le titre et le texte s'ils ont changé. */
  const flush = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!draft.current.dirty || deleted.current) return Promise.resolve();
    draft.current.dirty = false;
    const { title: t, body: b } = draft.current;
    return enqueueWrite(async () => {
      if (deleted.current) return;
      const empty = !t.trim() && !htmlToPlainText(b) && extractImagePaths(b, source.imageDir).length === 0;
      if (!noteId.current && empty) return; // rien à créer
      const id = await ensureNote();
      const saved = await source.update(id, { title: t, body: b });
      knownUpdatedAt.current = saved.updatedAt;
      setMeta((m) => ({ ...m, updatedAt: saved.updatedAt }));
      if (!source.vault) refreshNoteWidgets();
    });
  }, [ensureNote, source]);

  /**
   * Au retour dans l'app : si la note a été modifiée ailleurs (case cochée
   * depuis le widget) et qu'aucune frappe n'est en attente, on recharge le texte
   * au lieu de l'écraser à la prochaine sauvegarde.
   */
  const reloadIfChanged = useCallback(async () => {
    const id = noteId.current;
    if (!id || draft.current.dirty || deleted.current) return;
    const note = await source.getById(id);
    if (!note || knownUpdatedAt.current === null || note.updatedAt <= knownUpdatedAt.current) return;
    if (draft.current.dirty) return; // frappe pendant la lecture
    knownUpdatedAt.current = note.updatedAt;
    draft.current.body = note.body;
    baselineReceived.current = false; // le contenu rechargé devient la référence
    editor.setContent(note.body);
    setMeta((m) => ({ ...m, updatedAt: note.updatedAt }));
  }, [editor, source]);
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
        if (id && !deleted.current && (await source.isEmpty(id))) {
          const files = await source.remove(id);
          files.forEach(deleteImageFile);
        }
      }).catch(() => {}); // Coffre refermé entre-temps : la note vide sera gardée
    };
  }, [source]);

  // --- Dossier et étiquettes ------------------------------------------------

  /** Après un passage dans le Coffre ou hors du Coffre : la note est rouverte dans son nouvel état. */
  function reopenAs(id: string, inVault: boolean) {
    deleted.current = true; // plus aucune écriture depuis cet écran
    refreshNoteWidgets();
    router.replace({ pathname: '/note/[id]', params: inVault ? { id, vault: '1' } : { id } });
  }

  async function moveToVault() {
    setFolderPickerOpen(false);
    if (!isVaultOpen()) {
      setVaultUnlock(true); // reprend ici une fois le Coffre ouvert (onOpened)
      return;
    }
    try {
      await flush();
      const id = await enqueueWrite(async () => {
        const id = await ensureNote();
        await vault.moveIn(id);
        return id;
      });
      reopenAs(id, true);
    } catch (e) {
      console.error('Rangement dans le Coffre', e);
      Alert.alert('Erreur', "La note n'a pas pu être rangée dans le Coffre.");
    }
  }

  async function moveOutOfVault(folderId: string | null) {
    setFolderPickerOpen(false);
    try {
      await flush();
      const id = await enqueueWrite(async () => {
        const id = await ensureNote();
        await vault.moveOut(id, folderId);
        return id;
      });
      reopenAs(id, false);
    } catch (e) {
      console.error('Sortie du Coffre', e);
      Alert.alert('Erreur', "La note n'a pas pu être sortie du Coffre.");
    }
  }

  async function setFolder(folderId: string | null) {
    if (source.vault) {
      Alert.alert(
        'Sortir la note du Coffre ?',
        'Elle ne sera plus chiffrée ni protégée par le code, et apparaîtra dans vos notes.',
        [
          { text: 'Annuler', style: 'cancel', onPress: () => setFolderPickerOpen(false) },
          { text: 'Sortir du Coffre', onPress: () => moveOutOfVault(folderId) },
        ],
      );
      return;
    }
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
      const id = await ensureNote();
      await source.addTag(id, name);
    });
    await refreshMeta();
  }

  async function removeTag(tagId: string) {
    const id = noteId.current;
    if (!id) return;
    await enqueueWrite(() => source.removeTag(id, tagId));
    await refreshMeta();
  }

  // --- Images dans le texte ---------------------------------------------------

  /** Ouvre la galerie ou l'appareil photo, avec recadrage. Renvoie l'URI choisie. */
  async function pickPhoto(origin: 'library' | 'camera', crop: boolean): Promise<ImagePicker.ImagePickerAsset | null> {
    if (origin === 'camera') {
      const perm = await keepVaultOpenDuring(() => ImagePicker.requestCameraPermissionsAsync());
      if (!perm.granted) {
        Alert.alert(
          'Appareil photo indisponible',
          "Autorisez l'accès à l'appareil photo dans les réglages du téléphone pour prendre une photo.",
        );
        return null;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85, allowsEditing: crop };
    // La galerie et l'appareil photo font passer l'app en arrière-plan : le Coffre reste ouvert.
    const result = await keepVaultOpenDuring(() =>
      origin === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options),
    );
    return result.canceled ? null : (result.assets[0] ?? null);
  }

  async function insertImage(origin: 'library' | 'camera') {
    try {
      const asset = await pickPhoto(origin, true);
      if (!asset) return;
      setBusy(true);
      const path = await source.importImage(asset.uri);
      editor.setImage(path); // à l'emplacement du curseur
    } catch (e) {
      console.error("Ajout d'image", e);
      Alert.alert('Erreur', "L'image n'a pas pu être ajoutée.");
    } finally {
      setBusy(false);
    }
  }

  function onWebMessage(event: WebViewMessageEvent) {
    let message: { type?: string; payload?: { src?: string; width?: number; containerWidth?: number } };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === SCROLL_MESSAGE) {
      onEditorScroll(message.payload as unknown as { y: number; max: number });
      return;
    }
    if (message.type === ASTRO_EVENT) {
      onAstroEvent(message.payload as unknown as AstroEvent);
      return;
    }
    if (message.type !== IMAGE_TAP_MESSAGE || !message.payload?.src) return;
    const { src, width = 0, containerWidth = 0 } = message.payload;
    setImageMenu({ src, percent: containerWidth ? (width / containerWidth) * 100 : null });
  }

  // --- Bloc du haut replié au défilement ------------------------------------

  const [collapsed, setCollapsed] = useState(false);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);
  const [collapse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(collapse, { toValue: collapsed ? 1 : 0, duration: 180, useNativeDriver: false }).start();
  }, [collapsed, collapse]);

  /**
   * Position du texte dans l'éditeur. Écart entre repli et retour, et seulement
   * pour un texte assez long : replier agrandit l'éditeur, et un texte court
   * reviendrait aussitôt tout en haut (le bloc réapparaîtrait en boucle).
   */
  function onEditorScroll({ y, max }: { y: number; max: number }) {
    if (!collapsed && y > 40 && max > 240) setCollapsed(true);
    else if (collapsed && y < 8) setCollapsed(false);
  }

  function onAstroEvent(event: AstroEvent | undefined) {
    if (event?.event === 'tableMenu') setTableMenuOpen(true);
    else if (event?.event === 'openLink') {
      Linking.openURL(event.url).catch(() => Alert.alert('Lien', 'Aucune application ne peut ouvrir ce lien.'));
    }
  }

  // --- Recherche dans la note -------------------------------------------------

  const searchQuery = useCallback((query: string) => editor.astro({ cmd: 'search', query }), [editor]);
  function closeSearch() {
    setSearchOpen(false);
    editor.astro({ cmd: 'search', query: '' });
  }
  const astro = astroState(editorState);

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
      const newSrc = await source.importImage(croppedUri);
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
      await source.update(id, patch);
    });
  }

  async function pickBackgroundPhoto() {
    try {
      const asset = await pickPhoto('library', false);
      if (!asset) return;
      const path = await source.importImage(asset.uri);
      await setBackground({ bgImage: path });
    } catch (e) {
      console.error('Photo de fond', e);
      Alert.alert('Erreur', "La photo n'a pas pu être utilisée comme fond.");
    }
  }

  // --- Suppression de la note -----------------------------------------------

  function confirmDelete() {
    Alert.alert(
      'Mettre à la corbeille ?',
      `La note restera ${source.vault ? 'dans la corbeille du Coffre' : 'dans la corbeille'} pendant 30 jours : vous pourrez la restaurer d’ici là.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Corbeille',
          style: 'destructive',
          onPress: () => {
            if (saveTimer.current) clearTimeout(saveTimer.current);
            // Dernière frappe enregistrée avec la note, qui part ensuite à la
            // corbeille (une note vide, elle, est simplement effacée).
            const pending = draft.current.dirty ? { title: draft.current.title, body: draft.current.body } : null;
            draft.current.dirty = false;
            deleted.current = true;
            enqueueWrite(async () => {
              const id = noteId.current;
              if (!id) return;
              if (pending) await source.update(id, pending);
              if (await source.isEmpty(id)) {
                const files = await source.remove(id);
                files.forEach(deleteImageFile);
              } else {
                await source.trash(id);
                showUndo('Note mise à la corbeille', async () => {
                  await enqueueWrite(() => source.restore(id));
                  if (!source.vault) refreshNoteWidgets();
                });
              }
            });
            if (!source.vault) refreshNoteWidgets();
            router.back();
          },
        },
      ],
    );
  }

  // --- Rendu ----------------------------------------------------------------

  const folderName = source.vault
    ? 'Coffre'
    : meta.folderId
      ? (folders.find((f) => f.id === meta.folderId)?.name ?? 'Dossier')
      : 'Sans dossier';
  const noteTagNames = new Set(meta.tags.map((t) => t.name.toLowerCase()));
  const tagSuggestions = allTags.filter((name) => !noteTagNames.has(name.toLowerCase()));
  const keyboardOpen = keyboardHeight > 0;
  const editingBody = keyboardOpen && editorState.isFocused;
  const background = meta.bgColor ?? t.colors.bg;
  // Sur un fond de note (toujours clair), le texte et les icônes restent foncés, même en thème sombre.
  const ink = lightNote ? NOTE_TEXT_ON_COLOR : t.colors.text;
  const inkMuted = lightNote ? '#5F5F5F' : t.colors.textMuted;

  return (
    <View
      style={[styles.screen, { backgroundColor: background, paddingTop: insets.top, paddingBottom: keyboardHeight }]}
    >
      <StatusBar style={lightNote || !t.dark ? 'dark' : 'light'} />
      {meta.bgImage && (
        <>
          <Image
            source={{ uri: imageUri(meta.bgImage) }}
            cachePolicy={imageCachePolicy(meta.bgImage)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: photoVeil(meta.bgColor) }]} />
        </>
      )}

      {/* Bloc du haut (boutons, titre, dossier, étiquettes) : replié quand on fait
          défiler le texte, pour ne rien cacher pendant la lecture ; revient en haut du texte. */}
      <Animated.View
        style={[
          styles.collapsible,
          headerHeight !== null && {
            height: collapse.interpolate({ inputRange: [0, 1], outputRange: [headerHeight, 0] }),
            opacity: collapse.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }),
          },
        ]}
      >
        <View style={styles.header} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
          <View style={styles.topBar}>
            <RoundIconButton icon="arrow-back" onPress={() => router.back()} accessibilityLabel="Retour" />
            <View style={styles.headerButtons}>
              <RoundIconButton
                icon="search"
                onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
                accessibilityLabel="Rechercher dans la note"
              />
              <RoundIconButton
                icon="palette"
                onPress={() => setBackgroundOpen(true)}
                accessibilityLabel="Fond de la note"
              />
              <RoundIconButton onPress={confirmDelete} accessibilityLabel="Mettre la note à la corbeille">
                <ThemeIcon name="trash" size={22} color={t.colors.text} />
              </RoundIconButton>
            </View>
          </View>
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
          {!editingBody && !searchOpen && (
            <View style={styles.metaRow}>
              <Chip
                label={folderName}
                icon={source.vault ? 'lock' : meta.folderId ? 'folder-open' : 'inbox'}
                selected={source.vault || !!meta.folderId}
                onPress={() => setFolderPickerOpen(true)}
              />
              {meta.tags.map((t) => (
                <Chip key={t.id} label={`#${t.name}`} onRemove={() => removeTag(t.id)} />
              ))}
              <Chip label="Étiquette" icon="add" onPress={() => setTagDialogOpen(true)} />
              {meta.updatedAt ? (
                <Text style={[styles.updated, { color: inkMuted }]}>Modifiée : {formatNoteDate(meta.updatedAt)}</Text>
              ) : null}
            </View>
          )}
        </View>
      </Animated.View>

      {searchOpen && (
        <View style={styles.searchWrap}>
          <NoteSearchBar
            count={astro.astroSearchCount ?? 0}
            index={astro.astroSearchIndex ?? 0}
            onQuery={searchQuery}
            onStep={(delta) => editor.astro({ cmd: 'searchStep', delta })}
            onClose={closeSearch}
          />
        </View>
      )}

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
            editor.webviewRef.current?.injectJavaScript(SCROLL_SCRIPT);
            editor.webviewRef.current?.injectJavaScript(noteTextScript(noteTextColors(t, lightNote)));
            setWebLoaded(true);
          }}
        />
        {!previewGone && (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.preview,
              { opacity: previewOpacity, backgroundColor: meta.bgImage ? 'transparent' : background },
            ]}
          >
            <Text style={[styles.previewText, { color: ink }]}>{previewText}</Text>
          </Animated.View>
        )}
        {/* En lecture (en-tête replié), le texte disparaît en fondu sous le haut de l'écran. */}
        {collapsed && !meta.bgImage && <TopFade top={0} color={background} />}
      </View>

      {/* Pendant la lecture (texte défilé, sans saisie), la barre d'outils s'efface aussi. */}
      {(editingBody || !collapsed) && (
        <View style={[styles.toolbar, { paddingBottom: keyboardOpen ? space.sm : Math.max(insets.bottom, space.sm) }]}>
          <NoteToolbar editor={editor} editing={editingBody} busy={busy} onInsertImage={insertImage} />
        </View>
      )}

      <FolderPickerModal
        visible={folderPickerOpen}
        folders={folders}
        selectedId={meta.folderId}
        vaultSelected={source.vault}
        onSelectVault={source.vault ? () => setFolderPickerOpen(false) : moveToVault}
        onSelect={setFolder}
        onCreateRequest={() => {
          setFolderPickerOpen(false);
          setNewFolderOpen(true);
        }}
        onClose={() => setFolderPickerOpen(false)}
      />
      <VaultUnlockModal
        visible={vaultUnlock}
        onClose={() => setVaultUnlock(false)}
        onOpened={() => {
          setVaultUnlock(false);
          moveToVault();
        }}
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
      <TableMenuSheet
        visible={tableMenuOpen}
        onAction={(action) => {
          setTableMenuOpen(false);
          editor.astro({ cmd: 'table', action });
        }}
        onClose={() => setTableMenuOpen(false)}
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
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  collapsible: { overflow: 'hidden' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.sm },
  searchWrap: { paddingHorizontal: space.lg },
  header: { paddingHorizontal: space.lg },
  title: { fontSize: 24, fontWeight: '700', color: t.colors.text, paddingVertical: space.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  editor: { flex: 1 },
  preview: { paddingHorizontal: 16, paddingTop: 4, overflow: 'hidden' },
  previewText: { fontSize: 16, lineHeight: 24 },
  toolbar: { paddingTop: space.sm, flexGrow: 0, flexShrink: 0 },
  updated: { alignSelf: 'center', fontSize: 12 },
}));
