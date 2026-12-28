# Minar-e-Pakistan. y = 0 is the park. Published: tower 62 m, shaft 9.75 m across, petals 9 m; the rest is measured from photographs.
from kit import *

W, C = 'white', 'cream'
N = 10


def lerp(tab, h):
    for (a, r), (b, s) in zip(tab, tab[1:]):
        if h <= b:
            t = (h - a) / (b - a)
            return r + (s - r) * t
    return tab[-1][1]


def smooth(tab, n):
    """Catmull-Rom through (h, r) points."""
    out = []
    p = [tab[0], *tab, tab[-1]]
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p[i - 1], p[i], p[i + 1], p[i + 2])))
    return out + [tab[-1]]


def petals(m, y):
    prof = smooth([(0, 14.2), (.55, 12.9), (1.5, 11.3), (3, 9.4), (4.6, 8.1), (6.2, 7.55), (7.8, 7.9), (9.2, 9.1), (10.2, 10.6), (10.75, 11.6)], 4)
    top, spring, half = 5.3, 2.9, PI / N
    def opening(h, r):
        """Half angle of the arch at this height (0 above it)."""
        if h >= top:
            return 0
        foot = 0.42 / r
        if h <= spring:
            w = (half * r - .45) + (2.15 - (half * r - .45)) * min(h / spring, 1) ** .6
            return min(w / r, half - foot)
        return 2.15 * math.sqrt(1 - ((h - spring) / (top - spring)) ** 2) / r
    hs = sorted({round(h, 3) for h, _ in prof} | {top, 5.2, 5.0, 4.75, 4.4})
    M = 8
    for s in range(N):
        mid = 2 * PI * s / N + half
        for side in (-1, 1):
            grid = []
            for h in hs:
                r = lerp(prof, h); a = opening(h, r)
                row = []
                for i in range(M + 1):
                    t = i / M                                    # 0 at the arch, 1 at the seam between petals
                    th = a + (half - a) * t
                    k = 1 - (th / half) ** 2                     # petals bulge between their seams
                    lift = max((h - 7.5) / 3.25, 0) ** 2
                    rr = r + .28 * k * min(h / 6, 1) + lift * (.75 * k - .35)
                    hh = h + lift * (.75 * k - .35)
                    ang = mid + side * th
                    P = lambda q, v: (math.cos(ang) * q, y + v, math.sin(ang) * q)
                    d = .42 + .5 * max(1 - h / 5, 0)
                    row.append((P(rr, hh), P(rr - d, hh + (.12 if h > 9 else 0))))
                grid.append((h, row))
            flip = (lambda q: q) if side > 0 else (lambda q: q[::-1])
            for (h0, A), (h1, B) in zip(grid, grid[1:]):
                for i in range(M):
                    if h0 >= top - 1e-6 or opening(h0, lerp(prof, h0)) < half - .001:
                        m.face(flip([A[i][0], B[i][0], B[i + 1][0], A[i + 1][0]]), C)
                        m.face(flip([A[i + 1][1], B[i + 1][1], B[i][1], A[i][1]]), 'mosaic' if h0 < 9.5 else C)
                if h0 < top - 1e-6:
                    m.face(flip([A[0][1], B[0][1], B[0][0], A[0][0]]), W)
            Z = grid[-1][1]
            for i in range(M):
                m.face(flip([Z[i][0], Z[i][1], Z[i + 1][1], Z[i + 1][0]]), W)
        # White rib down each seam, ending in the splayed foot.
        ang = mid + half
        for h0, h1 in zip(hs, hs[1:]):
            q = []
            for h in (h0, h1):
                lift = max((h - 7.5) / 3.25, 0) ** 2
                r = lerp(prof, h) - .35 * lift; hh = h - .35 * lift
                w = .16 + .3 * max(1 - h / 3.5, 0)
                for off, out in ((-w, .02), (-w, .2), (w, .2), (w, .02)):
                    q.append((math.cos(ang) * (r + out) - math.sin(ang) * off, y + hh, math.sin(ang) * (r + out) + math.cos(ang) * off))
            for i in range(3):
                m.face([q[i], q[i + 4], q[i + 5], q[i + 1]], W)
        a = ang
        c, sn = math.cos(a), math.sin(a)
        f = lambda r, o: (c * r - sn * o, sn * r + c * o)
        m.solid([f(9.2, -.8), f(14.3, -.5), f(14.3, .5), f(9.2, .8)], y - 1, y + 3)
    # Ceiling of the hall, spreading from the drum like an umbrella.
    m.lathe(0, 0, [(2.6, y + 3.6), (2.7, y + 4.6), (3.3, y + 6.0), (4.6, y + 7.2), (6.4, y + 7.8), (7.9, y + 7.9)], 40, 'mosaic')
    m.lathe(0, 0, [(9.6, y + 9.6), (7.5, y + 9.0), (4, y + 9.0)], 40, C)
    # Marble drum with the inscribed slabs and a door.
    m.lathe(0, 0, [(3.5, y), (3.5, y + .25), (3.35, y + .3), (3.0, y + 3.3), (3.15, y + 3.35), (3.15, y + 3.6), (2.6, y + 3.65)], 40, 'greymarble')
    for i in range(20):
        a = 2 * PI * i / 20
        F = Frame(math.cos(a) * 3.12, y, math.sin(a) * 3.12, math.cos(a), math.sin(a))
        if i % 10 == 5:
            m.slab(F.move(w=.06), -.62, .62, .05, 2.45, 0, .3, 'wood'); continue
        for v, h in ((.75, .7), (1.6, .7), (2.45, .5)):
            m.slab(F.move(w=(2.7 - v) * .1 - .07), -.36, .36, v, v + h, 0, .12, 'script')
    m.solid(ngon(0, 0, 3.45, 12), y - 1, y + 9)


def ribs(m, y, tab, n, w0, w1, d0, d1, mat, seg):
    """Upright fins that follow a curved outline."""
    lo, hi = tab[0][0], tab[-1][0]
    pts = smooth(tab, seg)
    for i in range(n):
        a = 2 * PI * i / n
        c, s = math.cos(a), math.sin(a)
        rows = []
        for h, r in pts:
            t = (h - lo) / (hi - lo)
            w, d = (w0 + (w1 - w0) * t) / 2, d0 + (d1 - d0) * t
            rows.append([(c * q - s * o, y + h, s * q + c * o) for q, o in ((r, -w), (r, w), (r - d, w), (r - d, -w))])
        for A, B in zip(rows, rows[1:]):
            for j in range(4):
                k = (j + 1) % 4
                m.face([A[j], B[j], B[k], A[k]], mat)


def shaft(m, y):
    body = [(10.6, 6.5), (11.4, 5.75), (13, 5.1), (17, 4.5), (22, 3.95), (29, 3.3), (36, 2.8), (41, 2.55), (42.6, 2.65), (43.8, 3.05), (44.7, 3.7)]
    ribs(m, y, body, N, .62, .42, 1.25, .75, W, 4)
    r = lambda h: lerp(body, h)
    for h, t in ((12.0, 1.25), (16.6, .5), (22.2, .5), (27.6, .45), (32.8, .45), (37.6, .4), (41.4, .4)):
        q = r(h) - .16
        m.lathe(0, 0, [(q - .5, y + h), (q, y + h), (q - .03, y + h + t), (q - .5, y + h + t)], 40, C if t > 1 else W)
        m.lathe(0, 0, [(1.1, y + h + t * .5), (q - .45, y + h + t * .5)][::-1], 40, 'shade')
    # Lift core with the winding stair round it.
    m.lathe(0, 0, [(1.15, y + 9), (.95, y + 44)], 14, 'shade')
    n = 324
    for i in range(n):
        h = 9.6 + (44 - 9.6) * i / n
        a, b = i * 2 * PI / 27, (i + 1.15) * 2 * PI / 27
        ro = min(r(h) - 1.35, 2.2 + max(24 - h, 0) * .02)
        q = [(math.cos(a) * 1.0, math.sin(a) * 1.0), (math.cos(a) * ro, math.sin(a) * ro), (math.cos(b) * ro, math.sin(b) * ro), (math.cos(b) * 1.0, math.sin(b) * 1.0)]
        m.prism(q, y + h - .12, y + h, 'shade', bottom=True)
    # First gallery.
    m.lathe(0, 0, [(2.2, y + 44.3), (3.55, y + 44.35), (3.75, y + 44.6), (3.8, y + 46.1), (3.62, y + 46.1), (3.58, y + 45.0), (0, y + 45.0)], 48, C)
    ribs(m, y, [(45, 2.2), (48, 2.17), (50.2, 2.15), (50.7, 2.3), (51.0, 2.55)], N, .34, .3, .5, .45, W, 2)
    for h in (46.7, 48.6):
        m.lathe(0, 0, [(1.7, y + h), (2.08, y + h), (2.08, y + h + .25), (1.7, y + h + .25)], 40, W)
    m.lathe(0, 0, [(.8, y + 45), (.75, y + 58)], 12, 'shade')
    # Second gallery.
    m.lathe(0, 0, [(1.4, y + 50.8), (2.5, y + 50.85), (2.65, y + 51.05), (2.68, y + 52.3), (2.52, y + 52.3), (2.5, y + 51.4), (0, y + 51.4)], 40, C)
    # Top storey: eight slots with round heads.
    for i in range(8):
        a = 2 * PI * i / 8
        F = Frame(math.cos(a) * 1.36, y + 51.4, math.sin(a) * 1.36, math.cos(a), math.sin(a))
        w = 1.36 * math.tan(PI / 8)
        m.screen(F, rect(-w, 0, w, 5.8), [rect(-.27, .35, .27, 2.6), arch(0, 3.0, .54, 1.9, .3, 0, 8)], .28, W)
    m.lathe(0, 0, [(1.52, y + 57.0), (1.55, y + 57.3), (1.3, y + 57.4), (1.24, y + 58.2), (1.34, y + 58.25), (1.34, y + 58.4), (1.2, y + 58.45)], 24, C)
    m.dome(0, 0, y + 58.4, 1.15, 1.75, 'steel', 32, 1.02, 1.8, 'steel', flute=lambda a, t: 1 + .05 * abs(math.cos(a * 8)))


def terraces(m, D):
    """Round platforms, two crescent pools and the star, as seen from the air."""
    def ring(r0, r1, y0, y1, mat, side, n=96, a0=0, a1=2 * PI, solid=True):
        k = max(int(n * (a1 - a0) / (2 * PI)), 1)
        for i in range(k):
            a, b = a0 + (a1 - a0) * i / k, a0 + (a1 - a0) * (i + 1) / k
            p = [(math.cos(t) * r, math.sin(t) * r) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]
            f = lambda q, y: (q[0], y, q[1])
            m.face([f(p[0], y1), f(p[3], y1), f(p[2], y1), f(p[1], y1)], mat)
            m.face([f(p[1], y0), f(p[1], y1), f(p[2], y1), f(p[2], y0)], side)
            if r0 > .1:
                m.face([f(p[3], y0), f(p[3], y1), f(p[0], y1), f(p[0], y0)], side)
            if solid and (i % 4 == 0):
                e = a0 + (a1 - a0) * min(i + 4, k) / k
                arc = [a + (e - a) * j / 4 for j in range(5)]
                m.solid([(math.cos(t) * r1, math.sin(t) * r1) for t in arc] + [(math.cos(t) * r0, math.sin(t) * r0) for t in arc[::-1]], y0 - .5, y1)
    outer, low, mid = .5, 1.0, D - .95
    ring(47, 60, -1, outer, 'pave', 'stone', 128)
    ring(60, 71.6, -1, outer, 'pave', 'stone', 128)
    ring(71.6, 72, outer, outer + .5, 'stone', 'stone', 128, .05, 2 * PI - .05, False)
    ring(42.2, 47, 0, low, 'pave', 'stone', 112)
    # Inner terrace carrying the star.
    ring(0.01, 32, 0, mid, 'pave', 'greenstone', 96, solid=False)
    m.solid([(math.cos(2 * PI * i / 48) * 32, math.sin(2 * PI * i / 48) * 32) for i in range(48)], -1, mid)
    ring(32, 33.2, 0, 1.5, 'pinkstone', 'pinkstone', 96)
    # Pools between radii 33 and 42, crossed by four bridges.
    gaps = [math.radians(d) for d in (33.7, 123.7, 213.7, 303.7)]
    for i, g in enumerate(gaps):
        e = gaps[(i + 1) % 4] + (2 * PI if i == 3 else 0)
        s = .085
        k = 24
        for j in range(k):
            a, b = g + s + (e - g - 2 * s) * j / k, g + s + (e - g - 2 * s) * (j + 1) / k
            m.face([(math.cos(t) * r, .3, math.sin(t) * r) for r, t in ((33.2, a), (33.2, b), (42.2, b), (42.2, a))], 'pinkstone' if i % 2 else 'greenstone')
            m.face([(math.cos(t) * r, .82, math.sin(t) * r) for r, t in ((33.2, a), (33.2, b), (42.2, b), (42.2, a))], 'water')
        ring(42.2, 42.9, low, low + .55, 'stone', 'stone', 112, g + s, e - s)
        c, n = math.cos(g), math.sin(g)
        f = lambda r, o: (c * r - n * o, n * r + c * o)
        # Bridge: a gentle slope from the lower ring up to the terrace, with solid parapets.
        q = [f(31.5, -3), f(46, -3), f(46, 3), f(31.5, 3)]
        yy = [mid + .02, low, low, mid + .02]
        m.face([(p[0], y, p[1]) for p, y in zip(q, yy)][::-1], 'pave')
        for o in (-1, 1):
            A, B, A2, B2 = f(31.8, o * 3), f(45.6, o * 3), f(31.8, o * 3.4), f(45.6, o * 3.4)
            hi = lambda p, y: (p[0], y, p[1])
            t0, t1 = mid + .75, low + .7
            quads = [[hi(A2, 0), hi(A2, t0), hi(B2, t1), hi(B2, 0)], [hi(B, 0), hi(B, t1), hi(A, t0), hi(A, 0)], [hi(A, t0), hi(B, t1), hi(B2, t1), hi(A2, t0)], [hi(B2, 0), hi(B2, t1), hi(B, t1), hi(B, 0)]]
            for u in quads:
                m.face(u if o > 0 else u[::-1], 'stone')
            m.solid([A, B, B2, A2], 0, mid + .75)
        m.ramp(*[round(v, 3) for v in f(31.6, 0)], c, n, 14.4, 6, mid, low)
    # Star in three shallow steps, then the dark floor under the petals.
    for i, dy in enumerate((.27, .54, .8)):
        pts = []
        for k in range(10):
            a = 2 * PI * k / 10 + math.radians(33.7)
            r = (31.2 if k % 2 == 0 else 17.2) - i * (.95 if k % 2 == 0 else .42)
            pts.append((math.cos(a) * r, math.sin(a) * r))
        y0, y1 = mid + dy - .27, mid + dy
        for a, b in zip(pts, pts[1:] + pts[:1]):
            m.face([(a[0], y0, a[1]), (a[0], y1, a[1]), (b[0], y1, b[1]), (b[0], y0, b[1])], W)
            m.face([(0, y1, 0), (b[0], y1, b[1]), (a[0], y1, a[1])], 'starstone')
        m.solid(pts, 0, y1)
    ring(0.01, 14.9, mid + .8, D, 'blackmarble', W, 60, solid=False)
    m.solid(ngon(0, 0, 14.9, 40), 0, D)
    ring(14.55, 14.9, D, D + .012, W, W, 60, solid=False)
    for i in range(N):
        a = 2 * PI * i / N
        for da in (.32, -.32, 0):
            p, q = (math.cos(a) * 3.6, math.sin(a) * 3.6), (math.cos(a + da * 2) * 14.6, math.sin(a + da * 2) * 14.6)
            l = math.hypot(q[0] - p[0], q[1] - p[1]); nx, nz = (q[1] - p[1]) / l * .05, -(q[0] - p[0]) / l * .05
            m.face([(p[0] + nx, D + .015, p[1] + nz), (q[0] + nx, D + .015, q[1] + nz), (q[0] - nx, D + .015, q[1] - nz), (p[0] - nx, D + .015, p[1] - nz)], W)


def make(out):
    m = Model('minar')
    D = 4.0
    terraces(m, D); petals(m, D); shaft(m, D)
    m.finish(out, ao=20, distance=5, ground=0, smooth=40)
