/**
 * Dessins des icônes propres aux thèmes Pixel et Zone.
 * Fichier sans dépendance à React Native : il est testé directement.
 */

export type ThemeIconName = 'home' | 'folders' | 'settings' | 'add' | 'trash' | 'lock' | 'folder' | 'inbox' | 'newFolder';

export const THEME_ICON_NAMES: ThemeIconName[] = [
  'home',
  'folders',
  'settings',
  'add',
  'trash',
  'lock',
  'folder',
  'inbox',
  'newFolder',
];

// ---------------------------------------------------------------- Pixel (12 × 12)
// « # » = pixel plein, « o » = pixel en demi-teinte, « . » = vide.

export const PIXEL_ART: Record<ThemeIconName, string[]> = {
  // Cartouche de jeu : coin coupé, étiquette, rainures.
  home: [
    '.########...',
    '.#.......#..',
    '.#.######.#.',
    '.#.#oooo#.#.',
    '.#.#oooo#.#.',
    '.#.#oooo#.#.',
    '.#.######.#.',
    '.#........#.',
    '.#........#.',
    '.#.#.#.#..#.',
    '.##########.',
    '............',
  ],
  // Étagère de cartouches empilées.
  folders: [
    '.##########.',
    '.#.oooooo.#.',
    '.##########.',
    '............',
    '.##########.',
    '.#.oooooo.#.',
    '.##########.',
    '............',
    '.##########.',
    '.#.oooooo.#.',
    '.##########.',
    '............',
  ],
  // Croix directionnelle.
  settings: [
    '....####....',
    '....##o#....',
    '....####....',
    '....####....',
    '############',
    '#o###oo###o#',
    '#####oo#####',
    '############',
    '....####....',
    '....####....',
    '....#o##....',
    '....####....',
  ],
  add: [
    '............',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '.##########.',
    '.##########.',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '.....##.....',
    '............',
  ],
  trash: [
    '....####....',
    '.##########.',
    '............',
    '..########..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '..#.#..#.#..',
    '..########..',
    '............',
  ],
  lock: [
    '...######...',
    '..##....##..',
    '..#......#..',
    '..#......#..',
    '.##########.',
    '.##########.',
    '.####..####.',
    '.####..####.',
    '.#####.####.',
    '.##########.',
    '.##########.',
    '............',
  ],
  folder: [
    '............',
    '.####.......',
    '.#..#######.',
    '.#........#.',
    '.##########.',
    '.#oooooooo#.',
    '.#oooooooo#.',
    '.#oooooooo#.',
    '.#oooooooo#.',
    '.##########.',
    '............',
    '............',
  ],
  inbox: [
    '............',
    '..########..',
    '..#......#..',
    '.##......##.',
    '.#........#.',
    '.#........#.',
    '.###....###.',
    '.#.#....#.#.',
    '.#.######.#.',
    '.#........#.',
    '.##########.',
    '............',
  ],
  newFolder: [
    '............',
    '.####.......',
    '.#..#######.',
    '.#........#.',
    '.##########.',
    '.#...##...#.',
    '.#.######.#.',
    '.#.######.#.',
    '.#...##...#.',
    '.##########.',
    '............',
    '............',
  ],
};

export interface PixelRun {
  x: number;
  y: number;
  w: number;
  /** Demi-teinte. */
  soft: boolean;
}

/** Regroupe les pixels voisins d'une même ligne en rectangles (moins d'éléments à dessiner). */
export function pixelRuns(art: string[]): PixelRun[] {
  const runs: PixelRun[] = [];
  art.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '#' || ch === 'o') {
        let end = x;
        while (end < row.length && row[end] === ch) end++;
        runs.push({ x, y, w: end - x, soft: ch === 'o' });
        x = end;
      } else {
        x++;
      }
    }
  });
  return runs;
}

// ---------------------------------------------------------------- Zone (24 × 24)

/** Cercle sous forme de tracé SVG (pour les remplissages « evenodd »). */
function circle(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** Trèfle de radioactivité : un disque central et trois pales de 60°. */
function trefoil() {
  const c = 12;
  const inner = 3.4;
  const outer = 10.5;
  const point = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  const blades = [90, 210, 330].map((mid) => {
    const a0 = mid - 30;
    const a1 = mid + 30;
    return `M${point(inner, a0)}L${point(outer, a0)}A${outer} ${outer} 0 0 1 ${point(outer, a1)}L${point(inner, a1)}A${inner} ${inner} 0 0 0 ${point(inner, a0)}Z`;
  });
  return [...blades, circle(c, c, 2)].join('');
}

export interface ZonePath {
  d: string;
  evenOdd?: boolean;
}

export const ZONE_ART: Record<ThemeIconName, ZonePath[]> = {
  home: [{ d: trefoil() }],
  // Caisse de munitions : couvercle, sangle en diagonale, poignées.
  folders: [
    { d: 'M2 5H22V20H2Z M4 7H20V8.5H4Z M4 10.5H20V18H4Z', evenOdd: true },
    { d: 'M4 10.5H6.5L20 16V18H17.5L4 12.5Z' },
    { d: 'M0.5 11H2V15H0.5Z M22 11H23.5V15H22Z' },
  ],
  // Masque à gaz : sangles, deux grands oculaires cerclés, cartouche filtrante rainurée.
  settings: [
    {
      d:
        'M12 1.5C6.8 1.5 4 5.3 4 9.8C4 13.2 5.6 15.6 8 16.6H16C18.4 15.6 20 13.2 20 9.8C20 5.3 17.2 1.5 12 1.5Z' +
        circle(8.6, 9.2, 2.9) +
        circle(15.4, 9.2, 2.9),
      evenOdd: true,
    },
    { d: circle(8.6, 9.2, 1.9) + circle(8.6, 9.2, 1.2) + circle(15.4, 9.2, 1.9) + circle(15.4, 9.2, 1.2), evenOdd: true },
    { d: 'M0.8 7.5H4.2V9.3H0.8Z M19.8 7.5H23.2V9.3H19.8Z' },
    { d: 'M8.2 17.2H15.8V23H8.2Z M9.6 18.6H14.4V19.4H9.6Z M9.6 20.4H14.4V21.2H9.6Z', evenOdd: true },
  ],
  add: [{ d: 'M9.8 3.5H14.2V9.8H20.5V14.2H14.2V20.5H9.8V14.2H3.5V9.8H9.8Z' }],
  // Fût métallique cerclé.
  trash: [
    { d: 'M5 3H19V21H5Z M7 5H17V8H7Z M7 9.6H17V14.4H7Z M7 16H17V19H7Z', evenOdd: true },
    { d: 'M4 1.8H20V3.4H4Z M4 20.6H20V22.2H4Z' },
  ],
  // Porte de bunker : volant et gonds.
  lock: [
    { d: circle(12, 12, 10.5) + circle(12, 12, 8.6), evenOdd: true },
    { d: circle(12, 12, 5.2) + circle(12, 12, 3.8), evenOdd: true },
    { d: circle(12, 12, 1.5) },
    { d: 'M11.3 4H12.7V20H11.3Z M4 11.3H20V12.7H4Z' },
    { d: 'M0 6.5H2.6V9H0Z M0 15H2.6V17.5H0Z' },
  ],
  // Chemise cartonnée avec lignes de rapport.
  folder: [
    { d: 'M2 4.5H9.5L11.5 6.5H22V20H2Z M4 9H20V18H4Z', evenOdd: true },
    { d: 'M6 11H14V12.4H6Z M6 14H11V15.4H6Z' },
  ],
  inbox: [
    { d: 'M2 13L5 4H19L22 13V20H2Z M5.6 6H18.4L20.3 12H15L14 14.5H10L9 12H3.7Z M4 14H7.8L8.8 16.5H15.2L16.2 14H20V18H4Z', evenOdd: true },
  ],
  newFolder: [
    { d: 'M2 4.5H9.5L11.5 6.5H22V20H2Z M4 9H20V18H4Z', evenOdd: true },
    { d: 'M11.1 10H12.9V17H11.1Z M8.5 12.6H15.5V14.4H8.5Z' },
  ],
};

/** Rayures d'usure posées sur les icônes Zone (zones effacées). */
export const ZONE_SCRATCHES = ['M3 17L9 21', 'M15 2L21 8', 'M16 19L18 20', 'M2 6L4 5'];
