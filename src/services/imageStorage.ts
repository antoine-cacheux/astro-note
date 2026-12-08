import { Directory, File, Paths } from 'expo-file-system';

/**
 * Les images sont copiées dans le dossier privé de l'app (documents/images).
 * En base, on stocke un chemin RELATIF (« images/<id>.jpg ») : sur iOS, le
 * chemin absolu du conteneur change à chaque mise à jour de l'app.
 */
const IMAGES_DIR = 'images';

function imagesDir(): Directory {
  const dir = new Directory(Paths.document, IMAGES_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function extensionOf(uri: string): string {
  const match = /\.([a-z0-9]{2,5})(?:\?|#|$)/i.exec(uri);
  return match ? match[1].toLowerCase() : 'jpg';
}

/** URI affichable à partir du chemin relatif stocké en base. */
export function imageUri(relativePath: string): string {
  return new File(Paths.document, relativePath).uri;
}

/** Copie l'image choisie (galerie / appareil photo) et renvoie son chemin relatif. */
export async function importImage(sourceUri: string, id: string): Promise<string> {
  const name = `${id}.${extensionOf(sourceUri)}`;
  await new File(sourceUri).copy(new File(imagesDir(), name));
  return `${IMAGES_DIR}/${name}`;
}

export function deleteImageFile(relativePath: string): void {
  try {
    const file = new File(Paths.document, relativePath);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('Suppression image impossible', relativePath, e);
  }
}

/** Efface les fichiers qui ne sont plus référencés en base (ex. après un arrêt brutal). */
export function deleteOrphanImages(referenced: string[]): number {
  const keep = new Set(referenced);
  let removed = 0;
  for (const entry of imagesDir().list()) {
    if (entry instanceof File && !keep.has(`${IMAGES_DIR}/${entry.name}`)) {
      entry.delete();
      removed++;
    }
  }
  return removed;
}
