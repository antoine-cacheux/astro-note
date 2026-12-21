import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TableAction } from '../editor/astroProtocol';
import { space, TOUCH_TARGET } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  visible: boolean;
  onAction: (action: TableAction) => void;
  onClose: () => void;
}

/** Menu « ⋮ » d'une cellule : lignes, colonnes, suppression du tableau. */
export function TableMenuSheet({ visible, onAction, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const row = (icon: keyof typeof MaterialIcons.glyphMap, label: string, action: TableAction, danger = false) => (
    <Pressable
      onPress={() => onAction(action)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.colors.chipBg }]}
      accessibilityRole="button"
    >
      <MaterialIcons name={icon} size={22} color={danger ? t.colors.danger : t.colors.text} />
      <Text style={[styles.rowLabel, danger && { color: t.colors.danger }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <Text style={styles.section}>Ligne</Text>
          {row('vertical-align-top', 'Insérer une ligne au-dessus', 'addRowBefore')}
          {row('vertical-align-bottom', 'Insérer une ligne au-dessous', 'addRowAfter')}
          {row('remove', 'Supprimer la ligne', 'deleteRow')}
          <View style={styles.divider} />
          <Text style={styles.section}>Colonne</Text>
          {row('first-page', 'Insérer une colonne à gauche', 'addColumnBefore')}
          {row('last-page', 'Insérer une colonne à droite', 'addColumnAfter')}
          {row('remove', 'Supprimer la colonne', 'deleteColumn')}
          <View style={styles.divider} />
          {row('delete-outline', 'Supprimer le tableau', 'deleteTable', true)}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.overlay },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.lg,
    borderTopRightRadius: t.radius.lg,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    paddingTop: space.md,
  },
  section: { color: t.colors.textMuted, fontSize: 13, fontWeight: '600', paddingHorizontal: space.xl, paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: TOUCH_TARGET + 4, paddingHorizontal: space.xl },
  rowLabel: { color: t.colors.text, fontSize: 16 },
  divider: { height: 1, backgroundColor: t.colors.border, marginVertical: space.xs },
}));
