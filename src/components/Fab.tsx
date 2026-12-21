import { Pressable, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { ThemeIcon } from './ThemeIcon';

/** Bouton d'action principal « + Nouvelle note » : rond, fond sombre, icône claire. */
export function Fab({ onPress, bottom = space.xl }: { onPress: () => void; bottom?: number }) {
  const styles = useStyles();
  const t = useTheme();
  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Nouvelle note"
      >
        <ThemeIcon name="add" size={t.icons.add !== 'add' ? 26 : 30} color={t.colors.onAccent} />
      </Pressable>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { position: 'absolute', right: space.xl, alignItems: 'center' },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: t.floatShadow,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
}));
