import Icon from '../ui/Icon';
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
  /** Appui long (sélection). */
  onLongPress?: () => void;
  /** Mode sélection : la carte montre une case à cocher, cochée si `selected`. */
  selectionMode?: boolean;
  selected?: boolean;
}

export function NoteCard({ note, folderName, dateText, onPress, onLongPress, selectionMode, selected }: Props) {
  const t = useTheme();
  // Fond de note (toujours clair) : texte foncé, même en thème sombre.
  const onNote = note.bgColor || note.bgImage ? { color: NOTE_TEXT_ON_COLOR } : null;
  const onNoteMuted = note.bgColor || note.bgImage ? { color: '#5F5F5F' } : null;
  const mutedIcon = onNoteMuted?.color ?? t.colors.textMuted;
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => [
        styles.card,
        note.bgColor ? { backgroundColor: note.bgColor } : null,
        selected && styles.selected,
        selected && !note.bgColor && { backgroundColor: t.colors.accentSoft },
        pressed && { opacity: 0.8 },
      ]}
      accessibilityRole={selectionMode ? 'checkbox' : 'button'}
      accessibilityState={selectionMode ? { checked: !!selected } : undefined}
    >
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
              <Icon name="folder-open" size={13} color={mutedIcon} />
              <Text style={[styles.metaText, onNoteMuted]} numberOfLines={1}>
                {folderName}
              </Text>
            </View>
          )}
          {note.imageCount > 1 && (
            <View style={styles.metaItem}>
              <Icon name="photo-library" size={13} color={mutedIcon} />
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
      {selectionMode && (
        <View style={styles.check} pointerEvents="none">
          <Icon
            name={selected ? 'check-box' : 'check-box-outline-blank'}
            filled={selected}
            size={26}
            color={selected ? t.colors.accent : mutedIcon}
          />
        </View>
      )}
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
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    overflow: 'hidden',
  },
  bgLayer: StyleSheet.absoluteFill,
  // Sélectionnée : contour plus épais, vert foncé (la bordure normale est compensée par la marge).
  selected: { borderWidth: 2.5, borderColor: t.colors.accent, padding: space.md - (2.5 - t.outlineWidth) },
  check: { justifyContent: 'center' },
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
