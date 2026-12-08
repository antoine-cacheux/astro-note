import { escapeLike, normalizeForSearch } from '../src/domain/text';
import { setup } from './helpers/nodeDb';

describe('normalisation', () => {
  it('retire accents et majuscules, compacte les espaces', () => {
    expect(normalizeForSearch('  Été   à NOËL\n ça ')).toBe('ete a noel ca');
  });

  it('échappe les jokers de LIKE', () => {
    expect(escapeLike('50%_a\\b')).toBe('50\\%\\_a\\\\b');
  });
});

describe('recherche de notes', () => {
  async function seed() {
    const ctx = await setup();
    const { notes } = ctx.repos;
    const recette = await notes.create({ title: 'Recette de crêpes', body: 'Farine, œufs, lait' });
    const reunion = await notes.create({ title: 'Réunion', body: 'Parler du budget 2027' });
    const promo = await notes.create({ title: 'Soldes', body: 'Remise de 50% sur tout' });
    const underscore = await notes.create({ title: 'fichier_final', body: '' });
    return { ...ctx, recette, reunion, promo, underscore };
  }

  const ids = (list: { id: string }[]) => list.map((n) => n.id).sort();

  it('trouve une note par un mot du titre', async () => {
    const { repos, recette } = await seed();
    expect(ids(await repos.notes.list({ search: 'crêpes' }))).toEqual([recette.id]);
  });

  it('trouve une note par un mot du texte', async () => {
    const { repos, reunion } = await seed();
    expect(ids(await repos.notes.list({ search: 'budget' }))).toEqual([reunion.id]);
  });

  it('ignore la casse et les accents, dans les deux sens', async () => {
    const { repos, recette, reunion } = await seed();
    expect(ids(await repos.notes.list({ search: 'CREPES' }))).toEqual([recette.id]);
    expect(ids(await repos.notes.list({ search: 'reunion' }))).toEqual([reunion.id]);
    expect(ids(await repos.notes.list({ search: 'Réunion' }))).toEqual([reunion.id]);
  });

  it('trouve un début de mot', async () => {
    const { repos, recette } = await seed();
    expect(ids(await repos.notes.list({ search: 'far' }))).toEqual([recette.id]);
  });

  it('exige que tous les mots soient présents (titre ou texte)', async () => {
    const { repos, recette } = await seed();
    expect(ids(await repos.notes.list({ search: 'crepes lait' }))).toEqual([recette.id]);
    expect(await repos.notes.list({ search: 'crepes budget' })).toEqual([]);
  });

  it('traite % et _ comme des caractères normaux', async () => {
    const { repos, promo, underscore } = await seed();
    expect(ids(await repos.notes.list({ search: '50%' }))).toEqual([promo.id]);
    expect(ids(await repos.notes.list({ search: '_' }))).toEqual([underscore.id]);
    expect(await repos.notes.list({ search: '%%' })).toEqual([]);
  });

  it('une recherche vide renvoie toutes les notes', async () => {
    const { repos } = await seed();
    expect(await repos.notes.list({ search: '   ' })).toHaveLength(4);
  });

  it('suit les modifications de la note', async () => {
    const { repos, reunion } = await seed();
    await repos.notes.update(reunion.id, { body: 'Ordre du jour : vacances' });
    expect(await repos.notes.list({ search: 'budget' })).toEqual([]);
    expect(ids(await repos.notes.list({ search: 'vacances' }))).toEqual([reunion.id]);
  });

  it('se combine avec les filtres dossier et étiquette', async () => {
    const { repos, recette, reunion } = await seed();
    const cuisine = await repos.folders.create('Cuisine');
    await repos.notes.update(recette.id, { folderId: cuisine.id });
    const tag = await repos.tags.getOrCreate('important');
    await repos.tags.addToNote(reunion.id, tag.id);

    const inFolder = { kind: 'folder' as const, id: cuisine.id };
    expect(ids(await repos.notes.list({ search: 'lait', folder: inFolder }))).toEqual([recette.id]);
    expect(await repos.notes.list({ search: 'budget', folder: inFolder })).toEqual([]);
    expect(ids(await repos.notes.list({ search: 'budget', tagId: tag.id }))).toEqual([reunion.id]);
  });
});
