import { migrate, SCHEMA_VERSION } from '../src/db/migrations';
import { setup } from './helpers/nodeDb';

describe('migrations', () => {
  it('crée le schéma et peut être rejouée sans erreur', async () => {
    const { db } = await setup();
    await migrate(db); // idempotent
    const v = await db.get<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(SCHEMA_VERSION);
    const fk = await db.get<{ foreign_keys: number }>('PRAGMA foreign_keys');
    expect(fk?.foreign_keys).toBe(1);
  });
});

describe('notes : création, lecture, modification, suppression', () => {
  it('crée une note avec titre et texte', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({ title: 'Courses', body: 'Pain, lait' });

    expect(note).toMatchObject({ title: 'Courses', body: 'Pain, lait', folderId: null });
    expect(note.tags).toEqual([]);
    expect(note.images).toEqual([]);
    expect(await repos.notes.getById(note.id)).toEqual(note);
  });

  it('crée une note vide par défaut', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create();
    expect(note.title).toBe('');
    expect(await repos.notes.isEmpty(note.id)).toBe(true);
  });

  it('modifie le titre sans toucher au texte, et met à jour la date', async () => {
    const { repos, deps } = await setup();
    const note = await repos.notes.create({ title: 'A', body: 'Texte' });
    deps.advance();
    const updated = await repos.notes.update(note.id, { title: 'B' });

    expect(updated.title).toBe('B');
    expect(updated.body).toBe('Texte');
    expect(updated.updatedAt).toBeGreaterThan(note.updatedAt);
    expect(updated.createdAt).toBe(note.createdAt);
  });

  it('refuse de modifier une note inexistante', async () => {
    const { repos } = await setup();
    await expect(repos.notes.update('nope', { title: 'x' })).rejects.toThrow('introuvable');
  });

  it('supprime une note et renvoie ses fichiers images à effacer', async () => {
    const { repos, db } = await setup();
    const note = await repos.notes.create({ title: 'Photo' });
    await repos.images.add(note.id, { filePath: 'file:///a.jpg' });
    await repos.images.add(note.id, { filePath: 'file:///b.jpg' });
    const tag = await repos.tags.getOrCreate('perso');
    await repos.tags.addToNote(note.id, tag.id);

    const files = await repos.notes.remove(note.id);

    expect(files.sort()).toEqual(['file:///a.jpg', 'file:///b.jpg']);
    expect(await repos.notes.getById(note.id)).toBeNull();
    // Cascades : plus de liens orphelins
    expect(await db.all('SELECT * FROM note_images')).toEqual([]);
    expect(await db.all('SELECT * FROM note_tags')).toEqual([]);
    // L'étiquette elle-même reste disponible
    expect((await repos.tags.list()).map((t) => t.name)).toEqual(['perso']);
  });

  it('deleteEmpty supprime seulement les notes sans titre, texte ni image', async () => {
    const { repos } = await setup();
    const blank = await repos.notes.create({ title: '  ', body: '\n' });
    const titled = await repos.notes.create({ title: 'x' });
    const withImage = await repos.notes.create();
    await repos.images.add(withImage.id, { filePath: 'images/a.jpg' });

    expect(await repos.notes.deleteEmpty()).toBe(1);
    expect(await repos.notes.getById(blank.id)).toBeNull();
    expect((await repos.notes.list()).map((n) => n.id).sort()).toEqual(
      [titled.id, withImage.id].sort(),
    );
  });

  it("une note avec une image n'est pas vide", async () => {
    const { repos } = await setup();
    const note = await repos.notes.create();
    await repos.images.add(note.id, { filePath: 'file:///x.jpg' });
    expect(await repos.notes.isEmpty(note.id)).toBe(false);
  });

  it('liste les notes de la plus récemment modifiée à la plus ancienne', async () => {
    const { repos, deps } = await setup();
    const a = await repos.notes.create({ title: 'A' });
    deps.advance();
    const b = await repos.notes.create({ title: 'B' });
    deps.advance();
    await repos.notes.update(a.id, { body: 'modifiée' });

    expect((await repos.notes.list()).map((n) => n.id)).toEqual([a.id, b.id]);
  });

  it('met les notes épinglées en tête, sans changer leur date de modification', async () => {
    const { repos, deps } = await setup();
    const a = await repos.notes.create({ title: 'A' });
    deps.advance();
    const b = await repos.notes.create({ title: 'B' });
    deps.advance();
    const c = await repos.notes.create({ title: 'C' });

    await repos.notes.setPinned(a.id, true);
    const list = await repos.notes.list();
    expect(list.map((n) => n.id)).toEqual([a.id, c.id, b.id]);
    expect(list[0].pinned).toBe(true);
    expect(list[0].updatedAt).toBe(a.updatedAt);
    expect((await repos.notes.getById(a.id))?.pinned).toBe(true);

    await repos.notes.setPinned(a.id, false);
    expect((await repos.notes.list()).map((n) => n.id)).toEqual([c.id, b.id, a.id]);
  });

  it("fournit un extrait, le nombre d'images et la vignette", async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({ title: 'T', body: 'ligne 1\n\nligne   2' + 'x'.repeat(300) });
    await repos.images.add(note.id, { filePath: 'file:///first.jpg' });
    await repos.images.add(note.id, { filePath: 'file:///second.jpg' });

    const [summary] = await repos.notes.list();
    expect(summary.excerpt.startsWith('ligne 1 ligne 2')).toBe(true);
    expect(summary.excerpt.length).toBeLessThanOrEqual(140);
    expect(summary.imageCount).toBe(2);
    expect(summary.coverPath).toBe('file:///first.jpg');
  });
});

describe('images', () => {
  it("ajoute les images dans l'ordre et en retire une", async () => {
    const { repos } = await setup();
    const note = await repos.notes.create();
    const i1 = await repos.images.add(note.id, { filePath: 'p1', width: 100, height: 50 });
    const i2 = await repos.images.add(note.id, { filePath: 'p2' });

    expect([i1.position, i2.position]).toEqual([0, 1]);
    expect(await repos.images.remove(i1.id)).toBe('p1');
    expect(await repos.images.remove(i1.id)).toBeNull();

    const reloaded = await repos.notes.getById(note.id);
    expect(reloaded!.images.map((i) => i.filePath)).toEqual(['p2']);
    expect(await repos.images.allPaths()).toEqual(['p2']);
  });
});

describe('images dans le texte et fond', () => {
  it('synchronise la liste des images avec le texte (ajout, ordre, retrait)', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({ title: 'N', body: '<img src="images/a.jpg"><p>t</p>' });
    expect(note.images.map((i) => i.filePath)).toEqual(['images/a.jpg']);

    let updated = await repos.notes.update(note.id, {
      body: '<img src="images/b.jpg"><p>t</p><img src="images/a.jpg">',
    });
    expect(updated.images.map((i) => [i.filePath, i.position])).toEqual([
      ['images/b.jpg', 0],
      ['images/a.jpg', 1],
    ]);
    const list = await repos.notes.list();
    expect(list[0]).toMatchObject({ coverPath: 'images/b.jpg', imageCount: 2 });

    updated = await repos.notes.update(note.id, { body: '<p>t</p>' });
    expect(updated.images).toEqual([]);
    // Changer seulement le titre ne touche pas aux images.
    await repos.notes.update(note.id, { body: '<img src="images/a.jpg">' });
    expect((await repos.notes.update(note.id, { title: 'T' })).images).toHaveLength(1);
  });

  it('enregistre le fond, le renvoie dans la liste, et compte la photo de fond comme fichier', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({ title: 'N' });
    await repos.notes.update(note.id, { bgColor: '#E8F5E9', bgImage: 'images/fond.jpg' });
    expect((await repos.notes.list())[0]).toMatchObject({ bgColor: '#E8F5E9', bgImage: 'images/fond.jpg' });
    expect(await repos.images.allPaths()).toEqual(['images/fond.jpg']);
    expect(await repos.notes.remove(note.id)).toEqual(['images/fond.jpg']);

    const other = await repos.notes.create({ title: 'O', bgColor: '#FFF' });
    const cleared = await repos.notes.update(other.id, { bgColor: null });
    expect(cleared.bgColor).toBeNull();
  });

  it('une note avec seulement une photo de fond n’est pas « vide » ; une couleur seule, si', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({});
    await repos.notes.update(note.id, { bgColor: '#E8F5E9' });
    expect(await repos.notes.isEmpty(note.id)).toBe(true);
    await repos.notes.update(note.id, { bgImage: 'images/fond.jpg' });
    expect(await repos.notes.isEmpty(note.id)).toBe(false);
  });
});
