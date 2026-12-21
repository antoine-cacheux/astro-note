export interface Folder {
  id: string;
  name: string;
  createdAt: number;
  noteCount: number;
}

export interface Tag {
  id: string;
  name: string;
  noteCount: number;
}

export interface NoteImage {
  id: string;
  noteId: string;
  filePath: string;
  width: number | null;
  height: number | null;
  position: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
  tags: { id: string; name: string }[];
  /** Images insérées dans le texte, dans l'ordre d'apparition. */
  images: NoteImage[];
  /** Fond de la note : couleur (#RRGGBB) et/ou photo (chemin « images/… »). */
  bgColor: string | null;
  bgImage: string | null;
  /** Date de mise à la corbeille (null = note active). */
  deletedAt: number | null;
  /** Note épinglée en tête de liste. */
  pinned: boolean;
}

export interface NoteSummary {
  id: string;
  title: string;
  /** Début du texte, pour l'aperçu dans la liste. */
  excerpt: string;
  folderId: string | null;
  updatedAt: number;
  imageCount: number;
  /** Chemin de la première image (vignette), s'il y en a une. */
  coverPath: string | null;
  tagNames: string[];
  bgColor: string | null;
  bgImage: string | null;
  /** Date de mise à la corbeille (null = note active). */
  deletedAt: number | null;
  /** Note épinglée en tête de liste. */
  pinned: boolean;
}

/** Les notes restent 30 jours dans la corbeille, puis sont effacées pour de bon. */
export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

/** Jours restants avant l'effacement définitif d'une note de la corbeille (au moins 0). */
export function trashDaysLeft(deletedAt: number, now: number): number {
  return Math.max(0, Math.ceil((deletedAt + TRASH_RETENTION_MS - now) / (24 * 60 * 60 * 1000)));
}

/** Filtre « dossier » de la liste : tous, sans dossier, ou un dossier précis. */
export type FolderFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'folder'; id: string };

export interface NoteQuery {
  folder?: FolderFilter;
  tagId?: string;
  /** Mots-clés : chaque mot doit apparaître dans le titre ou le texte. */
  search?: string;
  /** true = notes de la corbeille (sinon : notes actives seulement). */
  trash?: boolean;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
