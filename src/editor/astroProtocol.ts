/**
 * Échanges entre l'app et l'éditeur personnalisé (page web de `editor-web/`).
 * Ce fichier ne dépend de rien : il est importé des deux côtés.
 */

/** Nom du pont : le même côté app et côté éditeur. */
export const ASTRO_BRIDGE = 'astro';

/** Message de l'app vers l'éditeur. */
export const ASTRO_COMMAND = 'astro-command';

export type TextAlign = 'left' | 'center' | 'right';
export type TableAction =
  | 'addRowBefore'
  | 'addRowAfter'
  | 'deleteRow'
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'deleteColumn'
  | 'deleteTable';

export type AstroCommand =
  | { cmd: 'paragraph' }
  | { cmd: 'heading'; level: 1 | 2 | 3 | 4 }
  | { cmd: 'bold' | 'italic' | 'underline' | 'strike' }
  | { cmd: 'bulletList' | 'orderedList' | 'taskList' }
  | { cmd: 'indent' | 'outdent' }
  | { cmd: 'align'; align: TextAlign }
  | { cmd: 'color'; color: string | null }
  | { cmd: 'insertTable' }
  | { cmd: 'table'; action: TableAction }
  | { cmd: 'search'; query: string }
  | { cmd: 'searchStep'; delta: 1 | -1 };

/** Messages de l'éditeur vers l'app. */
export const ASTRO_EVENT = 'astro-event';

export type AstroEvent =
  /** Un lien (ou un numéro de téléphone) touché alors que l'éditeur n'était pas en saisie. */
  | { event: 'openLink'; url: string }
  /** Le bouton « ⋮ » d'une cellule de tableau a été touché. */
  | { event: 'tableMenu' };

/** État de l'éditeur publié pour l'app (fusionné dans l'état de TenTap). */
export interface AstroState {
  astroBold: boolean;
  astroItalic: boolean;
  astroUnderline: boolean;
  astroStrike: boolean;
  /** 0 = paragraphe (Corps), 1 à 4 = titre. */
  astroHeading: number;
  astroAlign: TextAlign;
  astroBulletList: boolean;
  astroOrderedList: boolean;
  astroTaskList: boolean;
  astroCanIndent: boolean;
  astroCanOutdent: boolean;
  astroInTable: boolean;
  astroColor: string | null;
  /** Recherche dans la note : nombre de résultats et rang du résultat courant (à partir de 1, 0 si aucun). */
  astroSearchCount: number;
  astroSearchIndex: number;
}
