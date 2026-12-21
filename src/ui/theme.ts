import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

/**
 * Thèmes : « classic » est le style vert inspiré d'Android (Material You), décliné
 * en clair et en sombre selon le réglage du téléphone (« classicDark » n'est
 * jamais enregistré : il est choisi à l'affichage). « kawaii » reste clair.
 */
export type ThemeId = 'classic' | 'classicDark' | 'kawaii';
/** Thèmes proposés dans les réglages (et enregistrés). */
export type ThemeChoice = 'classic' | 'kawaii';
type IconName = keyof typeof MaterialIcons.glyphMap;

export interface ThemeColors {
  /** Fond des écrans. */
  bg: string;
  /** Cartes, champs, îlots. */
  surface: string;
  text: string;
  textMuted: string;
  /** Séparateurs discrets (entre deux lignes d'une liste…). */
  border: string;
  /** Contour fin des composants (cartes, champs, boutons ronds, îlots). */
  outline: string;
  /** Élément d'action ou actif (bouton +, onglet actif…). */
  accent: string;
  /** Texte posé sur la couleur d'accent. */
  onAccent: string;
  /** Zone secondaire (fond d'un élément sélectionné, panneaux). */
  accentSoft: string;
  danger: string;
  chipBg: string;
  overlay: string;
}

export interface Theme {
  id: ThemeId;
  /** Thème choisi dans les réglages (le même pour la version claire et sombre). */
  choice: ThemeChoice;
  name: string;
  description: string;
  /** Thème sombre : barre d'état claire, etc. */
  dark: boolean;
  colors: ThemeColors;
  /** sm : petits éléments ; md : cartes ; lg : grands conteneurs (îlots, panneaux). */
  radius: { sm: number; md: number; lg: number; pill: number };
  /** Épaisseur du contour des composants (couleur : colors.outline). */
  outlineWidth: number;
  /** Polices embarquées dans l'app (aucun téléchargement). undefined = police du système. */
  fonts: { regular?: string; bold?: string; title?: string; scale?: number; titleScale?: number };
  /** Décor dessiné derrière les écrans. */
  backdrop: 'none' | 'kawaii';
  icons: { home: IconName; folders: IconName; settings: IconName; add: IconName };
  /** Ombre légère des îlots flottants (syntaxe CSS box-shadow). */
  floatShadow: string;
  /** Petit symbole ajouté aux grands titres d'écran. */
  titleMark?: string;
  /** Texte affiché quand il n'y a encore aucune note. */
  emptyText: string;
}

/** Couleur de texte lisible sur les fonds de note (toujours clairs). */
export const NOTE_TEXT_ON_COLOR = '#1F1F1F';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
/** Taille minimale d'une cible tactile (accessibilité). */
export const TOUCH_TARGET = 48;

const GREEN_RADIUS = { sm: 12, md: 20, lg: 28, pill: 999 };

const classic: Theme = {
  id: 'classic',
  choice: 'classic',
  name: 'Vert',
  description: 'Style Android, clair ou sombre selon le téléphone.',
  dark: false,
  colors: {
    bg: '#F4F3EE',
    surface: '#FFFFFF',
    text: '#1B1C18',
    textMuted: '#5D6158',
    border: '#E0E2D9',
    outline: '#767A71',
    accent: '#3F5136',
    onAccent: '#FFFFFF',
    accentSoft: '#DCE6D2',
    danger: '#BA1A1A',
    chipBg: '#E9EDE1',
    overlay: 'rgba(20,22,18,0.45)',
  },
  radius: GREEN_RADIUS,
  outlineWidth: 1.25,
  fonts: {},
  backdrop: 'none',
  icons: { home: 'home', folders: 'folder', settings: 'settings', add: 'add' },
  floatShadow: '0px 2px 8px rgba(27,28,24,0.12)',
  emptyText: 'Aucune note pour l’instant.',
};

const classicDark: Theme = {
  ...classic,
  id: 'classicDark',
  dark: true,
  colors: {
    bg: '#121410',
    surface: '#1C1F19',
    text: '#E3E4DC',
    textMuted: '#A5AA9E',
    border: '#30342C',
    outline: '#8B9084',
    accent: '#B8CCA8',
    onAccent: '#203018',
    accentSoft: '#2F3B29',
    danger: '#FFB4AB',
    chipBg: '#262A22',
    overlay: 'rgba(0,0,0,0.6)',
  },
  floatShadow: '0px 2px 10px rgba(0,0,0,0.45)',
};

const kawaii: Theme = {
  id: 'kawaii',
  choice: 'kawaii',
  name: 'Kawaii',
  description: 'Pastels, formes rondes et petits cœurs.',
  dark: false,
  colors: {
    bg: '#FFF4F8',
    surface: '#FFFFFF',
    text: '#5A3D55',
    textMuted: '#A07E99',
    border: '#FAD3E4',
    outline: '#E7A9C6',
    accent: '#F26DA8',
    onAccent: '#FFFFFF',
    accentSoft: '#FDE2EF',
    danger: '#E0457B',
    chipBg: '#FCE7F1',
    overlay: 'rgba(90,61,85,0.35)',
  },
  radius: { sm: 14, md: 20, lg: 28, pill: 999 },
  outlineWidth: 1.25,
  fonts: { regular: 'Fredoka_400Regular', bold: 'Fredoka_600SemiBold', title: 'Fredoka_600SemiBold' },
  backdrop: 'kawaii',
  icons: { home: 'favorite', folders: 'card-giftcard', settings: 'auto-awesome', add: 'edit' },
  floatShadow: '0px 2px 8px rgba(242,109,168,0.18)',
  titleMark: ' ♡',
  emptyText: 'Aucune note pour l’instant… écris la première ! ✿',
};

export const THEMES: Record<ThemeId, Theme> = { classic, classicDark, kawaii };
export const THEME_CHOICES: ThemeChoice[] = ['classic', 'kawaii'];
export const DEFAULT_THEME: ThemeChoice = 'classic';

/**
 * Thème enregistré → thème choisi. Les anciens thèmes retirés (« Côté obscur »,
 * enregistré « galaxy », « Pixel » et « Zone ») et toute valeur inconnue donnent
 * le thème par défaut.
 */
export function resolveThemeChoice(value: unknown): ThemeChoice {
  return value === 'kawaii' ? 'kawaii' : DEFAULT_THEME;
}

/** Thème à afficher pour un choix, selon que le téléphone est en mode sombre. */
export function themeFor(choice: ThemeChoice, systemDark: boolean): Theme {
  if (choice === 'classic' && systemDark) return classicDark;
  return THEMES[choice];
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
