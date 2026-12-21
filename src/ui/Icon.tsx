// Import direct : passer par « @expo/vector-icons » embarquerait toutes ses polices (~4,5 Mo).
import createIconSet from '@expo/vector-icons/createIconSet';
import type { ComponentProps } from 'react';
import glyphs from './iconGlyphs.json';

/**
 * Icônes de l'app : Material Symbols *Rounded* (angles arrondis), en contour par
 * défaut, pleines avec `filled`. Les noms sont ceux de Material Icons
 * (« delete-outline », « more-vert »). Police réduite aux icônes utilisées :
 * après avoir ajouté un nom, relancer scripts/build-icons.py (voir README).
 */
const Outline = createIconSet(glyphs, 'AstroSymbols', require('../../assets/fonts/AstroSymbols.ttf'));
const Filled = createIconSet(glyphs, 'AstroSymbolsFill', require('../../assets/fonts/AstroSymbolsFill.ttf'));

export type IconName = keyof typeof glyphs;

type Props = Omit<ComponentProps<typeof Outline>, 'name'> & { name: IconName; filled?: boolean };

function Icon({ filled, ...props }: Props) {
  return filled ? <Filled {...props} /> : <Outline {...props} />;
}
Icon.glyphMap = glyphs;

export default Icon;
