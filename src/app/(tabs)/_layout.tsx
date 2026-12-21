import { Tabs } from 'expo-router';
import type { TextStyle } from 'react-native';
import { IslandTabBar } from '../../components/IslandTabBar';
import { ScreenTitle } from '../../components/ScreenTitle';
import { TabIcon } from '../../components/TabIcon';
import { useTheme } from '../../ui/ThemeProvider';

/** Menu de navigation : îlot flottant en bas de l'écran. */
export default function TabsLayout() {
  const t = useTheme();
  const titleStyle: TextStyle = {
    fontFamily: t.fonts.title,
    fontWeight: t.fonts.title ? undefined : '600',
    color: t.colors.text,
    fontSize: 22,
  };
  return (
    <Tabs
      tabBar={(props) => <IslandTabBar {...props} />}
      screenOptions={{
        headerTitle: ({ children }) => <ScreenTitle style={titleStyle}>{children}</ScreenTitle>,
        // Fond transparent : le décor du thème reste visible derrière.
        headerStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: 'transparent' },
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
