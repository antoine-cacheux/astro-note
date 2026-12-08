/**
 * Génère les icônes d'Astro Note (aucune dépendance : PNG encodé à la main).
 *
 *   node scripts/generate-icons.mjs
 *
 * Dessin : une note (feuille crème au coin replié) entourée d'un anneau doré,
 * comme une planète, avec une étoile scintillante, sur un ciel de nuit.
 * Chaque pixel est échantillonné 4×4 fois pour des bords lissés.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// --- PNG ---------------------------------------------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits par canal
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // pas de filtre
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Couleurs et formes --------------------------------------------------------

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  skyTop: hex('#33307E'),
  skyBottom: hex('#090C24'),
  paper: hex('#FFF6E2'),
  paperShade: hex('#EADBB8'),
  fold: hex('#D9C597'),
  line: hex('#7C7FE8'),
  lineSoft: hex('#B3B5F2'),
  ring: hex('#FFD447'),
  ringDark: hex('#E0A82E'),
  star: hex('#FFF1B0'),
};

const rot = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function roundedRect(px, py, w, h, r) {
  const qx = Math.abs(px) - w + r;
  const qy = Math.abs(py) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function capsule(px, py, x1, x2, y, r) {
  const cx = Math.min(Math.max(px, x1), x2);
  return Math.hypot(px - cx, py - y) - r;
}

// Étoiles du fond (positions fixes, pseudo-aléatoires).
const STARS = (() => {
  let s = 20260;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 38 }, () => ({ x: rand(), y: rand(), r: 0.002 + rand() * 0.0045, a: 0.35 + rand() * 0.6 }));
})();

/**
 * Couleur du dessin au point (x, y) ∈ [0, 1]², ou null (transparent).
 * layers : 'all' (icône complète), 'background' (ciel seul), 'foreground' (sans ciel).
 * scale : taille du motif central (1 = icône pleine ; plus petit pour la zone sûre d'Android).
 */
function paint(x, y, layers, scale, mono = false) {
  let erase = false; // monochrome : lignes et rabat découpés (sinon silhouette pleine)
  let color = null;
  let alpha = 0;
  const over = (c, a = 1) => {
    if (a <= 0) return;
    color = color ? mix(color, c, a) : c;
    alpha = alpha + a * (1 - alpha);
  };

  if (layers !== 'foreground') {
    const t = Math.min(1, Math.hypot(x - 0.3, y - 0.2) / 1.05);
    over(mix(C.skyTop, C.skyBottom, t));
    for (const st of STARS) {
      if (Math.hypot(x - st.x, y - st.y) < st.r) over([255, 255, 255], st.a);
    }
  }
  if (layers === 'background') return { color, alpha };

  // Coordonnées du motif, centrées et mises à l'échelle.
  const u = (x - 0.5) / scale;
  const v = (y - 0.52) / scale;

  // Anneau (ellipse inclinée) : moitié arrière d'abord, devant la note ensuite.
  const [ru, rv] = rot(u, v, -0.38);
  const a = 0.43;
  const b = 0.12;
  const f = (ru * ru) / (a * a) + (rv * rv) / (b * b) - 1;
  const g = Math.hypot((2 * ru) / (a * a), (2 * rv) / (b * b));
  const ringDist = Math.abs(f) / g;
  const onRing = ringDist < 0.022;
  const ringColor = mix(C.ring, C.ringDark, Math.min(1, Math.max(0, (ru + a) / (2 * a))));
  if (onRing && rv < 0) over(ringColor);

  // Note : feuille arrondie, légèrement tournée, au coin supérieur droit replié.
  const [cu, cv] = rot(u, v, 0.16);
  const w = 0.205;
  const h = 0.255;
  const fold = 0.085;
  const inCard = roundedRect(cu, cv, w, h, 0.045) < 0;
  const beyondFold = cu - (w - fold) - (cv + h) > 0;
  if (inCard && !beyondFold) {
    over(mix(C.paper, C.paperShade, Math.min(1, Math.max(0, (cv + h) / (2 * h))) * 0.5));
    // Lignes d'écriture.
    const lines = [
      [-0.13, 0.08, -0.075, C.line],
      [-0.13, 0.12, 0.01, C.lineSoft],
      [-0.13, 0.03, 0.095, C.lineSoft],
    ];
    for (const [x1, x2, ly, lc] of lines) {
      if (capsule(cu, cv, x1, x2, ly, 0.017) < 0) {
        over(lc);
        erase = mono;
      }
    }
    // Rabat du coin replié.
    if (cu >= w - fold && cv <= -h + fold && cu - (w - fold) - (cv + h) <= 0 && cu - (w - fold) + (cv + h - fold) >= -fold) {
      over(C.fold);
      erase = mono;
    }
  }

  if (onRing && rv >= 0) over(ringColor);
  else if (erase) return { color: null, alpha: 0 };

  // Étoile scintillante (astroïde) en haut à droite.
  const sx = (u - 0.3) / 0.085;
  const sy = (v + 0.33) / 0.085;
  if (Math.sqrt(Math.abs(sx)) + Math.sqrt(Math.abs(sy)) < 1) over(C.star);
  const sx2 = (u + 0.33) / 0.04;
  const sy2 = (v - 0.3) / 0.04;
  if (Math.sqrt(Math.abs(sx2)) + Math.sqrt(Math.abs(sy2)) < 1) over(C.star, 0.85);

  return { color, alpha };
}

function render(size, { layers = 'all', scale = 1, monochrome = false } = {}) {
  const out = Buffer.alloc(size * size * 4);
  const N = 4; // échantillons par axe
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const { color, alpha } = paint((px + (sx + 0.5) / N) / size, (py + (sy + 0.5) / N) / size, layers, scale, monochrome);
          if (!color || alpha === 0) continue;
          r += color[0] * alpha;
          g += color[1] * alpha;
          b += color[2] * alpha;
          a += alpha;
        }
      }
      const i = (py * size + px) * 4;
      const coverage = a / (N * N);
      if (monochrome) {
        out[i] = out[i + 1] = out[i + 2] = 255;
      } else if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
      }
      out[i + 3] = Math.round(coverage * 255);
    }
  }
  return encodePng(size, out);
}

// La zone toujours visible d'une icône adaptative Android est un disque de
// 66/108 de la taille : le motif y est réduit.
const SAFE = 0.6;
const files = {
  'assets/icon.png': render(1024),
  'assets/android-icon-background.png': render(512, { layers: 'background' }),
  'assets/android-icon-foreground.png': render(512, { layers: 'foreground', scale: SAFE }),
  'assets/android-icon-monochrome.png': render(432, { layers: 'foreground', scale: SAFE, monochrome: true }),
  'assets/splash-icon.png': render(1024, { layers: 'foreground', scale: 0.9 }),
  'assets/favicon.png': render(48),
};
for (const [path, png] of Object.entries(files)) {
  writeFileSync(path, png);
  console.log('écrit', path, png.length, 'octets');
}
