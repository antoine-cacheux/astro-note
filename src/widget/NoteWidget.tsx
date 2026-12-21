'use no memo';
/**
 * Widget « Note » de l'écran d'accueil Android.
 *
 * Il est dessiné par react-native-android-widget : uniquement ses primitives
 * (FlexWidget, TextWidget, ListWidget), pas de hooks ni de composants React Native.
 * - en-tête : titre de la note et bouton rond « ouvrir » (toucher → ouvre la note) ;
 * - corps : liste défilante ; toucher une case la coche / décoche.
 * Couleurs : celles du système Android (Material You) quand il en fournit, comme
 * les widgets Google voisins ; sinon celles du thème de l'app.
 */
import { FlexWidget, ListWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetRow } from '../domain/widgetContent';
import { NOTE_TEXT_ON_COLOR } from '../ui/theme';
import type { WidgetLook, WidgetState } from './widgetData';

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

function palette({ theme, system, dark }: WidgetLook, noteColor: string | null): Palette {
  const c = theme.colors;
  if (system) {
    // Rôles Material You des widgets : fond accent2 très clair (ou neutre foncé),
    // bouton et cases dans la couleur principale (accent1).
    const p = system;
    return dark
      ? {
          bg: hex(p.neutral1['800']),
          text: hex(p.neutral1['50']),
          muted: hex(p.neutral2['200']),
          accent: hex(p.accent1['200']),
          onAccent: hex(p.accent1['800']),
          border: hex(p.neutral2['600']),
        }
      : {
          bg: hex(p.accent2['50']),
          text: hex(p.neutral1['900']),
          muted: hex(p.neutral2['700']),
          accent: hex(p.accent1['600']),
          onAccent: hex(p.accent1['0']),
          border: hex(p.neutral2['300']),
        };
  }
  if (noteColor) {
    // Fond de note choisi : couleurs douces, texte foncé (comme dans l'app).
    return {
      bg: hex(noteColor),
      text: hex(NOTE_TEXT_ON_COLOR),
      muted: '#5F5F5F',
      accent: hex(theme.noteAccent),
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

/** Flèche « ouvrir » épaisse (trait arrondi), dessinée en SVG. */
function openArrow(color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M7 17 L17 7 M9 7 H17 V15" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function Message({ look, title, text }: { look: WidgetLook; title: string; text: string }) {
  const { theme } = look;
  const p = palette(look, null);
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
    return <Message look={state} title="Astro Note" text="Maintenez le widget appuyé pour choisir une note." />;
  }
  if (state.kind === 'missing') {
    return (
      <Message
        look={state}
        title="Note introuvable"
        text="Elle a été supprimée. Maintenez le widget appuyé pour en choisir une autre."
      />
    );
  }

  const { note } = state;
  const p = palette(state, note.bgColor);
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
          paddingLeft: 16,
          paddingRight: 10,
          paddingTop: 10,
          paddingBottom: 4,
        }}
      >
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={note.title || 'Sans titre'}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 18, fontWeight: 'bold', color: p.text }}
          />
        </FlexWidget>
        {/* Bouton rond plein, comme le « + » des widgets Google. */}
        <FlexWidget
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: p.accent,
            justifyContent: 'center',
            alignItems: 'center',
            marginLeft: 8,
          }}
        >
          <SvgWidget svg={openArrow(p.onAccent)} style={{ width: 22, height: 22 }} />
        </FlexWidget>
      </FlexWidget>
      <ListWidget style={{ height: 'match_parent', width: 'match_parent' }}>
        {rows.map((row, i) => (
          <Row key={i} row={row} noteId={note.id} p={p} />
        ))}
      </ListWidget>
    </FlexWidget>
  );
}
