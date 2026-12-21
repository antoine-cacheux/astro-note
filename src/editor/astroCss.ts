/** Styles des ajouts « astro » à l'éditeur (injectés par l'app avec le pont). */
export const ASTRO_EDITOR_CSS = `
  /* Listes de cases : une marge à gauche pour la poignée « ⠿ » de chaque élément,
     la croix à droite de la ligne en cours d'édition. */
  .ProseMirror ul[data-type="taskList"] { padding-left: 24px; }
  .ProseMirror ul[data-type="taskList"] ul[data-type="taskList"] { padding-left: 24px; }
  .ProseMirror ul[data-type="taskList"] > li { position: relative; padding: 5px 0; }
  .ProseMirror li.astro-active-item { padding-right: 44px; }
  .astro-item-tools { position: absolute; right: -10px; top: -7px; display: flex; z-index: 2; }
  .astro-tool { width: 48px; height: 48px; display: inline-flex; align-items: center; justify-content: center;
    font-size: 18px; color: var(--muted); user-select: none; -webkit-user-select: none; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  .astro-drag { position: absolute; left: -38px; top: 0; width: 38px; height: 34px; touch-action: none;
    font-size: 18px; opacity: 0.7; cursor: grab; z-index: 2; }
  .astro-drag-ghost { box-sizing: border-box; position: fixed; z-index: 10; pointer-events: none; padding: 6px 12px 6px 32px;
    background: var(--surface, #fff); color: var(--text); border-radius: 12px; opacity: 0.95;
    box-shadow: 0 4px 14px rgba(0,0,0,0.22); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .astro-drop-line { position: fixed; z-index: 9; height: 3px; border-radius: 2px; background: var(--accent);
    pointer-events: none; }
  .astro-done-header { display: block; margin: 10px 0 4px; font-size: 14px; font-weight: 600; color: var(--muted);
    user-select: none; -webkit-user-select: none; cursor: pointer; min-height: 32px; line-height: 32px; }
  .astro-hidden { display: none !important; }

  /* Recherche */
  .astro-match { background: rgba(255, 214, 0, 0.45); border-radius: 3px; }
  .astro-match-current { background: rgba(255, 152, 0, 0.85); }

  /* Liens et numéros */
  .ProseMirror a, .astro-tel { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }

  /* Tableaux : seul le tableau défile horizontalement. */
  .ProseMirror .tableWrapper { overflow-x: auto; margin: 10px 0; max-width: 100%; -webkit-overflow-scrolling: touch; }
  .ProseMirror table { border-collapse: collapse; table-layout: fixed; min-width: 100%; }
  .ProseMirror td, .ProseMirror th { border: 1px solid var(--line); min-width: 110px; padding: 8px 10px;
    vertical-align: top; position: relative; }
  .ProseMirror th { font-weight: 600; background: rgba(127,127,127,0.08); }
  .ProseMirror td p, .ProseMirror th p { margin: 0; }
  .ProseMirror .selectedCell { background: rgba(127,127,127,0.12); }
  .ProseMirror td.astro-active-cell, .ProseMirror th.astro-active-cell { padding-right: 34px; }
  .astro-cell-menu { position: absolute; right: 0; top: 0; width: 34px; height: 40px; font-size: 20px; }
`;
