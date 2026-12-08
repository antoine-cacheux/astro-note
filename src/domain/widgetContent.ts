/**
 * Contenu d'une note tel qu'affiché dans le widget de l'écran d'accueil :
 * le HTML de l'éditeur est découpé en lignes simples (titres, paragraphes,
 * puces, cases à cocher, images), et une case peut être cochée/décochée
 * directement dans le HTML.
 */
import { decodeEntities } from './richText';

export type WidgetRowKind = 'h1' | 'h2' | 'h3' | 'text' | 'quote' | 'bullet' | 'number' | 'task' | 'image';

export interface WidgetRow {
  kind: WidgetRowKind;
  text: string;
  /** Profondeur d'imbrication des listes (0 = premier niveau). */
  depth: number;
  /** Numéro affiché pour une liste numérotée. */
  number?: number;
  /** Case à cocher : état et rang (0, 1, 2…) dans l'ordre du document. */
  checked?: boolean;
  taskIndex?: number;
}

type ListKind = 'bullet' | 'number' | 'task';

const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
const TASK_ITEM = /<li\b[^>]*\bdata-type="taskItem"[^>]*>/gi;

function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`, 'i').exec(attrs);
  return m ? m[1] : null;
}

function clean(text: string): string {
  return decodeEntities(text).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
}

export function noteToWidgetRows(html: string): WidgetRow[] {
  const rows: WidgetRow[] = [];
  const lists: { kind: ListKind; counter: number }[] = [];
  let quoteDepth = 0;
  let taskIndex = 0;
  // Ligne en cours de lecture.
  let current: WidgetRow | null = null;
  // Élément de liste ouvert dont la première ligne n'a pas encore été écrite.
  let pendingItem: WidgetRow | null = null;

  const flush = () => {
    if (!current) return;
    current.text = clean(current.text);
    if (current.text || current.kind === 'task' || current.kind === 'bullet' || current.kind === 'number') {
      rows.push(current);
    }
    current = null;
  };
  const startLine = (kind: WidgetRowKind) => {
    flush();
    if (pendingItem) {
      current = pendingItem;
      pendingItem = null;
    } else {
      current = { kind, text: '', depth: Math.max(0, lists.length - 1) };
      if (kind === 'text' && quoteDepth > 0) current.kind = 'quote';
    }
  };

  let last = 0;
  for (const m of html.matchAll(TAG)) {
    const text = html.slice(last, m.index);
    const open = current as WidgetRow | null; // modifiée dans les fonctions ci-dessus
    if (text && open) open.text += text;
    last = m.index! + m[0].length;

    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrs = m[3];

    switch (tag) {
      case 'ul':
      case 'ol':
        flush();
        if (closing) lists.pop();
        else {
          const kind: ListKind =
            attr(attrs, 'data-type') === 'taskList' ? 'task' : tag === 'ol' ? 'number' : 'bullet';
          const start = Number(attr(attrs, 'start') ?? '1');
          lists.push({ kind, counter: Number.isFinite(start) ? start - 1 : 0 });
        }
        break;
      case 'li':
        if (closing) {
          flush();
          pendingItem = null;
        } else {
          flush();
          const list = lists[lists.length - 1];
          const isTask = attr(attrs, 'data-type') === 'taskItem' || list?.kind === 'task';
          const kind: ListKind = isTask ? 'task' : (list?.kind ?? 'bullet');
          const row: WidgetRow = { kind, text: '', depth: Math.max(0, lists.length - 1) };
          if (kind === 'number' && list) row.number = ++list.counter;
          if (kind === 'task') {
            const checked = attr(attrs, 'data-checked');
            row.checked = checked === 'true' || checked === '';
            row.taskIndex = taskIndex++;
          }
          pendingItem = row;
        }
        break;
      case 'p':
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        if (closing) flush();
        else startLine(tag === 'p' ? 'text' : tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3');
        break;
      case 'blockquote':
        flush();
        quoteDepth += closing ? -1 : 1;
        break;
      case 'br':
        if (current) (current as WidgetRow).text += ' ';
        break;
      case 'img':
        flush();
        rows.push({ kind: 'image', text: 'Image', depth: Math.max(0, lists.length - 1) });
        break;
      case 'label':
        // La case native de l'éditeur (<label><input><span>) n'a pas de texte utile.
        break;
      default:
        break;
    }
  }
  const open = current as WidgetRow | null;
  if (open) open.text += html.slice(last);
  flush();
  if (pendingItem) rows.push(pendingItem);
  return rows;
}

/**
 * Coche ou décoche la case n° `index` (ordre du document) et renvoie le HTML
 * modifié, ou null si la case n'existe pas.
 */
export function toggleTaskInHtml(html: string, index: number): string | null {
  let n = 0;
  let found = false;
  const result = html.replace(TASK_ITEM, (tag) => {
    if (n++ !== index) return tag;
    found = true;
    const checked = /\bdata-checked="(true|)"/i.test(tag);
    return /\bdata-checked="[^"]*"/i.test(tag)
      ? tag.replace(/\bdata-checked="[^"]*"/i, `data-checked="${checked ? 'false' : 'true'}"`)
      : tag.replace(/^<li\b/i, '<li data-checked="true"');
  });
  return found ? result : null;
}
