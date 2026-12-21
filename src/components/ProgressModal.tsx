import { ActivityIndicator, Modal, Text, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Fenêtre bloquante pendant une opération longue (export, import). */
export function ProgressModal({ label, progress }: { label: string | null; progress?: number }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={label !== null} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator color={t.colors.accent} size="large" />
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

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'center', padding: space.xl },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: t.outlineWidth, borderColor: t.colors.outline, padding: space.xl, alignItems: 'center', gap: space.md },
  label: { fontSize: 16, color: t.colors.text, textAlign: 'center' },
  track: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: t.colors.chipBg, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: t.colors.accent },
}));
