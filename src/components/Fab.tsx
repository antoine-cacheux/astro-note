import { Pressable, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { ThemeIcon } from './ThemeIcon';

/** Bouton flottant « + Nouvelle note ». */
export function Fab({ onPress, bottom = space.xl }: { onPress: () => void; bottom?: number }) {
  const styles = useStyles();
  const t = useTheme();
  const material = t.iconSet === 'material';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.fab, { bottom }, pressed && styles.pressed]}
      accessibilityLabel="Nouvelle note"
    >
      {/* Zone : plaque d'acier rivetée. */}
      {t.squareFab && [styles.rivetTL, styles.rivetTR, styles.rivetBL, styles.rivetBR].map((r, i) => <View key={i} style={[styles.rivet, r]} />)}
      <ThemeIcon name="add" size={material && t.icons.add !== 'add' ? 26 : 30} color={t.colors.onAccent} />
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  fab: {
    position: 'absolute',
    right: space.xl,
    width: 58,
    height: 58,
    borderRadius: t.squareFab ? t.radius.md : 29,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...(t.cardShadow
      ? { boxShadow: t.cardShadow, borderWidth: t.borderWidth, borderColor: t.colors.border }
      : {
          elevation: 4,
          shadowColor: t.dark ? t.colors.accent : '#000',
          shadowOpacity: t.dark ? 0.6 : 0.2,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 3 },
        }),
  },
  // Pixel : le bouton s'enfonce (l'ombre disparaît) ; ailleurs, il pâlit.
  pressed: t.iconSet === 'pixel' ? { boxShadow: 'none', transform: [{ translateX: 3 }, { translateY: 3 }] } : { opacity: 0.85 },
  rivet: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: t.colors.onAccent, opacity: 0.55 },
  rivetTL: { top: 5, left: 5 },
  rivetTR: { top: 5, right: 5 },
  rivetBL: { bottom: 5, left: 5 },
  rivetBR: { bottom: 5, right: 5 },
}));
