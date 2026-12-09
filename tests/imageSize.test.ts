import { MAX_IMAGE_SIDE, planImage } from '../src/domain/imageSize';

describe('réduction des photos à l’import', () => {
  it('réduit une photo d’appareil (4000 × 3000) à 2048 px de large', () => {
    expect(planImage(4000, 3000, 'jpg')).toEqual({ kind: 'convert', width: 2048, height: 1536, format: 'jpeg' });
  });

  it('réduit aussi une photo en hauteur, en gardant ses proportions', () => {
    expect(planImage(3000, 4000, 'jpeg')).toEqual({ kind: 'convert', width: 1536, height: 2048, format: 'jpeg' });
  });

  it('garde telle quelle une image déjà assez petite', () => {
    expect(planImage(1200, 800, 'jpg')).toEqual({ kind: 'keep' });
    expect(planImage(MAX_IMAGE_SIDE, MAX_IMAGE_SIDE, 'webp')).toEqual({ kind: 'keep' });
  });

  it('un PNG reste un PNG (transparence)', () => {
    expect(planImage(5000, 1000, 'PNG')).toMatchObject({ kind: 'convert', format: 'png', width: 2048 });
  });

  it('un GIF n’est jamais converti (animation)', () => {
    expect(planImage(5000, 5000, 'gif')).toEqual({ kind: 'keep' });
  });

  it('un format inhabituel est converti en JPEG même petit', () => {
    expect(planImage(800, 600, 'heic')).toEqual({ kind: 'convert', width: 800, height: 600, format: 'jpeg' });
  });
});
