import { applyThemeFonts, isThemeId, THEME_IDS, THEMES } from '../src/ui/theme';

describe('thèmes', () => {
  it('reconnaît les identifiants valides seulement', () => {
    expect(THEME_IDS.every(isThemeId)).toBe(true);
    expect(isThemeId('starwars')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });

  it('chaque thème définit toutes ses couleurs', () => {
    const keys = Object.keys(THEMES.classic.colors).sort();
    for (const id of THEME_IDS) expect(Object.keys(THEMES[id].colors).sort()).toEqual(keys);
  });

  it('thème sans police : style inchangé', () => {
    const style = { fontSize: 16, fontWeight: '700' as const };
    expect(applyThemeFonts(style, THEMES.classic)).toBe(style);
  });

  it('choisit la variante grasse à la place de fontWeight, et la police de titre pour les grands textes', () => {
    const k = THEMES.kawaii;
    expect(applyThemeFonts({ fontSize: 16, color: 'red' }, k)).toEqual({ fontSize: 16, color: 'red', fontFamily: k.fonts.regular });
    expect(applyThemeFonts({ fontSize: 16, fontWeight: '600' }, k)).toEqual({ fontSize: 16, fontFamily: k.fonts.bold });
    expect(applyThemeFonts({ fontSize: 24, fontWeight: '700' }, THEMES.galaxy)).toEqual({
      fontSize: 24,
      fontFamily: THEMES.galaxy.fonts.title,
    });
    // Pas un style de texte : rien à faire.
    const box = { padding: 4 };
    expect(applyThemeFonts(box, k)).toBe(box);
  });
});
