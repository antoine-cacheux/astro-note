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

const STARS = (() => {
  const rand = seeded(42);
  return Array.from({ length: 90 }, () => {
    const big = rand() > 0.9;
    return {
      left: `${rand() * 100}%` as const,
      top: `${rand() * 100}%` as const,
      size: big ? 2.5 + rand() * 1.5 : 1 + rand() * 1.2,
      opacity: 0.35 + rand() * 0.65,
      big,
    };
  });
})();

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

  if (theme.backdrop === 'stars') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {STARS.map((s, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              borderRadius: s.size,
              opacity: s.opacity,
              backgroundColor: s.big ? '#FFF6D6' : '#FFFFFF',
              boxShadow: s.big ? '0 0 6px 1px rgba(255,236,170,0.8)' : undefined,
            }}
          />
        ))}
      </View>
    );
  }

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
