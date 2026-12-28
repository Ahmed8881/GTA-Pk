# Houses to walk into: floors, stairs, rooms and a roof, all furnished. The plot is 7 m wide (x) and 8.6 m deep;
# z = 0 is the street wall, the rooms lie behind it (negative z), and the upper fronts come from fronts.py.
from fronts import *
from fronts import PAINT as OUTSIDE

W2, D = 3.5, 8.6
S0, S1, SX, SW = -2.6, -7.2, -2.25, 1.05     # stairs: foot and head (z), open side (x), width
KEEP = ('front', 'glow')
PAINTS = dict(OUTSIDE, lime='#e9e2cf', mint='#b9d3c0', rose='#dcb8a4', sky='#b4cbd6', tileA='#c9b99a', tileB='#8d4a35', tileC='#e4ddcc', tileD='#2f3b3f', carpet='#7d1f22', carpet2='#c79a3f', rope='#d6c39a', sheet='#e8e4d8', cushion='#a13a52', plastic='#b52f2a', plastic2='#2e6a48', ceil='#d9d3c4', clay='#a5623c', ember='#d8541c', brass='#b98a35')


def flat(m, x0, x1, z0, z1, y, mat, up=True):
    q = [(x0, y, z0), (x0, y, z1), (x1, y, z1), (x1, y, z0)]
    m.face(q if up else q[::-1], mat)


def tiles(m, y, a, b, hole, size=.62):
    nx, nz = round(2 * W2 / size), round(D / size)
    for i in range(nx):
        for j in range(nz):
            x0, x1, z0, z1 = -W2 + 2 * W2 * i / nx, -W2 + 2 * W2 * (i + 1) / nx, -D * (j + 1) / nz, -D * j / nz
            if hole and x1 <= SX + .3 and z1 <= -4.0 and z0 >= S1 - .3:
                continue
            flat(m, x0, x1, z0, z1, y, a if (i + j) % 2 else b)
    if hole:     # tidy strips round the stair opening
        flat(m, -W2, SX, -4.2, -3.9, y + .004, a); flat(m, -W2, SX, S1 - .32, S1, y + .004, a); flat(m, SX - .001, SX + .3, S1 - .3, -3.9, y + .004, a)


def shell(m, floors, tones, tile):
    for f in range(floors):
        y, tone, top = f * H, tones[f], (f + 1) * H - .15
        tiles(m, y, *tile[f], f > 0)
        for x0, x1, z0, z1 in ((SX, W2, -D, 0), (-W2, SX, -4.2, 0), (-W2, SX, -D, S1)):
            flat(m, x0, x1, z0, z1, top, 'ceil', False)
        for F, a, b in ((Frame(-W2 + .05, y, -D / 2, 1, 0), D / 2, 0), (Frame(W2 - .05, y, -D / 2, -1, 0), D / 2, 0), (Frame(0, y, -D + .05, 0, 1), W2, 0)):
            m.fill(F, [rect(-a, 0, a, H)], tone)
            m.slab(F, -a, a, 0, .12, 0, .02, 'wood'); m.slab(F, -a, a, 1.05, 1.09, 0, .015, 'wood')
        if f:
            # Street side of the upper rooms: bright windows between curtains.
            F = Frame(0, y, -.05, 0, -1)
            m.plate(F, rect(-W2, 0, W2, H), [(rect(k * 1.75 - .5, .75, k * 1.75 + .5, 2.35), .12, 'glow') for k in (-1, 1)], tone)
            for k in (-1, 1):
                grille(m, F, k * 1.75 - .5, k * 1.75 + .5, .75, 2.35, -.08, 'darkwood', .33, .016)
                for s in (-1, 1):
                    m.slab(F, k * 1.75 + s * .62 - .16, k * 1.75 + s * .62 + .16, .45, 2.5, .02, .07, 'cushion' if f == 1 else 'cloth3')
                m.slab(F, k * 1.75 - .85, k * 1.75 + .85, 2.5, 2.54, .02, .06, 'brass')
        # Edges of the stair opening.
        if f:
            for F, a in ((Frame(SX, y - .15, (-4.2 + S1) / 2, -1, 0), (S1 + 4.2) / -2), (Frame((-W2 + SX) / 2, y - .15, -4.2, 0, -1), SW / 2 + .1), (Frame((-W2 + SX) / 2, y - .15, S1, 0, 1), SW / 2 + .1)):
                m.fill(F, [rect(-a, 0, a, .155)], 'concrete')
        stairs(m, y)
        fan(m, .9, top, -4.4)
        tube(m, F=Frame(W2 - .05, y, -2.2, -1, 0))
        m.solid([(-W2, 0), (-W2, -4.2), (SX, -4.2), (SX, S1), (-W2, S1), (-W2, -D), (W2, -D), (W2, 0)] if f else [(-W2, 0), (-W2, -D), (W2, -D), (W2, 0)], y - (.15 if f else 1.5), y)
        m.solid([(SX - .03, S1), (SX + .03, S1), (SX + .03, -3.4), (SX - .03, -3.4)], y, y + 1.0)
    # The roof: brick paving, the stair hut and its door.
    y = floors * H
    tiles(m, y, 'tileB', 'rust', True, .5)
    m.solid([(-W2, 0), (-W2, -4.2), (SX, -4.2), (SX, S1), (-W2, S1), (-W2, -D), (W2, -D), (W2, 0)], y - .15, y)
    x0, x1, z0, z1, h = -W2 + .06, SX + .12, S1 - .02, -4.05, 2.25
    for F, a, holes in ((Frame(x1, y, (z0 + z1) / 2, 1, 0), (z1 - z0) / 2, []), (Frame((x0 + x1) / 2, y, z1, 0, 1), (x1 - x0) / 2, [(rect(-.25, 1.2, .25, 1.7), .1, 'dark')])):
        m.plate(F, rect(-a, 0, a, h), holes, 'front'); m.fill(F.back(.1), [rect(-a, 0, a, h)], 'lime')
    m.box(x0 - .02, x1 + .12, y + h, y + h + .12, z0 - .15, z1 + .12, 'concrete')
    m.solid([(x1 - .1, z0), (x1, z0), (x1, z1), (x1 - .1, z1)], y, y + h); m.solid([(x0, z1 - .1), (x1, z1 - .1), (x1, z1), (x0, z1)], y, y + h)
    # Outer walls.
    for p in ([(-W2, 0), (-W2 + .06, 0), (-W2 + .06, -D), (-W2, -D)], [(W2 - .06, 0), (W2, 0), (W2, -D), (W2 - .06, -D)], [(-W2, -D + .06), (W2, -D + .06), (W2, -D), (-W2, -D)]):
        m.solid(p, -1.5, y + .95)
    m.solid([(-W2, .3), (W2, .3), (W2, -.05), (-W2, -.05)], 2.75, y + .95)
    for F, a in ((Frame(-W2 + .12, y, -D / 2, 1, 0), D / 2), (Frame(W2 - .12, y, -D / 2, -1, 0), D / 2), (Frame(0, y, -D + .12, 0, 1), W2), (Frame(0, y, -.02, 0, -1), W2)):
        m.fill(F, [rect(-a, 0, a, .95)], 'front')


def stairs(m, y):
    n = 16
    dz, dy = (S0 - S1) / n, H / n
    x0, x1 = -W2 + .05, SX
    for i in range(n):
        z, v = S0 - dz * i, y + dy * i
        m.face([(x0, v, z), (x1, v, z), (x1, v + dy, z), (x0, v + dy, z)], 'tileC')
        flat(m, x0, x1, z - dz, z, v + dy, 'concrete')
        m.face([(x1, v - .16, z - dz), (x1, v + dy, z - dz), (x1, v + dy, z), (x1, v - .16, z)], 'concrete')
        if i % 2 == 0:
            m.box(x1 - .03, x1 - .01, v + dy, v + dy + .9, z - dz / 2 - .01, z - dz / 2 + .01, 'iron')
    m.face([(x0, y - .16, S0), (x0, y + H - .16, S1), (x1, y + H - .16, S1), (x1, y - .16, S0)], 'ceil')
    for a, b in ((x1 - .045, x1 + .005),):
        m.face([(a, y + 1.1, S0), (b, y + 1.1, S0), (b, y + H + 1.1, S1), (a, y + H + 1.1, S1)], 'wood'); m.face([(b, y + 1.04, S0), (b, y + H + 1.04, S1), (b, y + H + 1.1, S1), (b, y + 1.1, S0)], 'wood')
        m.face([(a, y + 1.04, S0), (a, y + 1.1, S0), (a, y + H + 1.1, S1), (a, y + H + 1.04, S1)], 'wood')
    m.ramp((x0 + x1) / 2, S1, 0, 1, S0 - S1, x1 - x0 + .1, y + H, y)


def fan(m, x, y, z):
    m.lathe(x, z, [(.015, y - .4), (.015, y)], 6, 'white'); m.lathe(x, z, [(0, y - .5), (.10, y - .48), (.10, y - .42), (.04, y - .38)], 10, 'white')
    for i in range(3):
        a = 2 * PI * i / 3 + .4
        c, s = math.cos(a), math.sin(a)
        q = [(x + c * r - s * w, y - .45 + (.02 if w > 0 else 0), z + s * r + c * w) for r, w in ((.12, -.05), (.60, -.075), (.60, .075), (.12, .05))]
        m.face(q, 'white'); m.face(q[::-1], 'white')


def tube(m, F):
    m.slab(F, -.62, .62, 2.55, 2.61, .02, .05, 'white'); m.slab(F, -.58, .58, 2.565, 2.595, .05, .08, 'glow')


def table(m, x, z, y, w=.55, d=.4, cloth=None, h=.74):
    m.box(x - w, x + w, y + h - .04, y + h, z - d, z + d, cloth or 'wood')
    if cloth:
        m.box(x - w - .01, x + w + .01, y + h - .22, y + h - .03, z - d - .01, z + d + .01, cloth)
    for a in (-1, 1):
        for b in (-1, 1):
            m.box(x + a * (w - .06) - .025, x + a * (w - .06) + .025, y, y + h - .04, z + b * (d - .06) - .025, z + b * (d - .06) + .025, 'darkwood')
    m.solid([(x - w, z - d), (x - w, z + d), (x + w, z + d), (x + w, z - d)], y, y + h)


def chair(m, x, z, y, face, mat='plastic'):
    c, s = math.cos(face), math.sin(face)
    P = lambda a, b: (x + a * c + b * s, z - a * s + b * c)
    def bx(a0, a1, b0, b1, v0, v1, k):
        m.prism([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], y + v0, y + v1, k, bottom=True)
    bx(-.21, .21, -.2, .22, .41, .45, mat); bx(-.21, .21, -.24, -.2, .45, .86, mat)
    for a in (-.19, .19):
        for b in (-.2, .2):
            bx(a - .02, a + .02, b - .02, b + .02, 0, .41, mat)


def charpai(m, x, z, y, long='z'):
    a, b = (.46, .95) if long == 'z' else (.95, .46)
    m.box(x - a, x + a, y + .40, y + .43, z - b, z + b, 'rope')
    for s in (-1, 1):
        m.box(x + s * a - .03, x + s * a + .03, y + .37, y + .45, z - b, z + b, 'wood'); m.box(x - a, x + a, y + .37, y + .45, z + s * b - .03, z + s * b + .03, 'wood')
        for t in (-1, 1):
            m.lathe(x + s * a, z + t * b, [(.03, y), (.045, y + .12), (.03, y + .2), (.05, y + .42), (.045, y + .52), (0, y + .54)], 8, 'plastic')
    m.box(x - a * .9, x + a * .9, y + .43, y + .48, z - b * .92, z + b * .92, 'sheet')
    m.box(x - a * .8, x + a * .8, y + .48, y + .60, z - b * .88, z - b * .62, 'cushion')
    m.solid([(x - a, z - b), (x - a, z + b), (x + a, z + b), (x + a, z - b)], y, y + .5)


def cupboard(m, F, u, w=1.3, h=1.95):
    m.slab(F, u - w / 2, u + w / 2, 0, h, 0, .5, 'wood')
    for s in (-1, 1):
        a, b = sorted((u + s * .03, u + s * (w / 2 - .05)))
        m.slab(F, a, b, .12, h - .12, .5, .52, 'darkwood'); m.slab(F, a + .07, b - .07, 1.0, h - .22, .52, .53, 'glass'); m.slab(F, u + s * .05 - .01, u + s * .05 + .01, .9, 1.05, .52, .55, 'brass')


def rug(m, x0, x1, z0, z1, y):
    flat(m, x0, x1, z0, z1, y + .012, 'carpet2'); flat(m, x0 + .08, x1 - .08, z0 + .08, z1 - .08, y + .016, 'carpet')
    cx, cz, a, b = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - .3, (z1 - z0) / 2 - .3
    m.face([(cx - a, y + .02, cz), (cx, y + .02, cz + b), (cx + a, y + .02, cz), (cx, y + .02, cz - b)], 'carpet2')
    m.face([(cx - a * .7, y + .024, cz), (cx, y + .024, cz + b * .7), (cx + a * .7, y + .024, cz), (cx, y + .024, cz - b * .7)], 'cloth3')


def front_wall(m, opening, side_solids, extra=()):
    F = Frame(0, 0, .3, 0, 1)
    m.screen(F, rect(-W2, -.7, W2, H), [opening, *extra], .35, 'front', 'lime')
    for a, b in side_solids:
        m.solid([(a, .3), (b, .3), (b, -.05), (a, -.05)], -1.5, 3.0)
    for s in (-1, 1):
        q = [(s * W2, -.7, 0), (s * W2, -.7, .3), (s * W2, H, .3), (s * W2, H, 0)]
        m.face(q if s < 0 else q[::-1], 'front')
    m.slab(F, -W2, W2, 3.02, 3.2, 0, .14, 'cream')
    m.solid([(-W2, .3), (W2, .3), (W2, -.05), (-W2, -.05)], -1.5, .02)
    m.box(-W2, W2, -.3, .0, .3, .75, 'concrete')
    return F


def door_leaf(m, x, z, w, h, sign):
    """A carved leaf standing open against the passage wall."""
    m.box(min(x, x + .05 * sign), max(x, x + .05 * sign), .02, h, z - w, z, 'wood')
    for j in range(4):
        m.box(min(x - .015 * sign, x + .065 * sign), max(x - .015 * sign, x + .065 * sign), .15 + j * h * .24, .15 + j * h * .24 + h * .18, z - w + .1, z - .1, 'darkwood')


def haveli(m):
    shell(m, 3, ('lime', 'rose', 'mint'), (('tileC', 'tileD'), ('tileA', 'tileB'), ('tileC', 'tileA')))
    a = arch(.4, 0, 1.9, 1.75, .8, 9, depth=.05)
    a[0], a[1] = (-.55, .001), (1.35, .001)
    F = front_wall(m, a, [(-W2, -.5), (1.3, W2)])
    m.plate(F, arch(.4, 0, 2.6, 1.85, 1.0, 9, depth=.05), [(a, .08, None)], 'cream', .08, side=.08)
    for x in (-2.35, 2.45):
        m.slab(F, x - .55, x + .55, 1.0, 2.3, .0, .05, 'cream'); m.slab(F, x - .42, x + .42, 1.1, 2.2, .05, .06, 'glass'); grille(m, F, x - .42, x + .42, 1.1, 2.2, .09)
    door_leaf(m, -.56, -.08, .95, 2.4, -1); door_leaf(m, 1.36, -.08, .95, 2.4, 1)
    # Ground floor: hall with a carpet and floor cushions, a wooden arch and the kitchen corner behind it.
    P = Frame(.6, 0, -5.1, 0, 1)
    m.screen(P, rect(-2.75, 0, 2.85, H - .15), [arch(0, .001, 2.1, 1.7, .75, 7, depth=.06)], .14, 'lime')
    m.solid([(-2.15, -5.1), (-.45, -5.1), (-.45, -5.24), (-2.15, -5.24)], 0, 3); m.solid([(1.65, -5.1), (W2, -5.1), (W2, -5.24), (1.65, -5.24)], 0, 3)
    rug(m, -.9, 2.3, -4.5, -1.7, 0)
    c = Parts(m)
    for z in (-1.9, -2.75, -3.6, -4.45):
        c.blob((3.1, .16, z), (.28, .15, .38), 'cushion', 4, 12, 6); c.blob((3.32, .48, z), (.10, .24, .36), 'carpet', 4, 12, 6)
    table(m, 1.0, -3.1, 0, .45, .3, None, .32)
    x, y, z = 1.0, .32, -3.1
    m.lathe(x, z, [(.05, y), (.09, y + .05), (.08, y + .14), (.03, y + .19), (0, y + .2)], 10, 'steel')
    for k in (-.25, .25):
        m.lathe(x + k, z + .1, [(.02, y), (.035, y + .06), (.03, y + .06), (0, y + .02)], 8, 'white')
    B = Frame(1.2, 0, -D + .05, 0, 1)
    m.slab(B, -1.6, 2.2, 0, .85, 0, .6, 'cream'); m.slab(B, -1.62, 2.22, .85, .9, 0, .63, 'dark'); goods(m, B, 2, 9, -1.4, 2.0, 1.45, .4, .25, ['steel', 'white', 'clay', 'steel', 'blue'], 3)
    for u in (-.8, -.2):
        m.lathe(1.2 + u, -D + .4, [(.14, .9), (.17, 1.0), (.17, 1.12), (.03, 1.17), (0, 1.17)], 12, 'steel')
    m.solid([(-.4, -D), (W2, -D), (W2, -D + .65), (-.4, -D + .65)], 0, .9)
    for x, z in ((2.9, -5.7), (3.05, -6.2)):
        m.lathe(x, z, [(.12, 0), (.24, .16), (.25, .32), (.12, .46), (.14, .52), (0, .5)], 14, 'clay')
    # First floor: bedroom. Second floor: sitting room.
    y = H
    charpai(m, 1.0, -2.0, y); charpai(m, 2.4, -2.0, y); rug(m, -.6, 2.8, -6.2, -4.2, y)
    cupboard(m, Frame(1.6, y, -D + .05, 0, 1), 0); cupboard(m, Frame(1.6, y, -D + .05, 0, 1), 1.35, 1.1, 1.0); m.solid([(.9, -D), (W2, -D), (W2, -D + .55), (.9, -D + .55)], y, y + 1.9)
    m.box(2.55, 3.35, y + 1.02, y + 1.52, -D + .2, -D + .28, 'dark')
    y = 2 * H
    rug(m, -.8, 2.6, -5.2, -2.0, y)
    for x, z, w, d in ((3.05, -3.6, .36, 1.3), (.9, -6.1, 1.3, .36)):
        c.blob((x, y + .26, z), (w, .2, d), 'cloth3', 5, 14, 6); bx = (x + .28, z) if w < d else (x, z - .28)
        c.blob((bx[0], y + .58, bx[1]), (.12 if w < d else w, .3, d if w < d else .12), 'cloth3', 5, 14, 6)
        m.solid([(x - w, z - d), (x - w, z + d), (x + w, z + d), (x + w, z - d)], y, y + .5)
    table(m, 1.0, -3.6, y, .6, .4, None, .4)
    y = 3 * H
    charpai(m, 1.8, -2.6, y, 'x'); charpai(m, 1.8, -4.4, y, 'x'); line(m, y)


def line(m, y):
    """Washing on a line, a water tank and flower pots on the roof."""
    for x in (-1.2, 3.1):
        m.box(x - .02, x + .02, y, y + 1.9, -6.62, -6.58, 'iron')
    m.box(-1.2, 3.1, y + 1.86, y + 1.87, -6.605, -6.595, 'white')
    for i, k in enumerate(('cloth1', 'sheet', 'cloth3', 'cloth4', 'white', 'cloth5')):
        a = -1.0 + i * .68; h = .7 + .35 * (i % 3) / 2
        q = [(a, y + 1.87 - h, -6.6), (a + .55, y + 1.87 - h, -6.57), (a + .55, y + 1.87, -6.6), (a, y + 1.87, -6.6)]
        m.face(q, k); m.face(q[::-1], k)
    m.lathe(2.6, -7.8, [(.5, y + .3), (.52, y + .5), (.5, y + 1.2), (.34, y + 1.35), (.18, y + 1.4), (0, y + 1.42)], 18, 'blue'); m.box(2.1, 3.1, y, y + .3, -8.3, -7.3, 'concrete')
    m.solid([(2.1, -8.3), (3.1, -8.3), (3.1, -7.3), (2.1, -7.3)], y, y + 1.4)
    for i in range(5):
        x = -.6 + i * .8
        m.lathe(x, -.45, [(.11, y), (.16, y + .26), (0, y + .25)], 9, 'clay')
        for j in range(5):
            a = 2 * PI * j / 5 + i
            m.face([(x, y + .25, -.45), (x + math.cos(a) * .22, y + .5, -.45 + math.sin(a) * .22), (x + math.cos(a + .6) * .12, y + .62, -.45 + math.sin(a + .6) * .12)], 'plastic2'); m.face([(x + math.cos(a + .6) * .12, y + .62, -.45 + math.sin(a + .6) * .12), (x + math.cos(a) * .22, y + .5, -.45 + math.sin(a) * .22), (x, y + .25, -.45)], 'plastic2')


class Parts:
    def __init__(self, m):
        self.m = m

    def blob(self, c, r, mat, e=2.0, nu=14, nv=8, tilt=0):
        import body
        body.Car.blob(self, c, r, mat, e, nu, nv, tilt)


def shutter_front(m):
    o = rect(-2.9, .001, 2.9, 2.6)
    F = front_wall(m, o, [(-W2, -2.85), (2.85, W2)])
    m.slab(F, -3.0, 3.0, 2.42, 2.62, -.3, .02, 'tin'); m.slab(F, -W2 + .1, W2 - .1, 2.62, 3.0, 0, .1, 'iron')
    for u in (-2.95, 2.9):
        m.slab(F, u, u + .05, .0, 2.5, -.12, .02, 'steel')


def shop(m):
    """Cloth and general store: goods to the ceiling, a counter, stock upstairs."""
    shell(m, 2, ('lime', 'sky'), (('tileC', 'tileA'), ('tileA', 'tileC')))
    shutter_front(m)
    tones = ['cloth1', 'cloth4', 'cloth3', 'cloth5', 'cloth2', 'red', 'teal', 'pink', 'orange', 'yellow', 'blue']
    R = Frame(W2 - .05, 0, -D / 2, -1, 0)
    m.slab(R, -4.1, 4.1, 0, 2.7, 0, .03, 'wood')
    for j in range(6):
        m.slab(R, -4.1, 4.1, .35 + j * .42, .38 + j * .42, .03, .42, 'wood')
        for i in range(27):
            u = -4.05 + i * .3
            m.slab(R, u + .02, u + .27, .38 + j * .42, .38 + j * .42 + .2 + .14 * ((i * 7 + j * 3) % 4) / 3, .08, .40, tones[(i * 5 + j * 3) % 11])
    m.solid([(W2 - .5, 0), (W2, 0), (W2, -D), (W2 - .5, -D)], 0, 2.7)
    B = Frame(.6, 0, -D + .05, 0, 1)
    goods(m, B, 7, 14, -1.9, 2.3, .3, .37, .3, ['red', 'yellow', 'blue', 'white', 'green', 'orange', 'cream', 'teal'], 2)
    m.solid([(-1.4, -D + .4), (W2, -D + .4), (W2, -D), (-1.4, -D)], 0, 2.7)
    # Counter with a glass front, scales, till and folded cloth.
    m.box(1.35, 1.9, 0, .92, -6.4, -1.6, 'wood'); m.box(1.31, 1.94, .92, .96, -6.44, -1.56, 'cream'); m.box(1.335, 1.35, .15, .85, -6.3, -1.7, 'glass')
    m.solid([(1.3, -6.44), (1.94, -6.44), (1.94, -1.56), (1.3, -1.56)], 0, .96)
    for i in range(6):
        m.box(1.42, 1.85, .96, 1.0 + .03 * (i % 3), -6.1 + i * .42, -5.8 + i * .42, tones[i * 2 % 11])
    m.box(1.5, 1.8, .96, 1.12, -2.3, -1.95, 'steel'); m.box(1.55, 1.75, 1.12, 1.3, -2.25, -2.2, 'dark')
    for i in range(12):
        m.lathe(-2.9 + (i % 6) * .21, -.55 - (i // 6) * .24, [(.09, 0), (.09, 1.2 + .1 * (i * 5 % 4)), (0, 1.21 + .1 * (i * 5 % 4))], 8, tones[(i * 4) % 11])
    m.solid([(-3.0, -.4), (-1.7, -.4), (-1.7, -.95), (-3.0, -.95)], 0, 1.2)
    # Suits on a rail.
    m.box(-2.0, .9, 2.32, 2.35, -.32, -.29, 'steel')
    for i in range(6):
        u = -1.7 + i * .46
        l = [(u - .2, 1.25), (u + .2, 1.25), (u + .13, 1.75), (u + .2, 2.05), (u + .05, 2.28), (u - .05, 2.28), (u - .2, 2.05), (u - .13, 1.75)]
        G = Frame(0, 0, -.28, 0, 1)
        m.fill(G, [l], tones[i * 3 % 11], .02); m.fill(G.back(0), [[(-a, b) for a, b in reversed(l)]], tones[i * 3 % 11], .02)
    c = Parts(m)
    for x, z in ((-.4, -3.2), (-.4, -4.4)):
        m.lathe(x, z, [(.17, 0), (.17, .42), (.19, .46), (0, .47)], 12, 'plastic')
    # Store room above.
    y = H
    for i in range(9):
        x, z, h = -.6 + (i % 3) * 1.2, -1.2 - (i // 3) * 1.0, .45 + .2 * (i * 5 % 3)
        m.box(x - .4, x + .4, y, y + h, z - .35, z + .35, 'yellow' if i % 4 == 1 else 'cream'); m.box(x - .41, x + .41, y + h * .45, y + h * .55, z - .36, z + .36, 'wood')
        m.solid([(x - .4, z - .35), (x + .4, z - .35), (x + .4, z + .35), (x - .4, z + .35)], y, y + h)
    for i in range(6):
        c.blob((.0 + (i % 3) * 1.1, y + .18 + .3 * (i // 3), -5.6), (.5, .17, .34), 'sheet' if i % 2 else 'rope', 3, 12, 6)
    m.solid([(-.5, -6), (2.7, -6), (2.7, -5.2), (-.5, -5.2)], y, y + .7)
    table(m, 2.4, -7.6, y); chair(m, 2.4, -6.95, y, PI)
    line(m, 2 * H)


def food(m):
    """Restaurant: grill and tandoor at the door, tables on two floors and on the roof."""
    shell(m, 3, ('rose', 'lime', 'mint'), (('tileC', 'tileB'), ('tileA', 'tileB'), ('tileC', 'tileD')))
    shutter_front(m)
    c = Parts(m)
    # Grill, karahi pans and the clay oven by the street.
    m.box(1.0, 3.3, 0, .85, -1.25, -.35, 'steel'); m.box(.97, 3.33, .85, .89, -1.28, -.32, 'tin'); m.box(1.1, 2.0, .89, .93, -1.05, -.6, 'ember')
    for i in range(6):
        m.box(1.12 + i * .15, 1.14 + i * .15, .95, .965, -1.2, -.45, 'steel'); c.blob((1.13 + i * .15, .97, -.82), (.03, .025, .17), 'rust', 2, 8, 5)
    for x in (2.35, 2.95):
        m.lathe(x, -.8, [(.10, .89), (.25, .99), (.27, 1.0), (.24, .995), (.08, .93), (0, .93)], 16, 'iron'); m.lathe(x, -.8, [(.2, .965), (0, .975)], 14, 'orange')
    m.solid([(.97, -1.28), (3.33, -1.28), (3.33, -.32), (.97, -.32)], 0, .9)
    m.lathe(2.75, -1.95, [(.5, 0), (.52, .5), (.42, .78), (.24, .84), (.22, .8), (.2, .5), (0, .5)], 18, 'clay'); m.lathe(2.75, -1.95, [(.2, .52), (0, .53)], 12, 'ember')
    m.solid([(2.25, -2.45), (3.25, -2.45), (3.25, -1.45), (2.25, -1.45)], 0, .84)
    def set_(x, z, y, n=0):
        table(m, x, z, y, .55, .38, ('sheet', 'plastic2', 'cloth1')[n % 3])
        for s in (-1, 1):
            chair(m, x - .27, z + s * .68, y, 0 if s < 0 else PI, 'plastic' if n % 2 else 'wood'); chair(m, x + .27, z + s * .68, y, 0 if s < 0 else PI, 'plastic' if n % 2 else 'wood')
        t = y + .74
        for a, b in ((-.27, .18), (.27, -.18)):
            m.lathe(x + a, z + b, [(.06, t), (.12, t + .015), (0, t + .012)], 12, 'white')
        m.lathe(x, z, [(.05, t), (.07, t + .12), (.05, t + .24), (0, t + .25)], 9, 'steel')
    for i, (x, z) in enumerate(((.0, -4.0), (2.4, -4.0), (.0, -6.5), (2.4, -6.5))):
        set_(x, z, 0, 0)
    for i, (x, z) in enumerate(((-.2, -1.7), (2.3, -1.7), (.0, -4.2), (2.4, -4.2), (.0, -6.8), (2.4, -6.8))):
        set_(x, z, H, 1)
    for i, (x, z) in enumerate(((1.0, -1.8), (.6, -4.4), (2.5, -4.4), (1.5, -6.9))):
        set_(x, z, 2 * H, 2)
    y = 3 * H
    for i, (x, z) in enumerate(((-1.6, -1.7), (.6, -1.7), (2.6, -1.7), (-.4, -4.3), (2.0, -4.3), (-.4, -7.0), (2.2, -7.0))):
        set_(x, z, y, 0)
    # Strings of lamps over the terrace.
    for x in (-3.3, 3.3):
        for z in (-.25, -4.0, -8.3):
            if x > 0 or z > -1 or z < -8:
                m.box(x - .025, x + .025, y, y + 2.7, z - .025, z + .025, 'darkwood')
    for z in (-.25, -8.3):
        pts = [(-3.3 + 6.6 * i / 12, y + 2.65 - .45 * (1 - (i / 6 - 1)**2), z) for i in range(13)]
        for a, b in zip(pts, pts[1:]):
            m.face([a, b, (b[0], b[1] + .015, b[2]), (a[0], a[1] + .015, a[2])], 'dark'); m.face([(a[0], a[1] + .015, a[2]), (b[0], b[1] + .015, b[2]), b, a], 'dark')
        for p in pts[1:-1]:
            c.blob((p[0], p[1] - .05, p[2]), (.04, .05, .04), 'glow', 2, 7, 5)
    F = Frame(W2 - .06, 0, -5.2, -1, 0)
    for f in range(3):
        for i, u in enumerate((-1.6, 0, 1.6)):
            G = F.move(v=f * H)
            m.slab(G, u - .45, u + .45, 1.35, 2.0, 0, .03, 'wood'); m.slab(G, u - .39, u + .39, 1.41, 1.94, .03, .035, ('cloth3', 'carpet2', 'cloth5')[(i + f) % 3])


def make(out):
    made, bodies = [], {}
    for f in (haveli, shop, food):
        m = Model('in_' + f.__name__); f(m)
        made.append(m.build(ao=20, distance=1.6, paint=PAINTS, keep=KEEP))
        bodies[m.name] = dict(solids=m.solids, ramps=m.ramps)
    export(made, out, 'rooms')
    with open(os.path.join(out, 'rooms.json'), 'w') as fh:
        json.dump(bodies, fh, separators=(',', ':'))
