import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatNoteDate } from '../domain/format';
import type { NoteSummary } from '../domain/models';
import { imageUri } from '../services/imageStorage';
import { colors, radius, space } from '../ui/theme';

interface Props {
  note: NoteSummary;
  folderName?: string;
  onPress: () => void;
}

export function NoteCard({ note, folderName, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
    >
      <View style={styles.content}>
        <Text style={[styles.title, !note.title && styles.untitled]} numberOfLines={1}>
          {note.title || 'Sans titre'}
        </Text>
        {!!note.excerpt && (
          <Text style={styles.excerpt} numberOfLines={2}>
            {note.excerpt}
          </Text>
        )}
        <View style={styles.meta}>
          <Text style={styles.metaText}>{formatNoteDate(note.updatedAt)}</Text>
          {folderName && (
            <View style={styles.metaItem}>
              <MaterialIcons name="folder-open" size={13} color={colors.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {folderName}
              </Text>
            </View>
          )}
          {note.imageCount > 1 && (
            <View style={styles.metaItem}>
              <MaterialIcons name="photo-library" size={13} color={colors.textMuted} />
              <Text style={styles.metaText}>{note.imageCount}</Text>
            </View>
          )}
          {note.tagNames.map((t) => (
            <Text key={t} style={styles.tag} numberOfLines={1}>
              #{t}
            </Text>
          ))}
        </View>
      </View>
      {note.coverPath && (
        <Image source={{ uri: imageUri(note.coverPath) }} style={styles.thumb} contentFit="cover" />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  content: { flex: 1, gap: space.xs },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  untitled: { color: colors.textMuted, fontStyle: 'italic' },
  excerpt: { fontSize: 14, color: colors.textMuted, lineHeight: 19 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 2, maxWidth: 140 },
  metaText: { fontSize: 12, color: colors.textMuted },
  tag: { fontSize: 12, color: colors.accent, maxWidth: 120 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.chipBg },
});
