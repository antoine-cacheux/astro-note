import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopFade } from '../components/TopFade';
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
  const insets = useSafeAreaInsets();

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
        screenLayout={({ route, children }) => (
          // Titres dans le contenu (PageHeader), qui défile dessous : la marge du haut
          // garde la barre d'état dégagée. La note gère la sienne (son fond va jusqu'en haut).
          <View
            style={{ flex: 1, backgroundColor: t.colors.bg, paddingTop: route.name === 'note/[id]' ? 0 : insets.top }}
          >
            <ThemeBackdrop />
            {children}
            {route.name !== 'note/[id]' && <TopFade top={insets.top} />}
          </View>
        )}
        screenOptions={{
          // Pas d'en-tête fixe : chaque écran place son titre en tête de son contenu (PageHeader).
          headerShown: false,
          contentStyle: { backgroundColor: t.colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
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
