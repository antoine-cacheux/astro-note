import { findMatches, findPhoneNumbers, normalizeForSearch, sortedTaskOrder } from '../src/editor/astroText';

describe('recherche dans une note', () => {
  it('ignore la casse et les accents', () => {
    const text = 'Écrire à Hélène, puis ecrire encore. ÉCRIRE !';
    expect(findMatches(text, 'ecrire').map((m) => text.slice(m.from, m.to))).toEqual(['Écrire', 'ecrire', 'ÉCRIRE']);
    expect(findMatches(text, 'HÉLÈNE').map((m) => text.slice(m.from, m.to))).toEqual(['Hélène']);
  });

  it('garde les positions du texte d’origine avec des caractères décomposés', () => {
    const text = 'cafe\u0301 et cafe';
    const m = findMatches(text, 'café');
    expect(m.map((x) => text.slice(x.from, x.to))).toEqual(['cafe\u0301', 'cafe']);
    expect(normalizeForSearch('Été').text).toBe('ete');
  });

  it('ne trouve rien avec une recherche vide', () => {
    expect(findMatches('abc', '   ')).toEqual([]);
  });

  it('ne compte pas deux fois des occurrences qui se chevauchent', () => {
    expect(findMatches('aaaa', 'aa')).toHaveLength(2);
  });
});

describe('numéros de téléphone', () => {
  it('reconnaît les formats courants', () => {
    const text = 'Appeler le 06 12 34 56 78, le 01.23.45.67.89, le +33 6 12 34 56 78 ou 0612345678.';
    expect(findPhoneNumbers(text).map((p) => p.tel)).toEqual(['0612345678', '0123456789', '+33612345678', '0612345678']);
  });

  it('ignore les nombres qui n’en sont pas', () => {
    expect(findPhoneNumbers('Commande 2026 de 57 cm, code 123456')).toEqual([]);
    expect(findPhoneNumbers('ref A0612345678')).toEqual([]);
  });
});

describe('tri des listes de cases', () => {
  it('met les éléments cochés à la fin, dans leur ordre', () => {
    expect(sortedTaskOrder([true, false, true, false])).toEqual([1, 3, 0, 2]);
  });
  it('ne change rien si l’ordre est déjà bon', () => {
    expect(sortedTaskOrder([false, false, true])).toBeNull();
    expect(sortedTaskOrder([])).toBeNull();
  });
});
