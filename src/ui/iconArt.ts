/**
 * Dessins des icônes propres aux thèmes Pixel et Côté obscur.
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

// ---------------------------------------------------------------- Côté obscur (24 × 24)

/** Cercle sous forme de tracé SVG (pour les remplissages « evenodd »). */
function circle(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** Polygone régulier (hexagone…) centré en (cx, cy). */
function polygon(cx: number, cy: number, r: number, sides: number, startDeg = 0) {
  const pts = Array.from({ length: sides }, (_, i) => {
    const a = ((startDeg + (360 / sides) * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join('L')}Z`;
}

/** Rayons d'un réacteur : six barres fines entre le cœur et l'anneau. */
function spokes() {
  return [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      const n = { x: -Math.sin(a) * 0.55, y: Math.cos(a) * 0.55 };
      const p = (r: number, side: number) =>
        `${(12 + r * Math.cos(a) + side * n.x).toFixed(2)} ${(12 + r * Math.sin(a) + side * n.y).toFixed(2)}`;
      return `M${p(4, 1)}L${p(7.6, 1)}L${p(7.6, -1)}L${p(4, -1)}Z`;
    })
    .join('');
}

export interface DarkPath {
  d: string;
  evenOdd?: boolean;
  /** Partie lumineuse (lame, cœur) : dessinée avec un halo. */
  glow?: boolean;
}

export interface DarkIcon {
  paths: DarkPath[];
  /** Rotation du dessin, en degrés (poignée de sabre posée en diagonale). */
  rotate?: number;
}

export const DARK_ART: Record<ThemeIconName, DarkIcon> = {
  // Poignée de sabre, lame allumée, posée en diagonale.
  home: {
    rotate: 45,
    paths: [
      { d: 'M11.1 0.8H12.9V9.6H11.1Z', glow: true },
      { d: 'M9 9.6H15V11.6H9Z' },
      { d: 'M9.8 11.6H14.2V19.8H9.8Z M10.8 13.2H13.2V14H10.8Z M10.8 15.2H13.2V16H10.8Z M10.8 17.2H13.2V18H10.8Z', evenOdd: true },
      { d: 'M9.2 19.8H14.8V22.6H9.2Z' },
    ],
  },
  // Cube de données : trois faces, la face du dessus évidée, un cœur lumineux.
  folders: {
    paths: [
      { d: 'M12 2.6L20.4 7.2L12 11.8L3.6 7.2Z M12 5L16 7.2L12 9.4L8 7.2Z', evenOdd: true },
      { d: 'M3 8.6L11.2 13.1V21.8L3 17.3Z' },
      { d: 'M21 8.6V17.3L12.8 21.8V13.1Z' },
      { d: circle(12, 7.2, 1), glow: true },
    ],
  },
  // Réacteur hexagonal.
  settings: {
    paths: [
      { d: polygon(12, 12, 11, 6, 30) + polygon(12, 12, 8.6, 6, 30), evenOdd: true },
      { d: spokes() },
      { d: circle(12, 12, 3), glow: true },
    ],
  },
  // Étoile à quatre pointes, comme deux lames croisées.
  add: { paths: [{ d: 'M12 1.5L13.5 10.5L22.5 12L13.5 13.5L12 22.5L10.5 13.5L1.5 12L10.5 10.5Z' }] },
  // Incinérateur : hublot avec flamme, grilles.
  trash: {
    paths: [
      { d: 'M3.5 1.8H20.5V3.6H3.5Z' },
      { d: 'M5 4.4H19V21.6H5Z M7 6.4H17V11H7Z M7 13H17V14.2H7Z M7 16H17V17.2H7Z M7 19H17V20.2H7Z', evenOdd: true },
      { d: 'M12 7C13.9 8.4 14.4 9.4 13.6 10.4H10.4C9.6 9.4 10.1 8.4 12 7Z', glow: true },
    ],
  },
  // Porte blindée octogonale, verrou rouge au centre.
  lock: {
    paths: [
      { d: 'M8 1.5H16L22.5 8V16L16 22.5H8L1.5 16V8Z M8.8 3.6H15.2L20.4 8.8V15.2L15.2 20.4H8.8L3.6 15.2V8.8Z', evenOdd: true },
      { d: 'M3.6 11.3H8.6V12.7H3.6Z M15.4 11.3H20.4V12.7H15.4Z' },
      { d: circle(12, 12, 3.2) + circle(12, 12, 2), evenOdd: true },
      { d: circle(12, 12, 1.1), glow: true },
    ],
  },
  folder: {
    paths: [
      { d: 'M2 4.5H9L11 6.5H22V20H2Z M4 9H20V18H4Z', evenOdd: true },
      { d: 'M6 13H18V14.2H6Z', glow: true },
    ],
  },
  inbox: {
    paths: [
      {
        d: 'M2 13L5 4H19L22 13V20H2Z M5.6 6H18.4L20.3 12H15L14 14.5H10L9 12H3.7Z M4 14H7.8L8.8 16.5H15.2L16.2 14H20V18H4Z',
        evenOdd: true,
      },
    ],
  },
  newFolder: {
    paths: [
      { d: 'M2 4.5H9L11 6.5H22V20H2Z M4 9H20V18H4Z', evenOdd: true },
      { d: 'M11.1 10H12.9V17H11.1Z M8.5 12.6H15.5V14.4H8.5Z', glow: true },
    ],
  },
};
