import { Tabs } from 'expo-router';
import type { TextStyle } from 'react-native';
import { ScreenTitle } from '../../components/ScreenTitle';
import { TabIcon } from '../../components/TabIcon';
import { useTheme } from '../../ui/ThemeProvider';

/** Menu de navigation en bas de l'écran. */
export default function TabsLayout() {
  const t = useTheme();
  const titleStyle: TextStyle = {
    fontFamily: t.fonts.title,
    fontWeight: t.fonts.title ? undefined : '600',
    color: t.colors.text,
    // La police pixel est très large : un titre plus petit tient sur une ligne.
    fontSize: t.id === 'pixel' ? 14 : 20,
  };
  return (
    <Tabs
      screenOptions={{
        headerTitle: ({ children }) => <ScreenTitle style={titleStyle}>{children}</ScreenTitle>,
        // Fond transparent : le décor du thème reste visible derrière.
        headerStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarLabelStyle: { fontFamily: t.fonts.regular, fontSize: t.fonts.scale ? Math.round(10 * t.fonts.scale) : undefined },
        tabBarActiveTintColor: t.colors.accent,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarStyle: {
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
          borderTopWidth: t.borderWidth,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: `Mes notes${t.titleMark ?? ''}`,
          tabBarLabel: 'Accueil',
          tabBarIcon: ({ color, size, focused }) => <TabIcon name="home" color={color as string} size={size} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="folders"
        options={{
          title: 'Dossiers',
          tabBarIcon: ({ color, size, focused }) => <TabIcon name="folders" color={color as string} size={size} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Réglages',
          tabBarIcon: ({ color, size, focused }) => <TabIcon name="settings" color={color as string} size={size} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
