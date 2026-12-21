import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { space, TOUCH_TARGET } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  /** Nombre de résultats et rang du résultat courant (à partir de 1). */
  count: number;
  index: number;
  onQuery: (query: string) => void;
  onStep: (delta: 1 | -1) => void;
  onClose: () => void;
}

/** Recherche dans la note : champ, compteur « 2/7 », précédent/suivant, fermer. */
export function NoteSearchBar({ count, index, onQuery, onStep, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [query, setQuery] = useState('');

  // Petite attente : la recherche suit la frappe sans relancer l'éditeur à chaque lettre.
  useEffect(() => {
    const timer = setTimeout(() => onQuery(query), 150);
    return () => clearTimeout(timer);
  }, [query, onQuery]);

  const iconButton = (icon: keyof typeof MaterialIcons.glyphMap, label: string, onPress: () => void, disabled = false) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed, disabled && { opacity: 0.3 }]}
    >
      <MaterialIcons name={icon} size={24} color={t.colors.text} />
    </Pressable>
  );

  return (
    <View style={styles.bar}>
      <MaterialIcons name="search" size={22} color={t.colors.textMuted} style={styles.lead} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher dans la note"
        placeholderTextColor={t.colors.textMuted}
        style={styles.input}
        autoFocus
        returnKeyType="search"
        submitBehavior="submit"
        onSubmitEditing={() => count && onStep(1)}
        accessibilityLabel="Rechercher dans la note"
      />
      {query.trim() !== '' && (
        <Text style={styles.counter} accessibilityLiveRegion="polite">
          {count ? `${index}/${count}` : '0/0'}
        </Text>
      )}
      {iconButton('keyboard-arrow-up', 'Résultat précédent', () => onStep(-1), count === 0)}
      {iconButton('keyboard-arrow-down', 'Résultat suivant', () => onStep(1), count === 0)}
      {iconButton('close', 'Fermer la recherche', onClose)}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    marginBottom: space.sm,
    borderRadius: t.radius.pill,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    backgroundColor: t.colors.surface,
    paddingLeft: space.md,
  },
  lead: { marginRight: space.xs },
  input: { flex: 1, color: t.colors.text, fontSize: 16, paddingVertical: space.sm },
  counter: { color: t.colors.textMuted, fontSize: 14, marginHorizontal: space.xs, fontVariant: ['tabular-nums'] },
  icon: { width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: TOUCH_TARGET / 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: t.colors.chipBg },
}));
