import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Folder } from '../domain/models';
import { colors, radius, space } from '../ui/theme';

interface Props {
  visible: boolean;
  folders: Folder[];
  selectedId: string | null;
  onSelect: (folderId: string | null) => void;
  onCreateRequest: () => void;
  onClose: () => void;
}

export function FolderPickerModal({
  visible,
  folders,
  selectedId,
  onSelect,
  onCreateRequest,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();

  const row = (
    key: string,
    label: string,
    icon: keyof typeof MaterialIcons.glyphMap,
    selected: boolean,
    onPress: () => void,
    accent = false,
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.chipBg }]}
    >
      <MaterialIcons name={icon} size={22} color={accent ? colors.accent : colors.textMuted} />
      <Text style={[styles.rowLabel, accent && { color: colors.accent }]} numberOfLines={1}>
        {label}
      </Text>
      {selected && <MaterialIcons name="check" size={22} color={colors.accent} />}
    </Pressable>
  );

  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
        <Text style={styles.title}>Classer dans un dossier</Text>
        <ScrollView style={{ maxHeight: 360 }}>
          {row('none', 'Sans dossier', 'inbox', selectedId === null, () => onSelect(null))}
          {folders.map((f) =>
            row(f.id, f.name, 'folder-open', selectedId === f.id, () => onSelect(f.id)),
          )}
        </ScrollView>
        {row('new', 'Nouveau dossier…', 'create-new-folder', false, onCreateRequest, true)}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: space.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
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
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
});
