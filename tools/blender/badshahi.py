# Badshahi Mosque, in its own axes: x points east (gate), z south, y = 0 is the courtyard floor.
# Outline from OpenStreetMap (courtyard 162 m, walls 5 m deep, hall 84.6 x 26 m, gatehouse 19 x 22 m); heights from published sizes and photographs.
from kit import *

LOW = -4.4       # Hazuri Bagh lies 22 steps below the courtyard
IN, OUT = 81.2, 86.2
R, M = 'red', 'marble'


def panel(cx, y0, w, h, d=.12, kind='arch', back=R):
    """A shallow carved panel: arched, or plain with cut corners."""
    if kind == 'arch':
        return (arch(cx, y0, w, h * .62, h * .38, 0, 8), d, back)
    c = min(w, h) * .16
    x0, x1, y1 = cx - w / 2, cx + w / 2, y0 + h
    return ([(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)], d, back)


def band(m, F, u0, u1, v, h, w=.1, mat=R):
    m.slab(F, u0, u1, v, v + h * .3, 0, w, mat)
    m.slab(F, u0, u1, v + h * .3, v + h, 0, w * 2, mat)


def court_wall(m, F, u0, u1):
    """The cells round the courtyard: a door bay between panelled piers, as in the photographs."""
    n = max(round((u1 - u0) / 5.42), 1)
    s = (u1 - u0) / n
    for i in range(n):
        c, a, b = u0 + s * (i + .5), u0 + s * i, u0 + s * (i + 1)
        door = (arch(c, .35, 1.75, 2.35, 1.0, 5), 1.1, 'dark')
        frame = (arch(c, .3, 2.5, 2.9, 1.25, 0, 10), .16, R, [door])
        holes = [frame, panel(c, 5.05, 1.0, .9, .1, 'cut'), panel(c - s * .37, .9, .85, 2.7), panel(c + s * .37, .9, .85, 2.7),
                 panel(c - s * .37, 4.0, .85, 1.95), panel(c + s * .37, 4.0, .85, 1.95)]
        if i % 2:
            holes[1] = (arch(c, 4.95, .8, .75, .4, 0, 8), .5, 'dark')
        m.plate(F, rect(a, 0, b, 6.5), holes, R)
    m.slab(F, u0, u1, 0, .28, 0, .14, R)
    band(m, F, u0, u1, 6.5, .3)
    k = round((u1 - u0) / 1.35); t = (u1 - u0) / k
    m.plate(F, rect(u0, 6.8, u1, 7.75), [panel(u0 + t * (i + .5), 6.95, t * .8, .62, .07, 'arch') for i in range(k)], R)
    m.slab(F, u0, u1, 7.75, 7.95, 0, .16, R)


def outer_wall(m, F, u0, u1):
    n = max(round((u1 - u0) / 6.4), 1); s = (u1 - u0) / n
    y = LOW
    for i in range(n):
        c, a, b = u0 + s * (i + .5), u0 + s * i, u0 + s * (i + 1)
        holes = [(arch(c, y + 1.0, 2.1, 2.3, 1.1, 0, 9), .22, 'buff', [(rect(c - .5, y + 1.8, c + .5, y + 3.2), .25, 'dark')])]
        for k in (-1, 1):
            holes += [panel(c + k * s * .33, y + 1.0, 1.35, 3.2, .12, 'arch', 'buff'), panel(c + k * s * .33, y + 5.0, 1.35, 1.0, .1, 'cut', 'buff'), panel(c + k * s * .33, y + 6.8, 1.35, 2.5, .12, 'arch', 'buff')]
        holes += [panel(c, y + 5.0, 2.1, 1.0, .1, 'cut', 'buff'), panel(c, y + 6.8, 2.1, 2.5, .12, 'arch', 'buff')]
        m.plate(F, rect(a, y - 1.5, b, 5.6), holes, 'buff')
    for v in (y + 4.5, y + 6.3):
        m.slab(F, u0, u1, v, v + .18, 0, .1, 'buff')
    band(m, F, u0, u1, 5.6, .35, .1, 'buff')
    m.plate(F, rect(u0, 5.95, u1, 6.9), [], 'buff')
    m.merlons(F.move(v=6.9), u0, u1, 0, 1.25, 'buff', .4)


def minaret(m, x, z):
    """Corner minaret: octagonal, three storeys with galleries, white cupola; 60 m from the ground."""
    p = PI / 8
    m.lathe(x, z, [(5.1, LOW - 1.5), (5.1, 6.6), (5.35, 6.8), (5.35, 7.1), (4.2, 7.3)], 8, R, p)
    y, r = 7.3, 3.95
    for h, r1 in ((13.6, 3.6), (12.6, 3.25), (12.4, 2.9)):
        m.lathe(x, z, [(r + .25, y), (r + .25, y + .5), (r, y + .8), (r1 + .02, y + h - 1.9)], 8, R, p)
        # Sunk panels and a slit window on each side.
        for i in range(8):
            a = p + PI / 8 + i * PI / 4
            F = Frame(x + math.cos(a) * r1 * math.cos(p), y, z + math.sin(a) * r1 * math.cos(p), math.cos(a), math.sin(a))
            if i % 2 == 0:
                m.slab(F, -.32, .32, h * .45, h * .45 + 1.25, -.2, .17, 'dark')
        t = y + h - 1.9
        m.lathe(x, z, [(r1 + .02, t), (r1 + .25, t + .15), (r1 + .3, t + .5), (r1 + .75, t + 1.1), (r1 + 1.0, t + 1.25), (r1 + 1.0, t + 1.5), (r1 + .92, t + 1.5), (r1 + .92, t + 2.15), (r1 + .7, t + 2.15), (r1 + .7, t + 1.5), (r1 - .3, t + 1.5)], 8, R, p)
        y, r = y + h - .4, r1 - .05
    top = m.kiosk(x, z, y, 2.35, R, M, 8, .27, 4.2, 1.5, 24)
    print('minaret tip', top + 1.5, 'above the ground', top + 1.5 - LOW)
    m.solid(ngon(x, z, 5.1), LOW - 2, 50)


def turret(m, x, z, r, y0, neck, top):
    """The octagonal turrets at the corners of the gatehouse and the prayer hall."""
    p = PI / 8
    m.lathe(x, z, [(r * 1.25, y0), (r * 1.25, y0 + .5), (r * 1.4, y0 + 1.0), (r * 1.1, y0 + 1.7), (r, y0 + 2.0), (r, neck), (r * 1.18, neck + .15), (r * 1.18, neck + .4), (r * .9, neck + .5), (r * .9, neck + (top - neck) * .3), (r * 1.25, neck + (top - neck) * .36), (r * .85, neck + (top - neck) * .42), (r * .8, top - 1.2), (r * 1.3, top - .3), (r * 1.35, top), (r * 1.35, top + .5), (r * 1.2, top + .5), (r * 1.2, top)], 8, R, p)
    m.lathe(x, z, [(0, top), (r * 1.3, top)], 8, R, p)
    m.kiosk(x, z, top, r * .95, R, M, 8, r * .13, r * 1.9, 1.7, 14)


def pinnacle(m, x, z, r, y0, y1):
    m.lathe(x, z, [(r, y0), (r, y1 - 1.5), (r * 1.5, y1 - 1.35), (r * .9, y1 - 1.2), (r * 1.7, y1 - .8), (r * 1.9, y1 - .45), (r * 1.2, y1 - .1), (r * 1.4, y1), (r * .4, y1 + .25), (r * .25, y1 + .9), (0, y1 + 1.3)], 8, M if y0 > 1e3 else R)


def iwan_half_vault(m, F, w, y0, spring, rise, depth, mat, back):
    """The deep porch behind a great arch, narrowing to a doorway wall."""
    a = arch(0, y0, w, spring, rise, 0, 16)
    k = .62
    inner = [(u * k, y0 + (v - y0) * .82) for u, v in a]
    for i in range(1, len(a)):
        p, q, p2, q2 = a[i], a[(i + 1) % len(a)], inner[i], inner[(i + 1) % len(a)]
        steps = 4
        for s in range(steps):
            t0, t1 = s / steps, (s + 1) / steps
            f = lambda A, B, t: F(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * (1 - math.cos(t * PI / 2)), -depth * math.sin(t * PI / 2))
            m.face([f(p, p2, t0), f(q, q2, t0), f(q, q2, t1), f(p, p2, t1)], mat)
    return inner


def gatehouse(m):
    x0, x1, z0, z1 = 79.8, 99.2, -11.6, 10.8
    zc, hw = (z0 + z1) / 2, (z1 - z0) / 2
    H = 15.2
    for side in (1, -1):
        F = Frame(x1 if side > 0 else x0, 0, zc, side, 0)
        base = LOW - 1.5 if side > 0 else 0
        # Side bays: three storeys of cusped niches.
        for k in (-1, 1):
            c = k * 7.4
            holes = [(arch(c, .5, 2.2, 2.3, 1.2, 7), 1.6, 'tile'), (arch(c, 5.3, 2.2, 2.3, 1.2, 7), 1.6, 'tile'), panel(c, 9.9, 2.4, 1.5, .12, 'cut'), panel(c, 12.0, 2.4, 2.2, .12, 'cut')]
            u = sorted((k * 5.6, k * (hw - 1)))
            m.plate(F, rect(u[0], base, u[1], H), holes, R)
            m.slab(F, u[0], u[1], 4.55, 4.75, 0, .12, R); m.slab(F, u[0], u[1], 9.35, 9.55, 0, .12, R)
            m.slab(F, c - 1.1, c + 1.1, 5.3, 6.1, -.3, -.18, R)
            band(m, F, u[0], u[1], H, .35); m.merlons(F.move(v=H + .35), u[0], u[1], 0, .95, R)
        # Central screen with the great arch.
        P = F.move(w=.9)
        w, sp, ri = 6.6, 6.3, 3.9
        big = arch(0, 0, w, sp, ri, 11, depth=.05)
        holes = [(big, .5, None)]
        for k in (-1, 1):
            holes += [panel(k * 4.55, .6 + 2.6 * i, 1.1, 2.2, .1, 'arch' if i % 2 else 'cut') for i in range(5)]
            holes += [([(k * 2.2 + math.cos(2 * PI * j / 12) * .42, 9.75 + math.sin(2 * PI * j / 12) * .42) for j in range(12)], -.06, M)]
        holes += [panel(u, 13.9, 1.55, .9, .1, 'cut') for u in (-4.2, -2.1, 0, 2.1, 4.2)] + [panel(0, 11.3, 5.2, 2.0, .12, 'cut', R, )] + [panel(k * 4.2, 11.3, 1.9, 2.0, .1, 'cut') for k in (-1, 1)]
        m.plate(P, rect(-5.4, base, 5.4, 17.2), holes, R, side=3)
        if side > 0:
            m.slab(P, -2.1, 2.1, 11.7, 12.9, -.12, .02, M)
        inner = iwan_half_vault(m, P.move(w=-.5), w, 0, sp, ri, 3.6, 'tile', 'tile')
        way = arch(0, 0, 3.6, 3.9, 1.8, 0, 12)
        m.plate(P.move(w=-4.1), inner, [(way, 9, None, [], 'tile'), panel(0, 6.3, 1.5, 1.35, .3, 'arch', 'dark')], 'tile')
        band(m, P, -5.4, 5.4, 15.4, .35); band(m, P, -5.4, 5.4, 17.2, .35); m.merlons(P.move(v=17.55), -5.4, 5.4, 0, 1.0, R)
        for k in (-1, 1):
            q = P(k * 5.4, 0, -.1); pinnacle(m, q[0], q[2], .32, base, 20.2)
        # The arcade of little domes along the top of the screen.
        for i in range(7):
            q = P(-4.2 + i * 1.4, 0, -1.1)
            m.dome(q[0], q[2], 18.6, .5, .6, M, 10, finial=.7)
        q0, q1 = P(-5, 17.2, -1.7), P(5, 18.6, -.6)
        m.box(min(q0[0], q1[0]), max(q0[0], q1[0]), 17.2, 18.6, min(q0[2], q1[2]), max(q0[2], q1[2]), R)
    for side in (1, -1):
        F = Frame((x0 + x1) / 2, 0, z1 if side > 0 else z0, 0, side)
        hx = (x1 - x0) / 2
        for k in (-1, 1):
            u = sorted((k * 4.4, k * (hx - 1)))
            c = sum(u) / 2
            m.plate(F, rect(u[0], LOW - 1.5, u[1], H), [panel(c, y, 2.6, h, .12, t) for y, h, t in ((-3.2, 3, 'arch'), (.6, 3.6, 'arch'), (5, 3.4, 'cut'), (9.6, 1.3, 'cut'), (11.6, 2.8, 'arch'))], R)
            band(m, F, u[0], u[1], H, .35); m.merlons(F.move(v=H + .35), u[0], u[1], 0, .95, R)
        P = F.move(w=.6)
        holes = [(arch(0, 9.2, 3.4, 2.4, 1.6, 9), 1.8, 'dark')] + [panel(k * 1.0, y, 1.6, h, .1, 'arch') for k in (-1, 1) for y, h in ((-3.2, 3), (.6, 3.4), (4.8, 3.2))]
        holes += [panel(k * 3.1, y, 1.3, h, .1, t) for k in (-1, 1) for y, h, t in ((-3.2, 3, 'arch'), (.6, 3.4, 'arch'), (4.8, 3.2, 'arch'), (9.2, 2, 'cut'), (11.8, 2, 'cut'), (14.3, 1.3, 'cut'))]
        m.plate(P, rect(-4.2, LOW - 1.5, 4.2, 16.6), holes, R, side=2)
        m.slab(P, -1.7, 1.7, 9.2, 10, -.35, -.2, R)
        band(m, P, -4.2, 4.2, 16.6, .35); m.merlons(P.move(v=16.95), -4.2, 4.2, 0, 1.0, R)
        for k in (-1, 1):
            q = P(k * 4.2, 0, -.1); pinnacle(m, q[0], q[2], .3, LOW - 1.5, 19.4)
    m.box(x0 + .1, x1 - .1, H - .3, H + .05, z0 + .1, z1 - .1, 'floor', True)
    for x in (x0 + .5, x1 - .5):
        for z in (z0 + .5, z1 - .5):
            turret(m, x, z, 1.35, LOW - 1.5 if x > 90 else 0, H + .2, 23.4)
    m.box(x0 - 1, x1 + 1, -.4, .03, zc - 3.3, zc + 3.3, 'floor', False)
    m.solid([(x0 - .9, z0), (x1 + .9, z0), (x1 + .9, zc - 1.8), (x0 - .9, zc - 1.8)], LOW - 2, H)
    m.solid([(x0 - .9, zc + 1.8), (x1 + .9, zc + 1.8), (x1 + .9, z1), (x0 - .9, z1)], LOW - 2, H)
    m.solid([(x0, zc - 2), (x1, zc - 2), (x1, zc + 2), (x0, zc + 2)], 5.6, H)
    m.solid([(x0 - 1, z0), (x1, z0), (x1, z1), (x0 - 1, z1)], LOW - 2, 0.02)
    # 22 steps on three sides, up from Hazuri Bagh.
    n, run = 22, .36
    a = x1 + .9
    for i in range(n):
        y = -(i + 1) * -LOW / n
        e = 3.2 + i * run
        w = 11.4 + max(i - 10, 0) * run * .6
        m.box(a - 1, a + e, y - .25 if i < n - 1 else LOW - 1, y if i else 0.02, zc - w, zc + w, 'step', False)
    top = a + 3.2
    m.solid([(x1 - 2, zc - 11.4), (top, zc - 11.4), (top, zc + 11.4), (x1 - 2, zc + 11.4)], LOW - 2, 0.02)
    m.ramp(top - .05, zc, 1, 0, (n - 1) * run + .35, 24, 0.02, LOW)


def hall(m):
    """Prayer hall: eleven arches, three marble domes, and rooms you can walk into."""
    fx, bx, zc, hw = -59.6, -85.6, 1.0, 42.3
    fl, H, T = .5, 12.4, 2.2
    F = Frame(fx, 0, zc, 1, 0)
    PW = 9.3
    bay = (hw - PW - 1.6) / 5
    cs = [k * (PW + bay * (i + .5)) for k in (-1, 1) for i in range(5)]
    for k in (-1, 1):
        for i in range(5):
            c = k * (PW + bay * (i + .5)); u0, u1 = c - bay / 2, c + bay / 2
            a = arch(c, fl, 4.5, 4.9, 2.7, 9, depth=.07)
            frame = panel(c, fl, 1, 1)
            holes = [(a, T, None)] + [panel(c + s * bay * .41, fl + .7 + 2.35 * j, .62, 2.0, .1, 'arch' if j % 2 else 'cut') for s in (-1, 1) for j in range(4)]
            holes += [([(c + s * 2.05 + math.cos(2 * PI * j / 10) * .3, 7.5 + math.sin(2 * PI * j / 10) * .3) for j in range(10)], -.05, M) for s in (-1, 1)]
            holes += [panel(c + (j - 1) * bay * .3, 9.0, bay * .27, 1.0, .1, 'cut') for j in range(3)]
            m.plate(F, rect(u0, 0, u1, H), holes, R)
            back = F.back(T)
            m.fill(back, [rect(-u1, 0, -u0, H), [(-u, v) for u, v in reversed(a)]], 'plaster')
            m.slab(F, u0, u1, 10.4, 10.55, 0, .1, M)
        u = sorted((k * PW, k * (hw - 1.6)))
        band(m, F, u[0], u[1], H, .45); m.merlons(F.move(v=H + .45), u[0], u[1], 0, 1.25, R)
        for i in range(6):
            v = k * (PW + bay * i)
            m.slab(F, v - .09, v + .09, fl, H, 0, .1, M)
        e = sorted((k * (hw - 1.6), k * hw))
        m.plate(F, rect(e[0], 0, e[1], H), [], R)
    # Central screen, taller and standing forward.
    P = F.move(w=1.8)
    big = arch(0, fl, 10.6, 8.6, 5.6, 15, depth=.045)
    holes = [(big, .7, None)]
    for k in (-1, 1):
        holes += [panel(k * 7.4, fl + .7 + 3.0 * i, 2.1, 2.6, .12, 'arch' if i % 2 == 0 else 'cut') for i in range(5)]
        holes += [([(k * 4.1 + math.cos(2 * PI * j / 14) * .62, 13.6 + math.sin(2 * PI * j / 14) * .62) for j in range(14)], -.07, M)]
    holes += [panel(-7.6 + i * 2.17, 16.2, 1.8, 1.4, .1, 'cut') for i in range(8)]
    m.plate(P, rect(-PW, 0, PW, 18.6), holes, R, side=4.4)
    for l in (rect(-PW + .25, 15.7, PW - .25, 15.85), rect(-PW + .25, 17.9, PW - .25, 18.05), rect(-6.1, fl, -5.95, 15.7), rect(5.95, fl, 6.1, 15.7)):
        m.slab(P, l[0][0], l[2][0], l[0][1], l[2][1], 0, .05, M)
    inner = iwan_half_vault(m, P.move(w=-.7), 10.6, fl, 8.6, 5.6, 3.3, 'plaster', 'plaster')
    way = arch(0, fl, 5.6, 5.2, 2.8, 9, depth=.06)
    m.plate(P.move(w=-4.0), inner, [(way, .8, None)], 'paint')
    m.fill(P.move(w=-4.8).back(0), [rect(-PW, 0, PW, 13), [(-u, v) for u, v in reversed(way)]], 'plaster')
    band(m, P, -PW, PW, 18.6, .5); m.merlons(P.move(v=19.1), -PW, PW, 0, 1.35, R)
    for k in (-1, 1):
        q = P(k * PW, 0, -.1); pinnacle(m, q[0], q[2], .5, 0, 23.5)
    # Other three sides.
    for G, half in ((Frame((fx + bx) / 2, 0, zc + hw, 0, 1), (fx - bx) / 2), (Frame((fx + bx) / 2, 0, zc - hw, 0, -1), (fx - bx) / 2), (Frame(bx - .6, 0, zc, -1, 0), hw)):
        n = round(half * 2 / 6.6); s = half * 2 / n
        for i in range(n):
            c = -half + s * (i + .5)
            m.plate(G, rect(c - s / 2, LOW - 1.5, c + s / 2, H), [(arch(c, .8, 3, 4, 1.8, 0, 10), .3, R, [(arch(c, 1.4, 1.5, 2.2, 1, 0, 8), .3, 'dark')]), panel(c, 8.4, 4.6, 2.4, .12, 'cut')], R)
        band(m, G, -half, half, H, .45); m.merlons(G.move(v=H + .45), -half, half, 0, 1.25, R)
    for x in (fx - .4, bx + .2):
        for k in (-1, 1):
            turret(m, x, zc + k * (hw - .4), 1.9, 0 if x > -70 else LOW - 1.5, H + .4, 21.5)
    # Roof, drums and the three domes (published: 19.8 m and 15.7 m across, 14.9 m and 9.8 m high).
    D = [(0, 9.9, 7.0, 14.9, 7.3), (-25.4, 7.85, 5.5, 9.8, 5.8), (25.4, 7.85, 5.5, 9.8, 5.8)]
    dx = -76.4
    roof = [(fx - .1, zc - hw), (fx - .1, zc + hw), (bx, zc + hw), (bx, zc - hw)]
    flat = Frame(0, 0, 0, 0, 1)
    holes = [ngon(dx, zc + z, r - .7, 32, 0) for z, r, *_ in D]
    pts = [roof[::-1]] + holes
    for y, up, mat in ((H + .1, True, 'roof'), (H - .35, False, 'paint')):
        allp = [p for l in pts for p in l]
        for t in tessellate_polygon([[Vector((*p, 0)) for p in l] for l in pts]):
            a, b, c = (allp[i] for i in t)
            s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            q = [(p[0], y, p[1]) for p in ((a, b, c) if (s < 0) == up else (a, c, b))]
            m.face(q, mat)
    for z, r, neck, h, fin in D:
        z += zc
        m.lathe(dx, z, [(r + .5, H), (r + .5, H + .8), (r, H + 1), (r, H + neck - 1.1), (r + .35, H + neck - .8), (r + .35, H + neck - .3), (r * .97, H + neck)], 48, M)
        for i in range(24):
            a = 2 * PI * (i + .5) / 24
            G = Frame(dx + math.cos(a) * r, 0, z + math.sin(a) * r, math.cos(a), math.sin(a))
            m.slab(G, -r * .1, r * .1, H + 1.5, H + neck - 1.7, -.1, .09, 'inlay')
        m.dome(dx, z, H + neck, r, h, M, 48, 1.075, fin)
        # Inside: painted drum and vault.
        ri = r - .7
        prof = [(ri, H - .4)] + [(ri * math.cos(t * PI / 2 / 9), H + 1.5 + (h * .62) * math.sin(t * PI / 2 / 9)) for t in range(10)]
        prof[-1] = (0, prof[-1][1])
        for j in range(len(prof) - 1):
            for i in range(32):
                f = lambda J, I: (dx + math.cos(2 * PI * I / 32) * prof[J][0], prof[J][1], z + math.sin(2 * PI * I / 32) * prof[J][0])
                q = [f(j, i), f(j, i + 1), f(j + 1, i + 1), f(j + 1, i)]
                m.face(q[:3] if prof[j + 1][0] < 1e-4 else q, 'paint')
    # Rooms: a front aisle, a second arcade, and seven chambers divided by arches.
    m.box(bx, fx + .9, -.4, fl, zc - hw + .5, zc + hw - .5, 'carpet', False)
    m.box(fx + .9, fx + 5.6, -.4, .25, zc - 12, zc + 12, 'floor', False)
    m.box(fx + .9, fx + 3.4, -.4, fl, zc - 11, zc + 11, 'floor', False)
    ax, A = fx - 6.6, 1.5
    G = Frame(ax, 0, zc, 1, 0)
    arches = [arch(c, fl, 4.3, 4.6, 2.5, 7, depth=.07) for c in sorted(cs)] + [arch(0, fl, 9.4, 6.0, 4.0, 9, depth=.05)]
    m.screen(G, rect(-hw + .4, 0, hw - .4, H - .3), arches, A, 'plaster')
    walls = [(-14.6, 1.2), (14.6, 1.2), (-36.2, 1), (36.2, 1)]
    for z, t in walls:
        W = Frame((ax - A + bx) / 2, 0, zc + z + t / 2, 0, 1)
        hx = (ax - A - bx) / 2
        m.screen(W, rect(-hx, 0, hx, H - .3), [arch(0, fl, 7.2, 5.4, 3.6, 7, depth=.05)], t, 'plaster')
        for k in (-1, 1):
            x = (ax - A + bx) / 2 + k * (hx + 3.6) / 2; w = (hx - 3.6) / 2
            m.solid([(x - w, zc + z - t / 2), (x + w, zc + z - t / 2), (x + w, zc + z + t / 2), (x - w, zc + z + t / 2)], -1, H)
    Q = Frame(bx + .3, 0, zc, 1, 0)
    niches = [(arch(0, fl, 4.6, 5, 2.8, 9, depth=.06), 1.1, 'inlay')] + [(arch(c, fl + .4, 2.6, 3.4, 1.6, 7, depth=.07), .5, 'inlay') for c in sorted(cs)]
    niches += [panel(c, 7.6, 3.6, 2.6, .1, 'cut', 'paint') for c in sorted(cs)]
    m.plate(Q, rect(-hw + .4, 0, hw - .4, H - .3), niches, 'plaster')
    for k in (-1, 1):
        E = Frame((fx + bx) / 2, 0, zc + k * (hw - .5), 0, -k)
        m.plate(E, rect(-13, 0, 13, H - .3), [(arch(u, fl + .3, 2.6, 3.6, 1.6, 7, depth=.07), .4, 'inlay') for u in (-8, 0, 8)], 'plaster')
    # Marble pulpit of three steps beside the niche.
    for i in range(3):
        m.box(bx + .4, bx + 2.6 - i * .6, fl, fl + .3 * (i + 1), zc + 3.0, zc + 4.2, M, False)
    # What stops you: outer walls, piers of both arcades.
    m.solid([(bx - .6, zc - hw), (bx + .3, zc - hw), (bx + .3, zc + hw), (bx - .6, zc + hw)], LOW - 2, H)
    for k in (-1, 1):
        a, b = sorted((zc + k * hw, zc + k * (hw - .5)))
        m.solid([(bx, a), (fx, a), (fx, b), (bx, b)], LOW - 2, H)
    def piers(x0, x1, gaps):
        z = -hw
        for a, b in sorted(gaps):
            m.solid([(x0, zc + z), (x1, zc + z), (x1, zc + a), (x0, zc + a)], -1, H); z = b
        m.solid([(x0, zc + z), (x1, zc + z), (x1, zc + hw), (x0, zc + hw)], -1, H)
    piers(fx - T, fx, [(c - 2.1, c + 2.1) for c in cs] + [(-2.7, 2.7)])
    piers(ax - A, ax, [(c - 2.0, c + 2.0) for c in cs] + [(-4.5, 4.5)])
    for k in (-1, 1):
        a, b = sorted((zc + k * 5.2, zc + k * PW))
        m.solid([(fx, a), (fx + 1.8, a), (fx + 1.8, b), (fx, b)], -1, 18)
    m.solid([(bx, zc - hw), (fx + .9, zc - hw), (fx + .9, zc + hw), (bx, zc + hw)], -2, fl)
    m.solid([(fx, zc - 11), (fx + 3.4, zc - 11), (fx + 3.4, zc + 11), (fx, zc + 11)], -2, fl)


def court(m):
    c = IN
    # Paving in large squares so the light and the baked shade stay smooth.
    n = 12; s = 2 * c / n
    for i in range(n):
        for j in range(n):
            x0, z0 = -c + i * s, -c + j * s
            m.face([(x0, 0, z0), (x0, 0, z0 + s), (x0 + s, 0, z0 + s), (x0 + s, 0, z0)], 'floor')
    for a, b, y in ((9.2, 8.2, .42), ):
        P = 12.0
        for (x0, x1, z0, z1) in ((P - a, P + a, -a, -b), (P - a, P + a, b, a), (P - a, P - b, -b, b), (P + b, P + a, -b, b)):
            m.box(x0, x1, 0, y, z0, z1, M, False)
            m.solid([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], -1, y)
        m.face([(P - b, .22, -b), (P - b, .22, b), (P + b, .22, b), (P + b, .22, -b)], 'water')
    # Walks of paler stone to the pool, the hall and the gate.
    for x0, x1, z0, z1 in ((21.2, c - 2, -2.6, 2.6), (-54, 2.8, -2.6, 2.6)):
        m.box(x0, x1, -.2, .03, z0, z1, 'step', False)
    o = OUT
    m.solid([(-o, -o), (o, -o), (o, o), (-o, o)], LOW - 3, 0)
    g0, g1 = -11.6, 10.8
    sides = [(Frame(0, 0, -c, 0, 1), Frame(0, 0, -o, 0, -1), [(-c, c)]), (Frame(0, 0, c, 0, -1), Frame(0, 0, o, 0, 1), [(-c, c)]),
             (Frame(c, 0, 0, -1, 0), Frame(o, 0, 0, 1, 0), [(-c, g0), (g1, c)]), (Frame(-c, 0, 0, 1, 0), Frame(-o, 0, 0, -1, 0), [(-c, 1 - 42.3), (1 + 42.3, c)])]
    for inn, out, spans in sides:
        for a, b in spans:
            # u runs one way on the inside face and the other way outside.
            f = lambda F, p, q: tuple(sorted((p * (F.u[0] + F.u[1]), q * (F.u[0] + F.u[1]))))
            court_wall(m, inn, *f(inn, a, b))
            ends = f(out, a - (o - c if a == -c else 0), b + (o - c if b == c else 0))
            outer_wall(m, out, *ends)
            p, q = inn(0, 0), out(0, 0)
            box = (min(p[0], q[0]), max(p[0], q[0]), a - (5 if a == -c else 0), b + (5 if b == c else 0)) if inn.n[0] else (a - 5, b + 5, min(p[2], q[2]), max(p[2], q[2]))
            x0, x1, z0, z1 = box
            m.face([(x0, 7.0, z0), (x0, 7.0, z1), (x1, 7.0, z1), (x1, 7.0, z0)], 'roof')
            # Back of the court parapet.
            m.fill(inn.back(.35), [rect(*(lambda t: (-t[1], 7.0, -t[0], 7.95))(f(inn, a, b)))], R)
            m.slab(inn, *f(inn, a, b), 7.9, 7.96, -.35, 0, R)
            m.solid([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], LOW - 3, 7)
    for x in (-86.5, 86.5):
        for z in (-86.5, 86.5):
            minaret(m, x, z)


def make(out):
    m = Model('badshahi')
    court(m); gatehouse(m); hall(m)
    m.finish(out, ao=16, distance=7, ground=LOW)
