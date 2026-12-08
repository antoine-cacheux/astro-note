import { migrate, SCHEMA_VERSION } from '../src/db/migrations';
import { extractImagePaths, htmlToPlainText, plainTextToHtml } from '../src/domain/richText';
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

describe('images dans le texte', () => {
  it('extrait les chemins des images de l’app, dans l’ordre et sans doublon', () => {
    const html =
      '<img src="images/b.jpg" width="200"><p>x</p><img class="y" src="images/a.png?v=2">' +
      '<img src="images/b.jpg"><img src="https://exemple.fr/x.jpg"><img src="file:///autre.jpg">';
    expect(extractImagePaths(html)).toEqual(['images/b.jpg', 'images/a.png']);
  });
});

describe('migration v2 → v3', () => {
  it('place les images existantes en tête du texte, dans leur ordre, et ajoute le fond', async () => {
    const db = createNodeDb();
    await migrate(db, 2);
    await db.exec(`
      INSERT INTO notes (id, title, body, body_text, search_text, created_at, updated_at)
        VALUES ('n1', 'Photos', '<p>Texte</p>', 'Texte', 'photos texte', 1, 1),
               ('n2', 'Sans image', '<p>Rien</p>', 'Rien', 'sans image rien', 1, 1);
      INSERT INTO note_images (id, note_id, file_path, position, created_at)
        VALUES ('i2', 'n1', 'images/deux.jpg', 1, 1), ('i1', 'n1', 'images/un.jpg', 0, 1);
    `);

    await migrate(db);

    const repos = createRepos(db, createTestDeps());
    const n1 = (await repos.notes.getById('n1'))!;
    expect(n1.body).toBe('<img src="images/un.jpg"><img src="images/deux.jpg"><p>Texte</p>');
    expect(n1.images.map((i) => i.filePath)).toEqual(['images/un.jpg', 'images/deux.jpg']);
    expect(n1).toMatchObject({ bgColor: null, bgImage: null });
    expect((await repos.notes.getById('n2'))!.body).toBe('<p>Rien</p>');
    expect((await repos.notes.list({ search: 'texte' })).map((n) => n.id)).toEqual(['n1']);
  });
});

describe('entités HTML hors limites', () => {
  it('ne plante pas sur une entité numérique invalide', () => {
    expect(htmlToPlainText('<p>a &#99999999; b &#x110000; c &#65;</p>')).toBe('a &#99999999; b &#x110000; c A');
  });
});
