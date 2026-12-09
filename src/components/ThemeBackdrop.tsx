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

function PixelBackdrop() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <Path d={PIXEL_DECOR.grid} stroke={LCD.darkest} strokeWidth={0.4} opacity={0.07} />
      <Path d={PIXEL_DECOR.light} fill={LCD.lightest} opacity={0.9} />
      <Path d={PIXEL_DECOR.dark} fill={LCD.dark} opacity={0.55} />
    </Svg>
  );
}

/**
 * Côté obscur : étoiles blanches et rouges, nébuleuse rouge sombre, panneaux de
 * coque en traits fins et deux lames rouges croisées, très estompées.
 */
const DARK_DECOR = (() => {
  const rand = seeded(1977);
  let white = '';
  let red = '';
  const bright: { x: number; y: number; red: boolean }[] = [];
  for (let i = 0; i < 110; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.5 + rand() * 0.7;
    const dot = `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`;
    if (rand() < 0.25) red += dot;
    else white += dot;
    if (rand() > 0.93) bright.push({ x, y, red: rand() < 0.5 });
  }
  // Panneaux de coque : longues lignes et jointures.
  let hull = '';
  for (const y of [140, 330, 520, 700]) {
    hull += `M0 ${y}H${W}`;
    for (let x = 30 + rand() * 60; x < W; x += 70 + rand() * 90) hull += `M${x.toFixed(0)} ${y}v${(40 + rand() * 60).toFixed(0)}`;
  }
  return { white, red, bright, hull };
})();

/** Une lame de sabre : halo large, halo serré, cœur clair ; poignée sombre au bout. */
function Saber({ hilt, tip, color, core }: { hilt: [number, number, number, number]; tip: [number, number]; color: string; core: string }) {
  const [hx1, hy1, hx2, hy2] = hilt;
  const blade = `M${hx2} ${hy2}L${tip[0]} ${tip[1]}`;
  return (
    <>
      <Path d={blade} stroke={color} strokeWidth={22} strokeLinecap="round" opacity={0.05} />
      <Path d={blade} stroke={color} strokeWidth={9} strokeLinecap="round" opacity={0.09} />
      <Path d={blade} stroke={core} strokeWidth={2.4} strokeLinecap="round" opacity={0.2} />
      <Path d={`M${hx1} ${hy1}L${hx2} ${hy2}`} stroke="#3A3B42" strokeWidth={6} strokeLinecap="round" opacity={0.55} />
    </>
  );
}

function DarkBackdrop({ blade, core }: { blade: string; core: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <RadialGradient id="nebula" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#8B0010" stopOpacity={0.38} />
          <Stop offset="1" stopColor="#8B0010" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={blade} stopOpacity={0.7} />
          <Stop offset="1" stopColor={blade} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={80} cy={H - 40} rx={330} ry={240} fill="url(#nebula)" />
      <Ellipse cx={W - 30} cy={90} rx={170} ry={120} fill="url(#nebula)" opacity={0.6} />
      <Path d={DARK_DECOR.hull} stroke="#FFFFFF" strokeWidth={0.6} opacity={0.035} />
      <Path d={DARK_DECOR.white} fill="#FFFFFF" opacity={0.55} />
      <Path d={DARK_DECOR.red} fill={blade} opacity={0.7} />
      {DARK_DECOR.bright.map((b, i) => (
        <Ellipse key={i} cx={b.x} cy={b.y} rx={5} ry={5} fill="url(#glow)" opacity={b.red ? 1 : 0.4} />
      ))}
      <Saber hilt={[62, 868, 96, 834]} tip={[318, 612]} color={blade} core={core} />
      <Saber hilt={[338, 868, 304, 834]} tip={[82, 612]} color={blade} core={core} />
    </Svg>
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

  if (theme.backdrop === 'dark' && theme.saber) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <DarkBackdrop blade={theme.saber.blade} core={theme.saber.core} />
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
