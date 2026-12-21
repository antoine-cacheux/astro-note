import { ThemeIcon, type ThemeIconName } from './ThemeIcon';

/** Icône d'onglet du menu principal. */
export function TabIcon({ name, color, size }: { name: ThemeIconName; color: string; size: number; focused: boolean }) {
  return <ThemeIcon name={name} color={color} size={size} />;
}
