import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { LCD } from '../ui/theme';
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

// Le décor est dessiné dans une toile de 400 × 900, étirée pour couvrir l'écran.
const W = 400;
const H = 900;

/** Un carré de `size` par point, tous réunis dans un seul tracé (un seul élément à afficher). */
function squares(points: { x: number; y: number }[], size: number) {
  return points.map((p) => `M${p.x} ${p.y}h${size}v${size}h${-size}z`).join('');
}

/**
 * Pixel : tramage façon photo de console portable, plus dense vers les bords,
 * quelques traînées verticales en bas et la grille de l'écran LCD.
 */
const PIXEL_DECOR = (() => {
  const rand = seeded(1989);
  const cell = 4;
  const dark: { x: number; y: number }[] = [];
  const light: { x: number; y: number }[] = [];
  for (let y = 0; y < H; y += cell) {
    for (let x = 0; x < W; x += cell) {
      const edge = Math.max(Math.abs(x / W - 0.5), Math.abs(y / H - 0.5)) * 2;
      const r = rand();
      // Tramage ordonné : une case sur deux seulement, comme un vrai dithering.
      const checker = ((x + y) / cell) % 2 === 0;
      if (checker && r < 0.02 + 0.3 * edge ** 3) dark.push({ x, y });
      else if (r > 0.965) light.push({ x, y });
    }
  }
  // Traînées verticales dans le bas de l'écran.
  for (let i = 0; i < 22; i++) {
    const x = Math.floor(rand() * (W / cell)) * cell;
    // Départ sur un multiple de 8 : deux traînées sur la même colonne se superposent au lieu de former un trait plein.
    const top = H - 120 - Math.floor(rand() * 20) * cell * 2;
    for (let y = top; y < H; y += cell * 2) dark.push({ x, y });
  }
  let grid = '';
  for (let y = 0; y <= H; y += cell) grid += `M0 ${y}H${W}`;
  return { dark: squares(dark, cell), light: squares(light, cell), grid };
})();

/** Zone : crasse, rouille, rayures, tampons à moitié effacés. */
const ZONE_DECOR = (() => {
  const rand = seeded(1986);
  const stains = Array.from({ length: 9 }, (_, i) => ({
    cx: rand() * W,
    cy: rand() * H,
    rx: 60 + rand() * 120,
    ry: 40 + rand() * 90,
    rust: i % 3 === 0,
  }));
  let scratches = '';
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = 20 + rand() * 90;
    const a = -0.5 + rand() * 0.5;
    scratches += `M${x.toFixed(1)} ${y.toFixed(1)}l${(len * Math.cos(a)).toFixed(1)} ${(len * Math.sin(a)).toFixed(1)}`;
  }
  const specks: { x: number; y: number }[] = [];
  for (let i = 0; i < 260; i++) specks.push({ x: Math.round(rand() * W), y: Math.round(rand() * H) });
  // Bande de hachures jaune et noir en bas de l'écran.
  let hazard = '';
  for (let x = -40; x < W + 40; x += 28) hazard += `M${x} ${H}l14 0l26 -26l-14 0z`;
  return { stains, scratches, specks: squares(specks, 2), hazard };
})();

const STAMPS = [
  { text: 'ЗОНА', top: '18%', left: '52%', rotate: '-14deg', size: 54 },
  { text: 'ОПАСНО', top: '57%', left: '6%', rotate: '9deg', size: 34 },
  { text: 'СЕКТОР 4', top: '80%', left: '48%', rotate: '-6deg', size: 22 },
] as const;

function PixelBackdrop() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <Path d={PIXEL_DECOR.grid} stroke={LCD.darkest} strokeWidth={0.4} opacity={0.07} />
      <Path d={PIXEL_DECOR.light} fill={LCD.lightest} opacity={0.9} />
      <Path d={PIXEL_DECOR.dark} fill={LCD.dark} opacity={0.55} />
    </Svg>
  );
}

function ZoneBackdrop({ font, accent }: { font?: string; accent: string }) {
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="grime" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#000" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="rust" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#7A3B17" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#7A3B17" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {ZONE_DECOR.stains.map((s, i) => (
          <Ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={s.rust ? 'url(#rust)' : 'url(#grime)'} />
        ))}
        <Path d={ZONE_DECOR.scratches} stroke="#D9CFA8" strokeWidth={0.6} opacity={0.07} />
        <Path d={ZONE_DECOR.specks} fill="#8C5A2B" opacity={0.35} />
        <Path d={ZONE_DECOR.hazard} fill={accent} opacity={0.16} />
      </Svg>
      {STAMPS.map((s) => (
        <View
          key={s.text}
          style={{
            position: 'absolute',
            top: s.top,
            left: s.left,
            transform: [{ rotate: s.rotate }],
            borderWidth: 3,
            borderColor: '#B8482B',
            paddingHorizontal: 8,
            opacity: 0.08,
          }}
        >
          <Text style={{ fontFamily: font, fontSize: s.size, color: '#B8482B', letterSpacing: 2 }}>{s.text}</Text>
        </View>
      ))}
    </>
  );
}

/** Décor du thème, dessiné derrière les écrans (ne capte aucun toucher). */
export const ThemeBackdrop = memo(function ThemeBackdrop() {
  const theme = useTheme();
  if (theme.backdrop === 'none') return null;

  if (theme.backdrop === 'pixel') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <PixelBackdrop />
      </View>
    );
  }

  if (theme.backdrop === 'zone') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ZoneBackdrop font={theme.fonts.title} accent={theme.colors.accent} />
      </View>
    );
  }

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
