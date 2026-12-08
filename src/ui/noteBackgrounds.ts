/** Couleurs de fond proposées pour une note (teintes douces, texte toujours lisible). */
export const NOTE_COLORS: { name: string; value: string }[] = [
  { name: 'Corail', value: '#F8C9C3' },
  { name: 'Pêche', value: '#FADCC5' },
  { name: 'Sable', value: '#FBF0BE' },
  { name: 'Menthe', value: '#DCF0D2' },
  { name: 'Lagon', value: '#C9E6E0' },
  { name: 'Ciel', value: '#D6E6F2' },
  { name: 'Lavande', value: '#E1D7EE' },
  { name: 'Rose', value: '#F5DDE6' },
  { name: 'Lin', value: '#ECE5D8' },
  { name: 'Ardoise', value: '#E3E6EA' },
];

/** Voile posé sur une photo de fond pour garder le texte lisible. */
export function photoVeil(bgColor: string | null): string {
  return `${bgColor ?? '#FFFFFF'}C7`; // ~78 % d'opacité
}
