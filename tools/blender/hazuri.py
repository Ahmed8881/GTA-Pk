# Hazuri Bagh and what stands round it. Axes turned with the garden: x east to the fort, z south; zero at the Baradari.
# Positions come from OpenStreetMap; shapes from photographs.
from kit import *
from badshahi import panel, band

OX, OZ = 219.3, 454.8
C, M = 'limewash', 'marble'


def L(x, z):
    dx, dz = x - OX, z - OZ
    return dx * .981 - dz * .194, dx * .194 + dz * .981


def baradari(m):
    """Ranjit Singh's marble pavilion: three cusped arches between two doors on each side."""
    B, H, h0 = 7.9, 5.9, 1.05
    m.box(-10.4, 10.4, -1, .12, -10, 10, 'step', False)
    m.box(-9.6, 9.6, 0, h0 - .12, -9.3, 9.3, M, False)
    m.box(-9.7, 9.7, h0 - .12, h0, -9.4, 9.4, M, True)
    m.solid([(-9.6, -9.3), (9.6, -9.3), (9.6, 9.3), (-9.6, 9.3)], -1, h0)
    m.solid([(-10.4, -10), (10.4, -10), (10.4, 10), (-10.4, 10)], -1, .12)
    for nx, nz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        F = Frame(nx * B, h0, nz * B, nx, nz)
        arches = [arch(k * 1.72, 0, 1.42, 1.95, .95, 7, depth=.09) for k in (-1, 0, 1)]
        doors = [rect(k * 5.35 - .62, 0, k * 5.35 + .62, 2.3) for k in (-1, 1)]
        m.screen(F, rect(-B, 0, B, H - h0), arches + doors, .55, M)
        for k in (-1, 1):
            m.slab(F, k * 5.35 - 1.5, k * 5.35 + 1.5, 3.72, 3.8, 0, .05, M)
            a = arch(k * 5.35, .0, 3.0, 2.5, 1.15, 0, 12)
            for p, q in zip(a[1:], a[2:] + a[:1]):
                l = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
                n = ((q[1] - p[1]) / l * .1, -(q[0] - p[0]) / l * .1)
                if q == a[0] and p != a[-1]:
                    continue
                m.face([F(p[0], p[1], .05), F(p[0] + n[0], p[1] + n[1], .05), F(q[0] + n[0], q[1] + n[1], .05), F(q[0], q[1], .05)], M)
        for k in (-1.5, -.5, .5, 1.5):
            m.slab(F, k * 1.72 - .15, k * 1.72 + .15, 0, 2.0, 0, .12, M)
            m.slab(F, k * 1.72 - .2, k * 1.72 + .2, 0, .3, .12, .18, M); m.slab(F, k * 1.72 - .22, k * 1.72 + .22, 1.95, 2.15, .12, .18, M)
        # Deep eave on brackets, then a pierced parapet.
        n = 19
        for i in range(n):
            u = -B + .4 + (2 * B - .8) * i / (n - 1)
            m.slab(F, u - .07, u + .07, H - h0 - .75, H - h0 - .3, 0, .25, M); m.slab(F, u - .07, u + .07, H - h0 - .45, H - h0 - .25, .25, .6, M)
        G = F.move(v=H - h0 - .25)
        e = B + .8
        q = [G(-B, 0, 0), G(B, 0, 0), G(e, -.1, .8), G(-e, -.1, .8)]
        m.face(q, M)
        t = [G(-B, .22, 0), G(B, .22, 0), G(e, .02, .8), G(-e, .02, .8)]
        m.face(t[::-1], M); m.face([q[3], q[2], t[2], t[3]], M)
        P = G.move(v=.2, w=-.1)
        k = 26; s = 2 * (B - .1) / k
        m.plate(P, rect(-B + .1, 0, B - .1, .85), [panel(-B + .1 + s * (i + .5), .14, s * .76, .55, .05, 'cut', 'inlay') for i in range(k)], M, side=.25)
        m.fill(P.back(.25), [rect(-B + .1, 0, B - .1, .85)], M)
        # Steps in the middle.
        for i in range(4):
            y = h0 - .23 * (i + 1)
            S = Frame(nx * 9.6, 0, nz * 9.4, nx, nz)
            m.slab(S, -1.1, 1.1, 0, y + .0, 0, .32 * (i + 1), M)
        m.ramp(nx * 9.55, nz * 9.35, nx, nz, 1.35, 2.2, h0, .1)
        # Walls: solid between openings.
        cuts = [(-B, -5.97), (-4.73, -2.43), (2.43, 4.73), (5.97, B)] + [(k * 1.72 - .15, k * 1.72 + .15) for k in (-.5, .5)]
        for a, b in cuts:
            p = [F(a, 0, 0), F(b, 0, 0), F(b, 0, -.55), F(a, 0, -.55)]
            m.solid([(v[0], v[2]) for v in p], 0, H)
    # Inner ring of columns and a mirrored ceiling.
    for x in (-3.4, 3.4):
        for z in (-3.4, 3.4):
            m.lathe(x, z, [(.38, h0), (.38, h0 + .35), (.24, h0 + .5), (.2, h0 + 2.6), (.34, h0 + 2.9), (.34, h0 + 3.1)], 12, M)
            m.solid(ngon(x, z, .3, 6), 0, H)
    m.box(-B + .1, B - .1, H - .3, H - .1, -B + .1, B - .1, 'inlay', True, 'roof')
    m.box(-B + .3, B - .3, h0 - .02, h0 + .015, -B + .3, B - .3, 'marble', False)


def alamgiri(m):
    """Two fluted bastions on lotus bases, domed kiosks, a flat gate face with a deep arch."""
    X, Z, R, H = 68.2, .7, 7.3, 18.6
    for k in (-1, 1):
        cx, cz = X, Z + k * 15.2
        n = 16
        m.lathe(cx, cz, [(R + .5, -1), (R + .5, .9), (R + .25, 1.1), (R + .1, 3.0)], 48, C)
        # Convex flutes above a ring of petals.
        def flute(a, t):
            return 1 + .055 * abs(math.sin(a * n / 2)) ** .7
        m.lathe(cx, cz, [(R - .25, 3.0), (R - .35, 8), (R - .55, 15.6), (R - .3, 16.2), (R - .2, 16.8)], n * 6, C, flute=flute, phase=0)
        for i in range(n):
            a = 2 * PI * (i + .5) / n
            F = Frame(cx + math.cos(a) * (R + .06), 2.4, cz + math.sin(a) * (R + .06), math.cos(a), math.sin(a))
            w = PI * R / n * .96
            leaf = [(-w * .55, 0), (w * .55, 0), (w * .95, 1.0), (w * .9, 1.8), (w * .5, 2.7), (0, 3.7), (-w * .5, 2.7), (-w * .9, 1.8), (-w * .95, 1.0)]
            m.fill(F, [leaf], C, .16); m.edge(F, leaf, .16, -.3, C)
            for y in ((5.2, 9.8) if i % 2 else (7.4, 12.2)):
                G = Frame(cx + math.cos(a) * (R - .1), 2.4, cz + math.sin(a) * (R - .1), math.cos(a), math.sin(a))
                m.slab(G, -.1, .1, y, y + 1.0, -.3, .05, 'dark')
            G = Frame(cx + math.cos(a) * R, H - 1.8, cz + math.sin(a) * R, math.cos(a), math.sin(a))
            m.merlons(G, -w, w, 0, w * 2, C, .5)
        m.lathe(cx, cz, [(R - .5, H - 2.0), (R + .05, H - 1.95), (R + .05, H - 1.75), (R - .6, H - 1.75)], 48, C)
        m.lathe(cx, cz, [(0, H - 1.75), (R - .4, H - 1.75)], 32, 'roof')
        m.lathe(cx, cz, [(3.4, H - 1.8), (3.4, H - .4), (3.6, H - .3), (3.6, H)], 8, C); m.lathe(cx, cz, [(0, H), (3.6, H)], 8, C)
        m.kiosk(cx, cz, H, 2.9, C, C, 8, .34, 4.0, 1.55, 24)
        m.solid(ngon(cx, cz, R + .3, 20, 0), -2, H)
    # Gate face.
    x = X + 7.2
    F = Frame(x, 0, Z, -1, 0)
    hw, top = 8.4, 17.2
    big = arch(0, 0, 6.2, 6.4, 3.0, 0, 16)
    way = arch(0, 0, 3.9, 3.7, 2.0, 0, 12)
    holes = [(big, 2.4, C, [(way, 14, None)])]
    for k in (-1, 1):
        holes += [panel(k * 4.9, y, 1.7, h, .15, t, C) for y, h, t in ((.8, 3.4, 'arch'), (5.0, 1.6, 'cut'), (7.4, 3.0, 'arch'), (11.0, 1.4, 'cut'))]
        holes += [(rect(k * 7.2 - .45, 7.6, k * 7.2 + .45, 9.0), .5, 'dark')]
    holes += [(rect(u - .55, 11.3, u + .55, 12.5), .5, 'dark') for u in (-1.9, 0, 1.9)]
    holes += [panel(-5.6 + i * 1.6, 13.9, 1.25, 1.6, .12, 'arch', C) for i in range(8)]
    m.plate(F, rect(-hw, -1, hw, top), [h if len(h) < 4 else h for h in holes], C)
    W = F.move(w=-2.38)
    for u in (-1, 0, 1):
        m.slab(W, u * 1.15 - .4, u * 1.15 + .4, 6.6, 7.6, -.1, .05, 'dark')
    band(m, F, -hw, hw, top, .4, .12, C); m.merlons(F.move(v=top + .4), -hw, hw, 0, 1.3, C)
    for k in (-1, 1):
        q = F(k * 6.3, 0, .05)
        m.lathe(q[0], q[2], [(.3, 0), (.26, top + 1), (.5, top + 1.3), (.45, top + 1.9), (.2, top + 2.2), (0, top + 3)], 8, C)
    D = 24
    m.box(x + .2, x + D, top - .6, top, Z - hw - 6, Z + hw + 6, C, False, 'roof')
    for k in (-1, 1):
        S = Frame(x + D / 2, 0, Z + k * (hw + 6), 0, k)
        m.plate(S, rect(-D / 2, -1, D / 2, top), [panel(u, 1 + 5.4 * j, 4.2, 4.2, .2, 'arch', 'brick') for u in (-8, -2.7, 2.7, 8) for j in range(3)], 'brick')
    E = Frame(x + D, 0, Z, 1, 0)
    m.plate(E, rect(-hw - 6, -1, hw + 6, top), [(way, .1, None)] + [panel(u, 1 + 5.4 * j, 3.2, 4.2, .2, 'arch', 'brick') for u in (-11, -6.5, 6.5, 11) for j in range(3)], 'brick')
    # Passage lining.
    a = [(u, v) for u, v in way]
    m.edge(Frame(x + 16.3, 0, Z, -1, 0), a, 0, -(D - 16.3), C, True)
    for a, b in ((-hw - 6, -1.95), (1.95, hw + 6)):
        m.solid([(x + .1, Z + a), (x + D, Z + a), (x + D, Z + b), (x + .1, Z + b)], -2, top)
    m.solid([(x, Z - 2), (x + D, Z - 2), (x + D, Z + 2), (x, Z + 2)], 5.6, top)
    # Red terrace and steps before the gate.
    m.box(X - 17, x + D, -1, .75, Z - 9, Z + 9, 'step', False)
    m.solid([(X - 17, Z - 9), (x + D, Z - 9), (x + D, Z + 9), (X - 17, Z + 9)], -1, .75)
    for i in range(3):
        m.box(X - 17 - .34 * (3 - i), X - 16.9, -1, .19 * (i + 1), Z - 5, Z + 5, 'step', False)
    m.ramp(X - 16.98, Z, -1, 0, 1.05, 10, .75, 0)
    m.ramp(x + D - .05, Z, 1, 0, 3, 5, .75, 0)
    m.face([(x + D, .75, Z - 2.5), (x + D, .75, Z + 2.5), (x + D + 3, 0, Z + 2.5), (x + D + 3, 0, Z - 2.5)], 'step')


def cloister(m, F, u0, u1, y=0, thick=8.6, gate=None):
    """Cream two-storey range with an arcade below and small windows above, as beside the Roshnai Gate."""
    H = 8.2
    spans = [(u0, u1)] if gate is None else [(u0, gate - 4.4), (gate + 4.4, u1)]
    for a, b in spans:
        n = max(round((b - a) / 3.3), 1); s = (b - a) / n
        for i in range(n):
            c = a + s * (i + .5)
            up = [(rect(c - .5, 5.0, c + .5, 6.25), .35, 'dark')] if i % 2 else [panel(c, 4.7, 1.5, 2.2, .14, 'arch', C)]
            m.plate(F, rect(c - s / 2, -1, c + s / 2, H), [(arch(c, .25, 2.3, 1.35, .95, 0, 10), .55, 'grille')] + up, C)
        m.slab(F, a, b, 3.35, 3.55, 0, .14, C); band(m, F, a, b, H, .35, .1, C)
        m.merlons(F.move(v=H + .35), a, b, 0, .95, C, .35)
        G = F.back(thick)
        n = max(round((b - a) / 4.4), 1); s = (b - a) / n
        for i in range(n):
            c = -b + s * (i + .5)
            m.plate(G, rect(c - s / 2, -1, c + s / 2, H), [(rect(c - .5, 4.9, c + .5, 6.3), .3, 'dark'), panel(c, .8, 2.4, 2.6, .15, 'arch', C)], C)
        m.merlons(G.move(v=H), -b, -a, 0, .95, C, .35)
        q = [F(a, H + .02, 0), F(b, H + .02, 0), F(b, H + .02, -thick), F(a, H + .02, -thick)]
        m.face(q, 'roof')
        m.solid([(p[0], p[2]) for p in q], -2, H)
        for e, sgn in ((a, -1), (b, 1)):
            p, r = F(e, -1, 0), F(e, -1, -thick)
            z = [p, r, (r[0], H, r[2]), (p[0], H, p[2])]
            m.face(z if sgn > 0 else z[::-1], C)
    if gate is not None:
        P = F.move(u=gate, w=1.2)
        way = arch(0, 0, 3.4, 2.9, 1.7, 0, 12)
        m.plate(P, rect(-4.4, -1, 4.4, 9.8), [(arch(0, 0, 4.9, 4.3, 2.4, 0, 14), 1.6, C, [(way, thick - .4, None)])] + [panel(k * 3.4, y0, 1.1, h, .12, t, C) for k in (-1, 1) for y0, h, t in ((.7, 2.4, 'arch'), (3.6, 1.1, 'cut'), (5.2, 2.2, 'arch'))] + [panel(-3.2 + 1.6 * i, 8.0, 1.2, 1.1, .1, 'cut', C) for i in range(5)], C, side=1.2)
        band(m, P, -4.4, 4.4, 9.8, .35, .1, C); m.merlons(P.move(v=10.15), -4.4, 4.4, 0, .98, C)
        for k in (-1, 1):
            q = P(k * 4.4, 0, -.1); m.lathe(q[0], q[2], [(.28, -1), (.26, 11.2), (.46, 11.5), (.4, 12), (.15, 12.3), (0, 13)], 8, C)
        B = P.back(thick + 1.2)
        m.plate(B, rect(-4.4, -1, 4.4, 9.8), [(way, .05, None)], C)
        q = [P(-4.4, 9.8, 0), P(4.4, 9.8, 0), P(4.4, 9.8, -thick - 1.2), P(-4.4, 9.8, -thick - 1.2)]
        m.face(q, 'roof')
        for a, b in ((-4.4, -1.7), (1.7, 4.4)):
            s = [P(a, 0, 0), P(b, 0, 0), P(b, 0, -thick - 1.2), P(a, 0, -thick - 1.2)]
            m.solid([(p[0], p[2]) for p in s], -2, 9.8)
        s = [P(-2, 0, 0), P(2, 0, 0), P(2, 0, -thick - 1.2), P(-2, 0, -thick - 1.2)]
        m.solid([(p[0], p[2]) for p in s], 4.8, 9.8)


def samadhi(m):
    """White two-storey tomb with kiosks along the roof and a gilded, fluted dome."""
    cx, cz = L(169.4, 356.3)
    P = 'white'
    A, H1, H2 = 9.9, 9.2, 14.2
    m.box(cx - A - 1, cx + A + 1, -1, 1.2, cz - A - 1, cz + A + 1, M, False)
    for nx, nz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        F = Frame(cx + nx * A, 1.2, cz + nz * A, nx, nz)
        h = H1 - 1.2
        holes = [(arch(0, 0, 2.6, 2.7, 1.3, 7), .7, 'dark')]
        for k in (-1, 1):
            holes += [(arch(k * 3.6, 0, 1.6, 2.0, .9, 5), .4, 'ochre'), (arch(k * 7.0, 0, 1.6, 2.0, .9, 5), .4, 'ochre'), (arch(k * 3.6, 4.6, 1.3, 1.5, .8, 5), .4, 'dark'), (arch(k * 7.0, 4.6, 1.3, 1.5, .8, 5), .4, 'dark')]
        holes += [(arch(0, 4.6, 2.0, 1.5, .9, 7), .5, 'dark')]
        m.plate(F, rect(-A, 0, A, h), holes, P)
        for u in (-8.7, -5.3, -1.8, 1.8, 5.3, 8.7):
            m.slab(F, u - .14, u + .14, 0, h, 0, .14, P)
        m.slab(F, -A, A, 4.0, 4.25, 0, .3, P); m.slab(F, -A - .5, A + .5, h - .35, h, -.2, .75, P)
        # Overhanging window on brackets.
        J = F.move(v=4.35, w=.0)
        m.slab(J, -1.5, 1.5, 0, .2, 0, .9, P)
        for u in (-1.35, 0, 1.35):
            m.slab(J, u - .07, u + .07, .2, 2.3, .72, .86, P)
        m.slab(J, -1.7, 1.7, 2.3, 2.5, 0, 1.1, P)
        # Balustrade of the terrace.
        T = F.move(v=h)
        k = 30; s = 2 * A / k
        m.plate(T, rect(-A, 0, A, .95), [(arch(-A + s * (i + .5), .18, s * .55, .32, .2, 0, 4), .18, None) for i in range(k)], P, side=.18)
        m.fill(T.back(.18), [rect(-A, 0, A, .95)][:1] + [[(-u, v) for u, v in reversed(arch(-A + s * (i + .5), .18, s * .55, .32, .2, 0, 4))] for i in range(k)], P)
        # Upper storey with the curved Bengal roof line.
        U = Frame(cx + nx * 6.1, H1, cz + nz * 6.1, nx, nz)
        crown = [(-6.1, 0), (6.1, 0), (6.1, 3.4)] + [(6.1 - 12.2 * i / 12, 3.4 + 1.7 * math.sin(PI * i / 12)) for i in range(1, 12)] + [(-6.1, 3.4)]
        m.plate(U, crown, [(arch(u, .3, 1.6, 1.8, .9, 7), .5, 'dark' if abs(u) < 3 else 'ochre') for u in (-4.6, -2.3, 0, 2.3, 4.6)], 'ochre', side=1.2)
        for i in range(9):
            q = U(-5.2 + 1.3 * i, 0, -.5)
            t = 3.5 + 1.7 * math.sin(PI * (i + .75) / 10.5)
            m.dome(q[0], q[2], H1 + t, .42, .6, P, 10, finial=.6)
    m.box(cx - A, cx + A, H1 - .3, H1 + .02, cz - A, cz + A, P, False, 'roof')
    m.box(cx - 5.6, cx + 5.6, H1 + 3.2, H1 + 3.6, cz - 5.6, cz + 5.6, P, False, 'roof')
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.kiosk(cx + sx * (A - 1.2), cz + sz * (A - 1.2), H1, 1.05, P, P, 8, .1, 1.9, 1.4, 14)
            m.kiosk(cx + sx * 5.2, cz + sz * 5.2, H2 - 1.4, .85, P, P, 8, .09, 1.6, 1.4, 12)
    m.lathe(cx, cz, [(4.9, H2 - 1.6), (4.9, H2 - .2), (5.3, H2), (5.3, H2 + .35), (4.8, H2 + .5)], 32, P)
    m.dome(cx, cz, H2 + .4, 4.7, 5.9, 'gold', 72, 1.06, 5.2, flute=lambda a, t: .95 + .07 * abs(math.sin(a * 12)))
    m.solid([(cx - A - 1, cz - A - 1), (cx + A + 1, cz - A - 1), (cx + A + 1, cz + A + 1), (cx - A - 1, cz + A + 1)], -2, 1.2)
    m.solid([(cx - A, cz - A), (cx + A, cz - A), (cx + A, cz + A), (cx - A, cz + A)], -2, H1)
    for x, z in ((154.2, 362.8), (153.5, 353.0)):
        x, z = L(x, z)
        m.lathe(x, z, [(4.6, -1), (4.6, .9), (3.7, .9), (3.7, 5.6), (4.5, 5.7), (4.5, 6.0), (3.6, 6.2), (3.6, 6.9), (3.2, 7.0)], 8, P)
        for i in range(8):
            a = PI / 8 + PI / 8 + i * PI / 4
            r = 3.7 * math.cos(PI / 8)
            F = Frame(x + math.cos(a) * r, .9, z + math.sin(a) * r, math.cos(a), math.sin(a))
            q = arch(0, .1, 1.5, 2.2, 1.0, 7)
            m.fill(F, [q], 'dark', .02)
        m.dome(x, z, 6.9, 3.1, 3.6, P, 32, 1.06, 2.6, flute=lambda a, t: .97 + .04 * abs(math.sin(a * 8)))
        m.solid(ngon(x, z, 4.4), -2, 6)


def iqbal(m):
    """Tomb of Allama Iqbal: battered red sandstone walls under a deep flat eave; the door faces south."""
    cx, cz = L(172.4, 510.3)
    R = 'red'
    hx, hz, H = 3.75, 5.3, 4.0
    m.box(cx - 11, cx + 11, -1, .3, cz - 12, cz + 13, 'step', False); m.solid([(cx - 11, cz - 12), (cx + 11, cz - 12), (cx + 11, cz + 13), (cx - 11, cz + 13)], -1, .3)
    m.box(cx - 5.4, cx + 5.4, 0, .6, cz - 7, cz + 7, 'step', False); m.solid([(cx - 5.4, cz - 7), (cx + 5.4, cz - 7), (cx + 5.4, cz + 7), (cx - 5.4, cz + 7)], -1, .6)
    y = .6
    for nx, nz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        d, w = (hx, hz) if nx else (hz, hx)
        F = Frame(cx + nx * d, y, cz + nz * d, nx, nz)
        if nz == 1:
            door = rect(-.62, 0, .62, 2.1)
            m.plate(F, rect(-w, 0, w, H), [door_ := (rect(k * 2.35 - .27, 1.45, k * 2.35 + .27, 2.75), .35, 'lattice') for k in (-1, 1)] + [(arch(0, 0, 1.6, 2.3, .85, 0, 12), .45, R, [(door, .5, None)])], R)
            m.slab(F, -1.35, -.95, 0, 3.55, 0, .18, R); m.slab(F, .95, 1.35, 0, 3.55, 0, .18, R)
            m.slab(F, -1.35, 1.35, 3.3, 3.6, 0, .18, R)
            for k in (-1, 1):
                m.slab(F, k * .62 - (.05 if k > 0 else 0), k * .62 + (.05 if k < 0 else 0), 0, 2.1, -.5, .1, 'wood')
        else:
            us = (-3, 0, 3) if nx else (0,)
            m.plate(F, rect(-w, 0, w, H), [(rect(u - .3, 1.45, u + .3, 2.75), .35, 'lattice') for u in us], R)
        for v, o in ((0, .42), (.32, .34), (.64, .24)):
            spans = ((-w - o, -1.36), (1.36, w + o)) if nz == 1 else ((-w - o, w + o),)
            for a, b in spans:
                m.slab(F, a, b, v, v + .32, 0, o, R)
                if v > .6:
                    m.slab(F, a + .1, b - .1, .98, 1.12, 0, .16, 'dark' if False else R)
        G = F.back(.55)
        flip = [rect(-.62, 0, .62, 2.1)] if nz == 1 else []
        m.fill(G, [rect(-w + .5, 0, w - .5, H)] + flip, 'inlay')
    m.box(cx - hx - 1.35, cx + hx + 1.35, y + H - .1, y + H + .1, cz - hz - 1.35, cz + hz + 1.35, R, True)
    m.box(cx - hx + .1, cx + hx - .1, y + H + .1, y + H + .75, cz - hz + .1, cz + hz - .1, R, False)
    m.box(cx - hx - .1, cx + hx + .1, y + H + .75, y + H + .9, cz - hz - .1, cz + hz + .1, R, True)
    m.box(cx - hx + .5, cx + hx - .5, y - .05, y + .02, cz - hz + .5, cz + hz - .5, M, False)
    # The grave.
    m.box(cx - .95, cx + .95, y, y + .25, cz - 1.6, cz + 1.4, M, False); m.box(cx - .5, cx + .5, y + .25, y + .8, cz - 1.2, cz + 1.0, M, False); m.box(cx - .45, cx + .45, y + .8, y + 1.9, cz - 1.45, cz - 1.3, M, False)
    m.solid([(cx - .95, cz - 1.6), (cx + .95, cz - 1.6), (cx + .95, cz + 1.4), (cx - .95, cz + 1.4)], 0, y + .9)
    for a in ([(-hx, -hz), (hx, -hz), (hx, -hz + .55), (-hx, -hz + .55)], [(-hx, -hz), (-hx + .55, -hz), (-hx + .55, hz), (-hx, hz)], [(hx - .55, -hz), (hx, -hz), (hx, hz), (hx - .55, hz)], [(-hx, hz - .55), (-.62, hz - .55), (-.62, hz), (-hx, hz)], [(.62, hz - .55), (hx, hz - .55), (hx, hz), (.62, hz)]):
        m.solid([(cx + p[0], cz + p[1]) for p in a], 0, y + H)


def make(out):
    m = Model('hazuri')
    baradari(m); alamgiri(m); samadhi(m); iqbal(m)
    cloister(m, Frame(-22, 0, -78, 0, 1), -50, 50, gate=22)
    cloister(m, Frame(-1, 0, 70, 0, -1), -60, 60, gate=0, thick=8.6)
    m.finish(out, ao=14, distance=5, ground=0)
