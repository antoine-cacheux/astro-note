import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, space } from '../ui/theme';

interface Props {
  label: string;
  selected?: boolean;
  icon?: keyof typeof MaterialIcons.glyphMap;
  onPress?: () => void;
  onRemove?: () => void;
  small?: boolean;
}

export function Chip({ label, selected, icon, onPress, onRemove, small }: Props) {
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
          color={selected ? colors.accent : colors.textMuted}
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
          <MaterialIcons name="close" size={15} color={colors.textMuted} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.chipBg,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    maxWidth: 220,
  },
  small: { paddingHorizontal: space.sm, paddingVertical: 2 },
  selected: { backgroundColor: colors.accentSoft },
  label: { color: colors.text, fontSize: 14 },
  smallLabel: { fontSize: 12, color: colors.textMuted },
  selectedLabel: { color: colors.accent, fontWeight: '600' },
});
