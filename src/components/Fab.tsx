import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Bouton flottant « + Nouvelle note ». */
export function Fab({ onPress, bottom = space.xl }: { onPress: () => void; bottom?: number }) {
  const styles = useStyles();
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.fab, { bottom }, pressed && { opacity: 0.85 }]}
      accessibilityLabel="Nouvelle note"
    >
      <MaterialIcons name={t.icons.add} size={t.icons.add === 'add' ? 30 : 26} color={t.colors.onAccent} />
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  fab: {
    position: 'absolute',
    right: space.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: t.dark ? t.colors.accent : '#000',
    shadowOpacity: t.dark ? 0.6 : 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
}));
