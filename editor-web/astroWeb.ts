/**
 * Pont « astro », côté éditeur (page web) : ajoute à TenTap les tableaux,
 * l'alignement, la recherche dans la note, et pour les listes de cases la croix
 * de suppression, la poignée de déplacement, le tri des éléments cochés et la
 * section « Terminés ». Les commandes viennent de l'app (src/editor/AstroBridge.ts).
 */
import { Extension, type Editor } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import BridgeExtension from '@10play/tentap-editor/src/bridges/base';
import { sendMessage } from '@10play/tentap-editor/src/web/runtime';
import {
  ASTRO_BRIDGE,
  ASTRO_COMMAND,
  ASTRO_EVENT,
  type AstroCommand,
  type AstroEvent,
  type AstroState,
  type TextAlign as Align,
} from '../src/editor/astroProtocol';
import { findMatches, findPhoneNumbers, sortedTaskOrder } from '../src/editor/astroText';

function emit(event: AstroEvent) {
  sendMessage({ type: ASTRO_EVENT, payload: event });
}

// --- Recherche dans la note --------------------------------------------------

interface SearchState {
  query: string;
  current: number;
  matches: { from: number; to: number }[];
  decorations: DecorationSet;
}

const searchKey = new PluginKey<SearchState>('astroSearch');

/** Occurrences dans tout le document : la recherche se fait bloc de texte par bloc de texte. */
function searchDoc(doc: PMNode, query: string): { from: number; to: number }[] {
  if (!query.trim()) return [];
  const found: { from: number; to: number }[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // Texte du bloc, avec la position de chaque caractère dans le document.
    let text = '';
    const positions: number[] = [];
    node.forEach((child, offset) => {
      if (child.isText && child.text) {
        for (let i = 0; i < child.text.length; i++) positions.push(pos + 1 + offset + i);
        text += child.text;
      } else {
        // Image, saut de ligne… : sépare les mots.
        positions.push(pos + 1 + offset);
        text += '\u0000';
      }
    });
    for (const m of findMatches(text, query)) {
      found.push({ from: positions[m.from], to: positions[m.to - 1] + 1 });
    }
    return false;
  });
  return found;
}

function searchDecorations(doc: PMNode, matches: SearchState['matches'], current: number) {
  return DecorationSet.create(
    doc,
    matches.map((m, i) =>
      Decoration.inline(m.from, m.to, { class: i === current ? 'astro-match astro-match-current' : 'astro-match' }),
    ),
  );
}

function searchState(doc: PMNode, query: string, current: number): SearchState {
  const matches = searchDoc(doc, query);
  const index = matches.length ? Math.min(Math.max(current, 0), matches.length - 1) : -1;
  return { query, current: index, matches, decorations: searchDecorations(doc, matches, index) };
}

function scrollToCurrentMatch() {
  requestAnimationFrame(() => {
    document.querySelector('.astro-match-current')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}

const searchPlugin = new Plugin<SearchState>({
  key: searchKey,
  state: {
    init: () => ({ query: '', current: -1, matches: [], decorations: DecorationSet.empty }),
    apply(tr, prev, _old, state) {
      const meta = tr.getMeta(searchKey) as { query?: string; step?: number } | undefined;
      if (meta?.query !== undefined) return searchState(state.doc, meta.query, 0);
      if (meta?.step && prev.matches.length) {
        const n = prev.matches.length;
        const current = (prev.current + meta.step + n) % n;
        return { ...prev, current, decorations: searchDecorations(state.doc, prev.matches, current) };
      }
      if (tr.docChanged && prev.query) return searchState(state.doc, prev.query, prev.current);
      return prev;
    },
  },
  props: {
    decorations: (state) => searchKey.getState(state)?.decorations,
  },
});

// --- Listes de cases ---------------------------------------------------------

const tasksKey = new PluginKey<{ collapsed: ReadonlySet<number> }>('astroTasks');

/** La liste de cases et l'élément qui contiennent la sélection. */
function activeTaskItem(state: EditorState): { pos: number; node: PMNode; listPos: number; list: PMNode } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 1; d--) {
    if ($from.node(d).type.name === 'taskItem') {
      return { pos: $from.before(d), node: $from.node(d), listPos: $from.before(d - 1), list: $from.node(d - 1) };
    }
  }
  return null;
}

/** Les listes de cases du document, dans l'ordre (leur rang sert de clé à « Terminés » replié). */
function taskLists(doc: PMNode): { pos: number; node: PMNode }[] {
  const lists: { pos: number; node: PMNode }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'taskList') lists.push({ pos, node });
    return true;
  });
  return lists;
}

function checkedStates(doc: PMNode): string {
  const parts: string[] = [];
  doc.descendants((node) => {
    if (node.type.name === 'taskItem') parts.push(node.attrs.checked ? '1' : '0');
    return true;
  });
  return parts.join('');
}

/** Supprime l'élément de liste en `itemPos` (la liste entière s'il était le seul). */
function deleteTaskItem(view: EditorView, itemPos: number) {
  const { state } = view;
  const $pos = state.doc.resolve(itemPos);
  const list = $pos.parent;
  const item = state.doc.nodeAt(itemPos);
  if (!item) return;
  let tr = state.tr;
  if (list.childCount === 1) {
    const listPos = $pos.before();
    tr = tr.replaceWith(listPos, listPos + list.nodeSize, state.schema.nodes.paragraph.create());
  } else {
    tr = tr.delete(itemPos, itemPos + item.nodeSize);
  }
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

/** Déplace l'élément `fromPos` avant ou après l'élément `toPos` (même liste). */
function moveTaskItem(view: EditorView, fromPos: number, toPos: number, after: boolean) {
  const { state } = view;
  const item = state.doc.nodeAt(fromPos);
  const target = state.doc.nodeAt(toPos);
  if (!item || !target || fromPos === toPos) return;
  let insertAt = after ? toPos + target.nodeSize : toPos;
  let tr = state.tr.delete(fromPos, fromPos + item.nodeSize);
  insertAt = tr.mapping.map(insertAt);
  tr = tr.insert(insertAt, item);
  view.dispatch(tr);
}

function itemPosFromDom(view: EditorView, li: Element): number | null {
  try {
    const $pos = view.state.doc.resolve(view.posAtDOM(li, 0));
    for (let d = $pos.depth; d > 0; d--) {
      if ($pos.node(d).type.name === 'taskItem') return $pos.before(d);
    }
  } catch {
    // élément hors du document
  }
  return null;
}

function toolButton(label: string, className: string, title: string): HTMLElement {
  const b = document.createElement('span');
  b.className = `astro-tool ${className}`;
  b.textContent = label;
  b.setAttribute('role', 'button');
  b.setAttribute('aria-label', title);
  b.contentEditable = 'false';
  return b;
}

/** Croix et poignée à droite de la ligne en cours d'édition. */
function itemTools(view: EditorView, getPos: () => number | undefined): HTMLElement {
  const box = document.createElement('span');
  box.className = 'astro-item-tools';
  box.contentEditable = 'false';
  const handle = toolButton('⠿', 'astro-drag', 'Déplacer');
  const remove = toolButton('✕', 'astro-delete', 'Supprimer cet élément');
  box.append(handle, remove);

  remove.addEventListener('pointerdown', (e) => e.preventDefault());
  remove.addEventListener('mousedown', (e) => e.preventDefault());
  remove.addEventListener('click', (e) => {
    e.preventDefault();
    const widgetPos = getPos();
    if (widgetPos === undefined) return;
    const item = itemPosFromDom(view, box.closest('li')!);
    if (item !== null) deleteTaskItem(view, item);
  });

  // Glisser : la ligne suit le doigt, une barre montre où elle sera déposée.
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const li = box.closest('li');
    const list = li?.parentElement;
    if (!li || !list) return;
    handle.setPointerCapture(e.pointerId);
    li.classList.add('astro-dragging');
    let target: { li: Element; after: boolean } | null = null;
    const startY = e.clientY;
    const move = (ev: PointerEvent) => {
      li.style.transform = `translateY(${ev.clientY - startY}px)`;
      document.querySelectorAll('.astro-drop-before,.astro-drop-after').forEach((n) =>
        n.classList.remove('astro-drop-before', 'astro-drop-after'),
      );
      target = null;
      for (const other of Array.from(list.children)) {
        if (other === li || other.tagName !== 'LI') continue;
        const r = other.getBoundingClientRect();
        if (ev.clientY >= r.top && ev.clientY <= r.bottom) {
          const after = ev.clientY > r.top + r.height / 2;
          other.classList.add(after ? 'astro-drop-after' : 'astro-drop-before');
          target = { li: other, after };
        }
      }
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      li.classList.remove('astro-dragging');
      li.style.transform = '';
      document.querySelectorAll('.astro-drop-before,.astro-drop-after').forEach((n) =>
        n.classList.remove('astro-drop-before', 'astro-drop-after'),
      );
      const t = target as { li: Element; after: boolean } | null;
      if (!t) return;
      const from = itemPosFromDom(view, li);
      const to = itemPosFromDom(view, t.li);
      if (from !== null && to !== null) moveTaskItem(view, from, to, t.after);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
  return box;
}

/** En-tête « Terminés » avant le premier élément coché d'une liste. */
function doneHeader(view: EditorView, listIndex: number, done: number, total: number, collapsed: boolean): HTMLElement {
  const h = document.createElement('span');
  h.className = 'astro-done-header';
  h.contentEditable = 'false';
  h.setAttribute('role', 'button');
  h.textContent = `${collapsed ? '▸' : '▾'} Terminés · ${done}/${total}`;
  h.addEventListener('mousedown', (e) => e.preventDefault());
  h.addEventListener('click', (e) => {
    e.preventDefault();
    const prev = tasksKey.getState(view.state)?.collapsed ?? new Set<number>();
    const next = new Set(prev);
    if (next.has(listIndex)) next.delete(listIndex);
    else next.add(listIndex);
    view.dispatch(view.state.tr.setMeta(tasksKey, { collapsed: next }));
  });
  return h;
}

const tasksPlugin = new Plugin<{ collapsed: ReadonlySet<number> }>({
  key: tasksKey,
  state: {
    init: () => ({ collapsed: new Set<number>() }),
    apply: (tr, prev) => (tr.getMeta(tasksKey) as { collapsed: ReadonlySet<number> } | undefined) ?? prev,
  },
  /** Une case vient d'être cochée ou décochée : les éléments cochés descendent en bas de leur liste. */
  appendTransaction(trs, oldState, newState) {
    if (!trs.some((tr) => tr.docChanged)) return null;
    const before = checkedStates(oldState.doc);
    const after = checkedStates(newState.doc);
    if (before.length !== after.length || before === after) return null;
    let tr: Transaction | null = null;
    // De la fin vers le début : les positions des listes précédentes ne bougent pas.
    for (const { pos } of taskLists(newState.doc).reverse()) {
      // Relu dans le document en cours : une liste imbriquée a pu être triée juste avant.
      const node = (tr ?? newState.tr).doc.nodeAt(pos);
      if (!node) continue;
      const checked: boolean[] = [];
      node.forEach((item) => checked.push(!!item.attrs.checked));
      const order = sortedTaskOrder(checked);
      if (!order) continue;
      const items: PMNode[] = [];
      node.forEach((item) => items.push(item));
      tr = tr ?? newState.tr;
      tr.replaceWith(pos + 1, pos + node.nodeSize - 1, Fragment.from(order.map((i) => items[i])));
    }
    return tr;
  },
  props: {
    decorations(state) {
      const decos: Decoration[] = [];
      const collapsed = tasksKey.getState(state)?.collapsed ?? new Set<number>();
      taskLists(state.doc).forEach(({ pos, node }, listIndex) => {
        let done = 0;
        let firstDone = -1;
        node.forEach((item, offset) => {
          if (item.attrs.checked) {
            done++;
            if (firstDone < 0) firstDone = pos + 1 + offset;
          }
        });
        if (done === 0) return;
        const isCollapsed = collapsed.has(listIndex);
        decos.push(
          Decoration.widget(firstDone, (view) => doneHeader(view, listIndex, done, node.childCount, isCollapsed), {
            side: -1,
            key: `done-${listIndex}-${done}-${node.childCount}-${isCollapsed}`,
            ignoreSelection: true,
          }),
        );
        if (isCollapsed) {
          node.forEach((item, offset) => {
            if (item.attrs.checked) {
              const p = pos + 1 + offset;
              decos.push(Decoration.node(p, p + item.nodeSize, { class: 'astro-hidden' }));
            }
          });
        }
      });
      // Ligne en cours d'édition : croix et poignée.
      const active = activeTaskItem(state);
      if (active) {
        decos.push(Decoration.node(active.pos, active.pos + active.node.nodeSize, { class: 'astro-active-item' }));
        decos.push(
          Decoration.widget(active.pos + 1, (view, getPos) => itemTools(view, getPos), {
            side: -1,
            key: 'item-tools',
            ignoreSelection: true,
          }),
        );
      }
      return DecorationSet.create(state.doc, decos);
    },
  },
});

// --- Tableaux : bouton « ⋮ » de la cellule en cours -------------------------

const tableMenuPlugin = new Plugin({
  key: new PluginKey('astroTableMenu'),
  props: {
    decorations(state) {
      const { $from } = state.selection;
      for (let d = $from.depth; d > 0; d--) {
        const name = $from.node(d).type.name;
        if (name === 'tableCell' || name === 'tableHeader') {
          const cellPos = $from.before(d);
          const cell = $from.node(d);
          return DecorationSet.create(state.doc, [
            Decoration.node(cellPos, cellPos + cell.nodeSize, { class: 'astro-active-cell' }),
            Decoration.widget(
              cellPos + 1,
              () => {
                const b = toolButton('⋮', 'astro-cell-menu', 'Options du tableau');
                b.addEventListener('mousedown', (e) => e.preventDefault());
                b.addEventListener('click', (e) => {
                  e.preventDefault();
                  emit({ event: 'tableMenu' });
                });
                return b;
              },
              { side: -1, key: 'cell-menu', ignoreSelection: true },
            ),
          ]);
        }
      }
      return null;
    },
  },
});

// --- Liens et numéros de téléphone ------------------------------------------

const phoneKey = new PluginKey<DecorationSet>('astroPhones');

function phoneDecorations(doc: PMNode): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return true;
    if (node.marks.some((m) => m.type.name === 'link')) return false;
    for (const p of findPhoneNumbers(node.text)) {
      decos.push(Decoration.inline(pos + p.from, pos + p.to, { class: 'astro-tel', 'data-tel': p.tel }));
    }
    return false;
  });
  return DecorationSet.create(doc, decos);
}

/** Vrai si l'éditeur était en saisie au moment où le doigt s'est posé. */
let focusedAtPointerDown = false;

const linksPlugin = new Plugin<DecorationSet>({
  key: phoneKey,
  state: {
    init: (_config, state) => phoneDecorations(state.doc),
    apply: (tr, prev) => (tr.docChanged ? phoneDecorations(tr.doc) : prev),
  },
  props: {
    decorations: (state) => phoneKey.getState(state),
    handleDOMEvents: {
      pointerdown(view) {
        focusedAtPointerDown = view.hasFocus();
        return false;
      },
    },
    /**
     * Un lien touché hors saisie s'ouvre (navigateur, téléphone, e-mail) ; pendant
     * la saisie, toucher un lien place simplement le curseur.
     */
    handleClick(view, _pos, event) {
      if (focusedAtPointerDown) return false;
      const el = event.target as HTMLElement | null;
      const link = el?.closest('a[href]') as HTMLAnchorElement | null;
      const tel = el?.closest('.astro-tel') as HTMLElement | null;
      const url = link ? link.getAttribute('href') : tel ? `tel:${tel.dataset.tel}` : null;
      if (!url) return false;
      event.preventDefault();
      (view.dom as HTMLElement).blur();
      emit({ event: 'openLink', url });
      return true;
    },
  },
});

const AstroExtension = Extension.create({
  name: 'astroPlugins',
  addProseMirrorPlugins: () => [searchPlugin, tasksPlugin, tableMenuPlugin, linksPlugin],
});

// --- Commandes et état -------------------------------------------------------

function listItemType(editor: Editor): 'taskItem' | 'listItem' | null {
  if (editor.isActive('taskItem')) return 'taskItem';
  if (editor.isActive('listItem')) return 'listItem';
  return null;
}

function run(editor: Editor, command: AstroCommand) {
  const chain = editor.chain().focus();
  switch (command.cmd) {
    case 'paragraph':
      chain.setParagraph().run();
      break;
    case 'heading':
      chain.toggleHeading({ level: command.level }).run();
      break;
    case 'bold':
      chain.toggleBold().run();
      break;
    case 'italic':
      chain.toggleItalic().run();
      break;
    case 'underline':
      chain.toggleUnderline().run();
      break;
    case 'strike':
      chain.toggleStrike().run();
      break;
    case 'bulletList':
      chain.toggleBulletList().run();
      break;
    case 'orderedList':
      chain.toggleOrderedList().run();
      break;
    case 'taskList':
      chain.toggleTaskList().run();
      break;
    case 'indent': {
      const type = listItemType(editor);
      if (type) chain.sinkListItem(type).run();
      break;
    }
    case 'outdent': {
      const type = listItemType(editor);
      if (type) chain.liftListItem(type).run();
      break;
    }
    case 'align':
      chain.setTextAlign(command.align).run();
      break;
    case 'color':
      if (command.color) chain.setColor(command.color).run();
      else chain.unsetColor().run();
      break;
    case 'insertTable':
      chain.insertTable({ rows: 2, cols: 3, withHeaderRow: false }).run();
      break;
    case 'table':
      chain[command.action]().run();
      break;
    case 'search': {
      const { state, view } = editor;
      view.dispatch(state.tr.setMeta(searchKey, { query: command.query }));
      scrollToCurrentMatch();
      break;
    }
    case 'searchStep': {
      const { state, view } = editor;
      view.dispatch(state.tr.setMeta(searchKey, { step: command.delta }));
      scrollToCurrentMatch();
      break;
    }
  }
}

function currentAlign(editor: Editor): Align {
  for (const align of ['center', 'right'] as const) {
    if (editor.isActive({ textAlign: align })) return align;
  }
  return 'left';
}

function headingLevel(editor: Editor): number {
  for (const level of [1, 2, 3, 4] as const) {
    if (editor.isActive('heading', { level })) return level;
  }
  return 0;
}

export const AstroWebBridge = new BridgeExtension<AstroState, object, { type: string; payload?: AstroCommand }>({
  forceName: ASTRO_BRIDGE,
  tiptapExtensionDeps: [
    Table.configure({ resizable: false, renderWrapper: true }),
    TableRow,
    TableHeader,
    TableCell,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    AstroExtension,
  ],
  onBridgeMessage: (editor, message) => {
    if (message.type !== ASTRO_COMMAND || !message.payload) return false;
    run(editor, message.payload);
    return true;
  },
  extendEditorState: (editor) => {
    const search = searchKey.getState(editor.state);
    const type = listItemType(editor);
    return {
      astroBold: editor.isActive('bold'),
      astroItalic: editor.isActive('italic'),
      astroUnderline: editor.isActive('underline'),
      astroStrike: editor.isActive('strike'),
      astroHeading: headingLevel(editor),
      astroAlign: currentAlign(editor),
      astroBulletList: editor.isActive('bulletList'),
      astroOrderedList: editor.isActive('orderedList'),
      astroTaskList: editor.isActive('taskList'),
      astroCanIndent: !!type && editor.can().sinkListItem(type),
      astroCanOutdent: !!type && editor.can().liftListItem(type),
      astroInTable: editor.isActive('table'),
      astroColor: (editor.getAttributes('textStyle').color as string | undefined) ?? null,
      astroSearchCount: search?.matches.length ?? 0,
      astroSearchIndex: search && search.current >= 0 ? search.current + 1 : 0,
    };
  },
});
