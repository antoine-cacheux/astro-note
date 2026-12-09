import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { memo } from 'react';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';
import { PIXEL_ART, pixelRuns, ZONE_ART, ZONE_SCRATCHES, type ThemeIconName } from '../ui/iconArt';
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

const ZoneIcon = memo(function ZoneIcon({ name, size, color }: { name: ThemeIconName; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <Mask id="wear" x="0" y="0" width="24" height="24" maskUnits="userSpaceOnUse">
          <Rect x="0" y="0" width="24" height="24" fill="#fff" />
          {ZONE_SCRATCHES.map((d, i) => (
            <Path key={i} d={d} stroke="#000" strokeWidth={0.9} strokeLinecap="round" />
          ))}
        </Mask>
      </Defs>
      <G mask="url(#wear)">
        {ZONE_ART[name].map((p, i) => (
          <Path key={i} d={p.d} fill={color} fillRule={p.evenOdd ? 'evenodd' : 'nonzero'} />
        ))}
      </G>
    </Svg>
  );
});

/**
 * Icône qui suit le thème : dessin pixel pour « Pixel », matériel usé pour « Zone »,
 * icône Material pour les autres thèmes.
 */
export function ThemeIcon({ name, size = 24, color }: { name: ThemeIconName; size?: number; color: string }) {
  const theme = useTheme();
  return <ThemeIconFor theme={theme} name={name} size={size} color={color} />;
}

/** Même chose pour un thème donné (aperçus du choix de thème). */
export function ThemeIconFor({ theme, name, size = 24, color }: { theme: Theme; name: ThemeIconName; size?: number; color: string }) {
  if (theme.iconSet === 'pixel') return <PixelIcon name={name} size={size} color={color} />;
  if (theme.iconSet === 'zone') return <ZoneIcon name={name} size={size} color={color} />;
  return <MaterialIcons name={materialName(name, theme)} size={size} color={color} />;
}
