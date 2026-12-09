/** Plus grand côté d'une image enregistrée dans une note (en pixels). */
export const MAX_IMAGE_SIDE = 2048;

/** Formats gardés tels quels quand l'image est déjà assez petite. */
const KEPT_FORMATS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export type ImagePlan =
  | { kind: 'keep' }
  | { kind: 'convert'; width: number; height: number; format: 'jpeg' | 'png' };

/**
 * Que faire d'une image avant de la ranger dans l'app : la garder telle quelle,
 * ou la réduire (plus grand côté ramené à `max`) et la réenregistrer.
 * - Un GIF est toujours gardé (la conversion perdrait l'animation).
 * - Un PNG reste un PNG (transparence) ; les autres deviennent des JPEG.
 * - Un format inhabituel (HEIC…) est converti en JPEG même s'il est petit.
 */
export function planImage(width: number, height: number, extension: string, max = MAX_IMAGE_SIDE): ImagePlan {
  const ext = extension.toLowerCase();
  if (ext === 'gif') return { kind: 'keep' };
  const longest = Math.max(width, height);
  const tooBig = longest > max;
  if (!tooBig && KEPT_FORMATS.has(ext)) return { kind: 'keep' };
  const scale = tooBig ? max / longest : 1;
  return {
    kind: 'convert',
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    format: ext === 'png' ? 'png' : 'jpeg',
  };
}
