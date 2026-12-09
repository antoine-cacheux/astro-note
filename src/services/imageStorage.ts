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

/**
 * Cache d'affichage d'une image : les images déchiffrées du Coffre ne doivent
 * jamais être recopiées sur le disque par le cache d'images (mémoire seulement).
 */
export function imageCachePolicy(relativePath: string): 'memory' | 'disk' {
  return relativePath.startsWith('vault-open/') ? 'memory' : 'disk';
}

/**
 * Ajoute une image à une note du Coffre : copie déchiffrée dans vault-open/,
 * puis effacement de la copie temporaire laissée par la galerie, l'appareil
 * photo ou le recadrage dans le cache de l'app. Le chiffrement est fait ensuite
 * par vault.sealOpenFile.
 */
export async function importVaultImage(sourceUri: string, id: string): Promise<string> {
  const path = await importImage(sourceUri, id, 'vault-open');
  if (sourceUri.startsWith(Paths.cache.uri)) {
    try {
      new File(sourceUri).delete();
    } catch (e) {
      console.warn('Copie temporaire non effacée', e);
    }
  }
  return path;
}

/** URI affichable à partir du chemin relatif stocké en base. */
export function imageUri(relativePath: string): string {
  return new File(Paths.document, relativePath).uri;
}

/**
 * Copie l'image choisie (galerie / appareil photo) et renvoie son chemin relatif.
 * `dir` : « images » (notes), ou « vault-open » (note du Coffre : l'image doit
 * ensuite être chiffrée, voir vault.sealOpenFile).
 */
export async function importImage(sourceUri: string, id: string, dir = IMAGES_DIR): Promise<string> {
  const name = `${id}.${extensionOf(sourceUri)}`;
  const target = new Directory(Paths.document, dir);
  if (!target.exists) target.create({ intermediates: true });
  await new File(sourceUri).copy(new File(target, name));
  return `${dir}/${name}`;
}

/** Efface un dossier du stockage privé de l'app (ex. images déchiffrées du Coffre). */
export function deleteDirectory(relativePath: string): void {
  try {
    const dir = new Directory(Paths.document, relativePath);
    if (dir.exists) dir.delete();
  } catch (e) {
    console.warn('Suppression du dossier impossible', relativePath, e);
  }
}

/** Fichiers du dossier privé de l'app, par chemin relatif (sauvegarde, Coffre). */
export const appFiles = {
  async read(path: string): Promise<Uint8Array | null> {
    const file = new File(Paths.document, path);
    return file.exists ? file.bytes() : null;
  },
  async write(path: string, bytes: Uint8Array): Promise<void> {
    const file = new File(Paths.document, path);
    file.create({ intermediates: true, overwrite: true });
    await file.write(bytes);
  },
  async remove(path: string): Promise<void> {
    deleteImageFile(path);
  },
  async exists(path: string): Promise<boolean> {
    return new File(Paths.document, path).exists;
  },
  async list(dir: string): Promise<string[]> {
    const d = new Directory(Paths.document, dir);
    if (!d.exists) return [];
    return d.list().filter((e): e is File => e instanceof File).map((f) => f.name);
  },
};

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
