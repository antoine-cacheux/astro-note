import Icon from '../ui/Icon';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ThemeIconFor } from './ThemeIcon';
import { getSystemPalette } from '../ui/systemColors';
import { applyThemeFonts, space, THEME_CHOICES, themeFor, themeLabel, type Theme } from '../ui/theme';
import { createStyles, useSetTheme, useTheme } from '../ui/ThemeProvider';

/** Choix du thème : une vignette d'aperçu par thème, dessinée avec ses propres couleurs. */
export function ThemePicker() {
  const current = useTheme();
  const setTheme = useSetTheme();
  const styles = useStyles();
  // « Couleurs du système » seulement si le téléphone en fournit (Android 12 et plus).
  const [palette] = useState(getSystemPalette);
  const choices = THEME_CHOICES.filter((c) => c !== 'system' || palette || current.choice === 'system');
  return (
    <View style={styles.grid}>
      {choices.map((choice) => {
        const theme = themeLabel(choice);
        const selected = choice === current.choice;
        return (
          <Pressable
            key={choice}
            onPress={() => setTheme(choice)}
            style={({ pressed }) => [styles.option, selected && styles.selected, pressed && { opacity: 0.85 }]}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Thème ${theme.name}`}
          >
            {choice !== 'kawaii' ? (
              // Clair et sombre côte à côte : le thème suit le réglage du téléphone.
              <View style={styles.split}>
                <Preview theme={themeFor(choice, false, palette)} />
                <Preview theme={themeFor(choice, true, palette)} />
              </View>
            ) : (
              <Preview theme={themeFor(choice, false)} />
            )}
            <View style={styles.labelRow}>
              <Text style={styles.name}>{theme.name}</Text>
              {selected && <Icon name="check-circle" size={18} color={current.colors.accent} />}
            </View>
            <Text style={styles.description}>{theme.description}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Mini-écran : fond, carte de note, îlot de navigation et bouton +, aux couleurs du thème. */
function Preview({ theme }: { theme: Theme }) {
  const c = theme.colors;
  const font = (style: Record<string, unknown>) => applyThemeFonts(style, theme);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, borderRadius: theme.radius.sm, padding: space.sm, height: 112, overflow: 'hidden' }}>
      {theme.backdrop === 'kawaii' && (
        <Text style={{ position: 'absolute', right: 6, top: 2, color: c.accent, opacity: 0.4, fontSize: 14 }}>♡ ✿</Text>
      )}
      <Text style={font({ fontSize: 13, fontWeight: '700', color: c.text })} numberOfLines={1}>
        Mes notes{theme.titleMark ?? ''}
      </Text>
      <View
        style={{
          marginTop: 6,
          backgroundColor: c.surface,
          borderRadius: 10,
          borderWidth: theme.outlineWidth ? 1 : 0,
          borderColor: c.outline,
          padding: 6,
        }}
      >
        <Text style={font({ fontSize: 11, fontWeight: '600', color: c.text })} numberOfLines={1}>
          Liste de courses
        </Text>
        <Text style={font({ fontSize: 10, color: c.textMuted })} numberOfLines={1}>
          Pain, lait, œufs…
        </Text>
      </View>
      <View
        style={{
          position: 'absolute',
          left: 8,
          bottom: 8,
          flexDirection: 'row',
          gap: 4,
          padding: 2,
          borderRadius: 999,
          borderWidth: theme.outlineWidth ? 1 : 0,
          borderColor: c.outline,
          backgroundColor: c.surface,
        }}
      >
        <View style={{ backgroundColor: c.accent, borderRadius: 999, paddingHorizontal: 4, paddingVertical: 1 }}>
          <ThemeIconFor theme={theme} name="home" size={11} color={c.onAccent} />
        </View>
        <ThemeIconFor theme={theme} name="folders" size={11} color={c.text} />
        <ThemeIconFor theme={theme} name="settings" size={11} color={c.text} />
      </View>
      <View
        style={{
          position: 'absolute',
          right: 6,
          bottom: 6,
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ThemeIconFor theme={theme} name="add" size={13} color={c.onAccent} />
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  // Deux vignettes par ligne.
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, columnGap: space.sm, padding: space.md },
  option: {
    width: '48.5%',
    gap: space.xs,
    padding: space.xs,
    borderRadius: t.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: t.colors.accent },
  split: { flexDirection: 'row', gap: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  name: { fontSize: 14, fontWeight: '600', color: t.colors.text },
  description: { fontSize: 11, color: t.colors.textMuted, paddingHorizontal: 2 },
}));
