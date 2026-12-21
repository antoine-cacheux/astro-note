import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useBridgeState, type EditorBridge } from '@10play/tentap-editor';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { astroState, type AstroInstance } from '../editor/AstroBridge';
import type { AstroCommand } from '../editor/astroProtocol';
import { space, TOUCH_TARGET } from '../ui/theme';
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

export type AstroEditor = EditorBridge & AstroInstance;
type IconName = keyof typeof MaterialIcons.glyphMap;

interface ButtonProps {
  icon?: IconName;
  label?: string;
  labelStyle?: object;
  active?: boolean;
  disabled?: boolean;
  wide?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

/** Bouton rond de 48 dp ; actif : fond vert foncé, icône claire. */
function ToolButton({ icon, label, labelStyle, active, disabled, wide, onPress, accessibilityLabel }: ButtonProps) {
  const t = useTheme();
  const styles = useStyles();
  const color = active ? t.colors.onAccent : t.colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [
        styles.button,
        wide && styles.wide,
        active && styles.active,
        pressed && !active && styles.pressed,
        disabled && { opacity: 0.3 },
      ]}
    >
      {icon ? (
        <MaterialIcons name={icon} size={22} color={color} />
      ) : (
        <Text style={[styles.label, labelStyle, { color }]}>{label}</Text>
      )}
    </Pressable>
  );
}

function Row({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.panelRow}>{children}</View>;
}

function Separator() {
  const styles = useStyles();
  return <View style={styles.separator} />;
}

/** Panneau « Aa » : titres, styles, retraits, listes, alignement et couleur. */
function FormatPanel({ editor }: { editor: AstroEditor }) {
  const t = useTheme();
  const styles = useStyles();
  const state = useBridgeState(editor);
  const s = astroState(state);
  const [colorsOpen, setColorsOpen] = useState(false);
  const run = (cmd: AstroCommand) => editor.astro(cmd);
  const heading = s.astroHeading ?? 0;
  const align = s.astroAlign ?? 'left';

  return (
    <View style={styles.panel}>
      <Row>
        {([1, 2, 3, 4] as const).map((level) => (
          <ToolButton
            key={level}
            label={`T${level}`}
            active={heading === level}
            onPress={() => run({ cmd: 'heading', level })}
            accessibilityLabel={`Titre ${level}`}
          />
        ))}
        <ToolButton
          label="Corps"
          wide
          labelStyle={styles.bodyLabel}
          active={heading === 0}
          onPress={() => run({ cmd: 'paragraph' })}
          accessibilityLabel="Texte normal"
        />
      </Row>
      <Row>
        <ToolButton icon="format-bold" active={s.astroBold} onPress={() => run({ cmd: 'bold' })} accessibilityLabel="Gras" />
        <ToolButton icon="format-italic" active={s.astroItalic} onPress={() => run({ cmd: 'italic' })} accessibilityLabel="Italique" />
        <ToolButton icon="format-underlined" active={s.astroUnderline} onPress={() => run({ cmd: 'underline' })} accessibilityLabel="Souligné" />
        <ToolButton icon="format-strikethrough" active={s.astroStrike} onPress={() => run({ cmd: 'strike' })} accessibilityLabel="Barré" />
        <Separator />
        <ToolButton icon="format-indent-decrease" disabled={!s.astroCanOutdent} onPress={() => run({ cmd: 'outdent' })} accessibilityLabel="Diminuer le retrait" />
        <ToolButton icon="format-indent-increase" disabled={!s.astroCanIndent} onPress={() => run({ cmd: 'indent' })} accessibilityLabel="Augmenter le retrait" />
      </Row>
      <Row>
        <ToolButton icon="format-list-numbered" active={s.astroOrderedList} onPress={() => run({ cmd: 'orderedList' })} accessibilityLabel="Liste numérotée" />
        <ToolButton icon="format-list-bulleted" active={s.astroBulletList} onPress={() => run({ cmd: 'bulletList' })} accessibilityLabel="Liste à puces" />
        <ToolButton icon="check-box" active={s.astroTaskList} onPress={() => run({ cmd: 'taskList' })} accessibilityLabel="Cases à cocher" />
        <Separator />
        <ToolButton icon="format-align-left" active={align === 'left'} onPress={() => run({ cmd: 'align', align: 'left' })} accessibilityLabel="Aligner à gauche" />
        <ToolButton icon="format-align-center" active={align === 'center'} onPress={() => run({ cmd: 'align', align: 'center' })} accessibilityLabel="Centrer" />
        <ToolButton icon="format-align-right" active={align === 'right'} onPress={() => run({ cmd: 'align', align: 'right' })} accessibilityLabel="Aligner à droite" />
      </Row>
      <Pressable
        onPress={() => setColorsOpen((o) => !o)}
        style={({ pressed }) => [styles.colorToggle, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ expanded: colorsOpen }}
        accessibilityLabel="Couleur du texte"
      >
        <View style={[styles.colorDot, { backgroundColor: state.activeColor ?? t.colors.text }]} />
        <Text style={styles.colorToggleLabel}>Couleur du texte</Text>
        <MaterialIcons name={colorsOpen ? 'expand-less' : 'expand-more'} size={22} color={t.colors.text} />
      </Pressable>
      {colorsOpen && (
        <>
          <Swatches
            colors={TEXT_COLORS}
            current={state.activeColor}
            onPick={(c) => (c ? editor.setColor(c) : editor.unsetColor())}
            resetIcon="format-color-reset"
          />
          <Text style={styles.subLabel}>Surlignage</Text>
          <Swatches
            colors={HIGHLIGHT_COLORS}
            current={state.activeHighlight}
            onPick={(c) => (c ? editor.setHighlight(c) : editor.unsetHighlight())}
            resetIcon="format-color-reset"
          />
        </>
      )}
    </View>
  );
}

function Swatches({
  colors,
  current,
  onPick,
  resetIcon,
}: {
  colors: { name: string; value: string | null }[];
  current: string | undefined | null;
  onPick: (value: string | null) => void;
  resetIcon: IconName;
}) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      style={styles.noGrow}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.swatches}
    >
      {colors.map((c) => {
        const selected = c.value ? current?.toLowerCase() === c.value.toLowerCase() : !current;
        return (
          <Pressable key={c.name} accessibilityLabel={c.name} accessibilityState={{ selected }} onPress={() => onPick(c.value)} style={styles.swatchTarget}>
            <View style={[styles.swatch, { backgroundColor: c.value ?? t.colors.surface }, selected && styles.swatchSelected]}>
              {!c.value && <MaterialIcons name={resetIcon} size={16} color={t.colors.textMuted} />}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

interface ToolbarProps {
  editor: AstroEditor;
  /** Le texte est en cours de saisie (clavier ouvert dans l'éditeur). */
  editing: boolean;
  busy: boolean;
  onInsertImage: (origin: 'library' | 'camera') => void;
}

/**
 * Barre d'outils de la note : un îlot flottant centré (au-dessus du clavier
 * pendant la saisie), et le panneau « Aa » qui s'ouvre au-dessus.
 */
export function NoteToolbar({ editor, editing, busy, onInsertImage }: ToolbarProps) {
  const t = useTheme();
  const styles = useStyles();
  const state = useBridgeState(editor);
  const s = astroState(state);
  const [panelOpen, setPanelOpen] = useState(false);
  const showPanel = panelOpen && editing;

  /** Hors saisie, une commande de mise en forme place d'abord le curseur en fin de note. */
  const withFocus = (action: () => void) => {
    if (!editing) editor.focus('end');
    action();
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {showPanel && <FormatPanel editor={editor} />}
      <View style={styles.island}>
        <ScrollView
          horizontal
          style={styles.noGrow}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.islandRow}
        >
          <ToolButton
            label="Aa"
            active={showPanel}
            onPress={() => {
              if (!editing) {
                editor.focus('end');
                setPanelOpen(true);
              } else setPanelOpen((o) => !o);
            }}
            accessibilityLabel="Mise en forme du texte"
          />
          <ToolButton
            icon="check-box"
            active={editing && s.astroTaskList}
            onPress={() => withFocus(() => editor.astro({ cmd: 'taskList' }))}
            accessibilityLabel="Liste de cases à cocher"
          />
          <ToolButton
            icon="table-chart"
            active={editing && s.astroInTable}
            onPress={() => withFocus(() => editor.astro({ cmd: 'insertTable' }))}
            accessibilityLabel="Insérer un tableau"
          />
          <ToolButton icon="add-photo-alternate" disabled={busy} onPress={() => onInsertImage('library')} accessibilityLabel="Insérer une image de la galerie" />
          <ToolButton icon="photo-camera" disabled={busy} onPress={() => onInsertImage('camera')} accessibilityLabel="Prendre une photo" />
          <ToolButton icon="undo" disabled={!state.canUndo} onPress={editor.undo} accessibilityLabel="Annuler" />
          <ToolButton icon="redo" disabled={!state.canRedo} onPress={editor.redo} accessibilityLabel="Rétablir" />
          {editing && (
            <ToolButton
              icon="keyboard-hide"
              onPress={() => {
                setPanelOpen(false);
                editor.blur();
              }}
              accessibilityLabel="Fermer le clavier"
            />
          )}
          {busy && <ActivityIndicator color={t.colors.accent} style={styles.busy} />}
        </ScrollView>
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  wrap: { alignItems: 'center', paddingHorizontal: space.md, gap: space.sm, flexGrow: 0, flexShrink: 0 },
  /** Une ScrollView horizontale s'étire par défaut en hauteur (flexGrow: 1) : on l'en empêche. */
  noGrow: { flexGrow: 0, flexShrink: 0 },
  island: {
    // Hauteur fixe : un bouton de 48 dp, une petite marge et le contour.
    height: TOUCH_TARGET + 4 + 2 * t.outlineWidth,
    justifyContent: 'center',
    maxWidth: '100%',
    borderRadius: t.radius.pill,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    backgroundColor: t.colors.surface,
    boxShadow: t.floatShadow,
    overflow: 'hidden',
  },
  islandRow: { alignItems: 'center', paddingHorizontal: space.xs, gap: 2 },
  panel: {
    alignSelf: 'stretch',
    borderRadius: t.radius.lg,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    backgroundColor: t.colors.accentSoft,
    boxShadow: t.floatShadow,
    padding: space.sm,
    gap: 2,
  },
  panelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: {
    minWidth: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  wide: { paddingHorizontal: space.md },
  active: { backgroundColor: t.colors.accent },
  pressed: { backgroundColor: t.colors.chipBg },
  label: { fontSize: 16, fontWeight: '700' },
  bodyLabel: { fontWeight: '500' },
  separator: { width: StyleSheet.hairlineWidth, height: 24, backgroundColor: t.colors.outline },
  colorToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: space.md,
    borderRadius: TOUCH_TARGET / 2,
  },
  colorDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: t.colors.outline },
  colorToggleLabel: { flex: 1, color: t.colors.text, fontSize: 15, fontWeight: '500' },
  subLabel: { color: t.colors.textMuted, fontSize: 13, paddingHorizontal: space.md },
  swatches: { alignItems: 'center', paddingHorizontal: space.xs },
  swatchTarget: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchSelected: { borderWidth: 3, borderColor: t.colors.accent },
  busy: { marginHorizontal: space.sm },
}));
