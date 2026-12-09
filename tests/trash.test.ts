import { packArchive, unpackArchive } from '../src/backup/archive';
import { exportArchive, importArchive } from '../src/backup/backup';
import { TRASH_RETENTION_MS, trashDaysLeft } from '../src/domain/models';
import { createMasterKey } from '../src/vault/vaultCrypto';
import { createVaultRepo, SETTING_VAULT_KEY } from '../src/vault/vaultRepo';
import { cryptoDeps, FAST_KDF, memoryFiles } from './helpers/memory';
import { setup } from './helpers/nodeDb';

const DAY = 24 * 60 * 60 * 1000;

async function phone() {
  const ctx = await setup();
  const { repos } = ctx;
  const maison = await repos.folders.create('Maison');
  const urgent = await repos.tags.getOrCreate('urgent');
  const courses = await repos.notes.create({
    title: 'Courses',
    body: '<p>Pain</p><img src="images/photo1.jpg">',
    folderId: maison.id,
  });
  await repos.tags.addToNote(courses.id, urgent.id);
  const idee = await repos.notes.create({ title: 'Idée', body: '<p>Projet</p>' });
  return { ...ctx, maison, urgent, courses, idee };
}

describe('corbeille', () => {
  it('une note mise à la corbeille disparaît des listes, compteurs et recherches', async () => {
    const { repos, maison, urgent, courses, idee } = await phone();
    await repos.notes.trash(courses.id);

    expect((await repos.notes.list()).map((n) => n.id)).toEqual([idee.id]);
    expect(await repos.notes.list({ search: 'pain' })).toEqual([]);
    expect(await repos.notes.list({ tagId: urgent.id })).toEqual([]);
    expect((await repos.folders.getById(maison.id))?.noteCount).toBe(0);
    expect((await repos.tags.list()).find((t) => t.id === urgent.id)?.noteCount).toBe(0);

    const trash = await repos.notes.list({ trash: true });
    expect(trash.map((n) => n.id)).toEqual([courses.id]);
    expect(trash[0].deletedAt).not.toBeNull();
    expect(await repos.notes.countTrash()).toBe(1);
  });

  it('rien n’est effacé : la note restaurée retrouve dossier, étiquettes et images', async () => {
    const { repos, maison, courses } = await phone();
    await repos.notes.trash(courses.id);
    expect((await repos.images.allPaths())).toContain('images/photo1.jpg');

    await repos.notes.restore(courses.id);
    const back = await repos.notes.getById(courses.id);
    expect(back?.deletedAt).toBeNull();
    expect(back?.folderId).toBe(maison.id);
    expect(back?.tags.map((t) => t.name)).toEqual(['urgent']);
    expect(back?.images.map((i) => i.filePath)).toEqual(['images/photo1.jpg']);
    expect(await repos.notes.countTrash()).toBe(0);
  });

  it('remettre à la corbeille ne change pas la date de suppression', async () => {
    const { repos, deps, courses } = await phone();
    await repos.notes.trash(courses.id);
    const first = (await repos.notes.getById(courses.id))!.deletedAt;
    deps.advance(5000);
    await repos.notes.trash(courses.id);
    expect((await repos.notes.getById(courses.id))!.deletedAt).toBe(first);
  });

  it('purge : seules les notes à la corbeille depuis plus de 30 jours sont effacées', async () => {
    const { repos, deps, courses, idee } = await phone();
    await repos.notes.trash(courses.id);
    deps.advance(20 * DAY);
    await repos.notes.trash(idee.id);
    deps.advance(11 * DAY); // courses : 31 jours, idée : 11 jours

    const files = await repos.notes.purgeTrash(deps.now() - TRASH_RETENTION_MS);
    expect(files).toEqual(['images/photo1.jpg']);
    expect(await repos.notes.getById(courses.id)).toBeNull();
    expect((await repos.notes.list({ trash: true })).map((n) => n.id)).toEqual([idee.id]);
    // Les notes actives ne sont jamais touchées
    const active = await repos.notes.create({ title: 'Active' });
    await repos.notes.purgeTrash(deps.now() + 100 * DAY);
    expect(await repos.notes.getById(active.id)).not.toBeNull();
  });

  it('vider la corbeille efface toutes ses notes, et elles seules', async () => {
    const { repos, courses, idee } = await phone();
    await repos.notes.trash(courses.id);
    expect(await repos.notes.purgeTrash()).toEqual(['images/photo1.jpg']);
    expect(await repos.notes.getById(courses.id)).toBeNull();
    expect(await repos.notes.getById(idee.id)).not.toBeNull();
  });

  it('jours restants avant effacement', () => {
    const t = 1_000_000_000_000;
    expect(trashDaysLeft(t, t)).toBe(30);
    expect(trashDaysLeft(t, t + 1)).toBe(30);
    expect(trashDaysLeft(t, t + 29.5 * DAY)).toBe(1);
    expect(trashDaysLeft(t, t + 31 * DAY)).toBe(0);
  });
});

describe('corbeille du Coffre', () => {
  async function phoneWithVault() {
    const ctx = await setup();
    const files = memoryFiles();
    const session: { key: Uint8Array | null } = { key: null };
    const vault = createVaultRepo(ctx.db, ctx.deps, cryptoDeps, files, () => session.key);
    const { masterKey, record } = await createMasterKey('secret42', cryptoDeps, { kdf: FAST_KDF });
    await ctx.repos.settings.set(SETTING_VAULT_KEY, JSON.stringify(record));
    session.key = masterKey;
    return { ...ctx, files, vault, session };
  }

  it('mise à la corbeille, liste, restauration', async () => {
    const { vault } = await phoneWithVault();
    const a = await vault.create({ title: 'Code du portail' });
    const b = await vault.create({ title: 'Banque' });
    await vault.trash(a.id);

    expect((await vault.list()).map((n) => n.id)).toEqual([b.id]);
    expect((await vault.list({ trash: true })).map((n) => n.id)).toEqual([a.id]);
    expect(await vault.count()).toBe(1);
    expect(await vault.count(true)).toBe(2);
    expect(await vault.countTrash()).toBe(1);

    await vault.restore(a.id);
    expect(await vault.countTrash()).toBe(0);
    expect((await vault.getById(a.id))?.deletedAt).toBeNull();
  });

  it('la purge au démarrage fonctionne Coffre fermé', async () => {
    const { vault, session, deps } = await phoneWithVault();
    const a = await vault.create({ title: 'Ancienne' });
    const b = await vault.create({ title: 'Récente' });
    await vault.trash(a.id);
    deps.advance(31 * DAY);
    await vault.trash(b.id);

    session.key = null; // Coffre verrouillé
    expect(await vault.purgeTrash(deps.now() - TRASH_RETENTION_MS)).toEqual([]);
    expect(await vault.count(true)).toBe(1);
    expect(await vault.countTrash()).toBe(1);
  });

  it('Coffre ouvert, vider la corbeille renvoie les images à effacer', async () => {
    const { vault, files } = await phoneWithVault();
    await files.write('vault-open/x.jpg', new Uint8Array([1, 2, 3]));
    await vault.sealOpenFile('vault-open/x.jpg');
    const a = await vault.create({ title: 'Photo', body: '<img src="vault-open/x.jpg">' });
    await vault.trash(a.id);
    expect((await vault.purgeTrash()).sort()).toEqual(['vault-open/x.jpg', 'vault/x.jpg']);
    expect(await vault.count(true)).toBe(0);
  });
});

describe('corbeille et sauvegardes', () => {
  it('export puis restauration complète : la corbeille est conservée, avec ses dates', async () => {
    const { db, repos, courses, idee } = await phone();
    await repos.notes.trash(courses.id);
    const deletedAt = (await repos.notes.getById(courses.id))!.deletedAt;
    const files = memoryFiles({ 'images/photo1.jpg': [1, 2, 3] });
    const { archive } = await exportArchive(db, files, 1);

    const other = await setup('b');
    await importArchive(other.db, memoryFiles(), archive, 'replace', other.deps);
    expect((await other.repos.notes.list()).map((n) => n.id)).toEqual([idee.id]);
    expect((await other.repos.notes.getById(courses.id))?.deletedAt).toBe(deletedAt);
  });

  it('fusion : une note de la corbeille reste dans la corbeille', async () => {
    const { db, repos, courses } = await phone();
    await repos.notes.trash(courses.id);
    const { archive } = await exportArchive(db, memoryFiles({ 'images/photo1.jpg': [1] }), 1);

    const other = await setup('b');
    await other.repos.notes.create({ title: 'Déjà là' });
    await importArchive(other.db, memoryFiles(), archive, 'merge', other.deps);
    expect((await other.repos.notes.list({ trash: true })).map((n) => n.id)).toEqual([courses.id]);
  });

  it('une sauvegarde antérieure à la V1.5 (sans date de corbeille) donne des notes actives', async () => {
    const { db, courses } = await phone();
    const { archive } = await exportArchive(db, memoryFiles({ 'images/photo1.jpg': [1] }), 1);
    // Simule une ancienne sauvegarde : on retire deleted_at du JSON.
    const { data, files } = unpackArchive(archive);
    data.notes = data.notes.map(({ deleted_at: _d, ...n }) => n);
    const old = packArchive(data, files, 1);

    const other = await setup('b');
    await importArchive(other.db, memoryFiles(), old, 'replace', other.deps);
    expect((await other.repos.notes.getById(courses.id))?.deletedAt).toBeNull();
  });

  it('le Coffre garde sa corbeille dans la sauvegarde', async () => {
    const ctx = await setup();
    const files = memoryFiles();
    const session: { key: Uint8Array | null } = { key: null };
    const vault = createVaultRepo(ctx.db, ctx.deps, cryptoDeps, files, () => session.key);
    const { masterKey, record } = await createMasterKey('secret42', cryptoDeps, { kdf: FAST_KDF });
    await ctx.repos.settings.set(SETTING_VAULT_KEY, JSON.stringify(record));
    session.key = masterKey;
    const a = await vault.create({ title: 'Supprimée' });
    await vault.create({ title: 'Gardée' });
    await vault.trash(a.id);
    const { archive } = await exportArchive(ctx.db, files, 1);

    const other = await setup('b');
    await importArchive(other.db, memoryFiles(), archive, 'replace', other.deps);
    const otherVault = createVaultRepo(other.db, other.deps, cryptoDeps, memoryFiles(), () => masterKey);
    expect(await otherVault.countTrash()).toBe(1);
    expect((await otherVault.list({ trash: true })).map((n) => n.title)).toEqual(['Supprimée']);
  });
});
