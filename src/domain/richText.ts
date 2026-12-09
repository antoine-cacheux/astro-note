/**
 * Le texte des notes est stocké en HTML (produit par l'éditeur TipTap).
 * La recherche, les extraits et le test « note vide » utilisent le texte brut.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

/**
 * Fin(s) de bloc consécutive(s) (ex. « </p></li></ul> ») ou saut de ligne → un « \n ».
 * Un paragraphe vide (« <p></p> ») reste une ligne vide.
 */
const BLOCK_BREAK = /(?:<\/(?:p|h[1-6]|li|blockquote|div|pre|ul|ol)\s*>\s*)+|<br\s*\/?>/gi;

export function htmlToPlainText(html: string): string {
  return decodeEntities(html.replace(BLOCK_BREAK, '\n').replace(/<[^>]*>/g, ''))
    .replace(/ /g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Convertit du texte brut (notes de la V1) en paragraphes HTML. */
export function plainTextToHtml(text: string): string {
  if (!text.trim()) return '';
  return text
    .split('\n')
    .map((line) => (line ? `<p>${escapeHtml(line)}</p>` : '<p></p>'))
    .join('');
}

/**
 * Chemins des images insérées dans le texte, dans l'ordre, sans doublon.
 * `dir` : dossier des images (« images » pour les notes, « vault-open » pour
 * les notes du Coffre, dont les images déchiffrées y sont placées).
 */
export function extractImagePaths(html: string, dir = 'images'): string[] {
  const imgSrc = new RegExp(`<img\\b[^>]*?\\ssrc="(${dir}\\/[^"?#]+)[^"]*"`, 'gi');
  const paths: string[] = [];
  for (const match of html.matchAll(imgSrc)) {
    if (!paths.includes(match[1])) paths.push(match[1]);
  }
  return paths;
}

/** Balises <img> pour des images stockées dans le dossier de l'app. */
export function imagesToHtml(paths: string[]): string {
  return paths.map((p) => `<img src="${escapeHtml(p)}">`).join('');
}
