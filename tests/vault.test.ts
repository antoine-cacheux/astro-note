import { exportArchive, importArchive } from '../src/backup/backup';
import { BackupError, packArchive, unpackArchive } from '../src/backup/archive';
import { ValidationError } from '../src/domain/models';
import {
  createMasterKey,
  fromBase64,
  isMasterKeyOf,
  parseKeyRecord,
  toBase64,
  unwrapMasterKey,
  VaultError,
  wrapMasterKey,
} from '../src/vault/vaultCrypto';
import { createVaultRepo, SETTING_VAULT_KEY } from '../src/vault/vaultRepo';
import { cryptoDeps, FAST_KDF, memoryFiles } from './helpers/memory';
import { setup } from './helpers/nodeDb';

const CODE = 'secret42';

/** Téléphone avec un Coffre (paramètres scrypt allégés). */
async function phoneWithVault(prefix = 'id', initialFiles: Record<string, number[]> = {}) {
  const ctx = await setup(prefix);
  const files = memoryFiles(initialFiles);
  const session: { key: Uint8Array | null } = { key: null };
  const vault = createVaultRepo(ctx.db, ctx.deps, cryptoDeps, files, () => session.key);
  const { masterKey, record } = await createMasterKey(CODE, cryptoDeps, { kdf: FAST_KDF });
  await ctx.repos.settings.set(SETTING_VAULT_KEY, JSON.stringify(record));
  session.key = masterKey;
  return { ...ctx, files, vault, session, record };
}

/** Tout le contenu de la base, en texte (pour vérifier qu'aucun secret n'y est en clair). */
async function dumpDb(db: Awaited<ReturnType<typeof setup>>['db']): Promise<string> {
  const tables = ['notes', 'vault_notes', 'tags', 'note_images', 'settings'];
  const rows = await Promise.all(tables.map((t) => db.all(`SELECT * FROM ${t}`)));
  return JSON.stringify(rows);
}

describe('clés du Coffre', () => {
  it('base64 aller-retour', () => {
    for (const n of [0, 1, 2, 3, 4, 31, 32, 100]) {
      const bytes = cryptoDeps.randomBytes(n);
      expect(fromBase64(toBase64(bytes))).toEqual(bytes);
    }
    expect(toBase64(new TextEncoder().encode('Coffre'))).toBe(Buffer.from('Coffre').toString('base64'));
  });

  it('retrouve la clé avec le bon code et refuse un mauvais code', async () => {
    const { masterKey, record } = await createMasterKey(CODE, cryptoDeps, { kdf: FAST_KDF });
    expect(await unwrapMasterKey(CODE, record, cryptoDeps)).toEqual(masterKey);
    await expect(unwrapMasterKey('mauvais', record, cryptoDeps)).rejects.toThrow(VaultError);
    expect(JSON.stringify(record)).not.toContain(toBase64(masterKey));
  });

  it('impose un code de 6 caractères minimum', async () => {
    await expect(createMasterKey('12345', cryptoDeps, { kdf: FAST_KDF })).rejects.toThrow(ValidationError);
  });

  it('changer de code garde la même clé (rien à rechiffrer)', async () => {
    const { masterKey, record } = await createMasterKey(CODE, cryptoDeps, { kdf: FAST_KDF });
    const next = await wrapMasterKey(masterKey, record.keyId, 'nouveau-code', cryptoDeps, { kdf: FAST_KDF });
    expect(next.keyId).toBe(record.keyId);
    expect(await unwrapMasterKey('nouveau-code', next, cryptoDeps)).toEqual(masterKey);
    await expect(unwrapMasterKey(CODE, next, cryptoDeps)).rejects.toThrow(VaultError);
  });

  it("reconnaît la clé de son Coffre (clé lue avec l'empreinte)", async () => {
    const a = await createMasterKey(CODE, cryptoDeps, { kdf: FAST_KDF });
    const b = await createMasterKey(CODE, cryptoDeps, { kdf: FAST_KDF });
    expect(await isMasterKeyOf(a.masterKey, a.record, cryptoDeps)).toBe(true);
    expect(await isMasterKeyOf(b.masterKey, a.record, cryptoDeps)).toBe(false);
  });

  it('refuse un enregistrement de clé trafiqué', () => {
    expect(parseKeyRecord(null)).toBeNull();
    expect(parseKeyRecord('pas du json')).toBeNull();
    expect(
      parseKeyRecord(JSON.stringify({ v: 1, keyId: 'a', salt: 'a', wrapped: 'a', check: 'a', kdf: { logN: 30, r: 8, p: 1 } })),
    ).toBeNull();
  });
});

describe('notes du Coffre', () => {
  it('rien de lisible en base, et tout se relit avec la clé', async () => {
    const phone = await phoneWithVault();
    const note = await phone.vault.create({ title: 'Codes secrets', body: '<p>Banque : 1234</p>' });
    await phone.vault.addTag(note.id, 'perso');

    const dump = await dumpDb(phone.db);
    expect(dump).not.toContain('Codes secrets');
    expect(dump).not.toContain('Banque');
    expect(dump).not.toContain('perso');

    const read = await phone.vault.getById(note.id);
    expect(read).toMatchObject({ title: 'Codes secrets', body: '<p>Banque : 1234</p>', folderId: null });
    expect(read!.tags).toEqual([{ id: 'perso', name: 'perso' }]);
  });

  it('Coffre fermé : lecture et écriture refusées, mais le nombre de notes reste visible', async () => {
    const phone = await phoneWithVault();
    const note = await phone.vault.create({ title: 'A' });
    phone.session.key = null;
    await expect(phone.vault.getById(note.id)).rejects.toThrow(VaultError);
    await expect(phone.vault.list()).rejects.toThrow(VaultError);
    await expect(phone.vault.create({ title: 'B' })).rejects.toThrow(VaultError);
    expect(await phone.vault.count()).toBe(1);
  });

  it("n'apparaissent ni dans l'accueil, ni dans la recherche, ni dans les étiquettes", async () => {
    const phone = await phoneWithVault();
    await phone.repos.notes.create({ title: 'Visible' });
    const secret = await phone.vault.create({ title: 'Caché', body: '<p>mot rare</p>' });
    await phone.vault.addTag(secret.id, 'urgent');
    expect((await phone.repos.notes.list()).map((n) => n.title)).toEqual(['Visible']);
    expect(await phone.repos.notes.list({ search: 'rare' })).toEqual([]);
    expect(await phone.repos.tags.list()).toEqual([]);
    expect(await phone.repos.folders.countUnfiled()).toBe(1);
  });

  it('recherche dans le Coffre ouvert : accents, casse, plusieurs mots, étiquette', async () => {
    const phone = await phoneWithVault();
    await phone.vault.create({ title: 'Été', body: '<p>Vacances à la mer</p>' });
    phone.deps.advance();
    const b = await phone.vault.create({ title: 'Hiver', body: '<p>Ski</p>' });
    await phone.vault.addTag(b.id, 'Sport');
    expect((await phone.vault.list()).map((n) => n.title)).toEqual(['Hiver', 'Été']);
    expect((await phone.vault.list({ search: 'ete MER' })).map((n) => n.title)).toEqual(['Été']);
    expect((await phone.vault.list({ search: 'ete ski' })).map((n) => n.title)).toEqual([]);
    expect((await phone.vault.list({ tag: 'sport' })).map((n) => n.title)).toEqual(['Hiver']);
    expect(await phone.vault.tagNames()).toEqual(['Sport']);
  });

  it('modifier, étiquettes, note vide, suppression', async () => {
    const phone = await phoneWithVault();
    const note = await phone.vault.create();
    expect(await phone.vault.isEmpty(note.id)).toBe(true);
    phone.deps.advance(5000);
    const updated = await phone.vault.update(note.id, { title: 'Titre', bgColor: '#FFF4C2' });
    expect(updated.updatedAt).toBe(note.updatedAt + 5000);
    expect(updated.createdAt).toBe(note.createdAt);
    expect(await phone.vault.isEmpty(note.id)).toBe(false);

    await phone.vault.addTag(note.id, '#Perso');
    await phone.vault.addTag(note.id, 'perso'); // doublon (casse) ignoré
    expect((await phone.vault.getById(note.id))!.tags.map((t) => t.name)).toEqual(['Perso']);
    await phone.vault.removeTag(note.id, 'Perso');
    expect((await phone.vault.getById(note.id))!.tags).toEqual([]);

    await phone.vault.remove(note.id);
    expect(await phone.vault.getById(note.id)).toBeNull();
    expect(await phone.vault.count()).toBe(0);
  });

  it('un chiffré copié sur une autre note est refusé', async () => {
    const phone = await phoneWithVault();
    const a = await phone.vault.create({ title: 'A' });
    const b = await phone.vault.create({ title: 'B' });
    const row = await phone.db.get<{ data: string }>('SELECT data FROM vault_notes WHERE id = ?', [a.id]);
    await phone.db.run('UPDATE vault_notes SET data = ? WHERE id = ?', [row!.data, b.id]);
    await expect(phone.vault.getById(b.id)).rejects.toThrow(VaultError);
  });
});

describe('ranger une note dans le Coffre et l’en sortir', () => {
  async function phoneWithNote() {
    const phone = await phoneWithVault('id', { 'images/photo.jpg': [1, 2, 3, 4], 'images/fond.jpg': [7, 7] });
    const folder = await phone.repos.folders.create('Maison');
    const tag = await phone.repos.tags.getOrCreate('privé');
    const note = await phone.repos.notes.create({
      title: 'Passeport',
      body: '<p>Numéro 12AB</p><img src="images/photo.jpg" width="120">',
      folderId: folder.id,
      bgColor: '#FFF4C2',
      bgImage: 'images/fond.jpg',
    });
    await phone.repos.tags.addToNote(note.id, tag.id);
    return { ...phone, folder, note: (await phone.repos.notes.getById(note.id))! };
  }

  it('entrée : note chiffrée (même identifiant), images chiffrées, originaux effacés', async () => {
    const phone = await phoneWithNote();
    await phone.vault.moveIn(phone.note.id);

    expect(await phone.repos.notes.getById(phone.note.id)).toBeNull();
    expect(await phone.db.all('SELECT * FROM note_images')).toEqual([]);
    expect(phone.files.store.has('images/photo.jpg')).toBe(false);
    expect(phone.files.store.has('images/fond.jpg')).toBe(false);
    // Image chiffrée (contenu différent) + copie déchiffrée tant que le Coffre est ouvert.
    expect(phone.files.store.get('vault/photo.jpg')).not.toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(phone.files.store.get('vault-open/photo.jpg')).toEqual(new Uint8Array([1, 2, 3, 4]));

    const dump = await dumpDb(phone.db);
    expect(dump).not.toContain('Passeport');
    expect(dump).not.toContain('12AB');

    const inVault = (await phone.vault.getById(phone.note.id))!;
    expect(inVault).toMatchObject({
      title: 'Passeport',
      body: '<p>Numéro 12AB</p><img src="vault-open/photo.jpg" width="120">',
      bgColor: '#FFF4C2',
      bgImage: 'vault-open/fond.jpg',
      createdAt: phone.note.createdAt,
      updatedAt: phone.note.updatedAt,
    });
    expect(inVault.tags.map((t) => t.name)).toEqual(['privé']);
    expect(inVault.images.map((i) => i.filePath)).toEqual(['vault-open/photo.jpg']);
  });

  it('épinglage dans le Coffre : en tête de liste, conservé à l’entrée et à la sortie', async () => {
    const phone = await phoneWithNote();
    await phone.repos.notes.setPinned(phone.note.id, true);
    await phone.vault.moveIn(phone.note.id);
    phone.deps.advance();
    const other = await phone.vault.create({ title: 'Autre' });
    let list = await phone.vault.list();
    expect(list.map((n) => n.id)).toEqual([phone.note.id, other.id]);
    expect(list[0].pinned).toBe(true);

    await phone.vault.setPinned(phone.note.id, false);
    list = await phone.vault.list();
    expect(list.map((n) => n.id)).toEqual([other.id, phone.note.id]);

    await phone.vault.setPinned(phone.note.id, true);
    await phone.vault.moveOut(phone.note.id, null);
    expect((await phone.repos.notes.getById(phone.note.id))?.pinned).toBe(true);
  });

  it('images déchiffrées à la demande (Coffre rouvert)', async () => {
    const phone = await phoneWithNote();
    await phone.vault.moveIn(phone.note.id);
    phone.files.store.delete('vault-open/photo.jpg'); // Coffre refermé : dossier effacé
    await phone.vault.openFiles(['vault-open/photo.jpg', null, 'vault-open/absente.jpg']);
    expect(phone.files.store.get('vault-open/photo.jpg')).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it('sortie : note en clair restaurée dans le dossier choisi, avec étiquettes et images', async () => {
    const phone = await phoneWithNote();
    await phone.vault.moveIn(phone.note.id);
    await phone.vault.moveOut(phone.note.id, phone.folder.id);

    expect(await phone.vault.count()).toBe(0);
    const back = (await phone.repos.notes.getById(phone.note.id))!;
    expect(back).toMatchObject({
      title: 'Passeport',
      body: '<p>Numéro 12AB</p><img src="images/photo.jpg" width="120">',
      folderId: phone.folder.id,
      bgImage: 'images/fond.jpg',
      createdAt: phone.note.createdAt,
    });
    expect(back.tags.map((t) => t.name)).toEqual(['privé']);
    expect(back.images.map((i) => i.filePath)).toEqual(['images/photo.jpg']);
    expect(phone.files.store.get('images/photo.jpg')).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect([...phone.files.store.keys()].filter((p) => p.startsWith('vault'))).toEqual([]);
    expect((await phone.repos.notes.list({ search: '12ab' })).length).toBe(1);
  });

  it('nouvelle image ajoutée dans le Coffre, puis ménage des images orphelines', async () => {
    const phone = await phoneWithVault();
    const note = await phone.vault.create({ title: 'A' });
    phone.files.store.set('vault-open/new.jpg', new Uint8Array([5, 5]));
    await phone.vault.sealOpenFile('vault-open/new.jpg');
    phone.files.store.set('vault-open/gone.jpg', new Uint8Array([6]));
    await phone.vault.sealOpenFile('vault-open/gone.jpg');
    await phone.vault.update(note.id, { body: '<img src="vault-open/new.jpg">' });

    expect(await phone.vault.deleteOrphanFiles()).toBe(1);
    expect(phone.files.store.has('vault/new.jpg')).toBe(true);
    expect(phone.files.store.has('vault/gone.jpg')).toBe(false);

    const removed = await phone.vault.remove(note.id);
    expect(removed.sort()).toEqual(['vault-open/new.jpg', 'vault/new.jpg']);
  });
});

describe('sauvegarde avec Coffre', () => {
  async function phoneWithSecrets() {
    const phone = await phoneWithVault('id', { 'images/p.jpg': [1, 2] });
    await phone.repos.notes.create({ title: 'Courses' });
    const note = await phone.repos.notes.create({ title: 'Secret', body: '<img src="images/p.jpg">' });
    await phone.vault.moveIn(note.id);
    return { ...phone, secretId: note.id };
  }

  it("le Coffre reste chiffré dans l'archive, et revient à l'identique avec « Tout remplacer »", async () => {
    const phone = await phoneWithSecrets();
    const { archive, noteCount } = await exportArchive(phone.db, phone.files, 1);
    expect(noteCount).toBe(1);
    expect(new TextDecoder().decode(archive)).not.toContain('Secret');

    const fresh = await setup('fresh');
    const files = memoryFiles();
    const summary = await importArchive(fresh.db, files, archive, 'replace', fresh.deps);
    expect(summary.vaultNotesAdded).toBe(1);
    expect(files.store.get('vault/p.jpg')).toEqual(phone.files.store.get('vault/p.jpg'));

    // Même code qu'à la sauvegarde.
    const record = parseKeyRecord(await fresh.repos.settings.get(SETTING_VAULT_KEY))!;
    const key = await unwrapMasterKey(CODE, record, cryptoDeps);
    const vault = createVaultRepo(fresh.db, fresh.deps, cryptoDeps, files, () => key);
    expect((await vault.getById(phone.secretId))!.title).toBe('Secret');
    await vault.openFiles(['vault-open/p.jpg']);
    expect(files.store.get('vault-open/p.jpg')).toEqual(new Uint8Array([1, 2]));
  });

  it('une sauvegarde antérieure à la V1.4 laisse le Coffre du téléphone intact', async () => {
    const phone = await phoneWithSecrets();
    const old = await setup('old');
    await old.repos.notes.create({ title: 'Ancienne' });
    const { archive } = await exportArchive(old.db, memoryFiles(), 1);
    // Une ancienne version n'écrivait pas la section « vault ».
    const { data } = unpackArchive(archive);
    delete data.vault;
    await importArchive(phone.db, phone.files, packArchive(data, new Map(), 1), 'replace', phone.deps);
    expect(await phone.vault.count()).toBe(1);
    expect((await phone.vault.getById(phone.secretId))!.title).toBe('Secret');
  });

  it('refuse de remplacer par une sauvegarde vide un téléphone dont seul le Coffre contient des notes', async () => {
    const phone = await phoneWithVault();
    await phone.vault.create({ title: 'Seule note' });
    const empty = await setup('empty');
    const { archive } = await exportArchive(empty.db, memoryFiles(), 1);
    await expect(importArchive(phone.db, phone.files, archive, 'replace', phone.deps)).rejects.toThrow(BackupError);
    expect(await phone.vault.count()).toBe(1);
  });

  it('fusion sur un téléphone sans Coffre : le Coffre est repris (même code)', async () => {
    const phone = await phoneWithSecrets();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    const fresh = await setup('fresh');
    const summary = await importArchive(fresh.db, memoryFiles(), archive, 'merge', fresh.deps);
    expect(summary).toMatchObject({ notesAdded: 1, vaultNotesAdded: 1, vaultNotesSkipped: 0 });
    expect(await fresh.repos.settings.get(SETTING_VAULT_KEY)).toBe(JSON.stringify(phone.record));
  });

  it('fusion du même Coffre : seules les notes absentes sont ajoutées', async () => {
    const phone = await phoneWithSecrets();
    const { archive } = await exportArchive(phone.db, phone.files, 1);
    await phone.vault.create({ title: 'Après la sauvegarde' });
    const summary = await importArchive(phone.db, phone.files, archive, 'merge', phone.deps);
    expect(summary.vaultNotesAdded).toBe(0);
    expect(await phone.vault.count()).toBe(2);
  });

  it('fusion d’un autre Coffre : ignorée sans son code, rechiffrée avec', async () => {
    const source = await phoneWithSecrets();
    const { archive } = await exportArchive(source.db, source.files, 1);
    const target = await phoneWithVault('other');

    const skipped = await importArchive(target.db, target.files, archive, 'merge', target.deps);
    expect(skipped).toMatchObject({ vaultNotesAdded: 0, vaultNotesSkipped: 1 });
    expect(await target.vault.count()).toBe(0);

    const target2 = await phoneWithVault('other2');
    const from = await unwrapMasterKey(CODE, source.record, cryptoDeps);
    const merged = await importArchive(target2.db, target2.files, archive, 'merge', target2.deps, {
      vaultRekey: { from, to: target2.session.key!, crypto: cryptoDeps },
    });
    expect(merged.vaultNotesAdded).toBe(1);
    // La clé du téléphone n'a pas changé, et la note se lit avec elle.
    expect(await target2.repos.settings.get(SETTING_VAULT_KEY)).toBe(JSON.stringify(target2.record));
    expect((await target2.vault.getById(source.secretId))!.title).toBe('Secret');
    await target2.vault.openFiles(['vault-open/p.jpg']);
    expect(target2.files.store.get('vault-open/p.jpg')).toEqual(new Uint8Array([1, 2]));
  });
});
