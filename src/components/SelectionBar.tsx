import { Pressable, Text, View } from 'react-native';
import Icon, { type IconName } from '../ui/Icon';
import { space, TOUCH_TARGET } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

export interface SelectionAction {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface Props {
  /** Nombre d'éléments sélectionnés. */
  count: number;
  /** « note », « dossier »… (accordé au pluriel). */
  noun: string;
  actions: SelectionAction[];
  onClose: () => void;
  /** Distance au bas de l'écran. */
  bottom: number;
}

/** Îlot flottant du mode sélection : fermer, nombre sélectionné, actions (icône au-dessus du texte). */
export function SelectionBar({ count, noun, actions, onClose, bottom }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const plural = count > 1;
  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <View style={styles.island}>
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Annuler la sélection"
        >
          <Icon name="close" size={24} color={t.colors.text} />
        </Pressable>
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {count} {noun}
          {plural ? 's' : ''}
        </Text>
        {actions.map((a) => {
          const color = a.danger ? t.colors.danger : t.colors.text;
          return (
            <Pressable
              key={a.label}
              onPress={a.onPress}
              disabled={a.disabled}
              style={({ pressed }) => [styles.action, pressed && styles.pressed, a.disabled && { opacity: 0.35 }]}
              accessibilityRole="button"
              accessibilityLabel={a.label}
            >
              <Icon name={a.icon} size={24} color={color} />
              <Text style={[styles.actionLabel, { color }]} numberOfLines={1}>
                {a.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  island: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 64,
    paddingHorizontal: 6,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    boxShadow: t.floatShadow,
  },
  close: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { color: t.colors.text, fontSize: 15, fontWeight: '600', marginRight: space.sm, minWidth: 72 },
  action: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: 76,
    height: 56,
    paddingHorizontal: space.sm,
    borderRadius: 28,
  },
  actionLabel: { fontSize: 12, fontWeight: '600' },
  pressed: { backgroundColor: t.colors.chipBg },
}));
