import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { RoundIconButton } from '../components/RoundIconButton';
import { ScreenTitle } from '../components/ScreenTitle';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { UndoBar } from '../components/UndoBar';
import { RepoProvider } from '../data/RepoProvider';
import { ThemeProvider, useTheme } from '../ui/ThemeProvider';
import { startVaultAutoLock } from '../vault/session';
import { refreshNoteWidgets } from '../widget/refresh';

// Fermeture automatique du Coffre quand l'app passe en arrière-plan.
startVaultAutoLock();

export default function RootLayout() {
  return (
    <RepoProvider>
      <ThemeProvider>
        <ThemedStack />
      </ThemeProvider>
    </RepoProvider>
  );
}

/** Navigation principale, aux couleurs du thème, avec son décor en fond. */
function ThemedStack() {
  const t = useTheme();

  // Widgets de l'écran d'accueil : redessinés en quittant l'app (notes
  // modifiées ou supprimées, import, changement de thème…).
  useEffect(() => {
    refreshNoteWidgets();
  }, [t.id]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') refreshNoteWidgets(1500);
    });
    return () => sub.remove();
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack
        // Chaque écran a son propre fond opaque, décor compris : pendant
        // l'animation d'ouverture, le nouvel écran cache aussitôt l'ancien
        // (avec un fond transparent, le texte de l'écran précédent restait
        // visible à travers jusqu'à la fin de la transition).
        screenLayout={({ children }) => (
          <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
            <ThemeBackdrop />
            {children}
          </View>
        )}
        screenOptions={{
          headerTitle: ({ children }) => (
            <ScreenTitle
              style={{
                fontFamily: t.fonts.bold,
                fontWeight: t.fonts.bold ? undefined : '600',
                fontSize: t.fonts.scale ? Math.round(18 * t.fonts.scale) : 18,
                color: t.colors.text,
              }}
            >
              {children}
            </ScreenTitle>
          ),
          headerStyle: { backgroundColor: t.colors.bg },
          headerTintColor: t.colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.colors.bg },
          headerBackButtonDisplayMode: 'minimal',
          // Retour : bouton rond à contour, comme les autres boutons d'en-tête.
          headerLeft: ({ canGoBack }) =>
            canGoBack ? (
              <View style={{ marginRight: 8 }}>
                <RoundIconButton icon="arrow-back" onPress={() => router.back()} accessibilityLabel="Retour" />
              </View>
            ) : null,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="note/[id]" options={{ title: '' }} />
        <Stack.Screen name="folder/[id]" options={{ title: '' }} />
        <Stack.Screen name="tags" options={{ title: 'Étiquettes' }} />
        <Stack.Screen name="vault" options={{ title: 'Coffre' }} />
        <Stack.Screen name="trash" options={{ title: 'Corbeille' }} />
      </Stack>
      <UndoBar />
    </View>
  );
}
