/** Géométrie du cadre de recadrage (coordonnées écran). */
export type Rect = { x: number; y: number; w: number; h: number };
export type Handle = 'move' | 'tl' | 'tr' | 'bl' | 'br';

/** Taille minimale du cadre, en points. */
export const MIN_SIZE = 48;

/** Calcule le nouveau cadre après un glissement de `dx`, `dy` sur une poignée. */
export function dragRect(start: Rect, handle: Handle, dx: number, dy: number, bounds: Rect): Rect {
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  const right = bounds.x + bounds.w;
  const bottom = bounds.y + bounds.h;
  if (handle === 'move') {
    return {
      ...start,
      x: clamp(start.x + dx, bounds.x, right - start.w),
      y: clamp(start.y + dy, bounds.y, bottom - start.h),
    };
  }
  let { x, y } = start;
  let x2 = start.x + start.w;
  let y2 = start.y + start.h;
  if (handle === 'tl' || handle === 'bl') x = clamp(start.x + dx, bounds.x, x2 - MIN_SIZE);
  if (handle === 'tr' || handle === 'br') x2 = clamp(x2 + dx, x + MIN_SIZE, right);
  if (handle === 'tl' || handle === 'tr') y = clamp(start.y + dy, bounds.y, y2 - MIN_SIZE);
  if (handle === 'bl' || handle === 'br') y2 = clamp(y2 + dy, y + MIN_SIZE, bottom);
  return { x, y, w: x2 - x, h: y2 - y };
}
