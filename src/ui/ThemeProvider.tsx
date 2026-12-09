import { Exo2_400Regular } from '@expo-google-fonts/exo-2/400Regular';
import { Exo2_600SemiBold } from '@expo-google-fonts/exo-2/600SemiBold';
import { Fredoka_400Regular } from '@expo-google-fonts/fredoka/400Regular';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Orbitron_700Bold } from '@expo-google-fonts/orbitron/700Bold';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p/400Regular';
import { BlackOpsOne_400Regular } from '@expo-google-fonts/black-ops-one/400Regular';
import { ShareTechMono_400Regular } from '@expo-google-fonts/share-tech-mono/400Regular';
import { VT323_400Regular } from '@expo-google-fonts/vt323/400Regular';
import { useFonts } from 'expo-font';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useRepos } from '../data/RepoProvider';
import { enqueueWrite } from '../data/writeQueue';
import { applyThemeFonts, DEFAULT_THEME, isThemeId, THEMES, type Theme, type ThemeId } from './theme';

export const SETTING_THEME = 'theme';

const ThemeContext = createContext<{ theme: Theme; setThemeId: (id: ThemeId) => void } | null>(null);

/**
 * Fournit le thème choisi (enregistré dans les réglages de la base).
 * Rien n'est affiché tant que le thème et les polices ne sont pas prêts,
 * pour éviter un flash du mauvais thème au démarrage.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const repos = useRepos();
  const [themeId, setId] = useState<ThemeId | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_400Regular,
    Fredoka_600SemiBold,
    Exo2_400Regular,
    Exo2_600SemiBold,
    Orbitron_700Bold,
    PressStart2P_400Regular,
    VT323_400Regular,
    BlackOpsOne_400Regular,
    ShareTechMono_400Regular,
  });

  useEffect(() => {
    repos.settings
      .get(SETTING_THEME)
      .then((value) => setId(isThemeId(value) ? value : DEFAULT_THEME))
      .catch(() => setId(DEFAULT_THEME));
  }, [repos]);

  const setThemeId = useCallback(
    (id: ThemeId) => {
      setId(id);
      enqueueWrite(() => repos.settings.set(SETTING_THEME, id)).catch((e) => console.error('Thème', e));
    },
    [repos],
  );

  const value = useMemo(
    () => (themeId ? { theme: THEMES[themeId], setThemeId } : null),
    [themeId, setThemeId],
  );

  if (fontError) console.warn('Polices du thème indisponibles', fontError);
  if (!value || (!fontsLoaded && !fontError)) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('À utiliser dans <ThemeProvider>');
  return ctx;
}

export function useTheme(): Theme {
  return useThemeContext().theme;
}

export function useSetTheme(): (id: ThemeId) => void {
  return useThemeContext().setThemeId;
}

/**
 * Déclare des styles qui dépendent du thème. Les styles sont calculés une fois
 * par thème, puis réutilisés.
 *
 *   const useStyles = createStyles((t) => ({ title: { color: t.colors.text } }));
 *   function Component() { const styles = useStyles(); … }
 */
type AnyStyle = ViewStyle | TextStyle | ImageStyle;

export function createStyles<T extends Record<string, AnyStyle>>(factory: (t: Theme) => T) {
  const cache = new Map<ThemeId, Readonly<T>>();
  return function useStyles(): Readonly<T> {
    const theme = useTheme();
    let styles = cache.get(theme.id);
    if (!styles) {
      const raw = factory(theme);
      const themed = Object.fromEntries(
        Object.entries(raw).map(([key, style]) => [key, applyThemeFonts(style as Record<string, unknown>, theme)]),
      ) as T;
      styles = StyleSheet.create(themed) as Readonly<T>;
      cache.set(theme.id, styles);
    }
    return styles;
  };
}
