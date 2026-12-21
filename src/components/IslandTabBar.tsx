import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Tabs } from 'expo-router';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Hauteur de l'îlot et écart avec le bas de l'écran. */
const ITEM_HEIGHT = 58;
const ISLAND_HEIGHT = ITEM_HEIGHT + 2 * 5;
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
 * fin, l'onglet actif en vert foncé.
 */
export function IslandTabBar({ state, descriptors, navigateToTab, insets }: TabBarProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.wrap, { bottom: insets.bottom + ISLAND_GAP }]} pointerEvents="box-none">
      <View style={styles.island} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
          const color = focused ? t.colors.onAccent : t.colors.text;
          return (
            <Pressable
              key={route.key}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={({ pressed }) => [styles.item, focused && styles.active, pressed && !focused && styles.pressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
            >
              {options.tabBarIcon?.({ focused, color, size: 24 })}
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  island: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: ISLAND_HEIGHT,
    paddingHorizontal: 5,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    boxShadow: t.floatShadow,
  },
  // Icône au-dessus, texte en dessous.
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    height: ITEM_HEIGHT,
    minWidth: 84,
    paddingHorizontal: space.md,
    borderRadius: ITEM_HEIGHT / 2,
  },
  active: { backgroundColor: t.colors.accent },
  pressed: { backgroundColor: t.colors.chipBg },
  label: { fontSize: 12, fontWeight: '600' },
}));
