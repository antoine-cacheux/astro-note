import { Alert } from 'react-native';
import type { Folder } from '../domain/models';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Menu « Renommer / Supprimer » d'un dossier. */
export function openFolderMenu(
  folder: Folder,
  actions: { onRename: () => void; onDelete: () => void | Promise<void> },
) {
  Alert.alert(folder.name, undefined, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Renommer', onPress: actions.onRename },
    { text: 'Supprimer', style: 'destructive', onPress: () => confirmDeleteFolder(folder, actions.onDelete) },
  ]);
}

export function confirmDeleteFolder(folder: Folder, onConfirm: () => void | Promise<void>) {
  const run = () =>
    Promise.resolve()
      .then(onConfirm)
      .catch((e) => {
        console.error('Suppression du dossier', e);
        Alert.alert('Erreur', "Le dossier n'a pas pu être supprimé.");
      });
  Alert.alert(
    `Supprimer « ${folder.name} » ?`,
    folder.noteCount > 0
      ? `Les notes ne sont pas supprimées : ${plural(folder.noteCount, 'note')} passer${folder.noteCount > 1 ? 'ont' : 'a'} dans « Sans dossier ».`
      : 'Ce dossier est vide.',
    [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: run },
    ],
  );
}
