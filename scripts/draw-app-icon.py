"""
Icône de l'app : une fiche droite entourée d'un anneau épais (« donut »), en blanc,
sur un léger dégradé bleu → violet (l'espace).
Usage (depuis la racine) : python3 scripts/draw-app-icon.py assets
Écrit icon.png, splash-icon.png et les trois calques de l'icône adaptative
(premier plan blanc, fond en dégradé, monochrome pour les icônes à thème d'Android).
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

S = 4  # suréchantillonnage (bords lisses)
N = 1024 * S
C = N / 2


def L(v):
    return int(v * S)


def rot(img, deg):
    return img.rotate(deg, resample=Image.BICUBIC, center=(C, C))


def emblem(scale):
    """Masque de l'emblème, centré sur l'icône (le centre de la fiche est au centre)."""
    # Fiche : rectangle arrondi bien droit, centré.
    w, h, r = L(300 * scale), L(400 * scale), L(64 * scale)
    full = Image.new('L', (N, N), 0)
    ImageDraw.Draw(full).rounded_rectangle([C - w / 2, C - h / 2, C + w / 2, C + h / 2], r, fill=255)
    # Deux lignes de texte creusées, dans le haut de la fiche (au-dessus de l'anneau).
    lines = Image.new('L', (N, N), 0)
    dl = ImageDraw.Draw(lines)
    lw = L(36 * scale)
    for y, x1 in ((-120, 85), (-52, 25)):
        yy = C + L(y * scale)
        dl.rounded_rectangle([C - L(85 * scale), yy - lw / 2, C + L(x1 * scale), yy + lw / 2], lw / 2, fill=255)
    note = ImageChops.subtract(full, lines)

    # Anneau : ellipse épaisse, même centre que la fiche, légèrement inclinée.
    oy = L(25 * scale)  # l'anneau passe dans le bas de la fiche
    rx, ry, th, g = L(345 * scale), L(108 * scale), L(56 * scale), L(24 * scale)

    def ellipse(grow):
        m = Image.new('L', (N, N), 0)
        d = ImageDraw.Draw(m)
        d.ellipse([C - rx - grow, C + oy - ry - grow, C + rx + grow, C + oy + ry + grow], fill=255)
        d.ellipse([C - rx + th + grow, C + oy - ry + th + grow, C + rx - th - grow, C + oy + ry - th - grow], fill=0)
        return m

    ring, gap = ellipse(0), ellipse(g)
    lower = Image.new('L', (N, N), 0)
    ImageDraw.Draw(lower).rectangle([0, C + oy, N, N], fill=255)
    front, gap_front = ImageChops.multiply(ring, lower), ImageChops.multiply(gap, lower)
    angle = 12
    ring, front, gap_front = rot(ring, angle), rot(front, angle), rot(gap_front, angle)
    back = ImageChops.subtract(ImageChops.subtract(ring, front), full)  # moitié arrière, cachée par la fiche
    shape = ImageChops.lighter(ImageChops.subtract(ImageChops.lighter(back, note), gap_front), front)
    # Centrage vertical sur la boîte englobante (horizontalement, la fiche est déjà au centre).
    _, y0, _, y1 = shape.getbbox()
    return ImageChops.offset(shape, 0, int(C - (y0 + y1) / 2))


def background():
    """Dégradé diagonal bleu → violet, avec une lueur douce en haut à gauche."""
    a, b = (74, 108, 238), (132, 82, 222)
    grad = Image.new('RGB', (256, 256))
    px = grad.load()
    for y in range(256):
        for x in range(256):
            t = (x + y) / 510
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
    grad = grad.resize((N, N), Image.BICUBIC)
    glow = Image.new('L', (N, N), 0)
    ImageDraw.Draw(glow).ellipse([-N * 0.25, -N * 0.25, N * 0.6, N * 0.6], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(L(120)))
    return Image.composite(Image.new('RGB', (N, N), (170, 190, 255)), grad, glow)


def down(img):
    return img.resize((1024, 1024), Image.LANCZOS)


def white(mask):
    im = Image.new('RGBA', (N, N), (255, 255, 255, 0))
    im.putalpha(mask)
    return im


out = sys.argv[1]
bg = background()
adaptive = emblem(0.74)  # zone sûre de l'icône adaptative
down(white(adaptive)).save(out + '/android-icon-foreground.png')
down(bg.convert('RGBA')).save(out + '/android-icon-background.png')
down(white(adaptive)).save(out + '/android-icon-monochrome.png')
square = emblem(0.92)
icon = bg.copy()
icon.paste((255, 255, 255), (0, 0), square)
down(icon).save(out + '/icon.png')
down(icon.convert('RGBA')).save(out + '/splash-icon.png')
