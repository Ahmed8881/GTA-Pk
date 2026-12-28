# House fronts of the Walled City and the bazaars, one storey at a time: ground floors (g_), upper floors (u_) and roof edges (t_).
# Each is 5 m wide and 3.2 m high, stands 0.3 m proud of the wall behind it (z = 0) and can be stacked and repeated in any order.
from kit import *

W, H, T = 5.0, 3.2, .3
WALL = 'front'
# Everything except the wall itself shares one material and carries its colour in the vertices.
PAINT = dict(wood='#6a4326', darkwood='#3f2717', green='#2f5a48', teal='#3f7f86', iron='#23262a', glass='#1d2830', dark='#14110f', steel='#9a9d9c', concrete='#a9a296', cream='#dcc9a4', white='#e6e2d8',
             red='#a8322a', yellow='#d8a43a', blue='#2f5f96', orange='#c8702c', cloth1='#b8465e', cloth2='#e0d8c4', cloth3='#3d6f8e', cloth4='#d9b04a', cloth5='#5d8a58', pipe='#6f6a62', rust='#8a4d33', pink='#c98a94', tin='#8d9296')


def base():
    return Frame(0, 0, T, 0, 1)


def returns(m, h=H):
    for s in (-1, 1):
        q = [(s * W / 2, 0, 0), (s * W / 2, 0, T), (s * W / 2, h, T), (s * W / 2, h, 0)]
        m.face(q if s < 0 else q[::-1], WALL)


def wall(m, holes, h=H):
    m.plate(base(), rect(-W / 2, 0, W / 2, h), holes, WALL)
    returns(m, h)


def grille(m, F, u0, u1, v0, v1, w, mat='iron', step=.13, r=.012):
    n = max(round((u1 - u0) / step), 2)
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        m.slab(F, u - r, u + r, v0, v1, w - r, w + r, mat)
    for v in (v0, (v0 + v1) / 2, v1):
        m.slab(F, u0, u1, v - r * 1.4, v + r * 1.4, w - r, w + r * 1.6, mat)


def shutter_leaf(m, F, u0, u1, v0, v1, w, mat):
    """Louvred wooden leaf."""
    t = .055
    for a, b, c, d in ((u0, u0 + t, v0, v1), (u1 - t, u1, v0, v1), (u0, u1, v0, v0 + t * 1.4), (u0, u1, v1 - t * 1.4, v1), (u0, u1, (v0 + v1) / 2 - t * .6, (v0 + v1) / 2 + t * .6)):
        m.slab(F, a, b, c, d, w, w + .04, mat)
    n = int((v1 - v0) / .095)
    for i in range(1, n):
        v = v0 + (v1 - v0) * i / n
        q = [F(u0 + t, v - .03, w + .005), F(u1 - t, v - .03, w + .005), F(u1 - t, v + .045, w + .032), F(u0 + t, v + .045, w + .032)]
        m.face(q, mat)
    m.fill(F, [rect(u0, v0, u1, v1)], mat, w + .003)


def window(m, F, c, v, w, h, frame='wood', leaves=None, bars=True, sill=True, head=False):
    """A window set back in the wall: frame, panes or bars, sill and hood. Returns the hole to cut."""
    d = .2
    G = F.move(w=-d)
    t = .06
    for a, b, p, q in ((c - w / 2, c - w / 2 + t, v, v + h), (c + w / 2 - t, c + w / 2, v, v + h), (c - w / 2, c + w / 2, v, v + t), (c - w / 2, c + w / 2, v + h - t, v + h), (c - t / 2, c + t / 2, v, v + h), (c - w / 2, c + w / 2, v + h * .68, v + h * .68 + t * .8)):
        m.slab(G, a, b, p, q, 0, .05, frame)
    if bars:
        grille(m, F, c - w / 2, c + w / 2, v + .03, v + h - .03, -.06)
    if sill:
        m.slab(F, c - w / 2 - .1, c + w / 2 + .1, v - .09, v, -.02, .1, 'concrete')
    if head:
        q = [(c - w / 2 - .18, v + h + .08), (c + w / 2 + .18, v + h + .08)]
        a, b = q
        m.face([F(*a, .55), F(*b, .55), F(b[0], b[1] + .1, 0), F(a[0], a[1] + .1, 0)], 'concrete')
        m.face([F(b[0], b[1] + .02, 0), F(*b, .55), F(*a, .55), F(a[0], a[1] + .02, 0)], 'concrete')
        m.slab(F, a[0], b[0], a[1] - .05, a[1], .5, .55, 'concrete')
    if leaves:
        for s in (-1, 1):
            u = sorted((c + s * w / 2, c + s * (w / 2 + w * .48)))
            shutter_leaf(m, F, u[0], u[1], v + .02, v + h - .02, .01, leaves)
    return (rect(c - w / 2, v, c + w / 2, v + h), d, 'glass')


def ac(m, F, u, v):
    m.slab(F, u - .42, u + .42, v, v + .58, .06, .38, 'white')
    m.fill(F, [[(u - .12 + math.cos(2 * PI * i / 14) * .23, v + .29 + math.sin(2 * PI * i / 14) * .23) for i in range(14)]], 'iron', .385)
    m.slab(F, u + .2, u + .36, v + .08, v + .5, .38, .386, 'steel')
    for s in (-.3, .3):
        m.slab(F, u + s - .02, u + s + .02, v - .06, v, 0, .4, 'iron')


def pipe(m, F, u, h=H):
    m.slab(F, u - .045, u + .045, 0, h, .02, .11, 'pipe')
    for v in (.5, 1.9):
        m.slab(F, u - .07, u + .07, v, v + .06, 0, .125, 'iron')


def sign(m, F, v=2.55, h=.5, col='blue'):
    m.slab(F, -W / 2 + .12, W / 2 - .12, v, v + h, 0, .12, 'iron')


def rolling(m, F, u0, u1, v0, v1, w, mat='tin'):
    n = int((v1 - v0) / .11)
    for i in range(n):
        a, b = v0 + (v1 - v0) * i / n, v0 + (v1 - v0) * (i + 1) / n
        c = (a + b) / 2
        m.face([F(u0, a, w), F(u1, a, w), F(u1, c, w + .03), F(u0, c, w + .03)], mat); m.face([F(u0, c, w + .03), F(u1, c, w + .03), F(u1, b, w), F(u0, b, w)], mat)


def bracket(m, F, u, v, d, mat, t=.09, h=.45):
    a = [(0, 0), (d, 0), (d, -.1), (d * .62, -.16), (d * .4, -h * .6), (.08, -h * .8), (0, -h)]
    for s in (-1, 1):
        q = [F(u + s * t / 2, v + y, x) for x, y in a]
        m.face(q if s < 0 else q[::-1], mat)
    for (x0, y0), (x1, y1) in zip(a, a[1:]):
        m.face([F(u - t / 2, v + y0, x0), F(u + t / 2, v + y0, x0), F(u + t / 2, v + y1, x1), F(u - t / 2, v + y1, x1)][::-1], mat)


def railing(m, F, u0, u1, v, w, h=.95, mat='iron', step=.12, sides=0):
    m.slab(F, u0, u1, v + h - .04, v + h, w - .025, w + .025, mat); m.slab(F, u0, u1, v + .08, v + .11, w - .015, w + .015, mat)
    n = round((u1 - u0) / step)
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        m.slab(F, u - .009, u + .009, v, v + h, w - .009, w + .009, mat)
    if sides:
        for u in (u0, u1):
            m.slab(F, u - .02, u + .02, v + h - .04, v + h, 0, w, mat)
            for i in range(1, int(w / step)):
                m.slab(F, u - .009, u + .009, v, v + h, i * step - .009, i * step + .009, mat)


# ---- Ground floors ----
def g_shutter(m):
    F = base()
    wall(m, [(rect(-2.05, .12, 2.05, 2.5), .16, 'dark')])
    rolling(m, F, -2.05, 2.05, .12, 2.5, -.12)
    m.slab(F, -2.1, 2.1, .0, .12, 0, .32, 'concrete')
    for u in (-2.1, 2.05):
        m.slab(F, u, u + .05, .12, 2.5, -.12, .02, 'steel')
    m.slab(F, -.12, .12, .22, .3, -.1, -.04, 'iron')
    sign(m, F)


def goods(m, F, rows, cols, u0, u1, v0, dv, w, tones, r):
    for j in range(rows):
        v = v0 + dv * j
        m.slab(F, u0, u1, v - .03, v, w - .16, w + .02, 'wood')
        n = cols
        for i in range(n):
            a = u0 + (u1 - u0) * (i + .08) / n; b = u0 + (u1 - u0) * (i + .92) / n
            h = dv * (.45 + .4 * ((i * 7 + j * 5 + r) % 5) / 5)
            m.slab(F, a, b, v, v + h, w - .14, w, tones[(i * 3 + j * 2 + r) % len(tones)])


def g_shop(m):
    """Open grocer: shelves of tins, sacks and crates out on the step."""
    F = base()
    wall(m, [(rect(-2.15, .15, 2.15, 2.5), .27, 'dark')])
    goods(m, F, 5, 13, -2.05, 2.05, .85, .33, -.1, ['red', 'yellow', 'blue', 'white', 'green', 'orange', 'cloth3', 'cream'], 1)
    m.slab(F, -2.3, 2.3, 0, .15, 0, .75, 'concrete')
    m.slab(F, -.9, 2.0, .15, .95, .05, .5, 'wood'); m.slab(F, -.95, 2.05, .95, 1.0, .02, .56, 'cream')
    for i, c in enumerate(('red', 'yellow', 'blue', 'white')):
        m.slab(F, -.7 + i * .4, -.42 + i * .4, 1.0, 1.28, .2, .42, c)
    for i, c in enumerate(('cream', 'cloth2', 'cream')):
        x, y, z = F(-1.95 + i * .42, .15, .45)
        m.lathe(x, z, [(.17, y), (.21, y + .25), (.2, y + .5), (.13, y + .58), (0, y + .52)], 9, c)
    # Rolled-up shutter box and a striped awning on arms.
    m.slab(F, -2.2, 2.2, 2.38, 2.55, 0, .2, 'tin')
    k = 12
    for i in range(k):
        a, b = -2.3 + 4.6 * i / k, -2.3 + 4.6 * (i + 1) / k
        c = 'green' if i % 2 else 'cloth2'
        q = [F(a, 2.05, 1.15), F(b, 2.05, 1.15), F(b, 2.52, .1), F(a, 2.52, .1)]
        m.face(q, c); m.face(q[::-1], c); m.face([F(a, 1.88, 1.15), F(b, 1.88, 1.15), F(b, 2.05, 1.15), F(a, 2.05, 1.15)], c)
    sign(m, F)


def g_cloth(m):
    """Cloth seller: rolls on end and hanging suits."""
    F = base()
    wall(m, [(rect(-2.15, .15, 2.15, 2.5), .27, 'dark')])
    tones = ['cloth1', 'cloth4', 'cloth3', 'cloth5', 'cloth2', 'red', 'teal', 'pink', 'orange']
    for i in range(20):
        x, y, z = F(-2.0 + i * .21, .15, -.12)
        m.lathe(x, z, [(.09, y), (.09, y + 1.15 + .12 * (i * 5 % 4)), (0, y + 1.16 + .12 * (i * 5 % 4))], 8, tones[(i * 4) % 9])
    m.slab(F, -2.1, 2.1, 2.2, 2.24, .2, .24, 'steel')
    for i in range(9):
        u = -1.85 + i * .46
        c = tones[(i * 2 + 1) % 9]
        l = [(u - .2, .95), (u + .2, .95), (u + .13, 1.6), (u + .2, 1.95), (u + .05, 2.15), (u - .05, 2.15), (u - .2, 1.95), (u - .13, 1.6)]
        if i % 3 != 1:
            m.fill(F, [l], c, .26); m.fill(F.move(w=.2).back(0), [[(-a, b) for a, b in reversed(l)]], c); m.edge(F, l, .26, .2, c)
    m.slab(F, -2.3, 2.3, 0, .15, 0, .6, 'concrete')
    sign(m, F)


def g_tea(m):
    """Tea and fried-food stall: stove, big pan, kettles, benches."""
    F = base()
    wall(m, [(rect(-2.15, .15, 2.15, 2.5), .27, 'dark')])
    goods(m, F, 2, 9, -2.0, 2.0, 1.55, .42, -.1, ['steel', 'white', 'cloth2', 'steel', 'orange'], 2)
    m.slab(F, -2.0, .3, .0, .82, .1, .85, 'steel'); m.slab(F, -2.05, .35, .82, .86, .05, .9, 'tin')
    x, y, z = F(-1.35, .86, .48)
    m.lathe(x, z, [(.12, y), (.42, y + .12), (.44, y + .13), (.4, y + .13), (.1, y + .05), (0, y + .05)], 18, 'iron')
    for u in (-.55, -.1):
        x, y, z = F(u, .86, .48)
        m.lathe(x, z, [(.13, y), (.17, y + .08), (.15, y + .22), (.05, y + .3), (.03, y + .36), (0, y + .37)], 12, 'steel')
    for w in (.25, .8):
        m.slab(F, .75, 2.2, .4, .45, w, w + .28, 'wood')
        for u in (.8, 2.1):
            m.slab(F, u, u + .05, 0, .4, w + .1, w + .16, 'iron')
    q = [F(-2.3, 2.35, 1.35), F(2.3, 2.35, 1.35), F(2.3, 2.55, .05), F(-2.3, 2.55, .05)]
    m.face(q, 'rust'); m.face(q[::-1], 'rust')
    for u in (-2.25, 2.21):
        m.slab(F, u, u + .04, 0, 2.35, 1.28, 1.32, 'iron')
    sign(m, F, 2.6, .48)


def g_door(m):
    """Old house: carved double door in a cusped arch, barred window, steps."""
    F = base()
    a = arch(-1.05, .3, 1.5, 1.6, .75, 7)
    wall(m, [(a, .24, 'darkwood'), window(m, F, 1.25, 1.05, .95, 1.25, 'darkwood', head=True)])
    G = F.move(w=-.24)
    for s in (-1, 1):
        for j in range(3):
            c = -1.05 + s * .34
            l = rect(c - .24, .42 + j * .52, c + .24, .84 + j * .52)
            m.fill(G, [l], 'wood', .05); m.edge(G, l, .05, 0, 'wood')
            m.slab(G, c - .12, c + .12, .53 + j * .52, .73 + j * .52, .05, .08, 'darkwood')
    m.slab(G, -1.08, -1.02, .3, 2.1, 0, .07, 'wood')
    b = arch(-1.05, .3, 1.95, 1.65, .95, 7)
    m.plate(F, b, [(a, .06, None)], 'wood', .06, side=.06)
    for i in range(2):
        m.slab(F, -1.95, -.15, 0, .3 - .15 * i, 0, .3 * (i + 1), 'concrete')
    pipe(m, F, 2.2); m.slab(F, .3, .55, 1.5, 1.85, 0, .12, 'steel')


def g_gate(m):
    """Haveli gateway: tall arch with a studded gate and lamp niches."""
    F = base()
    a = arch(0, .1, 2.3, 1.7, .95, 9, depth=.07)
    niches = [(arch(k * 1.95, .9, .62, .75, .4, 5), .16, 'cream') for k in (-1, 1)]
    wall(m, [(a, .26, 'green')] + niches)
    G = F.move(w=-.26)
    for i in range(8):
        for j in range(6):
            x, y = -1.0 + i * .286, .35 + j * .34
            m.slab(G, x - .03, x + .03, y - .03, y + .03, 0, .04, 'yellow')
    for v in (.55, 1.25, 1.95):
        m.slab(G, -1.12, 1.12, v, v + .07, 0, .03, 'iron')
    m.slab(G, -.02, .02, .1, 2.6, 0, .05, 'darkwood')
    m.plate(F, arch(0, 0, 2.85, 1.8, 1.2, 9, depth=.06), [(a, .08, None)], 'cream', .08, side=.08)
    for k in (-1, 1):
        m.slab(F, k * 1.5 - .08, k * 1.5 + .08, 0, 3.0, 0, .12, 'cream'); m.slab(F, k * 2.42 - .08, k * 2.42 + .08, 0, 3.0, 0, .12, 'cream')
        m.slab(F, k * 1.95 - .5, k * 1.95 + .5, 0, .45, 0, .4, 'concrete')
    m.slab(F, -W / 2, W / 2, 3.0, 3.2, 0, .2, 'cream')


def g_house(m):
    """Rendered house: steel door, two high barred windows, meters and pipes."""
    F = base()
    wall(m, [(rect(-1.9, .2, -.75, 2.4), .2, 'teal'), window(m, F, .55, 1.15, 1.0, 1.1, 'steel', head=True), window(m, F, 1.85, 1.6, .55, .6, 'steel')])
    G = F.move(w=-.2)
    for s in (0, 1):
        u = -1.87 + s * .56
        m.slab(G, u, u + .52, .25, 1.2, 0, .035, 'teal'); m.slab(G, u, u + .52, 1.25, 2.35, 0, .035, 'teal')
        grille(m, G, u + .06, u + .46, 1.35, 2.25, .05, 'iron', .1, .008)
    m.slab(F, -2.05, -.6, 0, .2, 0, .35, 'concrete')
    q = [F(-2.1, 2.55, .7), F(-.55, 2.55, .7), F(-.55, 2.68, 0), F(-2.1, 2.68, 0)]
    m.face(q, 'concrete'); m.face([(x, y - .07, z) for x, y, z in q[::-1]], 'concrete')
    for i in range(3):
        m.slab(F, -.35, -.12, 1.3 + i * .32, 1.56 + i * .32, 0, .12, 'steel')
    pipe(m, F, 2.3); pipe(m, F, -2.35)
    m.slab(F, -W / 2, W / 2, 0, .5, 0, .03, 'concrete')


# ---- Upper floors ----
def u_jharoka(m):
    """Carved wooden oriel on brackets, the mark of old Lahore."""
    F = base()
    wall(m, [window(m, F, k * 1.98, .95, .62, 1.35, 'wood') for k in (-1, 1)])
    D, w = .85, 1.35
    m.slab(F, -w - .08, w + .08, .38, .5, 0, D + .08, 'wood')
    for u in (-w + .1, -w / 3, w / 3, w - .1):
        bracket(m, F, u, .38, D, 'wood', .1, .55)
    P = F.move(v=.5, w=D)
    m.plate(P, rect(-w, 0, w, 2.05), [(arch(k * .88, .72, .72, .65, .38, 5, depth=.1), .1, None) for k in (-1, 0, 1)] + [(rect(k * .88 - .34, .1, k * .88 + .34, .56), .03, 'darkwood') for k in (-1, 0, 1)], 'wood', side=.1)
    m.fill(P.move(w=-.45), [rect(-w, 0, w, 2.05)], 'dark')
    for k in (-1, 0, 1):
        for i in range(3):
            c = k * .88 - .22 + i * .22
            m.slab(P, c - .05, c + .05, .18, .48, -.03, .0, 'wood')
        shutter_leaf(m, P, k * .88 - .34, k * .88 - .02, .74, 1.45, -.09, 'green' if k else 'wood')
    for s in (-1, 1):
        E = Frame(s * w, .5, T + D / 2, s, 0)
        m.plate(E, rect(-D / 2, 0, D / 2, 2.05), [(arch(0, .72, .5, .65, .35, 5, depth=.1), .08, 'dark'), (rect(-.28, .1, .28, .56), .03, 'darkwood')], 'wood')
    # Curved hood.
    k = 7
    for i in range(k):
        t0, t1 = i / k, (i + 1) / k
        f = lambda t: (2.95 - .42 * t ** 2.2, 0.02 + (D + .32) * t)
        (a, b), (c, d) = f(t0), f(t1)
        m.face([F(-w - .22, c, d), F(w + .22, c, d), F(w + .22, a, b), F(-w - .22, a, b)], 'wood')
        m.face([F(-w - .22, a - .05, b), F(w + .22, a - .05, b), F(w + .22, c - .05, d), F(-w - .22, c - .05, d)], 'darkwood')
        for s in (-1, 1):
            q = [F(s * (w + .22), 2.5, b), F(s * (w + .22), 2.5, d), F(s * (w + .22), c, d), F(s * (w + .22), a, b)]
            m.face(q if s < 0 else q[::-1], 'wood')
    n = 18
    for i in range(n):
        u = -w - .2 + (2 * w + .4) * (i + .5) / n
        m.fill(F, [[(u - .07, 2.55), (u, 2.4), (u + .07, 2.55)]], 'wood', D + .345)
    m.slab(F, -W / 2, W / 2, 0, .12, 0, .1, 'cream')


def u_gallery(m):
    """Wooden gallery the whole width of the house, with turned posts and cusped heads."""
    F = base()
    wall(m, [(rect(k * 1.55 - .5, .15, k * 1.55 + .5, 2.3), .2, 'green') for k in (-1, 0, 1)])
    for k in (-1, 0, 1):
        for s in (0, 1):
            shutter_leaf(m, F, k * 1.55 - .48 + s * .49, k * 1.55 + s * .49 - .02, .18, 2.28, -.19, 'green')
    D = .95
    m.slab(F, -W / 2, W / 2, -.02, .12, 0, D, 'wood')
    for i in range(6):
        bracket(m, F, -2.35 + i * .94, -.02, D * .9, 'wood', .09, .4)
    P = F.move(w=D - .06)
    n = 5; s = (W - .1) / n
    for i in range(n + 1):
        u = -W / 2 + .05 + s * i
        x, y, z = P(u, .12, -.02)
        m.lathe(x, z, [(.06, y), (.06, y + .25), (.035, y + .32), (.05, y + .6), (.032, y + 1.1), (.045, y + 1.75), (.065, y + 1.85), (.065, y + 2.35)], 8, 'wood')
    for i in range(n):
        c = -W / 2 + .05 + s * (i + .5)
        a = arch(c, 1.75, s - .12, .05, .38, 5, depth=.12)
        m.screen(P, [(c - s / 2, 2.42), (c - s / 2, 1.8), a[-1], *a[2:-1][::-1], (c + s / 2, 1.8), (c + s / 2, 2.42)], [], .05, 'wood')
        for j in range(6):
            u = c - s / 2 + s * (j + .5) / 6
            m.slab(P, u - .022, u + .022, .2, .82, -.03, .0, 'wood')
        m.slab(P, c - s / 2, c + s / 2, .82, .9, -.06, .03, 'wood')
    q = [F(-W / 2, 2.5, D + .25), F(W / 2, 2.5, D + .25), F(W / 2, 2.85, 0), F(-W / 2, 2.85, 0)]
    m.face(q, 'wood'); m.face([(x, y - .05, z) for x, y, z in q[::-1]], 'darkwood'); m.slab(F, -W / 2, W / 2, 2.4, 2.52, D + .2, D + .25, 'cream')


def u_shutters(m):
    """Two tall shuttered windows under moulded arches."""
    F = base()
    holes = []
    for k in (-1, 1):
        c = k * 1.22
        holes.append(window(m, F, c, .6, .95, 1.75, 'wood', 'green' if k else 'teal', bars=False))
        a, b = arch(c, 2.4, 1.15, 0, .38, 0, 10), arch(c, 2.4, 1.5, 0, .58, 0, 10)
        m.fill(F, [a], 'cream', .02)
        ring = b[2:] + a[2:][::-1]
        m.fill(F, [ring], 'cream', .09); m.edge(F, ring, .09, 0, 'cream')
        railing(m, F, c - .5, c + .5, .6, .06, .5, 'iron', .1)
    wall(m, holes)
    for u in (-2.4, 0, 2.4):
        m.slab(F, u - .1, u + .1, .2, 3.0, 0, .07, 'cream')
    m.slab(F, -W / 2, W / 2, 0, .2, 0, .14, 'cream'); m.slab(F, -W / 2, W / 2, 3.0, 3.2, 0, .1, 'cream')


def u_balcony(m):
    """Concrete balcony with an iron rail, a door, washing and an air conditioner."""
    F = base()
    wall(m, [(rect(-1.55, .12, -.65, 2.3), .2, 'wood'), window(m, F, .75, .95, 1.3, 1.3, 'steel')])
    G = F.move(w=-.2)
    for j in range(2):
        m.slab(G, -1.47, -.73, .25 + j * 1.0, 1.1 + j * 1.0, 0, .04, 'wood')
    m.slab(F, -2.2, 2.2, -.03, .12, 0, 1.0, 'concrete')
    railing(m, F, -2.15, 2.15, .12, .95, .95, 'iron', .12, 1)
    tones = ['cloth1', 'cloth2', 'cloth3', 'cloth4', 'cloth5', 'white', 'pink']
    for i in range(8):
        a = -2.0 + i * .5; h = .45 + .25 * (i * 3 % 4) / 3
        if i in (2, 5):
            continue
        q = [F(a, 1.05 - h, .985), F(a + .42, 1.05 - h, .99), F(a + .42, 1.09, .98), F(a, 1.09, .98)]
        m.face(q, tones[i % 7]); m.face([(x, y, z - .07) for x, y, z in q[::-1]], tones[i % 7])
    q = [F(-2.2, 2.55, .95), F(2.2, 2.55, .95), F(2.2, 2.7, 0), F(-2.2, 2.7, 0)]
    m.face(q, 'concrete'); m.face([(x, y - .09, z) for x, y, z in q[::-1]], 'concrete'); m.slab(F, -2.2, 2.2, 2.46, 2.55, .9, .95, 'concrete')
    ac(m, F, 2.0, .9)


def u_grille(m):
    """Plain modern floor: two wide barred windows with sunshades, a pipe, an air conditioner."""
    F = base()
    wall(m, [window(m, F, -1.15, .95, 1.5, 1.25, 'steel', head=True), window(m, F, 1.05, .95, 1.2, 1.25, 'steel', head=True)])
    ac(m, F, 2.05, .3); pipe(m, F, -2.3)
    m.slab(F, -W / 2, W / 2, 0, .14, 0, .05, 'concrete')


def u_arcade(m):
    """Colonial storey: three round arches between pilasters with a balustrade."""
    F = base()
    holes = []
    for k in (-1, 0, 1):
        c = k * 1.6
        holes.append((arch(c, .75, 1.1, 1.05, .6, 0, 12), .22, 'glass'))
        G = F.move(w=-.2)
        for u in (c - .53, c - .02, c + .49):
            m.slab(G, u, u + .045, .75, 2.2, 0, .04, 'white')
        m.slab(G, c - .55, c + .55, 1.78, 1.84, 0, .04, 'white')
        a, b = arch(c, 1.75, 1.1, .05, .6, 0, 10), arch(c, 1.75, 1.36, .05, .74, 0, 10)
        ring = [b[1]] + b[2:] + [b[0], a[0]] + a[2:][::-1] + [a[1]]
        m.fill(F, [ring], 'cream', .06); m.edge(F, ring, .06, 0, 'cream')
        m.slab(F, c - .6, c + .6, .64, .75, 0, .16, 'cream')
        for i in range(5):
            x, y, z = F(c - .44 + i * .22, .18, .09)
            m.lathe(x, z, [(.05, y), (.03, y + .08), (.055, y + .2), (.03, y + .36), (.05, y + .46)], 7, 'cream')
    wall(m, holes)
    for u in (-2.4, -.8, .8, 2.4):
        m.slab(F, u - .11, u + .11, .16, 2.8, 0, .1, 'cream'); m.slab(F, u - .16, u + .16, 2.62, 2.8, .1, .15, 'cream')
    m.slab(F, -W / 2, W / 2, 0, .16, 0, .2, 'cream'); m.slab(F, -W / 2, W / 2, 2.85, 3.0, 0, .16, 'cream'); m.slab(F, -W / 2, W / 2, 3.0, 3.2, 0, .24, 'cream')


def u_ribbon(m):
    """Plaza storey: aluminium windows between fins, with air conditioners in a row."""
    F = base()
    wall(m, [(rect(-2.3, .85, 2.3, 2.45), .18, 'glass')])
    G = F.move(w=-.18)
    for i in range(6):
        u = -2.3 + i * .92
        m.slab(G, u - .03, u + .03, .85, 2.45, 0, .07, 'steel')
    m.slab(G, -2.3, 2.3, 1.95, 2.0, 0, .06, 'steel')
    m.slab(F, -W / 2, W / 2, 2.55, 2.68, 0, .5, 'concrete')
    ac(m, F, -1.5, .12); ac(m, F, 1.2, .12)
    for u in (-2.42, 2.42):
        m.slab(F, u - .08, u + .08, 0, H, 0, .3, 'cream')


def u_small(m):
    """Bare storey with one small window, patched and piped: the sides and backs of houses."""
    F = base()
    wall(m, [window(m, F, .7, 1.15, .75, .95, 'wood'), (rect(-1.4, 2.2, -1.0, 2.6), .12, 'dark')])
    pipe(m, F, -.4); pipe(m, F, -.22)
    m.slab(F, -W / 2, W / 2, 0, .1, 0, .04, 'concrete')


# ---- Roof edges ----
def t_jali(m):
    F = base()
    n = 14; s = W / n
    holes = []
    for i in range(n):
        c = -W / 2 + s * (i + .5)
        for j in range(2):
            v = .3 + j * .34
            holes.append([(c - .1, v), (c, v - .13), (c + .1, v), (c, v + .13)])
    m.screen(F, rect(-W / 2, 0, W / 2, .95), holes, .14, WALL)
    m.slab(F, -W / 2, W / 2, .95, 1.03, -.2, .06, 'concrete'); m.slab(F, -W / 2, W / 2, -.08, .06, -.1, .14, WALL)


def t_rail(m):
    F = base()
    m.slab(F, -W / 2, W / 2, -.05, .22, -.2, .1, 'concrete')
    for u in (-2.36, 0, 2.36):
        m.slab(F, u - .13, u + .13, .22, 1.05, -.24, .02, WALL); m.slab(F, u - .17, u + .17, 1.05, 1.13, -.28, .06, 'concrete')
    railing(m, F, -2.25, 2.25, .2, -.1, .78, 'iron', .13)
    for i in range(4):
        u = -1.9 + i * .3
        q = [F(u, .3, -.07), F(u + .26, .3, -.07), F(u + .26, 1.02, -.07), F(u, 1.02, -.07)]
        m.face(q, ['cloth3', 'cloth2', 'cloth1', 'cloth4'][i])


def t_merlons(m):
    F = base()
    m.slab(F, -W / 2, W / 2, -.1, .1, -.2, .3, 'cream'); m.slab(F, -W / 2, W / 2, .1, .2, -.2, .42, 'cream')
    for i in range(16):
        bracket(m, F, -2.36 + i * .315, -.1, .26, 'cream', .08, .28)
    m.slab(F, -W / 2, W / 2, .2, .5, -.2, .02, WALL)
    m.merlons(F.move(v=.5), -W / 2, W / 2, 0, .5, WALL, .16)


def t_plain(m):
    F = base()
    m.fill(F, [rect(-W / 2, 0, W / 2, .8)], WALL); m.fill(F.back(.2), [rect(-W / 2, 0, W / 2, .8)], WALL)
    m.slab(F, -W / 2 - .02, W / 2 + .02, .8, .9, -.24, .07, 'concrete'); m.slab(F, -W / 2, W / 2, 0, .1, 0, .08, 'concrete')
    # Dish and the bars left for the next storey.
    x, y, z = F(1.6, .9, -.25)
    m.lathe(x, z, [(.03, y), (.03, y + .6)], 6, 'steel')
    D = Frame(x, y + .75, z + .05, .4, 1)
    rim = [(math.cos(2 * PI * i / 14) * .42, math.sin(2 * PI * i / 14) * .42) for i in range(14)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        m.face([D(0, 0, -.12), D(*a, .02), D(*b, .02)], 'steel'); m.face([D(0, 0, -.13), D(*b, .01), D(*a, .01)], 'steel')
    for u in (-2.3, -2.1, 2.2, 2.35):
        m.slab(F, u, u + .02, .9, 1.7, -.12, -.1, 'rust')


ALL = [g_shutter, g_shop, g_cloth, g_tea, g_door, g_gate, g_house, u_jharoka, u_gallery, u_shutters, u_balcony, u_grille, u_arcade, u_ribbon, u_small, t_jali, t_rail, t_merlons, t_plain]


def make(out):
    made = []
    for f in ALL:
        m = Model(f.__name__); f(m)
        if f.__name__[0] == 'g':     # reaches down where the street slopes
            m.slab(base(), -W / 2, W / 2, -.7, 0, -T, 0, WALL)
        made.append(m.build(ao=24, distance=1.2, paint=PAINT, keep=(WALL,)))
    export(made, out, 'fronts')
