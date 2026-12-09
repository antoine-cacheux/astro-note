/**
 * Signal « les notes ont changé hors de cet écran » (ex. note restaurée depuis
 * le bandeau Annuler) : les listes affichées se rechargent.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onNotesChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyNotesChanged(): void {
  for (const listener of [...listeners]) listener();
}
