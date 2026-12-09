import { useMemo } from 'react';
import type { Note } from '../domain/models';
import type { NoteInput } from '../repositories/notes';
import { importImage, importVaultImage } from '../services/imageStorage';
import { OPEN_DIR } from '../vault/vaultRepo';
import { deps, useRepos, useVault } from './RepoProvider';

/**
 * Ce dont l'éditeur a besoin pour lire et enregistrer une note, qu'elle soit
 * ordinaire ou dans le Coffre (chiffrée).
 */
export interface NoteSource {
  vault: boolean;
  /** Dossier des images dans le texte (« images » ou « vault-open »). */
  imageDir: string;
  getById(id: string): Promise<Note | null>;
  create(input: NoteInput): Promise<Note>;
  update(id: string, patch: NoteInput): Promise<Note>;
  /** Supprime la note pour de bon ; renvoie les fichiers à effacer. */
  remove(id: string): Promise<string[]>;
  /** Met la note à la corbeille (restaurable pendant 30 jours). */
  trash(id: string): Promise<void>;
  /** Sort la note de la corbeille. */
  restore(id: string): Promise<void>;
  isEmpty(id: string): Promise<boolean>;
  addTag(id: string, name: string): Promise<void>;
  removeTag(id: string, tagId: string): Promise<void>;
  /** Noms d'étiquettes proposés. */
  tagSuggestions(): Promise<string[]>;
  /** Copie (et chiffre, pour le Coffre) une image choisie ; renvoie son chemin. */
  importImage(uri: string): Promise<string>;
  /** Prépare l'affichage des images de la note (déchiffrement pour le Coffre). */
  prepare(note: Note): Promise<void>;
}

export function useNoteSource(vaultMode: boolean): NoteSource {
  const repos = useRepos();
  const vault = useVault();
  return useMemo<NoteSource>(() => {
    if (!vaultMode) {
      return {
        vault: false,
        imageDir: 'images',
        getById: (id) => repos.notes.getById(id),
        create: (input) => repos.notes.create(input),
        update: (id, patch) => repos.notes.update(id, patch),
        remove: (id) => repos.notes.remove(id),
        trash: (id) => repos.notes.trash(id),
        restore: (id) => repos.notes.restore(id),
        isEmpty: (id) => repos.notes.isEmpty(id),
        async addTag(id, name) {
          const tag = await repos.tags.getOrCreate(name);
          await repos.tags.addToNote(id, tag.id);
        },
        removeTag: (id, tagId) => repos.tags.removeFromNote(id, tagId),
        tagSuggestions: async () => (await repos.tags.list()).map((t) => t.name),
        importImage: (uri) => importImage(uri, deps.newId()),
        prepare: async () => {},
      };
    }
    return {
      vault: true,
      imageDir: OPEN_DIR,
      getById: (id) => vault.getById(id),
      create: (input) => vault.create(input),
      update: (id, patch) => vault.update(id, patch),
      remove: (id) => vault.remove(id),
      trash: (id) => vault.trash(id),
      restore: (id) => vault.restore(id),
      isEmpty: (id) => vault.isEmpty(id),
      addTag: (id, name) => vault.addTag(id, name),
      removeTag: (id, name) => vault.removeTag(id, name),
      async tagSuggestions() {
        // Étiquettes du Coffre, puis celles des autres notes (leurs noms seulement).
        const names = new Map<string, string>();
        for (const n of [...(await vault.tagNames()), ...(await repos.tags.list()).map((t) => t.name)]) {
          if (!names.has(n.toLowerCase())) names.set(n.toLowerCase(), n);
        }
        return [...names.values()];
      },
      async importImage(uri) {
        const path = await importVaultImage(uri, deps.newId());
        await vault.sealOpenFile(path);
        return path;
      },
      prepare: (note) => vault.openFiles([...note.images.map((i) => i.filePath), note.bgImage]),
    };
  }, [vaultMode, repos, vault]);
}
