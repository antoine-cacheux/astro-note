import Icon from '../ui/Icon';
import type { Theme } from '../ui/theme';
import { useTheme } from '../ui/ThemeProvider';

/** Icônes dont le dessin dépend du thème (Kawaii a ses propres icônes d'onglets). */
export type ThemeIconName = 'home' | 'folders' | 'settings' | 'add' | 'trash' | 'lock' | 'folder' | 'inbox' | 'newFolder';

type MaterialName = keyof typeof Icon.glyphMap;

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

export function ThemeIcon({ name, size = 24, color, filled }: { name: ThemeIconName; size?: number; color: string; filled?: boolean }) {
  const theme = useTheme();
  return <ThemeIconFor theme={theme} name={name} size={size} color={color} filled={filled} />;
}

/** Même chose pour un thème donné (aperçus du choix de thème). */
export function ThemeIconFor({
  theme,
  name,
  size = 24,
  color,
  filled,
}: {
  theme: Theme;
  name: ThemeIconName;
  size?: number;
  color: string;
  filled?: boolean;
}) {
  return <Icon name={materialName(name, theme)} size={size} color={color} filled={filled} />;
}
