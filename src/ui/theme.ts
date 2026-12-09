import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type ThemeId = 'classic' | 'kawaii' | 'galaxy' | 'pixel';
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
  /**
   * Polices embarquées dans l'app (aucun téléchargement). undefined = police du système.
   * `scale` / `titleScale` : correction de taille pour les polices qui paraissent
   * plus petites (VT323) ou bien plus larges (police pixel) que la normale.
   */
  fonts: { regular?: string; bold?: string; title?: string; scale?: number; titleScale?: number };
  /** Décor dessiné derrière les écrans. */
  backdrop: 'none' | 'kawaii' | 'pixel' | 'dark';
  /** Icônes : celles de Material (noms ci-dessous) ou un jeu dessiné pour le thème. */
  iconSet: 'material' | 'pixel' | 'dark';
  icons: { home: IconName; folders: IconName; settings: IconName; add: IconName };
  /** Épaisseur des bordures (absent = trait fin du système). */
  borderWidth?: number;
  /** Ombre des cartes et du bouton + (syntaxe CSS box-shadow). */
  cardShadow?: string;
  /** Police du texte des notes dans l'éditeur (CSS font-family). */
  editorFont?: string;
  /**
   * Effets de sabre laser : lame sous l'onglet actif, sur le bord des cartes,
   * derrière une carte qu'on fait glisser, et au-dessus du bouton + quand on appuie.
   */
  saber?: { blade: string; core: string };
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
  iconSet: 'material',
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
  iconSet: 'material',
  icons: { home: 'favorite', folders: 'card-giftcard', settings: 'auto-awesome', add: 'edit' },
  titleMark: ' ♡',
  emptyText: 'Aucune note pour l’instant… écris la première ! ✿',
};

/** Rouge des lames et de l'accent du thème Côté obscur. */
export const SABER_RED = '#FF2A3A';

const galaxy: Theme = {
  // L'identifiant reste « galaxy » : le thème choisi par l'utilisateur est conservé.
  id: 'galaxy',
  name: 'Côté obscur',
  description: 'Noir et rouge, sabres laser et étoiles.',
  dark: true,
  colors: {
    bg: '#050507',
    surface: '#111216',
    text: '#EDEEF2',
    textMuted: '#8A8D98',
    border: '#2A2B31',
    accent: SABER_RED,
    onAccent: '#FFFFFF',
    accentSoft: '#3A0D12',
    danger: '#FF3B4E',
    chipBg: '#1A1B20',
    overlay: 'rgba(0,0,0,0.7)',
  },
  radius: { sm: 2, md: 4, lg: 6, pill: 999 },
  fonts: { regular: 'Exo2_400Regular', bold: 'Exo2_600SemiBold', title: 'Oxanium_700Bold' },
  backdrop: 'dark',
  iconSet: 'dark',
  icons: { home: 'flare', folders: 'view-in-ar', settings: 'hexagon', add: 'add' },
  borderWidth: 1,
  cardShadow: '0px 0px 12px rgba(255,42,58,0.10)',
  saber: { blade: SABER_RED, core: '#FFE3E5' },
  emptyText: 'Aucune transmission. Ouvre un nouveau rapport avec +.',
};

/** Les 4 tons de vert d'un écran LCD de console portable des années 90. */
export const LCD = { darkest: '#0F380F', dark: '#306230', light: '#8BAC0F', lightest: '#9BBC0F' } as const;

const pixel: Theme = {
  id: 'pixel',
  name: 'Pixel',
  description: 'Écran LCD vert de console portable, en 4 tons.',
  dark: false,
  colors: {
    bg: LCD.light,
    surface: LCD.lightest,
    text: LCD.darkest,
    textMuted: LCD.dark,
    border: LCD.darkest,
    // Seule couleur hors de l'écran : celle des boutons A / B.
    accent: '#8B2252',
    onAccent: LCD.lightest,
    accentSoft: '#A9C43A',
    danger: '#8B2252',
    chipBg: LCD.lightest,
    overlay: 'rgba(15,56,15,0.55)',
  },
  radius: { sm: 0, md: 0, lg: 0, pill: 0 },
  fonts: {
    regular: 'VT323_400Regular',
    bold: 'VT323_400Regular',
    title: 'PressStart2P_400Regular',
    scale: 1.25,
    titleScale: 0.62,
  },
  backdrop: 'pixel',
  iconSet: 'pixel',
  icons: { home: 'videogame-asset', folders: 'layers', settings: 'gamepad', add: 'add' },
  borderWidth: 2,
  cardShadow: `4px 4px 0px ${LCD.dark}`,
  editorFont: 'monospace',
  titleMark: ' ▶',
  emptyText: 'APPUIE SUR + POUR COMMENCER',
};

export const THEMES: Record<ThemeId, Theme> = { classic, kawaii, galaxy, pixel };
export const THEME_IDS: ThemeId[] = ['classic', 'kawaii', 'galaxy', 'pixel'];
export const DEFAULT_THEME: ThemeId = 'classic';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}

/**
 * Thème enregistré → thème à afficher. L'ancien thème « Zone » (retiré en V1.8)
 * devient « Côté obscur » ; une valeur inconnue donne le thème par défaut.
 */
export function resolveThemeId(value: unknown): ThemeId {
  if (value === 'zone') return 'galaxy';
  return isThemeId(value) ? value : DEFAULT_THEME;
}

type Style = Record<string, unknown>;

/**
 * Applique les polices du thème à un style : un style de texte (qui a une taille
 * ou une graisse) reçoit la police du thème. Sur Android, une police embarquée
 * ne sait pas se mettre en gras : on choisit la variante grasse à la place de
 * `fontWeight`. Les grands textes (≥ 22) prennent la police de titre.
 */
export function applyThemeFonts<T extends Style>(style: T, theme: Theme): T {
  const { regular, bold, title, scale = 1, titleScale = 1 } = theme.fonts;
  if (!regular || style.fontFamily) return style;
  // Style de texte : il a une taille, une graisse, une couleur ou un alignement de texte.
  const isText = ['fontSize', 'fontWeight', 'color', 'lineHeight', 'textAlign'].some((k) => style[k] !== undefined);
  if (!isText) return style;
  const weight = String(style.fontWeight ?? '400');
  const isBold = weight === 'bold' || Number(weight) >= 600;
  const big = typeof style.fontSize === 'number' && style.fontSize >= 22;
  const { fontWeight: _ignored, ...rest }: Style = style;
  const useTitle = big && !!title;
  const fontFamily = useTitle ? title : isBold ? (bold ?? regular) : regular;
  const factor = useTitle ? titleScale : scale;
  // Sans taille précisée, le texte fait 14 : on la fixe pour pouvoir la corriger.
  if (factor !== 1 && rest.fontSize === undefined) rest.fontSize = 14;
  if (factor !== 1) {
    if (typeof rest.fontSize === 'number') rest.fontSize = Math.round(rest.fontSize * factor);
    if (typeof rest.lineHeight === 'number') rest.lineHeight = Math.round(rest.lineHeight * factor);
  }
  return { ...rest, fontFamily } as unknown as T;
}
