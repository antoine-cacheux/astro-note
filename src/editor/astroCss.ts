/** Styles des ajouts « astro » à l'éditeur (injectés par l'app avec le pont). */
export const ASTRO_EDITOR_CSS = `
  /* Ligne de case en cours d'édition : place pour la poignée et la croix. */
  .ProseMirror ul[data-type="taskList"] > li { position: relative; }
  .ProseMirror li.astro-active-item { padding-right: 84px; }
  .astro-item-tools { position: absolute; right: -10px; top: -12px; display: flex; z-index: 2; }
  .astro-tool { width: 46px; height: 48px; display: inline-flex; align-items: center; justify-content: center;
    font-size: 18px; color: var(--muted); user-select: none; -webkit-user-select: none; cursor: pointer; }
  .astro-drag { touch-action: none; font-size: 20px; }
  li.astro-dragging { opacity: 0.85; background: var(--surface, rgba(127,127,127,0.12)); border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.18); z-index: 3; position: relative; }
  li.astro-drop-before { box-shadow: 0 -2px 0 0 var(--accent); }
  li.astro-drop-after { box-shadow: 0 2px 0 0 var(--accent); }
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
