/**
 * Écran ouvert par Android quand on pose le widget (ou « Reconfigurer ») :
 * on y choisit la note à afficher. Écran React Native classique, hors de
 * la navigation de l'app.
 */
import { useEffect, useMemo, useState } from 'react';
import { Appearance, FlatList, Pressable, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { NoteSummary } from '../domain/models';
import { normalizeForSearch } from '../domain/text';
import { getSystemPalette } from '../ui/systemColors';
import { DEFAULT_THEME, resolveThemeChoice, themeFor, type Theme } from '../ui/theme';
import { NoteWidget } from './NoteWidget';
import {
  getWidgetNoteId,
  listNotesForWidget,
  loadWidgetState,
  setWidgetNoteId,
  widgetStore,
} from './widgetData';

export function WidgetConfigScreen({ widgetInfo, renderWidget, setResult }: WidgetConfigurationScreenProps) {
  const [notes, setNotes] = useState<NoteSummary[] | null>(null);
  const [theme, setTheme] = useState<Theme>(themeFor(DEFAULT_THEME, false));
  const [current, setCurrent] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { repos } = await widgetStore();
      const id = await repos.settings.get('theme');
      setTheme(themeFor(resolveThemeChoice(id), Appearance.getColorScheme() === 'dark', getSystemPalette()));
      setCurrent(await getWidgetNoteId(widgetInfo.widgetId));
      setNotes(await listNotesForWidget());
    })().catch((e) => {
      console.error('[widget] configuration', e);
      setError('Impossible de lire les notes.');
    });
  }, [widgetInfo.widgetId]);

  const shown = useMemo(() => {
    const q = normalizeForSearch(query.trim());
    if (!notes || !q) return notes ?? [];
    return notes.filter((n) => normalizeForSearch(`${n.title} ${n.excerpt}`).includes(q));
  }, [notes, query]);

  async function choose(noteId: string) {
    try {
      await setWidgetNoteId(widgetInfo.widgetId, noteId);
      renderWidget(<NoteWidget state={await loadWidgetState(widgetInfo.widgetId)} />);
      setResult('ok');
    } catch (e) {
      console.error('[widget] choix', e);
      setError("La note n'a pas pu être associée au widget.");
    }
  }

  const c = theme.colors;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
        <View style={styles.header}>
          <Text style={[styles.title, { color: c.text }]}>Note du widget</Text>
          <Pressable onPress={() => setResult('cancel')} hitSlop={12} accessibilityRole="button">
            <Text style={[styles.cancel, { color: c.accent }]}>Annuler</Text>
          </Pressable>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher une note…"
          placeholderTextColor={c.textMuted}
          style={[styles.search, { backgroundColor: c.surface, color: c.text, borderColor: c.border }]}
        />
        {error ? <Text style={[styles.info, { color: c.danger }]}>{error}</Text> : null}
        {notes && shown.length === 0 ? (
          <Text style={[styles.info, { color: c.textMuted }]}>
            {notes.length === 0 ? 'Aucune note. Créez-en une dans Astro Note.' : 'Aucune note trouvée.'}
          </Text>
        ) : null}
        <FlatList
          data={shown}
          keyExtractor={(n) => n.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const selected = item.id === current;
            return (
              <Pressable
                onPress={() => choose(item.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.card,
                  {
                    backgroundColor: item.bgColor ?? c.surface,
                    borderColor: selected ? c.accent : c.border,
                    borderRadius: theme.radius.md,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.cardTitle, { color: item.bgColor ? '#1F1F1F' : c.text }]}
                >
                  {item.title || 'Sans titre'}
                </Text>
                {item.excerpt ? (
                  <Text numberOfLines={2} style={{ color: item.bgColor ? '#4A4A4A' : c.textMuted }}>
                    {item.excerpt}
                  </Text>
                ) : null}
                {selected ? <Text style={[styles.badge, { color: c.accent }]}>Affichée actuellement</Text> : null}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { fontSize: 22, fontWeight: '700' },
  cancel: { fontSize: 16, fontWeight: '600' },
  search: { marginHorizontal: 16, marginBottom: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, height: 44 },
  info: { paddingHorizontal: 16, paddingVertical: 8 },
  list: { padding: 16, gap: 10 },
  card: { borderWidth: 2, padding: 12, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  badge: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});
