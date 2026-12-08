import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { RepoProvider } from '../data/RepoProvider';
import { ThemeProvider, useTheme } from '../ui/ThemeProvider';
import { refreshNoteWidgets } from '../widget/refresh';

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
      <ThemeBackdrop />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontFamily: t.fonts.bold, fontWeight: t.fonts.bold ? undefined : '600' },
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: t.colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: 'transparent' },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="note/[id]" options={{ title: '' }} />
        <Stack.Screen name="folder/[id]" options={{ title: '' }} />
        <Stack.Screen name="tags" options={{ title: 'Étiquettes' }} />
      </Stack>
    </View>
  );
}
