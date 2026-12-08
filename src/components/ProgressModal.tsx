import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '../ui/theme';

/** Fenêtre bloquante pendant une opération longue (export, import). */
export function ProgressModal({ label, progress }: { label: string | null; progress?: number }) {
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={label !== null} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.label}>{label}</Text>
          {progress !== undefined && (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: space.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.md },
  label: { fontSize: 16, color: colors.text, textAlign: 'center' },
  track: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: colors.chipBg, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.accent },
});
