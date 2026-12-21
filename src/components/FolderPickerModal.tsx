import Icon from '../ui/Icon';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Folder } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  visible: boolean;
  folders: Folder[];
  /** Dossier actuel (coché) ; absent : aucun (plusieurs notes). */
  selectedId?: string | null;
  /** La note est dans le Coffre. */
  vaultSelected?: boolean;
  /** Ranger la note dans le Coffre (absent : pas de ligne « Coffre »). */
  onSelectVault?: () => void;
  onSelect: (folderId: string | null) => void;
  onCreateRequest: () => void;
  onClose: () => void;
}

export function FolderPickerModal({
  visible,
  folders,
  selectedId,
  vaultSelected = false,
  onSelectVault,
  onSelect,
  onCreateRequest,
  onClose,
}: Props) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const row = (
    key: string,
    label: string,
    icon: keyof typeof Icon.glyphMap,
    selected: boolean,
    onPress: () => void,
    accent = false,
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.colors.chipBg }]}
    >
      <Icon name={icon} size={22} color={accent ? t.colors.accent : t.colors.textMuted} />
      <Text style={[styles.rowLabel, accent && { color: t.colors.accent }]} numberOfLines={1}>
        {label}
      </Text>
      {selected && <Icon name="check" size={22} color={t.colors.accent} />}
    </Pressable>
  );

  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
        <Text style={styles.title}>Classer dans un dossier</Text>
        <ScrollView style={{ maxHeight: 360 }}>
          {onSelectVault && row('vault', 'Coffre (chiffré)', 'lock', vaultSelected, onSelectVault)}
          {row('none', 'Sans dossier', 'inbox', !vaultSelected && selectedId === null, () => onSelect(null))}
          {folders.map((f) =>
            row(f.id, f.name, 'folder-open', !vaultSelected && selectedId === f.id, () => onSelect(f.id)),
          )}
        </ScrollView>
        {row('new', 'Nouveau dossier…', 'create-new-folder', false, onCreateRequest, true)}
      </View>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.lg,
    borderWidth: t.outlineWidth,
    borderBottomWidth: 0,
    borderColor: t.colors.outline,
    borderTopRightRadius: t.radius.lg,
    paddingTop: space.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: t.colors.text,
    paddingHorizontal: space.lg,
    marginBottom: space.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
  },
  rowLabel: { flex: 1, fontSize: 16, color: t.colors.text },
}));
