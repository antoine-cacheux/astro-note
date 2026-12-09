import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, Text, View } from 'react-native';
import { ThemeIconFor } from './ThemeIcon';
import { applyThemeFonts, space, THEME_IDS, THEMES, type Theme } from '../ui/theme';
import { createStyles, useSetTheme, useTheme } from '../ui/ThemeProvider';

/** Choix du thème : une vignette d'aperçu par thème, dessinée avec ses propres couleurs. */
export function ThemePicker() {
  const current = useTheme();
  const setTheme = useSetTheme();
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {THEME_IDS.map((id) => {
        const theme = THEMES[id];
        const selected = id === current.id;
        return (
          <Pressable
            key={id}
            onPress={() => setTheme(id)}
            style={({ pressed }) => [styles.option, selected && styles.selected, pressed && { opacity: 0.85 }]}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Thème ${theme.name}`}
          >
            <Preview theme={theme} />
            <View style={styles.labelRow}>
              <Text style={styles.name}>{theme.name}</Text>
              {selected && <MaterialIcons name="check-circle" size={18} color={current.colors.accent} />}
            </View>
            <Text style={styles.description}>{theme.description}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Mini-écran : fond, carte de note et bouton, aux couleurs et polices du thème. */
function Preview({ theme }: { theme: Theme }) {
  const c = theme.colors;
  const font = (style: Record<string, unknown>) => applyThemeFonts(style, theme);
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: theme.radius.md, padding: space.sm, height: 112, overflow: 'hidden' }}>
      {theme.backdrop === 'dark' &&
        [8, 22, 37, 55, 71, 86, 93].map((x, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: `${(i * 37) % 90}%`,
              width: 2,
              height: 2,
              borderRadius: 1,
              backgroundColor: i % 3 === 0 ? c.accent : '#fff',
            }}
          />
        ))}
      {theme.saber && (
        // Lame rouge en diagonale, en arrière-plan.
        <View
          style={{
            position: 'absolute',
            right: -6,
            top: 46,
            width: 90,
            height: 2,
            borderRadius: 1,
            backgroundColor: theme.saber.core,
            boxShadow: `0px 0px 6px 2px ${theme.saber.blade}`,
            opacity: 0.7,
            transform: [{ rotate: '-35deg' }],
          }}
        />
      )}
      {theme.backdrop === 'pixel' &&
        [4, 14, 27, 41, 58, 66, 79, 90, 95].map((x, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: `${(i * 41) % 92}%`,
              width: 3,
              height: 3,
              backgroundColor: i % 3 === 0 ? c.surface : c.textMuted,
              opacity: 0.6,
            }}
          />
        ))}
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
          borderRadius: theme.radius.sm,
          borderWidth: theme.borderWidth ?? 1,
          boxShadow: theme.cardShadow?.replace('4px 4px', '2px 2px'),
          borderColor: c.border,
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
      <View style={{ position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', gap: 6 }}>
        <ThemeIconFor theme={theme} name="home" size={13} color={c.accent} />
        <ThemeIconFor theme={theme} name="folders" size={13} color={c.textMuted} />
        <ThemeIconFor theme={theme} name="settings" size={13} color={c.textMuted} />
      </View>
      <View
        style={{
          position: 'absolute',
          right: 6,
          bottom: 6,
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: theme.saber ? '#24252B' : c.accent,
          borderWidth: theme.saber ? 1 : 0,
          borderColor: '#5A5C66',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ThemeIconFor theme={theme} name="add" size={13} color={theme.saber ? theme.saber.blade : c.onAccent} />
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
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  name: { fontSize: 14, fontWeight: '600', color: t.colors.text },
  description: { fontSize: 11, color: t.colors.textMuted, paddingHorizontal: 2 },
}));
