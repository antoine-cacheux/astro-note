import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatNoteDate } from '../domain/format';
import type { NoteSummary } from '../domain/models';
import { imageCachePolicy, imageUri } from '../services/imageStorage';
import { photoVeil } from '../ui/noteBackgrounds';
import { space, NOTE_TEXT_ON_COLOR } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  note: NoteSummary;
  folderName?: string;
  /** Remplace la date de modification (ex. « effacée dans 12 jours »). */
  dateText?: string;
  onPress: () => void;
}

export function NoteCard({ note, folderName, dateText, onPress }: Props) {
  const t = useTheme();
  // Fond de note (toujours clair) : texte foncé, même en thème sombre.
  const onNote = note.bgColor || note.bgImage ? { color: NOTE_TEXT_ON_COLOR } : null;
  const onNoteMuted = note.bgColor || note.bgImage ? { color: '#5F5F5F' } : null;
  const mutedIcon = onNoteMuted?.color ?? t.colors.textMuted;
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        note.bgColor ? { backgroundColor: note.bgColor, borderColor: note.bgColor } : null,
        pressed && { opacity: 0.8 },
      ]}
      accessibilityRole="button"
    >
      {/* Côté obscur : lame rouge allumée le long du bord gauche. */}
      {t.saber && !note.bgColor && !note.bgImage && <View style={styles.blade} pointerEvents="none" />}
      {note.bgImage && (
        <View style={styles.bgLayer} pointerEvents="none">
          <Image source={{ uri: imageUri(note.bgImage) }} cachePolicy={imageCachePolicy(note.bgImage)} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: photoVeil(note.bgColor ?? '#FFFFFF') }]} />
        </View>
      )}
      <View style={styles.content}>
        <Text style={[styles.title, onNote, !note.title && styles.untitled, !note.title && onNoteMuted]} numberOfLines={1}>
          {note.title || 'Sans titre'}
        </Text>
        {!!note.excerpt && (
          <Text style={[styles.excerpt, onNoteMuted]} numberOfLines={2}>
            {note.excerpt}
          </Text>
        )}
        <View style={styles.meta}>
          <Text style={[styles.metaText, onNoteMuted]}>{dateText ?? formatNoteDate(note.updatedAt)}</Text>
          {folderName && (
            <View style={styles.metaItem}>
              <MaterialIcons name="folder-open" size={13} color={mutedIcon} />
              <Text style={[styles.metaText, onNoteMuted]} numberOfLines={1}>
                {folderName}
              </Text>
            </View>
          )}
          {note.imageCount > 1 && (
            <View style={styles.metaItem}>
              <MaterialIcons name="photo-library" size={13} color={mutedIcon} />
              <Text style={[styles.metaText, onNoteMuted]}>{note.imageCount}</Text>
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
        <Image source={{ uri: imageUri(note.coverPath) }} cachePolicy={imageCachePolicy(note.coverPath)} style={styles.thumb} contentFit="cover" />
      )}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  card: {
    flexDirection: 'row',
    gap: space.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    padding: space.md,
    borderWidth: t.borderWidth ?? StyleSheet.hairlineWidth,
    borderColor: t.colors.border,
    overflow: 'hidden',
    boxShadow: t.cardShadow,
  },
  bgLayer: StyleSheet.absoluteFill,
  blade: {
    position: 'absolute',
    left: 0,
    top: space.md,
    bottom: space.md,
    width: 2,
    borderRadius: 1,
    backgroundColor: t.saber?.core,
    boxShadow: t.saber ? `0px 0px 6px 2px ${t.saber.blade}` : undefined,
  },
  content: { flex: 1, gap: space.xs },
  title: { fontSize: 16, fontWeight: '600', color: t.colors.text },
  untitled: { color: t.colors.textMuted, fontStyle: 'italic' },
  excerpt: { fontSize: 14, color: t.colors.textMuted, lineHeight: 19 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 2, maxWidth: 140 },
  metaText: { fontSize: 12, color: t.colors.textMuted },
  tag: { fontSize: 12, color: t.colors.accent, maxWidth: 120 },
  thumb: { width: 64, height: 64, borderRadius: t.radius.sm, backgroundColor: t.colors.chipBg },
}));
