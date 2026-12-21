import Icon from '../ui/Icon';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

export type ImageAction =
  | { type: 'view' }
  | { type: 'crop' }
  | { type: 'width'; percent: number | null }
  | { type: 'move'; direction: -1 | 1 }
  | { type: 'delete' };

/** Tailles proposées, en pourcentage de la largeur du texte (null = taille d'origine). */
const SIZES: { label: string; percent: number | null }[] = [
  { label: 'Petite', percent: 33 },
  { label: 'Moyenne', percent: 50 },
  { label: 'Grande', percent: 75 },
  { label: 'Pleine', percent: null },
];

interface Props {
  visible: boolean;
  /** Taille actuelle, en % de la largeur du texte (pour surligner le choix). */
  currentPercent: number | null;
  onAction: (action: ImageAction) => void;
  onClose: () => void;
}

/** Menu affiché quand on touche une image du texte. */
export function ImageActionsSheet({ visible, currentPercent, onAction, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const nearest =
    currentPercent === null || currentPercent >= 90
      ? null
      : SIZES.filter((s) => s.percent !== null).reduce((best, s) =>
          Math.abs(s.percent! - currentPercent) < Math.abs(best.percent! - currentPercent) ? s : best,
        ).percent;

  const row = (icon: keyof typeof Icon.glyphMap, label: string, action: ImageAction, danger = false) => (
    <Pressable
      onPress={() => onAction(action)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.colors.chipBg }]}
      accessibilityRole="button"
    >
      <Icon name={icon} size={22} color={danger ? t.colors.danger : t.colors.text} />
      <Text style={[styles.rowLabel, danger && { color: t.colors.danger }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <Text style={styles.section}>Taille</Text>
          <View style={styles.sizes}>
            {SIZES.map((s) => {
              const selected = s.percent === nearest;
              return (
                <Pressable
                  key={s.label}
                  onPress={() => onAction({ type: 'width', percent: s.percent })}
                  style={[styles.size, selected && styles.sizeSelected]}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.sizeLabel, selected && { color: t.colors.accent }]}>{s.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {row('open-in-full', 'Agrandir', { type: 'view' })}
          {row('crop', 'Recadrer', { type: 'crop' })}
          {row('arrow-upward', 'Monter', { type: 'move', direction: -1 })}
          {row('arrow-downward', 'Descendre', { type: 'move', direction: 1 })}
          {row('delete-outline', "Supprimer l'image", { type: 'delete' }, true)}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.lg,
    borderWidth: t.outlineWidth,
    borderBottomWidth: 0,
    borderColor: t.colors.outline,
    borderTopRightRadius: t.radius.lg,
    paddingTop: space.md,
  },
  section: {
    fontSize: 13,
    fontWeight: '700',
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    paddingHorizontal: space.lg,
    marginBottom: space.sm,
  },
  sizes: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, marginBottom: space.sm },
  size: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: t.radius.sm,
    borderWidth: t.outlineWidth ? 1 : 0,
    borderColor: t.colors.border,
    backgroundColor: t.outlineWidth ? undefined : t.colors.chipBg,
  },
  sizeSelected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentSoft },
  sizeLabel: { color: t.colors.text, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: 14 },
  rowLabel: { fontSize: 16, color: t.colors.text },
}));
