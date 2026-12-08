/**
 * File d'attente unique pour les écritures en base déclenchées par l'interface.
 * Garantit l'ordre des sauvegardes, et permet à la liste d'attendre la fin
 * des écritures en cours (sinon, en revenant d'une note, elle s'afficherait
 * avant que la dernière modification soit enregistrée).
 */
let tail: Promise<unknown> = Promise.resolve();

export function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const result = tail.then(task);
  tail = result.catch((e) => {
    console.error("Échec d'écriture en base", e);
  });
  return result;
}

export function whenWritesIdle(): Promise<void> {
  return tail.then(() => undefined);
}
