import { ValidationError } from '../src/domain/models';
import { setup } from './helpers/nodeDb';

describe('dossiers', () => {
  it('crée, liste (ordre alphabétique) et compte les notes', async () => {
    const { repos } = await setup();
    const travail = await repos.folders.create('  Travail  ');
    await repos.folders.create('maison');
    await repos.notes.create({ title: 'n1', folderId: travail.id });
    await repos.notes.create({ title: 'n2', folderId: travail.id });

    const folders = await repos.folders.list();
    expect(folders.map((f) => [f.name, f.noteCount])).toEqual([
      ['maison', 0],
      ['Travail', 2],
    ]);
  });

  it('refuse un nom vide ou déjà pris (sans tenir compte de la casse)', async () => {
    const { repos } = await setup();
    await repos.folders.create('Travail');
    await expect(repos.folders.create('   ')).rejects.toBeInstanceOf(ValidationError);
    await expect(repos.folders.create('travail')).rejects.toThrow('existe déjà');
  });

  it('renomme un dossier, y compris en changeant seulement la casse', async () => {
    const { repos } = await setup();
    const f = await repos.folders.create('travail');
    await repos.folders.create('Maison');
    await repos.folders.rename(f.id, 'Travail');
    expect((await repos.folders.list()).map((x) => x.name)).toEqual(['Maison', 'Travail']);
    await expect(repos.folders.rename(f.id, 'maison')).rejects.toThrow('existe déjà');
  });

  it('déplace une note dans un dossier puis hors de tout dossier', async () => {
    const { repos } = await setup();
    const f = await repos.folders.create('Projets');
    const note = await repos.notes.create({ title: 'Idée' });

    expect((await repos.notes.update(note.id, { folderId: f.id })).folderId).toBe(f.id);
    expect((await repos.notes.update(note.id, { title: 'Idée 2' })).folderId).toBe(f.id);
    expect((await repos.notes.update(note.id, { folderId: null })).folderId).toBeNull();
  });

  it('supprimer un dossier garde ses notes, qui passent « Sans dossier »', async () => {
    const { repos } = await setup();
    const f = await repos.folders.create('Temp');
    const note = await repos.notes.create({ title: 'À garder', folderId: f.id });

    await repos.folders.remove(f.id);

    expect((await repos.notes.getById(note.id))!.folderId).toBeNull();
    expect(await repos.folders.list()).toEqual([]);
  });

  it('compte les notes sans dossier et retrouve un dossier par id', async () => {
    const { repos } = await setup();
    const f = await repos.folders.create('Travail');
    await repos.notes.create({ title: 'a', folderId: f.id });
    await repos.notes.create({ title: 'b' });
    await repos.notes.create({ title: 'c' });
    expect(await repos.folders.countUnfiled()).toBe(2);
    expect(await repos.folders.getById(f.id)).toMatchObject({ name: 'Travail', noteCount: 1 });
    expect(await repos.folders.getById('nope')).toBeNull();
  });

  it('filtre la liste par dossier, et « sans dossier »', async () => {
    const { repos } = await setup();
    const f = await repos.folders.create('Travail');
    const inFolder = await repos.notes.create({ title: 'dedans', folderId: f.id });
    const loose = await repos.notes.create({ title: 'dehors' });

    const ids = async (folder: Parameters<typeof repos.notes.list>[0]) =>
      (await repos.notes.list(folder)).map((n) => n.id).sort();

    expect(await ids({ folder: { kind: 'folder', id: f.id } })).toEqual([inFolder.id]);
    expect(await ids({ folder: { kind: 'none' } })).toEqual([loose.id]);
    expect(await ids({ folder: { kind: 'all' } })).toEqual([inFolder.id, loose.id].sort());
  });
});

describe('étiquettes', () => {
  it('getOrCreate réutilise une étiquette existante (casse, # et espaces ignorés)', async () => {
    const { repos } = await setup();
    const a = await repos.tags.getOrCreate('Urgent');
    const b = await repos.tags.getOrCreate('  #urgent ');
    expect(b.id).toBe(a.id);
    expect(b.name).toBe('Urgent');
    await expect(repos.tags.getOrCreate(' # ')).rejects.toBeInstanceOf(ValidationError);
  });

  it("ajoute et retire des étiquettes d'une note, sans doublon", async () => {
    const { repos, deps } = await setup();
    const note = await repos.notes.create({ title: 'n' });
    const t1 = await repos.tags.getOrCreate('zeta');
    const t2 = await repos.tags.getOrCreate('Alpha');

    deps.advance();
    await repos.tags.addToNote(note.id, t1.id);
    await repos.tags.addToNote(note.id, t1.id);
    await repos.tags.addToNote(note.id, t2.id);

    let reloaded = (await repos.notes.getById(note.id))!;
    expect(reloaded.tags.map((t) => t.name)).toEqual(['Alpha', 'zeta']);
    expect(reloaded.updatedAt).toBeGreaterThan(note.updatedAt);
    expect((await repos.notes.list())[0].tagNames).toEqual(['Alpha', 'zeta']);

    await repos.tags.removeFromNote(note.id, t1.id);
    reloaded = (await repos.notes.getById(note.id))!;
    expect(reloaded.tags.map((t) => t.name)).toEqual(['Alpha']);
  });

  it('filtre la liste par étiquette', async () => {
    const { repos } = await setup();
    const tagged = await repos.notes.create({ title: 'avec' });
    await repos.notes.create({ title: 'sans' });
    const t = await repos.tags.getOrCreate('perso');
    await repos.tags.addToNote(tagged.id, t.id);

    expect((await repos.notes.list({ tagId: t.id })).map((n) => n.id)).toEqual([tagged.id]);
  });

  it('compte, renomme et supprime une étiquette (retirée de toutes les notes)', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create();
    const t = await repos.tags.getOrCreate('old');
    await repos.tags.getOrCreate('autre');
    await repos.tags.addToNote(note.id, t.id);

    expect((await repos.tags.list()).find((x) => x.id === t.id)?.noteCount).toBe(1);
    await repos.tags.rename(t.id, 'new');
    await expect(repos.tags.rename(t.id, 'AUTRE')).rejects.toThrow('existe déjà');

    await repos.tags.remove(t.id);
    expect((await repos.notes.getById(note.id))!.tags).toEqual([]);
    expect((await repos.tags.list()).map((x) => x.name)).toEqual(['autre']);
  });
});
