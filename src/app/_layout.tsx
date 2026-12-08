import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RepoProvider } from '../data/RepoProvider';
import { colors } from '../ui/theme';

export default function RootLayout() {
  return (
    <RepoProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontWeight: '600' },
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="note/[id]" options={{ title: '' }} />
        <Stack.Screen name="folder/[id]" options={{ title: '' }} />
        <Stack.Screen name="tags" options={{ title: 'Étiquettes' }} />
      </Stack>
    </RepoProvider>
  );
}
