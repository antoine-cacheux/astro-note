import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { ThemeIcon } from './ThemeIcon';

/** Bouton flottant « + Nouvelle note ». */
export function Fab({ onPress, bottom = space.xl }: { onPress: () => void; bottom?: number }) {
  const styles = useStyles();
  const t = useTheme();
  const material = t.iconSet === 'material';
  // Côté obscur : une lame s'allume au-dessus de la poignée tant qu'on appuie.
  const [ignite] = useState(() => new Animated.Value(0));
  const animate = (toValue: number) =>
    Animated.timing(ignite, { toValue, duration: toValue ? 140 : 220, useNativeDriver: true }).start();

  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      {t.saber && (
        <Animated.View
          pointerEvents="none"
          style={[styles.blade, { opacity: ignite, transform: [{ translateY: 22 }, { scaleY: ignite }, { translateY: -22 }] }]}
        />
      )}
      <Pressable
        onPress={onPress}
        onPressIn={t.saber ? () => animate(1) : undefined}
        onPressOut={t.saber ? () => animate(0) : undefined}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
        accessibilityLabel="Nouvelle note"
      >
        {/* Poignée de sabre : bagues de la poignée. */}
        {t.saber && <View style={styles.grip} pointerEvents="none" />}
        <ThemeIcon name="add" size={material && t.icons.add !== 'add' ? 26 : 30} color={t.saber ? t.saber.blade : t.colors.onAccent} />
      </Pressable>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { position: 'absolute', right: space.xl, alignItems: 'center' },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: t.saber ? '#24252B' : t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...(t.saber
      ? { borderWidth: 2, borderColor: '#5A5C66', boxShadow: `0px 0px 14px ${t.saber.blade}88` }
      : t.cardShadow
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
  pressed:
    t.iconSet === 'pixel'
      ? { boxShadow: 'none', transform: [{ translateX: 3 }, { translateY: 3 }] }
      : t.saber
        ? { borderColor: t.saber.blade }
        : { opacity: 0.85 },
  grip: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: 25,
    height: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#3D3F47',
  },
  blade: {
    position: 'absolute',
    bottom: 56,
    width: 6,
    height: 44,
    borderRadius: 3,
    backgroundColor: t.saber?.core ?? 'transparent',
    boxShadow: t.saber ? `0px 0px 10px 3px ${t.saber.blade}` : undefined,
  },
}));
