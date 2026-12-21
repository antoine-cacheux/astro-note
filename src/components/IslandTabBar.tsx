import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Tabs } from 'expo-router';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Hauteur de l'îlot et écart avec le bas de l'écran. */
const ITEM_HEIGHT = 52;
const ITEM_WIDTH = 72;
const ITEM_GAP = 2;
const PAD = 5;
const ISLAND_HEIGHT = ITEM_HEIGHT + 2 * PAD;
/** Écrasement vertical maximal de la bulle quand elle s'étire. */
const SQUASH = 12;
const ISLAND_GAP = space.md;

/**
 * Place à laisser en bas d'un écran à onglets pour que l'îlot ne cache pas le
 * contenu (bas de liste, bouton +).
 */
export function useIslandInset(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + ISLAND_GAP + ISLAND_HEIGHT;
}

/**
 * Menu principal en îlot flottant : pilule centrée en bas de l'écran, contour
 * fin, l'onglet actif dans une bulle vert foncé. En changeant d'onglet, la bulle
 * s'étire vers le nouvel onglet puis sa queue la rejoint, comme un liquide aspiré.
 */
export function IslandTabBar({ state, descriptors, navigateToTab, insets }: TabBarProps) {
  const t = useTheme();
  const styles = useStyles();
  const bubble = useLiquidBubble(state.index);
  // La couleur des icônes suit la bulle avec un court décalage (le temps qu'elle arrive).
  const [lit, setLit] = useState(state.index);
  useEffect(() => {
    const id = setTimeout(() => setLit(state.index), 110);
    return () => clearTimeout(id);
  }, [state.index]);

  const inner = ISLAND_HEIGHT - 2 * t.outlineWidth;
  const height = bubble.stretch.interpolate({
    inputRange: [0, ITEM_WIDTH],
    outputRange: [ITEM_HEIGHT, ITEM_HEIGHT - SQUASH],
    extrapolate: 'clamp',
  });
  const top = bubble.stretch.interpolate({
    inputRange: [0, ITEM_WIDTH],
    outputRange: [(inner - ITEM_HEIGHT) / 2, (inner - ITEM_HEIGHT + SQUASH) / 2],
    extrapolate: 'clamp',
  });
  return (
    <View style={[styles.wrap, { bottom: insets.bottom + ISLAND_GAP }]} pointerEvents="box-none">
      <View style={styles.island} accessibilityRole="tablist">
        <Animated.View
          pointerEvents="none"
          style={[styles.bubble, { left: bubble.left, width: bubble.width, height, top }]}
        />
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
          const color = lit === index ? t.colors.onAccent : t.colors.text;
          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={({ pressed }) => [styles.item, pressed && !focused && styles.pressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
            >
              {options.tabBarIcon?.({ focused: lit === index, color, size: 26 })}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Bords gauche et droit de la bulle, animés séparément : le bord du côté où l'on
 * va part vite, l'autre suit avec un léger retard et un petit rebond.
 */
function useLiquidBubble(index: number) {
  const edgeLeft = (i: number) => PAD + i * (ITEM_WIDTH + ITEM_GAP);
  const [left] = useState(() => new Animated.Value(edgeLeft(index)));
  const [right] = useState(() => new Animated.Value(edgeLeft(index) + ITEM_WIDTH));
  const previous = useRef(index);

  useEffect(() => {
    const from = previous.current;
    previous.current = index;
    if (from === index) return;
    const toLeft = edgeLeft(index);
    const toRight = toLeft + ITEM_WIDTH;
    const forward = index > from;
    const [lead, leadTo, tail, tailTo] = forward ? [right, toRight, left, toLeft] : [left, toLeft, right, toRight];
    const anim = Animated.parallel([
      Animated.spring(lead, { toValue: leadTo, stiffness: 340, damping: 28, mass: 0.8, useNativeDriver: false }),
      Animated.sequence([
        Animated.delay(70),
        Animated.spring(tail, { toValue: tailTo, stiffness: 190, damping: 16, mass: 0.9, useNativeDriver: false }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [index, left, right]);

  const [width] = useState(() => Animated.subtract(right, left));
  const [stretch] = useState(() => Animated.add(width, -ITEM_WIDTH));
  return { left, width, stretch };
}

const useStyles = createStyles((t) => ({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  island: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ITEM_GAP,
    height: ISLAND_HEIGHT,
    paddingHorizontal: PAD,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    boxShadow: t.floatShadow,
  },
  // Icônes seules (le nom de l'onglet reste lu par le lecteur d'écran).
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    height: ITEM_HEIGHT,
    width: ITEM_WIDTH,
    borderRadius: ITEM_HEIGHT / 2,
  },
  bubble: { position: 'absolute', borderRadius: ITEM_HEIGHT / 2, backgroundColor: t.colors.accent },
  pressed: { backgroundColor: t.colors.chipBg },
}));
