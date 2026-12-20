import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { TOUCH_TARGET } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  icon?: keyof typeof MaterialIcons.glyphMap;
  /** Icône dessinée à la place d'une icône Material. */
  children?: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  /** Couleur de l'icône (par défaut : texte du thème). */
  color?: string;
  disabled?: boolean;
}

/** Bouton d'icône rond : fond clair, contour fin, icône sombre (en-têtes d'écran). */
export function RoundIconButton({ icon, children, onPress, accessibilityLabel, color, disabled }: Props) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {children ?? (icon && <MaterialIcons name={icon} size={22} color={color ?? t.colors.text} />)}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  button: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
  },
  pressed: { backgroundColor: t.colors.chipBg },
}));
