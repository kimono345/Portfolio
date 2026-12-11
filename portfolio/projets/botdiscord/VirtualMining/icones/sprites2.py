# Lot 2 et 3 : talismans, panoplies, voies, talents, raretés.
# Dessin par formes (disques, rectangles, polygones, traits) puis ombrage et contour automatiques.
import os, sys, math
from sprites import png, hexrgb, T, rendre

class C:
    def __init__(self): self.g = [[None] * 16 for _ in range(16)]
    def px(self, x, y, m):
        if 0 <= x < 16 and 0 <= y < 16: self.g[y][x] = m
    def disc(self, cx, cy, r, m, cond=None):
        for y in range(16):
            for x in range(16):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r and (cond is None or cond(x, y)): self.px(x, y, m)
    def ellipse(self, cx, cy, rx, ry, m):
        for y in range(16):
            for x in range(16):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1: self.px(x, y, m)
    def ring(self, cx, cy, r1, r2, m, cond=None):
        for y in range(16):
            for x in range(16):
                d = (x - cx) ** 2 + (y - cy) ** 2
                if r2 * r2 < d <= r1 * r1 and (cond is None or cond(x, y)): self.px(x, y, m)
    def rect(self, x0, y0, x1, y1, m):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.px(x, y, m)
    def line(self, x0, y0, x1, y1, m, ep=1):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            x = round(x0 + (x1 - x0) * i / n); y = round(y0 + (y1 - y0) * i / n)
            for dx in range(ep):
                for dy in range(ep): self.px(x + dx, y + dy, m)
    def poly(self, pts, m):
        for y in range(16):
            for x in range(16):
                X, Y = x + 0.5, y + 0.5; dedans = False
                for i in range(len(pts)):
                    (x1, y1), (x2, y2) = pts[i], pts[i - 1]
                    if (y1 > Y) != (y2 > Y) and X < (x2 - x1) * (Y - y1) / (y2 - y1) + x1: dedans = not dedans
                if dedans: self.px(x, y, m)
    def efface(self, x, y): self.px(x, y, None)

def rendu(c, pal, contour, plats=''):
    """pal : matière → (foncé, base, clair). Les matières de `plats` ne sont pas ombrées."""
    g = c.g; out = [[None] * 16 for _ in range(16)]
    vide = lambda x, y: not (0 <= x < 16 and 0 <= y < 16) or g[y][x] is None
    autre = lambda x, y, m: vide(x, y) or g[y][x] != m
    for y in range(16):
        for x in range(16):
            m = g[y][x]
            if m is None:
                if any(not vide(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): out[y][x] = contour
                continue
            f, b, l = pal[m]
            if m in plats: out[y][x] = b
            elif autre(x, y - 1, m) or autre(x - 1, y, m): out[y][x] = l
            elif autre(x, y + 1, m) or autre(x + 1, y, m): out[y][x] = f
            else: out[y][x] = b
    return out

def image(out, e):
    w = 16 * e; px = bytearray(w * w * 4)
    for y in range(16):
        for x in range(16):
            if not out[y][x]: continue
            c = bytes(hexrgb(out[y][x]) + (255,))
            for dy in range(e):
                for dx in range(e):
                    i = ((y * e + dy) * w + x * e + dx) * 4; px[i:i + 4] = c
    return px

def tpl_vers(t, pal):
    return [[(pal[ch] if ch not in '. ' else None) for ch in row] for row in T[t]]

# Palettes de matières (foncé, base, clair)
OR = ('#b8860b', '#e8b020', '#ffe070'); ARG = ('#6a6a78', '#a8a8b8', '#e0e0ec'); BOIS = ('#5a3418', '#8a5a2a', '#b07a40')
BLANC = ('#b8b0a0', '#e8e0d0', '#ffffff'); NOIR = ('#101014', '#26262e', '#44444f'); ROUGE = ('#8a1010', '#d02828', '#ff6a5a')
VERT = ('#1a6a20', '#36a83a', '#7ee070'); BLEU = ('#1a3a8a', '#3a6ad0', '#80b0ff'); JAUNE = ('#c07a00', '#ffb020', '#fff080')
GRIS = ('#4a4a56', '#7d7d8a', '#b0b0bc'); PAPIER = ('#b89a60', '#e8d4a0', '#fff4d0'); VIOLET = ('#4a1a7a', '#8a3ad0', '#c890ff')
ORANGE = ('#a04000', '#f07a10', '#ffb860'); CYAN = ('#0a6a80', '#20b8d8', '#90f0ff'); ROSE = ('#a04060', '#f080a0', '#ffc0d8')
BRUN = ('#3a2010', '#6a4024', '#8a5a34')
O = '#14101a'

def ic(fn):
    c = C(); pal, plats = fn(c); return c, pal, plats

D = {}
def dessin(nom, contour=O):
    def deco(fn): D[nom] = (fn, contour); return fn
    return deco

# ── Raretés (pierres rondes)
for nom, coul in [('rar_commun', ('#6a6a70', '#a8a8b0', '#e8e8f0')), ('rar_peu_commun', VERT), ('rar_rare', BLEU),
                  ('rar_epique', VIOLET), ('rar_legendaire', ORANGE), ('rar_mythique', ROUGE)]:
    def f(c, coul=coul):
        c.disc(7.5, 8.5, 4.6, 'A'); c.px(6, 6, 'w'); c.px(5, 7, 'w'); return {'A': coul, 'w': ('#ffffff',) * 3}, 'w'
    dessin(nom)(f)

# ── Panoplies
@dessin('pan_prospecteur')
def _(c):
    for cx, cy in [(5.5, 5), (10, 5), (5.5, 9.5), (10, 9.5)]: c.disc(cx, cy, 2.6, 'A')
    c.line(8, 8, 12, 14, 'B', 1); return {'A': VERT, 'B': ('#1a5a20', '#2a7a2a', '#3a9a3a')}, 'B'
@dessin('pan_speleologue')
def _(c):
    c.ring(7.5, 5.5, 4.2, 2.2, 'A', lambda x, y: y <= 6); c.ring(7.5, 10.5, 4.2, 2.2, 'A', lambda x, y: y >= 9)
    c.rect(4, 5, 5, 11, 'A'); c.rect(10, 6, 11, 9, 'A'); c.px(11, 5, None); c.rect(10, 10, 11, 11, 'B'); return {'A': ORANGE, 'B': ARG}, ''
@dessin('pan_negociant')
def _(c):
    c.rect(2, 6, 13, 13, 'A'); c.rect(5, 3, 10, 5, 'A'); c.rect(7, 4, 8, 5, None) if False else [c.efface(x, y) for x in (6, 7, 8, 9) for y in (4, 5)]
    c.rect(2, 9, 13, 9, 'C'); c.rect(7, 8, 8, 10, 'B'); return {'A': BRUN, 'B': OR, 'C': ('#2a1408', '#2a1408', '#2a1408')}, 'C'
@dessin('pan_contremaitre')
def _(c):
    c.disc(7.5, 10, 6, 'A', lambda x, y: y <= 9); c.rect(1, 10, 14, 11, 'A'); c.rect(7, 4, 8, 9, 'B'); return {'A': JAUNE, 'B': ORANGE}, ''
@dessin('pan_magmatique')
def _(c):
    c.disc(7.5, 10, 4.5, 'A'); c.poly([(3.2, 9), (12, 9), (8, 0.5)], 'A'); c.poly([(4, 6), (6, 9), (3, 9)], 'A')
    c.disc(7.5, 11, 2.4, 'B'); c.poly([(5.3, 11), (9.8, 11), (8, 5)], 'B'); return {'A': ROUGE, 'B': JAUNE}, ''

# ── Talismans
@dessin('t_oeil')
def _(c):
    c.ellipse(7.5, 8, 7, 4, 'A'); c.disc(7.5, 8, 2.6, 'B'); c.disc(7.5, 8, 1.1, 'K'); c.px(6, 6, 'w')
    return {'A': BLANC, 'B': BLEU, 'K': NOIR, 'w': ('#ffffff',) * 3}, 'Kw'
@dessin('t_boussole')
def _(c):
    c.disc(7.5, 8.5, 6.3, 'A'); c.disc(7.5, 8.5, 4.5, 'W'); c.line(8, 8, 10, 5, 'R'); c.line(7, 9, 5, 12, 'K'); c.px(7, 1, 'A'); c.px(8, 1, 'A')
    return {'A': OR, 'W': BLANC, 'R': ROUGE, 'K': NOIR}, 'WRK'
@dessin('t_pendule')
def _(c):
    for y in range(1, 6, 2): c.px(7, y, 'C'); c.px(8, y + 1, 'C')
    c.poly([(7.5, 6), (11.5, 9.5), (7.5, 15), (3.5, 9.5)], 'P'); c.px(6, 9, 'w'); return {'C': OR, 'P': VIOLET, 'w': ('#ffffff',) * 3}, 'Cw'
@dessin('t_lanterne')
def _(c):
    c.ring(7.5, 3, 2.6, 1.4, 'M', lambda x, y: y <= 3); c.rect(4, 4, 11, 5, 'M'); c.rect(5, 6, 10, 11, 'Y'); c.rect(5, 6, 5, 11, 'M'); c.rect(10, 6, 10, 11, 'M')
    c.rect(4, 12, 11, 13, 'M'); c.px(7, 8, 'w'); c.px(8, 9, 'w'); return {'M': NOIR, 'Y': JAUNE, 'w': ('#ffffff',) * 3}, 'Mw'
@dessin('t_croc')
def _(c):
    c.poly([(4, 2), (12, 2), (11.5, 7), (8, 15), (6.5, 8)], 'A'); return {'A': BLANC}, ''
@dessin('t_piece')
def _(c):
    c.disc(7.5, 8, 6.4, 'A'); c.disc(7.5, 8, 4.4, 'B')
    for cx, cy in [(6.5, 7), (8.5, 7), (6.5, 9), (8.5, 9)]: c.disc(cx, cy, 1.0, 'G')
    return {'A': OR, 'B': ('#c8901a', '#f0c040', '#ffe890'), 'G': VERT}, 'G'
@dessin('t_balance')
def _(c):
    c.rect(7, 2, 8, 13, 'A'); c.rect(1, 3, 14, 3, 'A'); c.rect(5, 13, 10, 14, 'A')
    for x in (2, 13):
        c.px(x, 5, 'K'); c.px(x, 7, 'K')
    c.disc(2.5, 8.5, 2.6, 'A', lambda x, y: y >= 9); c.disc(13, 8.5, 2.6, 'A', lambda x, y: y >= 9); return {'A': OR, 'K': GRIS}, 'K'
@dessin('t_contrat')
def _(c):
    c.rect(3, 3, 12, 12, 'P'); c.rect(2, 2, 13, 3, 'D'); c.rect(2, 12, 13, 13, 'D')
    for y in (5, 7, 9): c.rect(5, y, 10, y, 'T')
    c.disc(10.5, 11, 1.8, 'R'); return {'P': PAPIER, 'D': ('#8a6a3a', '#c0a060', '#e0c88a'), 'T': ('#6a4a2a',) * 3, 'R': ROUGE}, 'T'
@dessin('t_sifflet')
def _(c):
    c.disc(10, 9.5, 4.2, 'A'); c.rect(1, 6, 8, 9, 'A'); c.rect(9, 6, 11, 7, 'K'); c.ring(12.5, 5, 1.8, 0.8, 'A')
    return {'A': ARG, 'K': NOIR}, 'K'
@dessin('t_pointeuse')
def _(c):
    c.disc(3, 3, 2, 'R'); c.disc(12, 3, 2, 'R'); c.disc(7.5, 8.5, 6, 'R'); c.disc(7.5, 8.5, 4.4, 'W')
    c.rect(7, 5, 7, 8, 'K'); c.rect(8, 8, 10, 8, 'K'); c.px(3, 14, 'R'); c.px(12, 14, 'R')
    return {'R': ROUGE, 'W': BLANC, 'K': NOIR}, 'WK'
@dessin('t_gamelle')
def _(c):
    c.rect(2, 7, 13, 13, 'A'); c.rect(1, 6, 14, 6, 'A'); c.px(0, 8, 'A'); c.px(15, 8, 'A'); c.rect(3, 7, 12, 7, 'S')
    for x, y in [(5, 2), (6, 3), (5, 4), (9, 1), (10, 2), (9, 3)]: c.px(x, y, 'V')
    return {'A': GRIS, 'S': ORANGE, 'V': ('#c8c8d4',) * 3}, 'SV'
@dessin('t_braise')
def _(c):
    c.rect(5, 7, 10, 14, 'W'); c.px(7, 6, 'K'); c.disc(7.5, 4, 1.8, 'F'); c.poly([(6, 4), (9, 4), (7.5, 0.5)], 'F'); c.px(7, 4, 'Y')
    c.px(10, 8, 'W'); c.px(10, 9, 'W'); return {'W': BLANC, 'K': NOIR, 'F': ORANGE, 'Y': ('#fff080',) * 3}, 'KY'
@dessin('t_thermometre')
def _(c):
    c.rect(6, 1, 9, 11, 'G'); c.disc(7.5, 12.5, 2.8, 'R'); c.rect(7, 6, 8, 11, 'R')
    for y in (3, 5, 7, 9): c.px(10, y, 'K')
    return {'G': BLANC, 'R': ROUGE, 'K': GRIS}, 'K'
@dessin('t_ecaille')
def _(c):
    c.poly([(2, 2), (14, 2), (14, 8), (8, 15), (2, 8)], 'A')
    for y in (5, 9): c.line(3, y, 7, y + 3, 'B'); c.line(13, y, 9, y + 3, 'B')
    return {'A': VERT, 'B': ('#0e4a14',) * 3}, 'B'

# ── Voies, talents, ultimes
@dessin('v_colosse')
def _(c):
    c.poly([(0, 15), (6, 3), (9, 8), (11, 5), (16, 15)], 'M'); c.poly([(6, 3), (4, 7), (6, 6.5), (8, 7.5)], 'W'); return {'M': GRIS, 'W': BLANC}, ''
@dessin('coup_puissant')
def _(c):
    pts = [(7.5 + (7.5 if i % 2 == 0 else 3.3) * math.cos(math.pi * i / 6 - math.pi / 2), 8 + (7.5 if i % 2 == 0 else 3.3) * math.sin(math.pi * i / 6 - math.pi / 2)) for i in range(12)]
    c.poly(pts, 'A'); c.disc(7.5, 8, 2.6, 'B'); return {'A': ORANGE, 'B': JAUNE}, ''
@dessin('dos_solide')
def _(c):
    return None
@dessin('inebranlable')
def _(c):
    c.poly([(2, 1.5), (14, 1.5), (14, 8), (8, 15), (2, 8)], 'M'); c.poly([(4, 3.5), (12, 3.5), (12, 8), (8, 12.5), (4, 8)], 'B')
    c.rect(7, 4, 8, 11, 'M'); c.rect(4, 6, 11, 7, 'M'); return {'M': ARG, 'B': BLEU}, ''
@dessin('coup_sismique')
def _(c):
    c.disc(7.5, 8, 6.6, 'B')
    for x, y in [(4, 5), (5, 5), (4, 6), (5, 6), (6, 6), (3, 7), (4, 7), (10, 4), (11, 5), (10, 5), (9, 10), (10, 10), (10, 11), (11, 10), (5, 11), (4, 10)]: c.px(x, y, 'G')
    for x, y in [(8, 2), (7, 4), (8, 5), (7, 7), (8, 8), (7, 10), (8, 12), (7, 14)]: c.px(x, y, 'K')
    return {'B': BLEU, 'G': VERT, 'K': NOIR}, 'K'
@dessin('v_eclair')
def _(c):
    c.poly([(9, 0), (3, 9), (7.5, 9), (5, 16), (13.5, 6), (9, 6), (12, 0)], 'Y'); return {'Y': JAUNE}, ''
@dessin('enchainement')
def _(c):
    c.ring(5, 6, 4, 2, 'A'); c.ring(10.5, 10, 4, 2, 'A'); return {'A': ARG}, ''
@dessin('agile')
def _(c):
    c.rect(5, 1, 6, 6, 'W'); c.rect(9, 1, 10, 6, 'W'); c.px(5, 2, 'P'); c.px(5, 3, 'P'); c.px(10, 2, 'P'); c.px(10, 3, 'P')
    c.disc(7.5, 10, 4.6, 'W'); c.px(6, 9, 'K'); c.px(9, 9, 'K'); c.px(7, 11, 'P'); c.px(8, 11, 'P')
    return {'W': BLANC, 'P': ROSE, 'K': NOIR}, 'PK'
@dessin('flair')
def _(c):
    c.line(9, 9, 14, 14, 'D', 2); c.ring(6, 6, 5, 3.2, 'M'); c.disc(6, 6, 3.2, 'L'); c.px(5, 4, 'w'); c.px(4, 5, 'w')
    return {'D': BOIS, 'M': ARG, 'L': ('#6aa8d0', '#a8d8f0', '#d8f4ff'), 'w': ('#ffffff',) * 3}, 'w'
@dessin('second_souffle')
def _(c):
    c.rect(1, 5, 10, 5, 'A'); c.ring(10, 3, 2.5, 1.2, 'A', lambda x, y: not (x < 10 and y < 4))
    c.rect(3, 9, 13, 9, 'A'); c.ring(13, 11, 2.5, 1.2, 'A', lambda x, y: not (x < 13 and y > 11))
    c.rect(1, 13, 8, 13, 'A'); return {'A': CYAN}, 'A'
@dessin('v_magnat')
def _(c):
    c.rect(4, 2, 11, 10, 'K'); c.rect(4, 8, 11, 9, 'R'); c.rect(1, 11, 14, 12, 'K'); return {'K': NOIR, 'R': ROUGE}, 'R'
@dessin('negociateur')
def _(c):
    c.disc(7.5, 10, 5.2, 'T'); c.rect(6, 3, 9, 5, 'T'); c.rect(5, 2, 10, 2, 'T'); c.rect(6, 5, 9, 5, 'B')
    for x, y in [(8, 7), (7, 8), (8, 9), (9, 10), (8, 11), (7, 11), (8, 12), (8, 6)]: c.px(x, y, 'G')
    return {'T': ('#8a6a3a', '#c8a060', '#e8cc90'), 'B': BRUN, 'G': ('#8a6000',) * 3}, 'G'
@dessin('gestionnaire')
def _(c):
    c.rect(3, 2, 12, 14, 'D'); c.rect(4, 4, 11, 13, 'W'); c.rect(6, 1, 9, 3, 'M')
    for y in (6, 8, 10, 12): c.rect(5, y, 10 if y != 12 else 8, y, 'T')
    return {'D': BOIS, 'W': BLANC, 'M': ARG, 'T': ('#6a6a78',) * 3}, 'WT'
@dessin('investisseur')
def _(c):
    c.rect(1, 1, 1, 14, 'K'); c.rect(1, 14, 14, 14, 'K'); c.rect(3, 10, 4, 13, 'G'); c.rect(6, 7, 7, 13, 'G'); c.rect(9, 4, 10, 13, 'G')
    c.line(3, 8, 12, 1, 'Y'); c.rect(11, 1, 13, 1, 'Y'); c.rect(13, 1, 13, 3, 'Y'); return {'K': GRIS, 'G': VERT, 'Y': JAUNE}, 'KY'
@dessin('empire')
def _(c):
    c.rect(1, 5, 4, 14, 'M'); c.rect(11, 5, 14, 14, 'M'); c.rect(4, 8, 11, 14, 'M')
    for x in (1, 3, 11, 13): c.px(x, 4, 'M')
    for x in (5, 7, 9): c.px(x, 7, 'M')
    c.rect(6, 11, 9, 14, 'K'); c.rect(7, 1, 7, 7, 'K'); c.rect(8, 1, 10, 2, 'R'); return {'M': GRIS, 'K': NOIR, 'R': ROUGE}, 'KR'

def sprite(nom):
    if nom == 'dos_solide':
        from sprites import ICONES
        return tpl_vers('bag', {**dict(ICONES[[n for n, *_ in ICONES].index('s_toile')][2]), 'o': O, '1': '#1a3a6a', '2': '#2a5a9a', '3': '#4a80c0', '4': '#80b0e0', 'b': '#1a2a4a'})
    if nom == 't_corde':
        return tpl_vers('ammonite', {'o': '#3a2410', '1': '#8a6a3a', '2': '#b08a50', '3': '#d0aa6a', '4': '#ecd09a'})
    fn, contour = D[nom]; c = C(); pal, plats = fn(c)
    pal = {k: (v if len(v) == 3 else (v[0],) * 3) for k, v in pal.items()}
    return rendu(c, pal, contour, plats)

NOMS = list(D) + ['t_corde']

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    rendus = {n: sprite(n) for n in NOMS}
    for n, s in rendus.items(): png(os.path.join(out, f'{n}.png'), 128, 128, image(s, 8))
    cols, E, M = 8, 5, 12; cell = 16 * E + M; lignes = (len(NOMS) + cols - 1) // cols
    W, H = cols * cell + M, lignes * cell + M; bg = bytes(hexrgb('#313338') + (255,)); img = bytearray(bg * (W * H))
    for k, n in enumerate(NOMS):
        cx, cy = M + (k % cols) * cell, M + (k // cols) * cell; src = image(rendus[n], E)
        for y in range(16 * E):
            for x in range(16 * E):
                i = (y * 16 * E + x) * 4
                if src[i + 3]: j = ((cy + y) * W + cx + x) * 4; img[j:j + 4] = src[i:i + 4]
    png(os.path.join(out, '_planche2.png'), W, H, img)
    print(len(NOMS), 'icônes :', ' '.join(NOMS))
