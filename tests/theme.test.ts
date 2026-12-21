import type { SystemPalette, Tones } from '../src/ui/systemColors';
import {
  applyThemeFonts,
  DEFAULT_THEME,
  resolveThemeChoice,
  THEME_CHOICES,
  THEMES,
  themeFor,
  type Theme,
} from '../src/ui/theme';

/** Gamme de teintes de 0 (blanc) à 1000 (noir), comme celles d'Android. */
function tones(values: string[]): Tones {
  const keys = ['0', '10', '50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '1000'] as const;
  return Object.fromEntries(keys.map((k, i) => [k, values[i]])) as Tones;
}
/** Palette Material You d'exemple (bleu par défaut d'un Pixel). */
const PALETTE: SystemPalette = {
  accent1: tones([
    '#FFFFFF',
    '#FDFCFF',
    '#EAF1FF',
    '#D1E4FF',
    '#9FCAFF',
    '#6BB0F8',
    '#4D95DB',
    '#2C7BBF',
    '#0061A4',
    '#00497D',
    '#003258',
    '#001D36',
    '#000000',
  ]),
  accent2: tones([
    '#FFFFFF',
    '#FDFCFF',
    '#EAF1FF',
    '#D7E3F7',
    '#BBC7DB',
    '#A0ACBF',
    '#8691A4',
    '#6C788A',
    '#535F70',
    '#3C4858',
    '#253140',
    '#101C2B',
    '#000000',
  ]),
  accent3: tones([
    '#FFFFFF',
    '#FFFBFF',
    '#FFECFE',
    '#F9D8FF',
    '#D7BDE4',
    '#BBA2C8',
    '#A088AC',
    '#856E91',
    '#6B5778',
    '#533F5F',
    '#3B2948',
    '#251431',
    '#000000',
  ]),
  neutral1: tones([
    '#FFFFFF',
    '#FDFCFF',
    '#F1F0F4',
    '#E3E2E6',
    '#C6C6CA',
    '#ABABAF',
    '#909094',
    '#76777A',
    '#5D5E61',
    '#46474A',
    '#2F3033',
    '#1A1C1E',
    '#000000',
  ]),
  neutral2: tones([
    '#FFFFFF',
    '#FDFCFF',
    '#EEF0F9',
    '#DFE2EB',
    '#C3C7CF',
    '#A7ABB3',
    '#8E9199',
    '#73777F',
    '#5B5F67',
    '#43474E',
    '#2D3138',
    '#181C22',
    '#000000',
  ]),
};

const ALL: Theme[] = [
  THEMES.classic,
  THEMES.classicDark,
  THEMES.kawaii,
  themeFor('system', false, PALETTE),
  themeFor('system', true, PALETTE),
];

/** Contraste WCAG entre deux couleurs #RRGGBB. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe('thèmes', () => {
  it('chaque thème définit toutes ses couleurs', () => {
    const keys = Object.keys(THEMES.classic.colors).sort();
    for (const theme of ALL) expect(Object.keys(theme.colors).sort()).toEqual(keys);
  });

  it('propose Gris, Couleurs du système et Kawaii ; Gris suit le mode sombre du téléphone', () => {
    expect(THEME_CHOICES).toEqual(['classic', 'system', 'kawaii']);
    expect(THEMES.classic.name).toBe('Gris');
    expect(DEFAULT_THEME).toBe('classic');
    expect(themeFor('classic', false).id).toBe('classic');
    expect(themeFor('classic', true).id).toBe('classicDark');
    expect(themeFor('classic', true).choice).toBe('classic');
    expect(themeFor('kawaii', true).id).toBe('kawaii');
  });

  it('les thèmes retirés (Côté obscur, Pixel, Zone) et les valeurs inconnues donnent le thème par défaut', () => {
    for (const old of ['galaxy', 'pixel', 'zone', 'starwars', null, undefined, 42]) {
      expect(resolveThemeChoice(old)).toBe(DEFAULT_THEME);
    }
    expect(resolveThemeChoice('classic')).toBe('classic');
    expect(resolveThemeChoice('kawaii')).toBe('kawaii');
    expect(resolveThemeChoice('system')).toBe('system');
  });

  it('Couleurs du système : palette du téléphone, clair ou sombre ; sans palette, thème principal', () => {
    const light = themeFor('system', false, PALETTE);
    expect(light).toMatchObject({ id: 'system', choice: 'system', dark: false });
    expect(light.colors.accent).toBe(PALETTE.accent1['600']);
    expect(themeFor('system', true, PALETTE)).toMatchObject({ id: 'systemDark', choice: 'system', dark: true });
    expect(themeFor('system', false, null).id).toBe('classic');
    expect(themeFor('system', true).id).toBe('classicDark');
  });

  it('le thème principal reste dans les gris (couleurs quasi neutres)', () => {
    for (const theme of [THEMES.classic, THEMES.classicDark]) {
      for (const [key, hex] of Object.entries(theme.colors)) {
        if (key === 'danger' || key === 'overlay') continue;
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(8);
      }
    }
  });

  it('Couleurs du système : sans contours ; les autres thèmes les gardent', () => {
    expect(themeFor('system', false, PALETTE).outlineWidth).toBe(0);
    expect(THEMES.classic.outlineWidth).toBeGreaterThan(0);
    expect(THEMES.kawaii.outlineWidth).toBeGreaterThan(0);
  });

  it('contrastes suffisants dans tous les thèmes (accessibilité)', () => {
    for (const theme of ALL) {
      const id = theme.choice;
      const c = theme.colors;
      // Texte courant : 4,5:1 ; texte secondaire sur les cartes : 4,5:1.
      expect(contrast(c.text, c.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.text, c.surface)).toBeGreaterThanOrEqual(4.5);
      if (id !== 'kawaii') expect(contrast(c.textMuted, c.surface)).toBeGreaterThanOrEqual(4.5);
      // Bouton + et onglet actif.
      if (id !== 'kawaii') expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
      // Contour des composants : 3:1 pour les éléments graphiques.
      if (id !== 'kawaii') expect(contrast(c.outline, c.bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('thème sans police : style inchangé', () => {
    const style = { fontSize: 16, fontWeight: '700' as const };
    expect(applyThemeFonts(style, THEMES.classic)).toBe(style);
  });

  it('choisit la variante grasse à la place de fontWeight, et la police de titre pour les grands textes', () => {
    const k = THEMES.kawaii;
    expect(applyThemeFonts({ fontSize: 16, color: 'red' }, k)).toEqual({
      fontSize: 16,
      color: 'red',
      fontFamily: k.fonts.regular,
    });
    expect(applyThemeFonts({ fontSize: 16, fontWeight: '600' }, k)).toEqual({ fontSize: 16, fontFamily: k.fonts.bold });
    expect(applyThemeFonts({ fontSize: 24, fontWeight: '700' }, k)).toEqual({
      fontSize: 24,
      fontFamily: k.fonts.title,
    });
    // Pas un style de texte : rien à faire.
    const box = { padding: 4 };
    expect(applyThemeFonts(box, k)).toBe(box);
  });
});
