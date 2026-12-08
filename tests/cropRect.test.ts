import { dragRect, MIN_SIZE } from '../src/domain/cropRect';

const bounds = { x: 10, y: 20, w: 300, h: 200 };

describe('dragRect', () => {
  it('déplace le cadre sans sortir de l’image', () => {
    const start = { x: 10, y: 20, w: 100, h: 100 };
    expect(dragRect(start, 'move', 50, 30, bounds)).toEqual({ x: 60, y: 50, w: 100, h: 100 });
    expect(dragRect(start, 'move', 1000, 1000, bounds)).toEqual({ x: 210, y: 120, w: 100, h: 100 });
    expect(dragRect(start, 'move', -50, -50, bounds)).toEqual(start);
  });

  it('redimensionne par les coins, dans les limites de l’image', () => {
    const start = { x: 10, y: 20, w: 300, h: 200 };
    expect(dragRect(start, 'tl', 40, 30, bounds)).toEqual({ x: 50, y: 50, w: 260, h: 170 });
    expect(dragRect(start, 'br', -100, -50, bounds)).toEqual({ x: 10, y: 20, w: 200, h: 150 });
    expect(dragRect(start, 'br', 100, 100, bounds)).toEqual(start);
  });

  it('garde une taille minimale', () => {
    const start = { x: 10, y: 20, w: 300, h: 200 };
    const r = dragRect(start, 'tr', -1000, 1000, bounds);
    expect(r.w).toBe(MIN_SIZE);
    expect(r.h).toBe(MIN_SIZE);
    expect(r.x).toBe(10);
  });
});
