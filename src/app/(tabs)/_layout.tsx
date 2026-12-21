import { Tabs } from 'expo-router';
import { IslandTabBar } from '../../components/IslandTabBar';
import { TabIcon } from '../../components/TabIcon';
import { useTheme } from '../../ui/ThemeProvider';

/** Menu de navigation : îlot flottant en bas de l'écran. */
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      tabBar={(props) => <IslandTabBar {...props} />}
      screenOptions={{
        headerShown: false, // titre dans le contenu de chaque onglet (PageHeader)
        // Fond transparent : le décor du thème reste visible derrière.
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
