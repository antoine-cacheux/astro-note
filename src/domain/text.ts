/**
 * Normalise un texte pour la recherche : minuscules, sans accents,
 * espaces compactés. « Été à Noël » → « ete a noel ».
 */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Échappe %, _ et \ pour une clause LIKE ... ESCAPE '\'. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => '\\' + c);
}

/** Nom de dossier / d'étiquette : espaces compactés, bornes retirées. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}
