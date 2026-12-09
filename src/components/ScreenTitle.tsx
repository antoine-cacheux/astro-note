import { Text, type TextStyle } from 'react-native';

/**
 * Titre d'en-tête d'écran. Le titre par défaut d'Android coupait parfois la fin
 * du mot (« Réglag… ») avec les polices embarquées : la largeur mesurée était un
 * peu trop juste. Ici, une petite marge à droite absorbe l'écart, et un titre
 * vraiment trop long rétrécit au lieu d'être coupé.
 */
export function ScreenTitle({ children, style }: { children: string; style: TextStyle }) {
  return (
    <Text style={[style, { paddingRight: 8 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header">
      {children}
    </Text>
  );
}
