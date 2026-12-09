import { DARK_ART, PIXEL_ART, pixelRuns, THEME_ICON_NAMES } from '../src/ui/iconArt';
import { applyThemeFonts, DEFAULT_THEME, isThemeId, LCD, resolveThemeId, SABER_RED, THEME_IDS, THEMES } from '../src/ui/theme';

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

describe('thèmes Pixel et Côté obscur', () => {
  it('Pixel n’utilise que les 4 verts de l’écran, plus la couleur des boutons', () => {
    const allowed = new Set([...Object.values(LCD), THEMES.pixel.colors.accent, THEMES.pixel.colors.accentSoft]);
    const { overlay: _overlay, ...solid } = THEMES.pixel.colors;
    for (const color of Object.values(solid)) expect(allowed.has(color)).toBe(true);
  });

  it('corrige la taille des polices pixel et terminal', () => {
    const p = THEMES.pixel;
    expect(applyThemeFonts({ fontSize: 16, lineHeight: 22 }, p)).toEqual({ fontSize: 20, lineHeight: 28, fontFamily: p.fonts.regular });
    expect(applyThemeFonts({ fontSize: 28, fontWeight: '700' }, p)).toEqual({ fontSize: 17, fontFamily: p.fonts.title });
    // Côté obscur : pas de correction.
    expect(applyThemeFonts({ fontSize: 16 }, THEMES.galaxy)).toEqual({ fontSize: 16, fontFamily: THEMES.galaxy.fonts.regular });
  });

  it('les thèmes à icônes dessinées ont un dessin pour chaque icône', () => {
    for (const name of THEME_ICON_NAMES) {
      expect(DARK_ART[name].paths.length).toBeGreaterThan(0);
      for (const p of DARK_ART[name].paths) expect(p.d).not.toMatch(/NaN|undefined/);
      const art = PIXEL_ART[name];
      expect(art).toHaveLength(12);
      for (const row of art) expect(row).toMatch(/^[#o.]{12}$/);
    }
  });

  it('regroupe les pixels voisins en rectangles', () => {
    expect(pixelRuns(['.##o', '#..#'])).toEqual([
      { x: 1, y: 0, w: 2, soft: false },
      { x: 3, y: 0, w: 1, soft: true },
      { x: 0, y: 1, w: 1, soft: false },
      { x: 3, y: 1, w: 1, soft: false },
    ]);
  });

  it('Côté obscur : rouge et noir, effets de sabre, icônes lumineuses', () => {
    const g = THEMES.galaxy;
    expect(g.name).toBe('Côté obscur');
    expect(g.colors.accent).toBe(SABER_RED);
    expect(g.saber?.blade).toBe(SABER_RED);
    // Les icônes ont toutes au moins une partie lumineuse, sauf la boîte de réception et le +.
    const glowing = THEME_ICON_NAMES.filter((n) => DARK_ART[n].paths.some((p) => p.glow));
    expect(glowing).toEqual(['home', 'folders', 'settings', 'trash', 'lock', 'folder', 'newFolder']);
    // Le réacteur : deux hexagones, six rayons, un cœur.
    const reactor = DARK_ART.settings.paths;
    expect(reactor[1].d.match(/M/g)).toHaveLength(6);
  });

  it('le thème Zone, retiré, devient Côté obscur ; une valeur inconnue donne le thème par défaut', () => {
    expect(isThemeId('zone')).toBe(false);
    expect(resolveThemeId('zone')).toBe('galaxy');
    expect(resolveThemeId('pixel')).toBe('pixel');
    expect(resolveThemeId('starwars')).toBe(DEFAULT_THEME);
    expect(resolveThemeId(null)).toBe(DEFAULT_THEME);
  });
});
