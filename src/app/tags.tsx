import Icon from '../ui/Icon';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageHeader } from '../components/PageHeader';
import { NameDialog } from '../components/NameDialog';
import { useRepos } from '../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../data/writeQueue';
import type { Tag } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

type Dialog = { kind: 'new' } | { kind: 'rename'; tag: Tag } | null;

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Gestion des étiquettes (ouverte depuis Réglages). */
export default function TagsScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const [tags, setTags] = useState<Tag[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    await whenWritesIdle();
    setTags(await repos.tags.list());
    setLoaded(true);
  }, [repos]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error(e));
    }, [load]),
  );

  async function write(task: () => Promise<unknown>) {
    await enqueueWrite(task);
    await load();
  }

  function confirmDelete(t: Tag) {
    Alert.alert(
      `Supprimer l'étiquette « ${t.name} » ?`,
      t.noteCount > 0
        ? `Elle sera retirée de ${plural(t.noteCount, 'note')}. Les notes ne sont pas supprimées.`
        : "Elle n'est utilisée par aucune note.",
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => write(() => repos.tags.remove(t.id)) },
      ],
    );
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ padding: space.lg, paddingTop: 0, paddingBottom: insets.bottom + space.xl }}
      >
        <PageHeader title="Étiquettes" back />
        <View style={styles.card}>
          {loaded && tags.length === 0 && (
            <Text style={styles.empty}>
              Aucune étiquette. Ajoutez-en depuis une note, ou créez-en une ici.
            </Text>
          )}
          {tags.map((tag) => (
            <View key={tag.id} style={styles.row}>
              <Icon name="label-outline" size={20} color={t.colors.textMuted} />
              <Text style={styles.rowLabel} numberOfLines={1}>
                {tag.name}
              </Text>
              <Text style={styles.count}>{tag.noteCount}</Text>
              <Pressable
                onPress={() => setDialog({ kind: 'rename', tag })}
                hitSlop={8}
                style={styles.iconButton}
                accessibilityLabel={`Renommer ${tag.name}`}
              >
                <Icon name="edit" size={20} color={t.colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => confirmDelete(tag)}
                hitSlop={8}
                style={styles.iconButton}
                accessibilityLabel={`Supprimer ${tag.name}`}
              >
                <Icon name="delete-outline" size={20} color={t.colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
        <Pressable
          onPress={() => setDialog({ kind: 'new' })}
          style={({ pressed }) => [styles.newButton, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Icon name="add" size={22} color={t.colors.accent} />
          <Text style={styles.newText}>Nouvelle étiquette</Text>
        </Pressable>
      </ScrollView>

      <NameDialog
        visible={dialog !== null}
        title={dialog?.kind === 'rename' ? "Renommer l'étiquette" : 'Nouvelle étiquette'}
        placeholder="Nom de l'étiquette"
        confirmLabel={dialog?.kind === 'rename' ? 'Renommer' : 'Créer'}
        initialValue={dialog?.kind === 'rename' ? dialog.tag.name : ''}
        onSubmit={(name) =>
          dialog?.kind === 'rename'
            ? write(() => repos.tags.rename(dialog.tag.id, name))
            : write(() => repos.tags.getOrCreate(name))
        }
        onClose={() => setDialog(null)}
      />
    </>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    overflow: 'hidden',
  },
  empty: { padding: space.lg, color: t.colors.textMuted, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.border,
  },
  rowLabel: { flex: 1, fontSize: 16, color: t.colors.text },
  count: { color: t.colors.textMuted, minWidth: 20, textAlign: 'right' },
  iconButton: { padding: space.sm },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.lg,
    paddingVertical: space.md,
    borderRadius: t.radius.md,
    // Sans contours (Couleurs du système) : bouton tonal plein à la place du pointillé.
    borderWidth: t.outlineWidth ? 1 : 0,
    borderColor: t.colors.accent,
    borderStyle: 'dashed',
    backgroundColor: t.outlineWidth ? undefined : t.colors.accentSoft,
  },
  newText: { color: t.colors.accent, fontSize: 16, fontWeight: '600' },
}));
