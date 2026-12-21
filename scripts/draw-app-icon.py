"""
Icône de l'app : note inclinée entourée d'un anneau épais (« donut »), argentée.
Usage (depuis la racine) : python3 scripts/draw-app-icon.py assets
Écrit icon.png, splash-icon.png et les trois calques de l'icône adaptative
(premier plan, fond argenté, monochrome pour les icônes à thème d'Android).
"""
import sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops
S=4; N=1024*S
def L(v): return int(v*S)

def rot(img, deg, center):
    return img.rotate(deg, resample=Image.BICUBIC, center=center)

def emblem_masks(scale=1.0):
    """Masques (back ring, note, front ring, gap) en 1024*S, centrés."""
    cx, cy = N/2, N/2 - L(40*scale)
    # Note : rectangle arrondi incliné
    note = Image.new('L',(N,N),0); d=ImageDraw.Draw(note)
    w,h=L(310*scale),L(390*scale); r=L(64*scale)
    d.rounded_rectangle([cx-w/2,cy-h/2,cx+w/2,cy+h/2],r,fill=255)
    # deux lignes (creusées)
    lines = Image.new('L',(N,N),0); dl=ImageDraw.Draw(lines)
    lw=L(38*scale)
    for i,(x0,x1) in enumerate([(-90,90),(-90,30)]):
        y=cy+L((-95+i*75)*scale)
        dl.rounded_rectangle([cx+L(x0*scale),y-lw/2,cx+L(x1*scale),y+lw/2],lw/2,fill=255)
    full=rot(note,-8,(cx,cy))
    note=ImageChops.subtract(note,lines)
    note=rot(note,-8,(cx,cy))
    cy = N/2 + L(55*scale)
    # anneau (donut) : ellipse épaisse
    rx,ry,th=L(370*scale),L(118*scale),L(60*scale)
    ring=Image.new('L',(N,N),0); dr=ImageDraw.Draw(ring)
    dr.ellipse([cx-rx,cy-ry,cx+rx,cy+ry],fill=255)
    dr.ellipse([cx-rx+th,cy-ry+th,cx+rx-th,cy+ry-th],fill=0)
    gap=Image.new('L',(N,N),0); dg=ImageDraw.Draw(gap)
    g=L(26*scale)
    dg.ellipse([cx-rx-g,cy-ry-g,cx+rx+g,cy+ry+g],fill=255)
    dg.ellipse([cx-rx+th+g,cy-ry+th+g,cx+rx-th-g,cy+ry-th-g],fill=0)
    lower=Image.new('L',(N,N),0); ImageDraw.Draw(lower).rectangle([0,cy,N,N],fill=255)
    front=ImageChops.multiply(ring,lower); gapf=ImageChops.multiply(gap,lower)
    angle=14
    ring=rot(ring,angle,(cx,cy)); front=rot(front,angle,(cx,cy)); gapf=rot(gapf,angle,(cx,cy))
    back=ImageChops.subtract(ImageChops.subtract(ring,front),full)
    shape=ImageChops.lighter(ImageChops.subtract(ImageChops.lighter(back,note),gapf),front)
    # recentre l'ensemble (note + anneau) dans l'icône
    x0,y0,x1,y1=shape.getbbox()
    return ImageChops.offset(shape,int(N/2-(x0+x1)/2),int(N/2-(y0+y1)/2))

def gradient(top,bottom):
    g=Image.new('RGB',(1,256))
    for y in range(256):
        t=y/255; g.putpixel((0,y),tuple(int(top[i]+(bottom[i]-top[i])*t) for i in range(3)))
    return g.resize((N,N))

def down(img): return img.resize((1024,1024),Image.LANCZOS)

shape=emblem_masks(0.8)
BG=gradient((246,247,249),(196,200,207))
# reflet diagonal discret
sheen=Image.new('L',(N,N),0); ImageDraw.Draw(sheen).polygon([(0,0),(N*0.55,0),(0,N*0.55)],fill=60); sheen=sheen.filter(ImageFilter.GaussianBlur(L(80)))
BG=Image.composite(Image.new('RGB',(N,N),(255,255,255)),BG,sheen)
INK=gradient((96,102,112),(44,48,55))
fg=Image.new('RGBA',(N,N),(0,0,0,0)); fg.paste(INK,(0,0),shape)
out=sys.argv[1]
down(fg).save(out+'/android-icon-foreground.png')
down(BG.convert('RGBA')).save(out+'/android-icon-background.png')
mono=Image.new('RGBA',(N,N),(0,0,0,0)); mono.paste((255,255,255,255),(0,0),shape); down(mono).save(out+'/android-icon-monochrome.png')
# icône classique (carré plein) : emblème un peu plus grand
shape2=emblem_masks(0.98)
icon=BG.copy(); icon.paste(INK,(0,0),shape2); down(icon).save(out+'/icon.png')
sp=Image.new('RGBA',(N,N),(0,0,0,0)); sp.paste(INK,(0,0),shape2); down(sp).save(out+'/splash-icon.png')
