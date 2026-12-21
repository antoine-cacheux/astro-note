import { ThemeIcon, type ThemeIconName } from './ThemeIcon';

/** Icône d'onglet du menu principal. */
export function TabIcon({ name, color, size, focused }: { name: ThemeIconName; color: string; size: number; focused: boolean }) {
  // Onglet actif : icône pleine ; les autres : en contour.
  return <ThemeIcon name={name} color={color} size={size} filled={focused} />;
}
