import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../ui/ThemeProvider';

/** Générateur pseudo-aléatoire déterministe : le décor est identique à chaque affichage. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const KAWAII_SYMBOLS = ['♡', '✿', '✦', '☁', '♡', '✧'];
const SPRINKLES = (() => {
  const rand = seeded(7);
  return Array.from({ length: 16 }, (_, i) => ({
    left: `${4 + rand() * 88}%` as const,
    top: `${3 + rand() * 92}%` as const,
    size: 14 + rand() * 14,
    rotate: `${Math.round(rand() * 50 - 25)}deg`,
    symbol: KAWAII_SYMBOLS[i % KAWAII_SYMBOLS.length],
  }));
})();

/** Décor du thème, dessiné derrière les écrans (ne capte aucun toucher). */
export const ThemeBackdrop = memo(function ThemeBackdrop() {
  const theme = useTheme();
  if (theme.backdrop === 'none') return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {SPRINKLES.map((s, i) => (
        <Text
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            fontSize: s.size,
            color: theme.colors.accent,
            opacity: 0.16,
            transform: [{ rotate: s.rotate }],
          }}
        >
          {s.symbol}
        </Text>
      ))}
    </View>
  );
});
