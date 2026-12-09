import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { DARK_ART, PIXEL_ART, pixelRuns, type ThemeIconName } from '../ui/iconArt';
import type { Theme } from '../ui/theme';
import { useTheme } from '../ui/ThemeProvider';

type MaterialName = keyof typeof MaterialIcons.glyphMap;

function materialName(name: ThemeIconName, theme: Theme): MaterialName {
  switch (name) {
    case 'home':
    case 'folders':
    case 'settings':
    case 'add':
      return theme.icons[name];
    case 'trash':
      return 'delete-outline';
    case 'lock':
      return 'lock';
    case 'folder':
      return 'folder-open';
    case 'inbox':
      return 'inbox';
    case 'newFolder':
      return 'create-new-folder';
  }
}

// Calculé une seule fois : chaque dessin pixel devient deux tracés (pleins et demi-teintes).
// Un seul tracé par teinte évite les fines lignes entre deux rangées de pixels.
const PIXEL_PATHS = Object.fromEntries(
  Object.entries(PIXEL_ART).map(([name, art]) => {
    const runs = pixelRuns(art);
    const toPath = (soft: boolean) =>
      runs
        .filter((r) => r.soft === soft)
        .map((r) => `M${r.x} ${r.y}h${r.w}v1h${-r.w}z`)
        .join('');
    return [name, { solid: toPath(false), soft: toPath(true) }];
  }),
) as Record<ThemeIconName, { solid: string; soft: string }>;

const PixelIcon = memo(function PixelIcon({ name, size, color }: { name: ThemeIconName; size: number; color: string }) {
  const { solid, soft } = PIXEL_PATHS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12">
      {soft !== '' && <Path d={soft} fill={color} opacity={0.4} />}
      <Path d={solid} fill={color} />
    </Svg>
  );
});

const DarkIcon = memo(function DarkIcon({ name, size, color }: { name: ThemeIconName; size: number; color: string }) {
  const { paths, rotate } = DARK_ART[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G rotation={rotate ?? 0} origin="12, 12">
        {paths.map((p, i) => (
          <G key={i}>
            {/* Halo des parties lumineuses : le même tracé, élargi et transparent. */}
            {p.glow && <Path d={p.d} fill="none" stroke={color} strokeWidth={3.2} strokeLinejoin="round" opacity={0.18} />}
            {p.glow && <Path d={p.d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" opacity={0.35} />}
            <Path d={p.d} fill={color} fillRule={p.evenOdd ? 'evenodd' : 'nonzero'} />
          </G>
        ))}
      </G>
    </Svg>
  );
});

/**
 * Icône qui suit le thème : dessin pixel pour « Pixel », matériel lumineux pour « Côté obscur »,
 * icône Material pour les autres thèmes.
 */
export function ThemeIcon({ name, size = 24, color }: { name: ThemeIconName; size?: number; color: string }) {
  const theme = useTheme();
  return <ThemeIconFor theme={theme} name={name} size={size} color={color} />;
}

/** Même chose pour un thème donné (aperçus du choix de thème). */
export function ThemeIconFor({ theme, name, size = 24, color }: { theme: Theme; name: ThemeIconName; size?: number; color: string }) {
  if (theme.iconSet === 'pixel') return <PixelIcon name={name} size={size} color={color} />;
  if (theme.iconSet === 'dark') return <DarkIcon name={name} size={size} color={color} />;
  return <MaterialIcons name={materialName(name, theme)} size={size} color={color} />;
}
