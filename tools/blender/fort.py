# Lahore Fort: its walls and the old buildings inside, on their mapped lines. World axes and origin.
import json, os
from kit import *
from badshahi import panel, band
from hazuri import L, OX, OZ

DATA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/data/lahore.json'), encoding='utf8'))
pts = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]


def near_gate(x, z):
    u, v = L(x, z)
    return 55 < u < 103 and abs(v) < 23


def inside(p, x, z):
    hit = False
    for (ax, az), (bx, bz) in zip(p, p[1:] + p[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            hit = not hit
    return hit


def low_merlons(m, F, u0, u1, v, size, mat, t):
    n = max(round((u1 - u0) / size), 1); s = (u1 - u0) / n
    for i in range(n):
        c = u0 + s * (i + .5)
        l = [(c - .44 * s, v), (c + .44 * s, v), (c + .44 * s, v + .6 * s), (c, v + 1.05 * s), (c - .44 * s, v + .6 * s)]
        m.fill(F, [l], mat); m.edge(F, l, 0, -t, mat); m.fill(F.back(t), [[(-u, y) for u, y in reversed(l)]], mat)


def rampart(m, line, outline):
    H, T = 11.5, 2.6
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        l = math.hypot(bx - ax, bz - az)
        if l < .5:
            continue
        ux, uz = (bx - ax) / l, (bz - az) / l
        n = max(round(l / 10), 1); s = l / n
        # Walls are drawn along their middle; the outer face carries the panels of the Picture Wall.
        nx, nz = uz, -ux
        if inside(outline, (ax + bx) / 2 + nx * 4, (az + bz) / 2 + nz * 4):
            nx, nz = -nx, -nz
        for i in range(n):
            cx, cz = ax + ux * s * (i + .5), az + uz * s * (i + .5)
            if near_gate(cx, cz):
                continue
            F = Frame(cx + nx * T / 2, 0, cz + nz * T / 2, nx, nz)
            w = s / 2
            holes = []
            for k in (-1, 1):
                holes += [panel(k * w * .5, 1.2, w * .72, 3.4, .22, 'arch', 'brick'), panel(k * w * .5, 5.3, w * .72, 1.0, .16, 'cut', 'tilework'), panel(k * w * .5, 6.9, w * .72, 3.0, .22, 'arch', 'limewash')]
            m.plate(F, rect(-w - .04, -1.5, w + .04, H), holes, 'brick')
            m.slab(F, -w, w, 4.85, 5.05, 0, .16, 'brick'); m.slab(F, -w, w, 6.5, 6.68, 0, .16, 'brick'); m.slab(F, -w, w, H - .9, H - .65, 0, .2, 'brick')
            low_merlons(m, F.move(v=H), -w, w, 0, 1.6, 'brick', .5)
            B = F.back(T)
            m.fill(B, [rect(-w - .04, -1.5, w + .04, H)], 'brick')
            q = [F(-w, H, 0), F(w, H, 0), F(w, H, -T), F(-w, H, -T)]
            m.face(q, 'roof')
            m.solid([(p[0], p[2]) for p in q], -2, H + 1)
        # Half-round tower at sharp corners.
    for i in range(1, len(line) - 1):
        (ax, az), (x, z), (bx, bz) = line[i - 1:i + 2]
        t = abs(math.atan2((x - ax) * (bz - z) - (z - az) * (bx - x), (x - ax) * (bx - x) + (z - az) * (bz - z)))
        if t > .6 and not near_gate(x, z) and math.hypot(bx - x, bz - z) > 7:
            r = 4.2
            m.lathe(x, z, [(r + .6, -1.5), (r + .3, 4.8), (r + .5, 4.9), (r + .5, 5.1), (r + .1, 5.2), (r - .1, H), (r + .3, H + .1), (r + .3, H + 1.1), (r - .1, H + 1.1), (r - .1, H + .3), (0, H + .3)], 20, 'brick')
            m.solid(ngon(x, z, r + .4, 12), -2, H + 1)


def pavilion(m, p, seed):
    """An arcaded hall with a deep eave, a panelled parapet and kiosks on the larger ones."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
    if area > 0:
        p = p[::-1]
    area = abs(area)
    H = 4.4 if area < 90 else 5.6 if area < 500 else 7.2
    mat = ('red', 'limewash', 'brick', 'marble')[seed % 4] if area > 60 else 'limewash'
    m.prism(p, -1.5, .45, 'step' if mat == 'red' else 'stone', 'floor')
    for (ax, az), (bx, bz) in zip(p, p[1:] + p[:1]):
        l = math.hypot(bx - ax, bz - az)
        if l < .05:
            continue
        # Clockwise from above: outside is to the left of travel.
        F = Frame((ax + bx) / 2, .45, (az + bz) / 2, bz - az, ax - bx)
        n = int(l // 3.1)
        if n == 0:
            m.fill(F, [rect(-l / 2, 0, l / 2, H)], mat)
        for i in range(n):
            s = l / n; c = -l / 2 + s * (i + .5); h = min(H * .74, 4.3)
            m.plate(F, rect(c - s / 2, 0, c + s / 2, H), [(arch(c, .02, min(s * .66, 3), h * .66, h * .3, 0, 8), .7, 'grille' if (i + seed) % 3 else 'inlay')] + ([panel(c, H - 1.5, s * .7, 1, .1, 'cut', mat)] if H > 6 else []), mat)
        if l > 1:
            e = .9
            q = [F(-l / 2, H - .3, 0), F(l / 2, H - .3, 0), F(l / 2 + e * .7, H - .55, e), F(-l / 2 - e * .7, H - .55, e)]
            m.face(q, mat); m.face([(x, y + .1, z) for x, y, z in q[::-1]], mat)
        G = F.move(v=H)
        m.fill(G, [rect(-l / 2, 0, l / 2, .8)], mat); m.fill(G.back(.25), [rect(-l / 2, 0, l / 2, .8)], mat); m.edge(G, rect(-l / 2, 0, l / 2, .8), 0, -.25, mat)
    top = H + .5
    for t in tessellate_polygon([[Vector((x, z, 0)) for x, z in p]]):
        a, b, c = (p[i] for i in t)
        if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0:
            b, c = c, b
        m.face([(q[0], top, q[1]) for q in (a, b, c)], 'roof')
    m.solid(p, -2, top)
    if 150 < area < 1500 and len(p) < 10:
        cx, cz = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
        for x, z in p[:4]:
            m.kiosk(x + (cx - x) * .13, z + (cz - z) * .13, top, 1.0, mat, 'marble', 8, .1, 1.8, 1.45, 12)


def make(out):
    m = Model('fort')
    forts = sorted((pts(w['p']) for w in DATA['walls'] if w['k'] == 'fort'), key=len)
    outline = forts[-1]
    for line in forts[:-1]:
        if len(line) > 2:
            rampart(m, line, outline)
    for w in DATA['walls']:
        line = pts(w['p'])
        if w['k'] == 'wall' and 230 < line[0][0] < 800 and 250 < line[0][1] < 750:
            for a, b in zip(line, line[1:]):
                l = math.hypot(b[0] - a[0], b[1] - a[1])
                if l < .3 or near_gate(*a) or near_gate(*b):
                    continue
                n = ((b[1] - a[1]) / l * .22, -(b[0] - a[0]) / l * .22)
                q = [(a[0] + n[0], a[1] + n[1]), (b[0] + n[0], b[1] + n[1]), (b[0] - n[0], b[1] - n[1]), (a[0] - n[0], a[1] - n[1])]
                m.prism(q, -1, 2.3, 'brick', 'stone'); m.solid(q, -2, 2.3)
    done = 0
    for i, (b, k) in enumerate(zip(DATA['buildings'], DATA['kinds'])):
        p = pts(b[1:])
        if k != 'f' or len(p) > 200 or any(near_gate(*q) for q in p):
            continue
        pavilion(m, p, i); done += 1
    print('pavilions', done)
    m.finish(out, ao=12, distance=5, ground=0)
