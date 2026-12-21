import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { VaultAccess } from './VaultAccess';

/** Fenêtre d'ouverture (ou de création) du Coffre, depuis n'importe quel écran. */
export function VaultUnlockModal({
  visible,
  onOpened,
  onClose,
}: {
  visible: boolean;
  onOpened: () => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Fermer">
            <MaterialIcons name="close" size={22} color={t.colors.textMuted} />
          </Pressable>
          <ScrollView keyboardShouldPersistTaps="handled">
            {visible && <VaultAccess compact onOpened={onOpened} />}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'center', padding: space.lg },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: t.outlineWidth, borderColor: t.colors.outline, paddingTop: space.xl, maxHeight: '90%' },
  close: { position: 'absolute', top: space.md, right: space.md, zIndex: 1 },
}));
