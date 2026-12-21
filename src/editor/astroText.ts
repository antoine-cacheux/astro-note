/**
 * Fonctions de texte de l'éditeur, sans dépendance (testées avec Jest, utilisées
 * dans la page web de l'éditeur).
 */

/**
 * Texte normalisé pour la recherche (minuscules, sans accents), avec pour chaque
 * caractère normalisé sa position dans le texte d'origine.
 */
export function normalizeForSearch(text: string): { text: string; map: number[] } {
  let out = '';
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const folded = text[i]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    for (const ch of folded) {
      out += ch;
      map.push(i);
    }
  }
  return { text: out, map };
}

/**
 * Occurrences de `query` dans `text`, sans tenir compte de la casse ni des
 * accents. Renvoie des intervalles [début, fin[ dans le texte d'origine.
 */
export function findMatches(text: string, query: string): { from: number; to: number }[] {
  const q = normalizeForSearch(query.trim()).text;
  if (!q) return [];
  const { text: hay, map } = normalizeForSearch(text);
  const result: { from: number; to: number }[] = [];
  let at = hay.indexOf(q);
  while (at !== -1) {
    const from = map[at];
    let to = map[at + q.length - 1] + 1;
    // Accents écrits à part (caractères combinants) : ils font partie de la lettre trouvée.
    while (to < text.length && /[\u0300-\u036f]/.test(text[to])) to++;
    result.push({ from, to });
    at = hay.indexOf(q, at + q.length);
  }
  return result;
}

/**
 * Numéros de téléphone (formats français et internationaux courants) :
 * « 06 12 34 56 78 », « 06.12.34.56.78 », « +33 6 12 34 56 78 », « 0612345678 ».
 */
const PHONE = /(?<![\w+])(?:\+\d{2,3}[ .-]?\d(?:[ .-]?\d{2}){4}|0\d(?:[ .-]?\d{2}){4})(?![\w])/g;

export function findPhoneNumbers(text: string): { from: number; to: number; tel: string }[] {
  const result: { from: number; to: number; tel: string }[] = [];
  for (const m of text.matchAll(PHONE)) {
    const from = m.index ?? 0;
    result.push({ from, to: from + m[0].length, tel: m[0].replace(/[ .-]/g, '') });
  }
  return result;
}

/**
 * Nouvel ordre des éléments d'une liste de cases : ceux à faire d'abord, puis
 * ceux cochés, chacun dans son ordre d'origine. Renvoie null si l'ordre est déjà bon.
 */
export function sortedTaskOrder(checked: boolean[]): number[] | null {
  const todo = checked.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  const done = checked.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
  const order = [...todo, ...done];
  return order.every((v, i) => v === i) ? null : order;
}
