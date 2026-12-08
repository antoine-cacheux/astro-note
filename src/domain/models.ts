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
}

/** Filtre « dossier » de la liste : tous, sans dossier, ou un dossier précis. */
export type FolderFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'folder'; id: string };

export interface NoteQuery {
  folder?: FolderFilter;
  tagId?: string;
  /** Mots-clés : chaque mot doit apparaître dans le titre ou le texte. */
  search?: string;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
