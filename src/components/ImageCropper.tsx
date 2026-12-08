import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { dragRect, type Handle, type Rect } from '../domain/cropRect';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  /** URI (file://) de l'image à recadrer ; null = fermé. */
  uri: string | null;
  onCancel: () => void;
  /** URI du fichier recadré (dans le cache, à copier par l'appelant). */
  onDone: (croppedUri: string) => void;
}

const HANDLE = 28;

type Responders = Record<Handle, ReturnType<typeof PanResponder.create>>;

/** Gestes du cadre : déplacement (centre) et redimensionnement (coins). */
function createResponders(
  startRef: { current: Rect | null },
  stateRef: { current: { current: Rect | null; shown: Rect | null } },
  setCrop: (r: Rect) => void,
): Responders {
  const handles: Handle[] = ['move', 'tl', 'tr', 'bl', 'br'];
  return Object.fromEntries(
    handles.map((handle) => [
      handle,
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startRef.current = stateRef.current.current;
        },
        onPanResponderMove: (_e, g) => {
          const bounds = stateRef.current.shown;
          if (!startRef.current || !bounds) return;
          setCrop(dragRect(startRef.current, handle, g.dx, g.dy, bounds));
        },
      }),
    ]),
  ) as Responders;
}

/** Écran de recadrage : un cadre déplaçable, redimensionnable par ses coins. */
export function ImageCropper({ uri, onCancel, onDone }: Props) {
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      visible={!!uri}
      animationType="slide"
      onRequestClose={onCancel}
    >
      {uri && <CropperContent uri={uri} onCancel={onCancel} onDone={onDone} />}
    </Modal>
  );
}

function CropperContent({ uri, onCancel, onDone }: { uri: string; onCancel: () => void; onDone: (u: string) => void }) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [area, setArea] = useState<LayoutRectangle | null>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    RNImage.getSize(uri, (w, h) => setNatural({ w, h }), () => onCancel());
  }, [uri, onCancel]);

  // Zone occupée par l'image affichée (ajustée sans déformation).
  const shown: Rect | null =
    natural && area
      ? (() => {
          const scale = Math.min(area.width / natural.w, area.height / natural.h);
          const w = natural.w * scale;
          const h = natural.h * scale;
          return { x: (area.width - w) / 2, y: (area.height - h) / 2, w, h };
        })()
      : null;

  const current = crop ?? shown;
  const startRef = useRef<Rect | null>(null);
  const stateRef = useRef({ current, shown });
  useEffect(() => {
    stateRef.current = { current, shown };
  });

  // Créés une seule fois ; ils lisent l'état courant via stateRef.
  // Les refs ne sont lues que pendant les gestes, jamais pendant le rendu.
  // eslint-disable-next-line react-hooks/refs
  const [responders] = useState(() => createResponders(startRef, stateRef, setCrop));

  async function save() {
    if (!natural || !shown || !current) return;
    setSaving(true);
    try {
      const scale = natural.w / shown.w;
      const rect = {
        originX: Math.max(0, Math.round((current.x - shown.x) * scale)),
        originY: Math.max(0, Math.round((current.y - shown.y) * scale)),
        width: Math.min(natural.w, Math.round(current.w * scale)),
        height: Math.min(natural.h, Math.round(current.h * scale)),
      };
      const image = await ImageManipulator.manipulate(uri).crop(rect).renderAsync();
      const result = await image.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
      onDone(result.uri);
    } catch (e) {
      console.error('Recadrage', e);
      setSaving(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />
      <View style={styles.area} onLayout={(e) => setArea(e.nativeEvent.layout)}>
        {shown && (
          <RNImage
            source={{ uri }}
            style={{ position: 'absolute', left: shown.x, top: shown.y, width: shown.w, height: shown.h }}
          />
        )}
        {current && shown && (
          <>
            {/* Assombrit ce qui sera retiré */}
            <View style={[styles.shade, { left: shown.x, top: shown.y, width: shown.w, height: current.y - shown.y }]} />
            <View
              style={[
                styles.shade,
                { left: shown.x, top: current.y + current.h, width: shown.w, height: shown.y + shown.h - current.y - current.h },
              ]}
            />
            <View style={[styles.shade, { left: shown.x, top: current.y, width: current.x - shown.x, height: current.h }]} />
            <View
              style={[
                styles.shade,
                { left: current.x + current.w, top: current.y, width: shown.x + shown.w - current.x - current.w, height: current.h },
              ]}
            />
            <View
              {...responders.move.panHandlers}
              style={[styles.frame, { left: current.x, top: current.y, width: current.w, height: current.h }]}
            />
            {(['tl', 'tr', 'bl', 'br'] as const).map((h) => (
              <View
                key={h}
                {...responders[h].panHandlers}
                hitSlop={12}
                style={[
                  styles.handle,
                  {
                    left: (h === 'tl' || h === 'bl' ? current.x : current.x + current.w) - HANDLE / 2,
                    top: (h === 'tl' || h === 'tr' ? current.y : current.y + current.h) - HANDLE / 2,
                  },
                ]}
              />
            ))}
          </>
        )}
        {!shown && <ActivityIndicator color="#fff" style={StyleSheet.absoluteFill} />}
      </View>
      <View style={styles.bar}>
        <Pressable onPress={onCancel} hitSlop={10} disabled={saving}>
          <Text style={styles.cancel}>Annuler</Text>
        </Pressable>
        <Pressable onPress={() => setCrop(null)} hitSlop={10} disabled={saving}>
          <Text style={styles.cancel}>Réinitialiser</Text>
        </Pressable>
        {saving ? (
          <ActivityIndicator color={t.colors.accent} />
        ) : (
          <Pressable onPress={save} hitSlop={10}>
            <Text style={styles.done}>Recadrer</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1, backgroundColor: '#000' },
  // Marges latérales larges : près du bord, un glissement déclencherait le geste
  // « retour » d'Android au lieu de déplacer une poignée.
  area: { flex: 1, marginHorizontal: 44, marginVertical: space.xl },
  shade: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
  frame: { position: 'absolute', borderWidth: 2, borderColor: '#fff' },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: t.colors.accent,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
  },
  cancel: { color: '#ddd', fontSize: 16 },
  done: { color: '#8AB4F8', fontSize: 16, fontWeight: '700' },
}));
