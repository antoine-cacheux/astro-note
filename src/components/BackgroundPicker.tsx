import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { imageCachePolicy, imageUri } from '../services/imageStorage';
import { NOTE_COLORS } from '../ui/noteBackgrounds';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  visible: boolean;
  bgColor: string | null;
  bgImage: string | null;
  onColor: (color: string | null) => void;
  onPickPhoto: () => void;
  onRemovePhoto: () => void;
  onClose: () => void;
}

/** Choix du fond de la note : couleur et/ou photo. */
export function BackgroundPicker({ visible, bgColor, bgImage, onColor, onPickPhoto, onRemovePhoto, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
          <Text style={styles.section}>Couleur</Text>
          <View style={styles.swatches}>
            <Pressable
              onPress={() => onColor(null)}
              style={[styles.swatch, { backgroundColor: t.colors.surface }, !bgColor && styles.selected]}
              accessibilityLabel="Aucune couleur"
              accessibilityState={{ selected: !bgColor }}
            >
              <MaterialIcons name="format-color-reset" size={20} color={t.colors.textMuted} />
            </Pressable>
            {NOTE_COLORS.map((c) => {
              const selected = bgColor?.toUpperCase() === c.value;
              return (
                <Pressable
                  key={c.value}
                  onPress={() => onColor(c.value)}
                  style={[styles.swatch, { backgroundColor: c.value }, selected && styles.selected]}
                  accessibilityLabel={c.name}
                  accessibilityState={{ selected }}
                >
                  {selected && <MaterialIcons name="check" size={20} color={t.colors.text} />}
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.section}>Photo</Text>
          <View style={styles.photoRow}>
            {bgImage && (
              <Image source={{ uri: imageUri(bgImage) }} cachePolicy={imageCachePolicy(bgImage)} style={styles.preview} contentFit="cover" />
            )}
            <Pressable onPress={onPickPhoto} style={styles.button} accessibilityRole="button">
              <MaterialIcons name="wallpaper" size={20} color={t.colors.accent} />
              <Text style={styles.buttonText}>{bgImage ? 'Changer' : 'Choisir une photo'}</Text>
            </Pressable>
            {bgImage && (
              <Pressable onPress={onRemovePhoto} style={styles.button} accessibilityRole="button">
                <MaterialIcons name="hide-image" size={20} color={t.colors.danger} />
                <Text style={[styles.buttonText, { color: t.colors.danger }]}>Retirer</Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.hint}>La photo est atténuée pour que le texte reste lisible.</Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const SWATCH = 42;

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.lg,
    borderWidth: t.outlineWidth,
    borderBottomWidth: 0,
    borderColor: t.colors.outline,
    borderTopRightRadius: t.radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  section: { fontSize: 13, fontWeight: '700', color: t.colors.textMuted, textTransform: 'uppercase' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: 1,
    borderColor: t.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { borderWidth: 3, borderColor: t.colors.accent },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  preview: { width: 56, height: 56, borderRadius: t.radius.sm },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: t.radius.sm,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
  },
  buttonText: { color: t.colors.accent, fontWeight: '600' },
  hint: { color: t.colors.textMuted, fontSize: 12 },
}));
