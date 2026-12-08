import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router';
import { colors } from '../../ui/theme';

/** Menu de navigation en bas de l'écran. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerTitleStyle: { fontWeight: '600' },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Mes notes',
          tabBarLabel: 'Accueil',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="home" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="folders"
        options={{
          title: 'Dossiers',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="folder" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Réglages',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="settings" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
