import { applyThemeFonts, DEFAULT_THEME, resolveThemeChoice, THEME_CHOICES, THEMES, themeFor, type ThemeId } from '../src/ui/theme';

const ALL: ThemeId[] = ['classic', 'classicDark', 'kawaii'];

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
    for (const id of ALL) expect(Object.keys(THEMES[id].colors).sort()).toEqual(keys);
  });

  it('propose le thème vert et Kawaii ; le vert suit le mode sombre du téléphone', () => {
    expect(THEME_CHOICES).toEqual(['classic', 'kawaii']);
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
  });

  it('contrastes suffisants dans tous les thèmes (accessibilité)', () => {
    for (const id of ALL) {
      const c = THEMES[id].colors;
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
    expect(applyThemeFonts({ fontSize: 16, color: 'red' }, k)).toEqual({ fontSize: 16, color: 'red', fontFamily: k.fonts.regular });
    expect(applyThemeFonts({ fontSize: 16, fontWeight: '600' }, k)).toEqual({ fontSize: 16, fontFamily: k.fonts.bold });
    expect(applyThemeFonts({ fontSize: 24, fontWeight: '700' }, k)).toEqual({ fontSize: 24, fontFamily: k.fonts.title });
    // Pas un style de texte : rien à faire.
    const box = { padding: 4 };
    expect(applyThemeFonts(box, k)).toBe(box);
  });
});
