import type { Repos } from '../repositories';
import { notifyNotesChanged } from '../data/changes';
import { enqueueWrite } from '../data/writeQueue';
import type { Folder, NoteSummary } from '../domain/models';
import { refreshNoteWidgets } from '../widget/refresh';
import type { NoteSelectionActions } from './NoteList';
import { showUndo } from './UndoBar';

const notesLabel = (n: number) => (n > 1 ? `${n} notes` : 'Note');

/**
 * Actions de la sélection de notes (hors Coffre) : corbeille et déplacement,
 * annulables. Les listes se rechargent via notifyNotesChanged.
 */
export function noteSelectionActions(repos: Repos, folders: Folder[]): NoteSelectionActions {
  const known = [...folders]; // + dossiers créés depuis la sélection
  return {
    folders,
    onTrash: async (notes: NoteSummary[]) => {
      await enqueueWrite(async () => {
        for (const n of notes) await repos.notes.trash(n.id);
      });
      refreshNoteWidgets();
      showUndo(`${notesLabel(notes.length)} mise${notes.length > 1 ? 's' : ''} à la corbeille`, async () => {
        await enqueueWrite(async () => {
          for (const n of notes) await repos.notes.restore(n.id);
        });
        refreshNoteWidgets();
      });
      notifyNotesChanged();
    },
    onMove: async (notes: NoteSummary[], folderId: string | null) => {
      const previous = notes.map((n) => ({ id: n.id, folderId: n.folderId }));
      await enqueueWrite(async () => {
        for (const n of notes) await repos.notes.update(n.id, { folderId });
      });
      const name = folderId ? (known.find((f) => f.id === folderId)?.name ?? 'le dossier') : 'Sans dossier';
      showUndo(`${notesLabel(notes.length)} déplacée${notes.length > 1 ? 's' : ''} dans « ${name} »`, () =>
        enqueueWrite(async () => {
          for (const p of previous) await repos.notes.update(p.id, { folderId: p.folderId });
        }),
      );
      notifyNotesChanged();
    },
    onCreateFolder: async (name: string) => {
      const folder = await enqueueWrite(() => repos.folders.create(name));
      known.push(folder);
      return folder.id;
    },
  };
}
