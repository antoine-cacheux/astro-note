import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router';
import { useTheme } from '../../ui/ThemeProvider';

/** Menu de navigation en bas de l'écran. */
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerTitleStyle: {
          fontFamily: t.fonts.title,
          fontWeight: t.fonts.title ? undefined : '600',
          color: t.colors.text,
          letterSpacing: t.id === 'galaxy' ? 1.5 : undefined,
        },
        // Fond transparent : le décor du thème reste visible derrière.
        headerStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarLabelStyle: { fontFamily: t.fonts.regular },
        tabBarActiveTintColor: t.colors.accent,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: `Mes notes${t.titleMark ?? ''}`,
          tabBarLabel: 'Accueil',
          tabBarIcon: ({ color, size }) => <MaterialIcons name={t.icons.home} color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="folders"
        options={{
          title: 'Dossiers',
          tabBarIcon: ({ color, size }) => <MaterialIcons name={t.icons.folders} color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Réglages',
          tabBarIcon: ({ color, size }) => <MaterialIcons name={t.icons.settings} color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
