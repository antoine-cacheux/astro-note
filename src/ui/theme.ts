import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type ThemeId = 'classic' | 'kawaii' | 'galaxy';
type IconName = keyof typeof MaterialIcons.glyphMap;

export interface ThemeColors {
  bg: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  /** Texte posé sur la couleur d'accent (bouton +, pastilles actives…). */
  onAccent: string;
  accentSoft: string;
  danger: string;
  chipBg: string;
  overlay: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  /** Thème sombre : barre d'état claire, etc. */
  dark: boolean;
  colors: ThemeColors;
  radius: { sm: number; md: number; lg: number; pill: number };
  /** Polices embarquées dans l'app (aucun téléchargement). undefined = police du système. */
  fonts: { regular?: string; bold?: string; title?: string };
  /** Décor dessiné derrière les écrans. */
  backdrop: 'none' | 'kawaii' | 'stars';
  icons: { home: IconName; folders: IconName; settings: IconName; add: IconName };
  /** Petit symbole ajouté aux grands titres d'écran. */
  titleMark?: string;
  /** Texte affiché quand il n'y a encore aucune note. */
  emptyText: string;
}

/** Couleur de texte lisible sur les fonds de note (toujours clairs). */
export const NOTE_TEXT_ON_COLOR = '#1F1F1F';

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

const classic: Theme = {
  id: 'classic',
  name: 'Classique',
  description: 'Sobre et lisible.',
  dark: false,
  colors: {
    bg: '#F7F6F3',
    surface: '#FFFFFF',
    text: '#1F1F1F',
    textMuted: '#6B6B6B',
    border: '#E4E2DD',
    accent: '#2F6FEB',
    onAccent: '#FFFFFF',
    accentSoft: '#E3ECFD',
    danger: '#D93025',
    chipBg: '#EDEBE6',
    overlay: 'rgba(0,0,0,0.45)',
  },
  radius,
  fonts: {},
  backdrop: 'none',
  icons: { home: 'home', folders: 'folder', settings: 'settings', add: 'add' },
  emptyText: 'Aucune note pour l’instant.',
};

const kawaii: Theme = {
  id: 'kawaii',
  name: 'Kawaii',
  description: 'Pastels, formes rondes et petits cœurs.',
  dark: false,
  colors: {
    bg: '#FFF4F8',
    surface: '#FFFFFF',
    text: '#5A3D55',
    textMuted: '#A07E99',
    border: '#FAD3E4',
    accent: '#F26DA8',
    onAccent: '#FFFFFF',
    accentSoft: '#FDE2EF',
    danger: '#E0457B',
    chipBg: '#FCE7F1',
    overlay: 'rgba(90,61,85,0.35)',
  },
  radius: { sm: 14, md: 20, lg: 26, pill: 999 },
  fonts: { regular: 'Fredoka_400Regular', bold: 'Fredoka_600SemiBold', title: 'Fredoka_600SemiBold' },
  backdrop: 'kawaii',
  icons: { home: 'favorite', folders: 'card-giftcard', settings: 'auto-awesome', add: 'edit' },
  titleMark: ' ♡',
  emptyText: 'Aucune note pour l’instant… écris la première ! ✿',
};

const galaxy: Theme = {
  id: 'galaxy',
  name: 'Galaxie',
  description: 'Sombre, étoilé, façon space opera.',
  dark: true,
  colors: {
    bg: '#070914',
    surface: '#121731',
    text: '#E7EBFF',
    textMuted: '#8F97C2',
    border: '#262E57',
    accent: '#FFD447',
    onAccent: '#14100A',
    accentSoft: '#2B2A1C',
    danger: '#FF5A6E',
    chipBg: '#1B2246',
    overlay: 'rgba(0,0,0,0.6)',
  },
  radius: { sm: 4, md: 6, lg: 10, pill: 999 },
  fonts: { regular: 'Exo2_400Regular', bold: 'Exo2_600SemiBold', title: 'Orbitron_700Bold' },
  backdrop: 'stars',
  icons: { home: 'rocket-launch', folders: 'public', settings: 'tune', add: 'add' },
  titleMark: ' ✦',
  emptyText: 'Le journal de bord est vide. Première entrée ?',
};

export const THEMES: Record<ThemeId, Theme> = { classic, kawaii, galaxy };
export const THEME_IDS: ThemeId[] = ['classic', 'kawaii', 'galaxy'];
export const DEFAULT_THEME: ThemeId = 'classic';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}

type Style = Record<string, unknown>;

/**
 * Applique les polices du thème à un style : un style de texte (qui a une taille
 * ou une graisse) reçoit la police du thème. Sur Android, une police embarquée
 * ne sait pas se mettre en gras : on choisit la variante grasse à la place de
 * `fontWeight`. Les grands textes (≥ 22) prennent la police de titre.
 */
export function applyThemeFonts<T extends Style>(style: T, theme: Theme): T {
  const { regular, bold, title } = theme.fonts;
  if (!regular || style.fontFamily) return style;
  if (style.fontSize === undefined && style.fontWeight === undefined) return style;
  const weight = String(style.fontWeight ?? '400');
  const isBold = weight === 'bold' || Number(weight) >= 600;
  const big = typeof style.fontSize === 'number' && style.fontSize >= 22;
  const { fontWeight: _ignored, ...rest } = style;
  const fontFamily = big && title ? title : isBold ? (bold ?? regular) : regular;
  return { ...rest, fontFamily } as unknown as T;
}
