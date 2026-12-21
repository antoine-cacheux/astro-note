import type { IconName } from './Icon';
import type { SystemPalette } from './systemColors';

/**
 * Thèmes :
 * - « classic » : le thème principal, en nuances de gris doux, façon Claude
 *   (« Vert » jusqu'à la V1.13, « Beige » en V1.14–1.15 ; l'identifiant
 *   enregistré reste « classic ») ;
 * - « system » : les couleurs Material You du téléphone (Android 12 et plus) ;
 * - « kawaii » : pastels, toujours clair.
 * Les deux premiers suivent le mode clair / sombre du téléphone (« classicDark »
 * et « systemDark » ne sont jamais enregistrés : ils sont choisis à l'affichage).
 */
export type ThemeId = 'classic' | 'classicDark' | 'system' | 'systemDark' | 'kawaii';
/** Thèmes proposés dans les réglages (et enregistrés). */
export type ThemeChoice = 'classic' | 'system' | 'kawaii';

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
  /** Couleur d'accent posée sur un fond de note (toujours clair), même en thème sombre. */
  noteAccent: string;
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
  name: 'Gris',
  description: 'Nuances de gris doux, clair ou sombre selon le téléphone.',
  dark: false,
  colors: {
    bg: '#F4F4F1',
    surface: '#FFFFFF',
    text: '#1F1E1D',
    textMuted: '#5F5E5A',
    border: '#E4E3DF',
    outline: '#8A8985',
    accent: '#3D3D3A',
    onAccent: '#FFFFFF',
    accentSoft: '#E5E4E0',
    danger: '#BA1A1A',
    chipBg: '#ECEBE8',
    overlay: 'rgba(31,30,29,0.45)',
  },
  radius: GREEN_RADIUS,
  outlineWidth: 1.25,
  fonts: {},
  backdrop: 'none',
  icons: { home: 'home', folders: 'folder', settings: 'settings', add: 'add' },
  noteAccent: '#3D3D3A',
  floatShadow: '0px 2px 8px rgba(31,30,29,0.12)',
  emptyText: 'Aucune note pour l’instant.',
};

const classicDark: Theme = {
  ...classic,
  id: 'classicDark',
  dark: true,
  colors: {
    bg: '#1F1F1E',
    surface: '#2A2A28',
    text: '#ECECEA',
    textMuted: '#A8A7A2',
    border: '#3A3A37',
    outline: '#8F8E89',
    accent: '#E5E4E0',
    onAccent: '#262624',
    accentSoft: '#3A3A37',
    danger: '#FFB4AB',
    chipBg: '#30302E',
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
  noteAccent: '#D94F8E',
  floatShadow: '0px 2px 8px rgba(242,109,168,0.18)',
  titleMark: ' ♡',
  emptyText: 'Aucune note pour l’instant… écris la première ! ✿',
};

/**
 * Thème « Couleurs du système » construit à partir de la palette Material You du
 * téléphone, réparti comme dans les applis Google : couleur forte (accent1) pour
 * les éléments actifs, teinte secondaire (accent2) pour les sélections, neutres
 * légèrement teintés pour les fonds.
 */
export function systemTheme(p: SystemPalette, dark: boolean): Theme {
  const base = {
    ...classic,
    choice: 'system' as const,
    name: 'Couleurs du système',
    description: 'Les couleurs de votre téléphone (fond d’écran et style).',
    noteAccent: p.accent1['600'],
    // Style Android 17 : surfaces pleines, sans contour (cartes, boutons, menus).
    outlineWidth: 0,
  };
  if (!dark)
    return {
      ...base,
      id: 'system',
      dark: false,
      colors: {
        bg: p.neutral1['50'],
        surface: p.neutral1['10'],
        text: p.neutral1['900'],
        textMuted: p.neutral2['700'],
        border: p.neutral2['100'],
        outline: p.neutral2['500'],
        accent: p.accent1['600'],
        onAccent: p.accent1['0'],
        accentSoft: p.accent2['100'],
        danger: '#BA1A1A',
        chipBg: p.neutral2['100'],
        overlay: 'rgba(0,0,0,0.45)',
      },
      floatShadow: '0px 2px 8px rgba(0,0,0,0.12)',
    };
  return {
    ...base,
    id: 'systemDark',
    dark: true,
    colors: {
      bg: p.neutral1['900'],
      surface: p.neutral1['800'],
      text: p.neutral1['100'],
      textMuted: p.neutral2['200'],
      border: p.neutral2['800'],
      outline: p.neutral2['400'],
      accent: p.accent1['200'],
      onAccent: p.accent1['800'],
      accentSoft: p.accent2['700'],
      danger: '#FFB4AB',
      chipBg: p.neutral2['800'],
      overlay: 'rgba(0,0,0,0.6)',
    },
    floatShadow: '0px 2px 10px rgba(0,0,0,0.45)',
  };
}

export const THEMES: Record<'classic' | 'classicDark' | 'kawaii', Theme> = { classic, classicDark, kawaii };
export const THEME_CHOICES: ThemeChoice[] = ['classic', 'system', 'kawaii'];
export const DEFAULT_THEME: ThemeChoice = 'classic';

/** Nom et description d'un choix de thème (pour les réglages). */
export function themeLabel(choice: ThemeChoice): { name: string; description: string } {
  if (choice === 'system')
    return { name: 'Couleurs du système', description: 'Les couleurs de votre téléphone (fond d’écran et style).' };
  return THEMES[choice];
}

/**
 * Thème enregistré → thème choisi. Les anciens thèmes retirés (« Côté obscur »,
 * enregistré « galaxy », « Pixel » et « Zone ») et toute valeur inconnue donnent
 * le thème par défaut.
 */
export function resolveThemeChoice(value: unknown): ThemeChoice {
  return value === 'kawaii' || value === 'system' ? value : DEFAULT_THEME;
}

/**
 * Thème à afficher pour un choix, selon que le téléphone est en mode sombre.
 * « Couleurs du système » sans palette (Android 11 et moins) : thème principal.
 */
export function themeFor(choice: ThemeChoice, systemDark: boolean, palette?: SystemPalette | null): Theme {
  if (choice === 'system' && palette) return systemTheme(palette, systemDark);
  if (choice === 'kawaii') return kawaii;
  return systemDark ? classicDark : classic;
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
