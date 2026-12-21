import { View } from 'react-native';
import { useTheme } from '../ui/ThemeProvider';

/** Hauteur du fondu en haut des écrans. */
export const TOP_FADE_HEIGHT = 26;

/** « #RRGGBB » → « rgba(r, g, b, a) » (autres formats : renvoyés tels quels). */
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * Fondu opaque en haut de l'écran : le contenu qui défile vers le haut
 * disparaît progressivement sous la couleur de fond, au lieu d'être coupé net.
 * Ne capte aucun toucher.
 */
export function TopFade({ top, color }: { top: number; color?: string }) {
  const t = useTheme();
  const bg = color ?? t.colors.bg;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top,
        left: 0,
        right: 0,
        height: TOP_FADE_HEIGHT,
        backgroundImage: `linear-gradient(to bottom, ${withAlpha(bg, 1)} 0%, ${withAlpha(bg, 0.85)} 30%, ${withAlpha(bg, 0)} 100%)`,
      }}
    />
  );
}
