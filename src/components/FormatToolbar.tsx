import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useBridgeState, type EditorBridge } from '@10play/tentap-editor';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Couleurs du texte (la première, « Défaut », retire la couleur). */
export const TEXT_COLORS = [
  { name: 'Défaut', value: null },
  { name: 'Rouge', value: '#D93025' },
  { name: 'Orange', value: '#E8710A' },
  { name: 'Vert', value: '#188038' },
  { name: 'Bleu', value: '#1A73E8' },
  { name: 'Violet', value: '#9334E6' },
  { name: 'Gris', value: '#80868B' },
];

export const HIGHLIGHT_COLORS = [
  { name: 'Aucun', value: null },
  { name: 'Jaune', value: '#FFF59D' },
  { name: 'Vert', value: '#C8E6C9' },
  { name: 'Bleu', value: '#BBDEFB' },
  { name: 'Rose', value: '#F8BBD0' },
  { name: 'Orange', value: '#FFE0B2' },
];

type Panel = 'main' | 'color' | 'highlight';

interface ButtonProps {
  icon?: keyof typeof MaterialIcons.glyphMap;
  label?: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

function ToolButton({ icon, label, active, disabled, onPress, accessibilityLabel }: ButtonProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [
        styles.button,
        active && styles.active,
        pressed && { opacity: 0.6 },
        disabled && { opacity: 0.3 },
      ]}
    >
      {icon ? (
        <MaterialIcons name={icon} size={22} color={active ? t.colors.accent : t.colors.text} />
      ) : (
        <Text style={[styles.label, active && { color: t.colors.accent }]}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Barre de mise en forme affichée au-dessus du clavier pendant l'édition du texte. */
export function FormatToolbar({ editor, onInsertImage }: { editor: EditorBridge; onInsertImage?: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const state = useBridgeState(editor);
  const [panel, setPanel] = useState<Panel>('main');

  if (panel !== 'main') {
    const palette = panel === 'color' ? TEXT_COLORS : HIGHLIGHT_COLORS;
    const current = panel === 'color' ? state.activeColor : state.activeHighlight;
    return (
      <View style={styles.bar}>
        <ToolButton icon="arrow-back" onPress={() => setPanel('main')} accessibilityLabel="Retour" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.row}>
          {palette.map((c) => {
            const selected = c.value ? current?.toLowerCase() === c.value.toLowerCase() : !current;
            return (
              <Pressable
                key={c.name}
                accessibilityLabel={c.name}
                onPress={() => {
                  if (panel === 'color') {
                    if (c.value) editor.setColor(c.value);
                    else editor.unsetColor();
                  } else if (c.value) editor.setHighlight(c.value);
                  else editor.unsetHighlight();
                  setPanel('main');
                }}
                style={[
                  styles.swatch,
                  { backgroundColor: c.value ?? t.colors.surface },
                  selected && styles.swatchSelected,
                ]}
              >
                {!c.value && <MaterialIcons name="format-color-reset" size={18} color={t.colors.textMuted} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.row}>
        {onInsertImage && (
          <>
            <ToolButton icon="add-photo-alternate" onPress={onInsertImage} accessibilityLabel="Insérer une image ici" />
            <View style={styles.separator} />
          </>
        )}
        <ToolButton icon="undo" disabled={!state.canUndo} onPress={editor.undo} accessibilityLabel="Annuler" />
        <ToolButton icon="redo" disabled={!state.canRedo} onPress={editor.redo} accessibilityLabel="Rétablir" />
        <View style={styles.separator} />
        {([1, 2, 3] as const).map((level) => (
          <ToolButton
            key={level}
            label={`T${level}`}
            active={state.headingLevel === level}
            onPress={() => editor.toggleHeading(level)}
            accessibilityLabel={`Titre ${level}`}
          />
        ))}
        <View style={styles.separator} />
        <ToolButton icon="format-bold" active={state.isBoldActive} onPress={editor.toggleBold} accessibilityLabel="Gras" />
        <ToolButton icon="format-italic" active={state.isItalicActive} onPress={editor.toggleItalic} accessibilityLabel="Italique" />
        <ToolButton icon="format-underlined" active={state.isUnderlineActive} onPress={editor.toggleUnderline} accessibilityLabel="Souligné" />
        <ToolButton icon="format-strikethrough" active={state.isStrikeActive} onPress={editor.toggleStrike} accessibilityLabel="Barré" />
        <ToolButton icon="format-color-text" active={!!state.activeColor} onPress={() => setPanel('color')} accessibilityLabel="Couleur du texte" />
        <ToolButton icon="border-color" active={!!state.activeHighlight} onPress={() => setPanel('highlight')} accessibilityLabel="Surligner" />
        <View style={styles.separator} />
        <ToolButton icon="check-box" active={state.isTaskListActive} onPress={editor.toggleTaskList} accessibilityLabel="Cases à cocher" />
        <ToolButton icon="format-list-bulleted" active={state.isBulletListActive} onPress={editor.toggleBulletList} accessibilityLabel="Liste à puces" />
        <ToolButton icon="format-list-numbered" active={state.isOrderedListActive} onPress={editor.toggleOrderedList} accessibilityLabel="Liste numérotée" />
        <ToolButton icon="format-quote" active={state.isBlockquoteActive} onPress={editor.toggleBlockquote} accessibilityLabel="Citation" />
      </ScrollView>
      <ToolButton icon="keyboard-hide" onPress={editor.blur} accessibilityLabel="Fermer le clavier" />
    </View>
  );
}

const useStyles = createStyles((t) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.border,
    paddingVertical: space.xs,
  },
  row: { alignItems: 'center', paddingHorizontal: space.xs, gap: 2 },
  button: {
    minWidth: 40,
    height: 40,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  active: { backgroundColor: t.colors.accentSoft },
  label: { fontSize: 15, fontWeight: '700', color: t.colors.text },
  separator: { width: StyleSheet.hairlineWidth, height: 24, backgroundColor: t.colors.border, marginHorizontal: space.xs },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginHorizontal: space.xs,
    borderWidth: 1,
    borderColor: t.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: { borderWidth: 3, borderColor: t.colors.accent },
}));
