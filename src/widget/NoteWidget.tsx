'use no memo';
/**
 * Widget « Note » de l'écran d'accueil Android.
 *
 * Il est dessiné par react-native-android-widget : uniquement ses primitives
 * (FlexWidget, TextWidget, ListWidget), pas de hooks ni de composants React Native.
 * - en-tête : titre de la note (toucher → ouvre la note dans l'app) ;
 * - corps : liste défilante ; toucher une case la coche / décoche.
 */
import { FlexWidget, ListWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetRow } from '../domain/widgetContent';
import { NOTE_TEXT_ON_COLOR, type Theme } from '../ui/theme';
import type { WidgetState } from './widgetData';

type Hex = `#${string}`;
const hex = (c: string): Hex => (c.startsWith('#') ? (c as Hex) : '#000000');

export const ACTION_TOGGLE = 'TOGGLE_TASK';
export const APP_SCHEME = 'astronote';
const noteUri = (id: string) => `${APP_SCHEME}://note/${id}`;

interface Palette {
  bg: Hex;
  text: Hex;
  muted: Hex;
  accent: Hex;
  onAccent: Hex;
  border: Hex;
}

function palette(theme: Theme, noteColor: string | null): Palette {
  const c = theme.colors;
  if (noteColor) {
    // Fond de note choisi : couleurs douces, texte foncé (comme dans l'app).
    return {
      bg: hex(noteColor),
      text: hex(NOTE_TEXT_ON_COLOR),
      muted: '#5F5F5F',
      accent: theme.dark ? '#3F5136' : hex(c.accent),
      onAccent: '#FFFFFF',
      border: '#00000033' as Hex,
    };
  }
  return {
    bg: hex(c.surface),
    text: hex(c.text),
    muted: hex(c.textMuted),
    accent: hex(c.accent),
    onAccent: hex(c.onAccent),
    border: hex(c.border),
  };
}

function Message({ theme, title, text }: { theme: Theme; title: string; text: string }) {
  const p = palette(theme, null);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.bg,
        borderRadius: theme.radius.lg,
        padding: 16,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <TextWidget text={title} style={{ fontSize: 16, fontWeight: 'bold', color: p.text, textAlign: 'center' }} />
      <TextWidget
        text={text}
        maxLines={3}
        style={{ fontSize: 13, color: p.muted, textAlign: 'center', marginTop: 4 }}
      />
    </FlexWidget>
  );
}

function Checkbox({ checked, p }: { checked: boolean; p: Palette }) {
  return (
    <FlexWidget
      style={{
        width: 20,
        height: 20,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: checked ? p.accent : p.muted,
        backgroundColor: checked ? p.accent : '#00000000',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
      }}
    >
      {checked ? (
        <TextWidget text="✓" style={{ fontSize: 13, fontWeight: 'bold', color: p.onAccent }} />
      ) : (
        <TextWidget text=" " style={{ fontSize: 13 }} />
      )}
    </FlexWidget>
  );
}

function Row({ row, noteId, p }: { row: WidgetRow; noteId: string; p: Palette }) {
  const indent = 12 + row.depth * 18;
  const base = {
    width: 'match_parent' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingLeft: indent,
    paddingRight: 12,
    paddingVertical: 5,
  };

  if (row.kind === 'task') {
    return (
      <FlexWidget
        clickAction={ACTION_TOGGLE}
        clickActionData={{ noteId, index: row.taskIndex }}
        accessibilityLabel={`${row.checked ? 'Décocher' : 'Cocher'} : ${row.text || 'élément'}`}
        style={{ ...base, paddingVertical: 7 }}
      >
        <Checkbox checked={!!row.checked} p={p} />
        <TextWidget
          text={row.text || ' '}
          maxLines={3}
          style={{
            fontSize: 15,
            color: row.checked ? p.muted : p.text,
            // Barré : non disponible dans le widget, le texte grisé suffit.
          }}
        />
      </FlexWidget>
    );
  }

  const open = { clickAction: 'OPEN_URI', clickActionData: { uri: noteUri(noteId) } };
  if (row.kind === 'h1' || row.kind === 'h2' || row.kind === 'h3') {
    const size = row.kind === 'h1' ? 20 : row.kind === 'h2' ? 18 : 16;
    return (
      <FlexWidget {...open} style={{ ...base, paddingTop: 8 }}>
        <TextWidget text={row.text} maxLines={2} style={{ fontSize: size, fontWeight: 'bold', color: p.text }} />
      </FlexWidget>
    );
  }
  const marker =
    row.kind === 'bullet' ? '•' : row.kind === 'number' ? `${row.number}.` : row.kind === 'image' ? '🖼' : null;
  return (
    <FlexWidget {...open} style={base}>
      {row.kind === 'quote' ? (
        <FlexWidget style={{ width: 3, height: 18, backgroundColor: p.border, marginRight: 10 }} />
      ) : null}
      {marker ? (
        <TextWidget text={marker} style={{ fontSize: 15, color: p.muted, marginRight: 8 }} />
      ) : null}
      <TextWidget
        text={row.text || ' '}
        maxLines={4}
        style={{
          fontSize: 15,
          color: row.kind === 'quote' || row.kind === 'image' ? p.muted : p.text,
          fontStyle: row.kind === 'quote' ? 'italic' : 'normal',
        }}
      />
    </FlexWidget>
  );
}

export function NoteWidget({ state }: { state: WidgetState }) {
  const { theme } = state;
  if (state.kind === 'unconfigured') {
    return <Message theme={theme} title="Astro Note" text="Maintenez le widget appuyé pour choisir une note." />;
  }
  if (state.kind === 'missing') {
    return (
      <Message
        theme={theme}
        title="Note introuvable"
        text="Elle a été supprimée. Maintenez le widget appuyé pour en choisir une autre."
      />
    );
  }

  const { note } = state;
  const p = palette(theme, note.bgColor);
  const rows = note.rows.length ? note.rows : [{ kind: 'text', text: 'Note vide', depth: 0 } as WidgetRow];
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: p.bg,
        borderRadius: theme.radius.lg,
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: noteUri(note.id) }}
        accessibilityLabel={`Ouvrir la note ${note.title || 'sans titre'}`}
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <TextWidget
          text={note.title || 'Sans titre'}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 17, fontWeight: 'bold', color: p.text }}
        />
        <FlexWidget style={{ flex: 1 }} />
        <TextWidget text="↗" style={{ fontSize: 16, color: p.accent }} />
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', height: 1, backgroundColor: p.border }} />
      <ListWidget style={{ height: 'match_parent', width: 'match_parent' }}>
        {rows.map((row, i) => (
          <Row key={i} row={row} noteId={note.id} p={p} />
        ))}
      </ListWidget>
    </FlexWidget>
  );
}
