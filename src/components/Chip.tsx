import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, Text } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  label: string;
  selected?: boolean;
  icon?: keyof typeof MaterialIcons.glyphMap;
  onPress?: () => void;
  onRemove?: () => void;
  small?: boolean;
}

export function Chip({ label, selected, icon, onPress, onRemove, small }: Props) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        small && styles.small,
        selected && styles.selected,
        pressed && { opacity: 0.7 },
      ]}
    >
      {icon && (
        <MaterialIcons
          name={icon}
          size={small ? 13 : 16}
          color={selected ? t.colors.accent : t.colors.textMuted}
        />
      )}
      <Text
        numberOfLines={1}
        style={[styles.label, small && styles.smallLabel, selected && styles.selectedLabel]}
      >
        {label}
      </Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={10} accessibilityLabel={`Retirer ${label}`}>
          <MaterialIcons name="close" size={15} color={t.colors.textMuted} />
        </Pressable>
      )}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.pill,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    paddingHorizontal: space.md,
    minHeight: 36,
    maxWidth: 220,
  },
  small: { paddingHorizontal: space.sm, minHeight: 24, borderWidth: 0, backgroundColor: t.colors.chipBg },
  selected: { backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent },
  label: { color: t.colors.text, fontSize: 14 },
  smallLabel: { fontSize: 12, color: t.colors.textMuted },
  selectedLabel: { color: t.dark ? t.colors.text : t.colors.accent, fontWeight: '600' },
}));
