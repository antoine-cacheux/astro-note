/**
 * Page web de l'éditeur d'Astro Note : l'éditeur de TenTap, avec en plus le pont
 * « astro » (tableaux, alignement, recherche, listes de cases). Compilée en un
 * seul fichier HTML par `npm run editor:build` (→ src/editor/editorHtml.js).
 */
import { createRoot } from 'react-dom/client';
import { EditorContent } from '@tiptap/react';
import { TenTapStartKit } from '@10play/tentap-editor/src/bridges/StarterKit';
import { useTenTap } from '@10play/tentap-editor/src/web/useTenTap';
import { boot } from '@10play/tentap-editor/src/web/runtime';
import { AstroWebBridge } from './astroWeb';

const BRIDGES = [...TenTapStartKit, AstroWebBridge];

function Editor() {
  const editor = useTenTap({ bridges: BRIDGES });
  const { dynamicHeight } = boot().requireConfig();
  return <EditorContent editor={editor} className={dynamicHeight ? 'tentap-root dynamic-height' : 'tentap-root'} />;
}

const runtime = boot();
runtime.whenConfigured(() => {
  try {
    createRoot(document.getElementById('root')!).render(<Editor />);
  } catch (error) {
    runtime.reportBootError(error);
    throw error;
  }
});
