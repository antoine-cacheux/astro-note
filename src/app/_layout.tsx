import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { RepoProvider } from '../data/RepoProvider';
import { ThemeProvider, useTheme } from '../ui/ThemeProvider';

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
