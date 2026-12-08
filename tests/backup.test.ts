import { webcrypto } from 'node:crypto';
import { BackupError, packArchive, unpackArchive } from '../src/backup/archive';
import { exportArchive, importArchive, type ImageFiles } from '../src/backup/backup';
import {
  decryptBackup,
  encryptBackup,
  isEncryptedBackup,
  type AesGcm,
  type CryptoDeps,
} from '../src/backup/crypto';
import { ValidationError } from '../src/domain/models';
import { setup } from './helpers/nodeDb';

/** Copie dans un ArrayBuffer « classique », attendu par les types de WebCrypto. */
const buf = (u: Uint8Array) => new Uint8Array(u) as Uint8Array<ArrayBuffer>;

/** AES-GCM de Node (WebCrypto) : même format que expo-crypto (chiffré ‖ tag 16 octets). */
const nodeAes: AesGcm = {
  async encrypt(key, nonce, plaintext, aad) {
    const k = await webcrypto.subtle.importKey('raw', buf(key), 'AES-GCM', false, ['encrypt']);
    return new Uint8Array(
      await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv: buf(nonce), additionalData: buf(aad) }, k, buf(plaintext)),
    );
  },
  async decrypt(key, nonce, data, aad) {
    const k = await webcrypto.subtle.importKey('raw', buf(key), 'AES-GCM', false, ['decrypt']);
    return new Uint8Array(
      await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: buf(nonce), additionalData: buf(aad) }, k, buf(data)),
    );
  },
};
const cryptoDeps: CryptoDeps = {
  aes: nodeAes,
  randomBytes: (n) => webcrypto.getRandomValues(new Uint8Array(n)),
};
/** Paramètres scrypt allégés pour que les tests restent rapides. */
const FAST_KDF = { logN: 10, r: 8, p: 1 };

/** Système de fichiers en mémoire. */
function memoryFiles(initial: Record<string, number[]> = {}): ImageFiles & { store: Map<string, Uint8Array> } {
  const store = new Map<string, Uint8Array>(Object.entries(initial).map(([k, v]) => [k, new Uint8Array(v)]));
  return {
    store,
    async read(path) {
      return store.get(path) ?? null;
    },
    async write(path, bytes) {
      store.set(path, bytes);
    },
  };
}

async function seedPhone() {
  const ctx = await setup();
  const { repos } = ctx;
  const maison = await repos.folders.create('Maison');
  const urgent = await repos.tags.getOrCreate('urgent');
  const courses = await repos.notes.create({
    title: 'Courses',
    body: '<p>Pain <s>lait</s></p><img src="images/photo1.jpg" width="120">',
    folderId: maison.id,
  });
  await repos.tags.addToNote(courses.id, urgent.id);
  const idee = await repos.notes.create({
    title: 'Idée',
    body: '<h1>Projet</h1>',
    bgColor: '#FFF4C2',
    bgImage: 'images/fond.jpg',
  });
  const files = memoryFiles({ 'images/photo1.jpg': [1, 2, 3, 4], 'images/fond.jpg': [9, 9] });
  return { ...ctx, files, maison, urgent, courses, idee };
}

describe('chiffrement des sauvegardes', () => {
  const payload = new TextEncoder().encode('contenu secret');

  it('chiffre puis déchiffre avec le bon mot de passe', async () => {
    const file = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    expect(isEncryptedBackup(file)).toBe(true);
    // Le contenu n'apparaît pas en clair dans le fichier
    expect(Buffer.from(file).includes(Buffer.from('secret'))).toBe(false);
    expect(await decryptBackup(file, 'motdepasse', cryptoDeps)).toEqual(payload);
  });

  it('deux exports du même contenu donnent des fichiers différents (sel et nonce aléatoires)', async () => {
    const a = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    const b = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(false);
  });

  it('refuse un mauvais mot de passe', async () => {
    const file = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    await expect(decryptBackup(file, 'Motdepasse', cryptoDeps)).rejects.toMatchObject({
      code: 'wrong-password',
    });
  });

  it('détecte un fichier modifié (contenu ou en-tête)', async () => {
    const file = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    const body = file.slice();
    body[body.length - 1] ^= 1;
    await expect(decryptBackup(body, 'motdepasse', cryptoDeps)).rejects.toMatchObject({
      code: 'wrong-password',
    });
    const header = file.slice();
    header[20] ^= 1; // un octet du sel
    await expect(decryptBackup(header, 'motdepasse', cryptoDeps)).rejects.toMatchObject({
      code: 'wrong-password',
    });
  });

  it("refuse un fichier qui n'est pas une sauvegarde", async () => {
    await expect(
      decryptBackup(new TextEncoder().encode('bonjour, je suis un PDF'), 'motdepasse', cryptoDeps),
    ).rejects.toMatchObject({ code: 'not-a-backup' });
  });

  it('refuse une version de conteneur inconnue', async () => {
    const file = await encryptBackup(payload, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    file[8] = 99;
    await expect(decryptBackup(file, 'motdepasse', cryptoDeps)).rejects.toMatchObject({
      code: 'unsupported-version',
    });
  });

  it('exige un mot de passe d’au moins 8 caractères', async () => {
    await expect(encryptBackup(payload, 'court', cryptoDeps)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('archive', () => {
  it('refuse une archive dont le format est inconnu', () => {
    const zip = packArchive({ folders: [], tags: [], notes: [], noteTags: [], images: [] }, new Map(), 0);
    const tampered = unpackArchive(zip);
    expect(tampered.manifest.counts.notes).toBe(0);
    expect(() => unpackArchive(new Uint8Array([1, 2, 3]))).toThrow(BackupError);
  });
});

describe('export → import « remplacer tout »', () => {
  it('restaure à l’identique sur un téléphone vierge', async () => {
    const phone = await seedPhone();
    const { archive, missingImages, noteCount } = await exportArchive(phone.db, phone.files, 123);
    expect(missingImages).toBe(0);
    expect(noteCount).toBe(2);

    // Chiffrement de bout en bout, comme dans l'app
    const file = await encryptBackup(archive, 'motdepasse', cryptoDeps, { kdf: FAST_KDF });
    const restored = await decryptBackup(file, 'motdepasse', cryptoDeps);

    const fresh = await setup('fresh');
    const freshFiles = memoryFiles();
    const summary = await importArchive(fresh.db, freshFiles, restored, 'replace', fresh.deps);

    expect(summary).toMatchObject({ notesAdded: 2, foldersAdded: 1, tagsAdded: 1, imagesAdded: 1 });
    const note = (await fresh.repos.notes.getById(phone.courses.id))!;
    expect(note).toMatchObject({
      title: 'Courses',
      body: '<p>Pain <s>lait</s></p><img src="images/photo1.jpg" width="120">',
      folderId: phone.maison.id,
      createdAt: phone.courses.createdAt,
    });
    expect(note.tags.map((t) => t.name)).toEqual(['urgent']);
    expect(note.images.map((i) => i.filePath)).toEqual(['images/photo1.jpg']);
    expect(freshFiles.store.get('images/photo1.jpg')).toEqual(new Uint8Array([1, 2, 3, 4]));
    // Recherche reconstruite à partir du HTML
    expect((await fresh.repos.notes.list({ search: 'projet' })).map((n) => n.id)).toEqual([
      phone.idee.id,
    ]);
  });

  it('efface les données présentes avant la restauration', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);

    const other = await setup('other');
    await other.repos.notes.create({ title: 'À effacer' });
    await other.repos.folders.create('Ancien dossier');
    await importArchive(other.db, memoryFiles(), archive, 'replace', other.deps);

    const titles = (await other.repos.notes.list()).map((n) => n.title).sort();
    expect(titles).toEqual(['Courses', 'Idée']);
    expect((await other.repos.folders.list()).map((f) => f.name)).toEqual(['Maison']);
  });

  it('refuse de remplacer des notes existantes par une sauvegarde sans note', async () => {
    const empty = await setup('empty');
    await empty.repos.folders.create('Maison');
    const { archive } = await exportArchive(empty.db, memoryFiles(), 1);

    const phone = await seedPhone();
    await expect(
      importArchive(phone.db, phone.files, archive, 'replace', phone.deps),
    ).rejects.toMatchObject({ code: 'empty-backup' });
    expect(await phone.repos.notes.list()).toHaveLength(2); // rien n'a été touché

    // Sur un téléphone sans note, la restauration d'une sauvegarde vide reste possible.
    const blank = await setup('blank');
    await importArchive(blank.db, memoryFiles(), archive, 'replace', blank.deps);
    expect((await blank.repos.folders.list()).map((f) => f.name)).toEqual(['Maison']);
  });

  it('annule tout si une insertion échoue pendant le remplacement (transaction)', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const other = await setup('other');
    await other.repos.notes.create({ title: 'À garder' });
    const failing = {
      ...other.db,
      run: async (sql: string, params?: (string | number | null)[]) => {
        if (sql.includes('INSERT INTO notes')) throw new Error('disque plein');
        return other.db.run(sql, params);
      },
    };
    await expect(importArchive(failing, memoryFiles(), archive, 'replace', other.deps)).rejects.toThrow();
    expect((await other.repos.notes.list()).map((n) => n.title)).toEqual(['À garder']);
  });

  it('ignore une image dont le fichier manque sur le téléphone', async () => {
    const phone = await seedPhone();
    phone.files.store.clear();
    const { archive, missingImages } = await exportArchive(phone.db, phone.files, 1);
    expect(missingImages).toBe(1);

    const fresh = await setup('fresh');
    const summary = await importArchive(fresh.db, memoryFiles(), archive, 'replace', fresh.deps);
    expect(summary.imagesAdded).toBe(0);
    expect((await fresh.repos.notes.getById(phone.courses.id))!.images).toEqual([]);
  });
});

describe('compatibilité et fond de note', () => {
  it('restaure le fond (couleur et photo) en mode remplacer', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const fresh = await setup('fresh');
    const files = memoryFiles();
    await importArchive(fresh.db, files, archive, 'replace', fresh.deps);
    expect(await fresh.repos.notes.getById(phone.idee.id)).toMatchObject({
      bgColor: '#FFF4C2',
      bgImage: 'images/fond.jpg',
    });
    expect(files.store.get('images/fond.jpg')).toEqual(new Uint8Array([9, 9]));
    expect((await fresh.repos.images.allPaths()).sort()).toEqual(['images/fond.jpg', 'images/photo1.jpg']);
  });

  it('une sauvegarde V1.1 (images hors du texte) place les images en tête de la note', async () => {
    const old = await setup('old');
    const note = await old.repos.notes.create({ title: 'Ancienne', body: '<p>Texte</p>' });
    await old.repos.images.add(note.id, { filePath: 'images/a.jpg' });
    await old.repos.images.add(note.id, { filePath: 'images/b.jpg' });
    // Format V1.1 : pas de colonnes de fond dans la sauvegarde.
    await old.db.exec('UPDATE notes SET bg_color = NULL, bg_image = NULL');
    const oldFiles = memoryFiles({ 'images/a.jpg': [1], 'images/b.jpg': [2] });
    const { archive } = await exportArchive(old.db, oldFiles, 1);

    const fresh = await setup('fresh');
    await importArchive(fresh.db, memoryFiles(), archive, 'replace', fresh.deps);
    const restored = (await fresh.repos.notes.getById(note.id))!;
    expect(restored.body).toBe('<img src="images/a.jpg"><img src="images/b.jpg"><p>Texte</p>');
    expect(restored.images.map((i) => i.filePath)).toEqual(['images/a.jpg', 'images/b.jpg']);
  });
});

describe('export → import « fusionner »', () => {
  it('ajoute les notes absentes, sans doublon, en rapprochant dossiers et étiquettes par nom', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);

    // Autre téléphone : a déjà un dossier « maison » et une étiquette « URGENT »
    const other = await setup('other');
    const maison = await other.repos.folders.create('maison');
    const urgent = await other.repos.tags.getOrCreate('URGENT');
    const mine = await other.repos.notes.create({ title: 'Ma note' });
    const otherFiles = memoryFiles();

    const summary = await importArchive(other.db, otherFiles, archive, 'merge', other.deps);
    expect(summary).toMatchObject({
      notesAdded: 2,
      notesSkipped: 0,
      foldersAdded: 0,
      tagsAdded: 0,
      imagesAdded: 1,
    });

    expect(await other.repos.notes.getById(mine.id)).not.toBeNull();
    const courses = (await other.repos.notes.getById(phone.courses.id))!;
    expect(courses.folderId).toBe(maison.id);
    expect(courses.tags).toEqual([{ id: urgent.id, name: 'URGENT' }]);
    // L'image garde son nom : le texte de la note y fait référence.
    expect(courses.images.map((i) => i.filePath)).toEqual(['images/photo1.jpg']);
    expect(courses.body).toContain('src="images/photo1.jpg"');
    expect(otherFiles.store.get('images/photo1.jpg')).toEqual(new Uint8Array([1, 2, 3, 4]));
    const idee = (await other.repos.notes.getById(phone.idee.id))!;
    expect(idee).toMatchObject({ bgColor: '#FFF4C2', bgImage: 'images/fond.jpg' });
    expect(otherFiles.store.get('images/fond.jpg')).toEqual(new Uint8Array([9, 9]));
    expect(await other.repos.folders.list()).toHaveLength(1);
  });

  it('importer deux fois la même sauvegarde ne crée pas de doublons', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const other = await setup('other');
    const files = memoryFiles();

    await importArchive(other.db, files, archive, 'merge', other.deps);
    const second = await importArchive(other.db, files, archive, 'merge', other.deps);

    expect(second).toMatchObject({ notesAdded: 0, notesSkipped: 2, imagesAdded: 0 });
    expect(await other.repos.notes.list()).toHaveLength(2);
    expect(await other.repos.folders.list()).toHaveLength(1);
    expect(await other.repos.tags.list()).toHaveLength(1);
  });

  it('crée les dossiers et étiquettes absents', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const other = await setup('other');
    const summary = await importArchive(other.db, memoryFiles(), archive, 'merge', other.deps);
    expect(summary).toMatchObject({ foldersAdded: 1, tagsAdded: 1 });
    expect((await other.repos.notes.getById(phone.courses.id))!.folderId).toBe(phone.maison.id);
  });
});

describe('sauvegardes trafiquées et cas limites (revue)', () => {
  const note = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    title: 'N',
    body: '<p>x</p>',
    folder_id: null,
    created_at: 1,
    updated_at: 1,
    ...extra,
  });

  it('ignore les chemins d’image qui sortent du dossier images/', async () => {
    const evil = 'images/../SQLite/notes.db';
    const evilBg = '../securite/avant-dernier-import.zip';
    const zip = packArchive(
      {
        folders: [],
        tags: [],
        notes: [note('n1', { bg_image: evilBg })],
        noteTags: [],
        images: [{ id: 'i1', note_id: 'n1', file_path: evil, width: null, height: null, position: 0, created_at: 1 }],
      } as never,
      new Map([
        [evil, new Uint8Array([6, 6, 6])],
        [evilBg, new Uint8Array([6])],
      ]),
      0,
    );
    for (const mode of ['replace', 'merge'] as const) {
      const fresh = await setup(`evil-${mode}`);
      const files = memoryFiles();
      await importArchive(fresh.db, files, zip, mode, fresh.deps);
      expect([...files.store.keys()]).toEqual([]);
      const restored = (await fresh.repos.notes.getById('n1'))!;
      expect(restored.bgImage).toBeNull();
      expect(restored.images).toEqual([]);
    }
  });

  it('une sauvegarde vide peut être restaurée si on l’autorise (annulation d’un remplacement)', async () => {
    const empty = packArchive({ folders: [], tags: [], notes: [], noteTags: [], images: [] }, new Map(), 0);
    const phone = await seedPhone();
    await expect(importArchive(phone.db, phone.files, empty, 'replace', phone.deps)).rejects.toThrow(BackupError);
    await importArchive(phone.db, phone.files, empty, 'replace', phone.deps, { allowEmpty: true });
    expect(await phone.repos.notes.list()).toEqual([]);
  });

  it('en fusion répétée, les images déjà présentes ne sont pas recomptées', async () => {
    const phone = await seedPhone();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const other = await setup('other');
    await importArchive(other.db, memoryFiles(), archive, 'merge', other.deps);
    // Notes supprimées mais lignes d'images encore là : rien ne doit être compté deux fois.
    await other.db.exec('PRAGMA foreign_keys = OFF; DELETE FROM notes; PRAGMA foreign_keys = ON;');
    const again = await importArchive(other.db, memoryFiles(), archive, 'merge', other.deps);
    expect(again.imagesAdded).toBe(0);
  });
});
