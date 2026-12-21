import { Fredoka_400Regular } from '@expo-google-fonts/fredoka/400Regular';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { useFonts } from 'expo-font';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useRepos } from '../data/RepoProvider';
import { enqueueWrite } from '../data/writeQueue';
import { refreshNoteWidgets } from '../widget/refresh';
import { getSystemPalette, type SystemPalette } from './systemColors';
import { applyThemeFonts, DEFAULT_THEME, resolveThemeChoice, themeFor, type Theme, type ThemeChoice } from './theme';

export const SETTING_THEME = 'theme';

const ThemeContext = createContext<{ theme: Theme; setChoice: (choice: ThemeChoice) => void } | null>(null);

/**
 * Fournit le thème choisi (enregistré dans les réglages de la base), en version
 * claire ou sombre selon le réglage du téléphone.
 * Rien n'est affiché tant que le thème et les polices ne sont pas prêts,
 * pour éviter un flash du mauvais thème au démarrage.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const repos = useRepos();
  const [choice, setChoiceState] = useState<ThemeChoice | null>(null);
  const systemDark = useColorScheme() === 'dark';
  const [fontsLoaded, fontError] = useFonts({ Fredoka_400Regular, Fredoka_600SemiBold });
  // Palette Material You : relue au retour dans l'app (fond d'écran ou style changé entre-temps).
  const [palette, setPalette] = useState<SystemPalette | null>(getSystemPalette);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const next = getSystemPalette();
      setPalette((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
        // Couleurs du téléphone changées : le widget est redessiné avec les nouvelles.
        refreshNoteWidgets();
        return next;
      });
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    repos.settings
      .get(SETTING_THEME)
      .then((value) => {
        const resolved = resolveThemeChoice(value);
        setChoiceState(resolved);
        // Thème retiré (Côté obscur, Pixel…) : le thème par défaut est enregistré à sa place.
        if (value !== null && value !== resolved) {
          enqueueWrite(() => repos.settings.set(SETTING_THEME, resolved)).catch((e) => console.error('Thème', e));
        }
      })
      .catch(() => setChoiceState(DEFAULT_THEME));
  }, [repos]);

  const setChoice = useCallback(
    (next: ThemeChoice) => {
      setChoiceState(next);
      enqueueWrite(() => repos.settings.set(SETTING_THEME, next)).catch((e) => console.error('Thème', e));
    },
    [repos],
  );

  const value = useMemo(
    () => (choice ? { theme: themeFor(choice, systemDark, palette), setChoice } : null),
    [choice, systemDark, palette, setChoice],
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

export function useSetTheme(): (choice: ThemeChoice) => void {
  return useThemeContext().setChoice;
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
  // Par objet thème (et non par identifiant) : « Couleurs du système » change avec le téléphone.
  const cache = new WeakMap<Theme, Readonly<T>>();
  return function useStyles(): Readonly<T> {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (!styles) {
      const raw = factory(theme);
      const themed = Object.fromEntries(
        Object.entries(raw).map(([key, style]) => [key, applyThemeFonts(style as Record<string, unknown>, theme)]),
      ) as T;
      styles = StyleSheet.create(themed) as Readonly<T>;
      cache.set(theme, styles);
    }
    return styles;
  };
}
