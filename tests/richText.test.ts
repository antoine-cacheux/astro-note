import { migrate, SCHEMA_VERSION } from '../src/db/migrations';
import { htmlToPlainText, plainTextToHtml } from '../src/domain/richText';
import { createRepos } from '../src/repositories';
import { createNodeDb, createTestDeps, setup } from './helpers/nodeDb';

describe('htmlToPlainText', () => {
  it('extrait le texte des paragraphes, titres et listes', () => {
    const html =
      '<h1>Courses</h1><p>Acheter du <strong>pain</strong> et du <span style="color: #e53935">lait</span></p>' +
      '<ul><li><p>œufs</p></li><li><p>beurre</p></li></ul>';
    expect(htmlToPlainText(html)).toBe('Courses\nAcheter du pain et du lait\nœufs\nbeurre');
  });

  it('gère les cases à cocher de TipTap', () => {
    const html =
      '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked><span></span></label><div><p>Fait</p></div></li></ul>';
    expect(htmlToPlainText(html)).toBe('Fait');
  });

  it('décode les entités HTML', () => {
    expect(htmlToPlainText('<p>R&amp;D &lt;3&gt; &quot;ok&quot; caf&#233; &#x2013; a&nbsp;b</p>')).toBe(
      'R&D <3> "ok" café – a b',
    );
  });

  it('un document vide de l’éditeur donne une chaîne vide', () => {
    expect(htmlToPlainText('<p></p>')).toBe('');
    expect(htmlToPlainText('<p><br></p><p></p>')).toBe('');
  });
});

describe('plainTextToHtml', () => {
  it('convertit chaque ligne en paragraphe et échappe le HTML', () => {
    expect(plainTextToHtml('a < b\n\nc & d')).toBe('<p>a &lt; b</p><p></p><p>c &amp; d</p>');
  });

  it('aller-retour texte → HTML → texte', () => {
    const text = 'Ligne 1\nLigne <2> & co';
    expect(htmlToPlainText(plainTextToHtml(text))).toBe(text);
  });

  it('texte vide → chaîne vide', () => {
    expect(plainTextToHtml('  \n ')).toBe('');
  });
});

describe('notes en HTML', () => {
  it('la recherche et l’extrait ignorent les balises', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({
      title: 'Styles',
      body: '<p>Texte <s>barré</s> et <u>souligné</u></p>',
    });
    expect((await repos.notes.list({ search: 'barre souligne' })).map((n) => n.id)).toEqual([note.id]);
    expect(await repos.notes.list({ search: 'strong' })).toEqual([]);
    expect((await repos.notes.list())[0].excerpt).toBe('Texte barré et souligné');
  });

  it('une note dont le HTML est vide est considérée comme vide', async () => {
    const { repos } = await setup();
    const note = await repos.notes.create({ body: '<p></p>' });
    expect(await repos.notes.isEmpty(note.id)).toBe(true);
  });
});

describe('migration v1 → v2', () => {
  it('convertit le texte brut des notes existantes en HTML', async () => {
    const db = createNodeDb();
    await migrate(db, 1);
    await db.run(
      `INSERT INTO notes (id, title, body, search_text, created_at, updated_at)
       VALUES ('n1', 'Ancienne', 'Ligne 1' || char(10) || 'a < b', 'ancienne ligne 1 a < b', 1, 1)`,
    );

    await migrate(db);

    const v = await db.get<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(SCHEMA_VERSION);
    const repos = createRepos(db, createTestDeps());
    const note = await repos.notes.getById('n1');
    expect(note?.body).toBe('<p>Ligne 1</p><p>a &lt; b</p>');
    expect((await repos.notes.list())[0].excerpt).toBe('Ligne 1 a < b');
    expect((await repos.notes.list({ search: 'ligne' })).map((n) => n.id)).toEqual(['n1']);
  });

  it('crée la table des réglages', async () => {
    const { repos } = await setup();
    expect(await repos.settings.get('x')).toBeNull();
    await repos.settings.set('x', '1');
    await repos.settings.set('x', '2');
    expect(await repos.settings.get('x')).toBe('2');
  });
});
