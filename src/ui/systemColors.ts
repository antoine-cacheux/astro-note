import { requireOptionalNativeModule } from 'expo';

/** Teintes d'une gamme : « 0 » (blanc) … « 1000 » (noir), en #RRGGBB. */
export type Tones = Record<
  '0' | '10' | '50' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900' | '1000',
  string
>;

/** Palette Material You du téléphone. */
export interface SystemPalette {
  accent1: Tones;
  accent2: Tones;
  accent3: Tones;
  neutral1: Tones;
  neutral2: Tones;
}

// Module natif de l'app (modules/astro-system-colors), absent hors Android.
const native = requireOptionalNativeModule<{ getPalette(): SystemPalette | null }>('AstroSystemColors');

/** Palette actuelle du téléphone, ou null (Android 11 et moins, iOS, tests). */
export function getSystemPalette(): SystemPalette | null {
  try {
    return native?.getPalette() ?? null;
  } catch {
    return null;
  }
}
