import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import type { ThemeIconName } from '../ui/iconArt';
import { useTheme } from '../ui/ThemeProvider';
import { ThemeIcon } from './ThemeIcon';

/**
 * Icône d'onglet. Avec le thème Côté obscur, l'onglet actif est souligné par
 * une lame rouge qui s'allume depuis le centre.
 */
export function TabIcon({ name, color, size, focused }: { name: ThemeIconName; color: string; size: number; focused: boolean }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center' }}>
      {t.saber && focused && <TabBlade blade={t.saber.blade} core={t.saber.core} />}
      <ThemeIcon name={name} color={color} size={size} />
    </View>
  );
}

function TabBlade({ blade, core }: { blade: string; core: string }) {
  const [ignite] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(ignite, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [ignite]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -9,
        width: 44,
        height: 3,
        borderRadius: 2,
        backgroundColor: core,
        boxShadow: `0px 0px 8px 2px ${blade}`,
        transform: [{ scaleX: ignite }],
      }}
    />
  );
}
