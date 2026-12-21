"""
Police d'icônes de l'app : Material Symbols *Rounded* (Google, licence Apache 2.0),
réduite aux icônes utilisées dans src/ et figée en deux versions statiques :
contour (FILL 0) et plein (FILL 1), graisse 400, taille optique 24.

Usage (depuis la racine du projet) :
    npm pack material-symbols@0.51.0 --pack-destination /tmp
    tar xzf /tmp/material-symbols-0.51.0.tgz -C /tmp
    pip install fonttools brotli
    python3 scripts/build-icons.py /tmp/package/material-symbols-rounded.woff2

Écrit assets/fonts/AstroSymbols.ttf, AstroSymbolsFill.ttf et src/ui/iconGlyphs.json.
Les noms d'icônes sont ceux de Material Icons (« delete-outline », « more-vert ») :
ils sont trouvés dans le code (chaînes entre guillemets) et convertis ici.
"""
import io, json, re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
MATERIAL = json.loads((ROOT / 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialIcons.json').read_text())

# Noms Material Icons dont l'équivalent Material Symbols diffère (le contour vient de FILL 0).
RENAMES = {
    'delete-outline': 'delete', 'label-outline': 'label', 'lock-outline': 'lock',
    'check-circle-outline': 'check_circle', 'lock-open': 'lock_open_right', 'warning-amber': 'warning', 'folder-open': 'folder_open',
}

def used_names():
    names = set()
    for f in (ROOT / 'src').rglob('*.ts*'):
        for m in re.finditer(r"""['"]([a-z0-9]+(?:-[a-z0-9]+)*)['"]""", f.read_text()):
            if m.group(1) in MATERIAL:
                names.add(m.group(1))
    return sorted(names)

def ligature_map(font):
    """nom d'icône (ligature) → nom du glyphe."""
    cmap = font.getBestCmap()
    # Les majuscules donnent le même glyphe que les minuscules : on garde la minuscule.
    by_glyph = {}
    for code in sorted(c for c in cmap if c < 0xE000):
        by_glyph[cmap[code]] = chr(code)
    result = {}
    for lookup in font['GSUB'].table.LookupList.Lookup:
        for st in lookup.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            for first, ligs in getattr(st, 'ligatures', {}).items():
                for lig in ligs:
                    text = by_glyph.get(first, '') + ''.join(by_glyph.get(c, '?') for c in lig.Component)
                    result.setdefault(text, lig.LigGlyph)
    return result

def main(src):
    base = TTFont(src)
    ligs = ligature_map(base)
    cmap_rev = {}
    for code, g in base.getBestCmap().items():
        if code >= 0xE000:
            cmap_rev.setdefault(g, code)
    glyphs, missing = {}, []
    for name in used_names():
        sym = RENAMES.get(name, name.replace('-', '_'))
        g = ligs.get(sym)
        if g is None or g not in cmap_rev:
            missing.append(name)
            continue
        glyphs[name] = cmap_rev[g]
    if missing:
        sys.exit(f'Icônes introuvables : {missing}')
    for fill, out in ((0, 'AstroSymbols'), (1, 'AstroSymbolsFill')):
        font = TTFont(src)
        font = instancer.instantiateVariableFont(font, {'FILL': fill, 'wght': 400, 'GRAD': 0, 'opsz': 24})
        opts = subset.Options()
        opts.layout_features = []
        opts.name_IDs = ['*']
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=sorted(set(glyphs.values())))
        sub.subset(font)
        for rec in font['name'].names:
            if rec.nameID in (1, 4, 6, 16):
                rec.string = out
        font.flavor = None
        path = ROOT / 'assets/fonts' / f'{out}.ttf'
        path.parent.mkdir(parents=True, exist_ok=True)
        font.save(path)
        print(path.relative_to(ROOT), path.stat().st_size, 'octets')
    (ROOT / 'src/ui/iconGlyphs.json').write_text(json.dumps(glyphs, indent=2, sort_keys=True) + '\n')
    print(len(glyphs), 'icônes')

main(sys.argv[1])
