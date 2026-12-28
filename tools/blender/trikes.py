# Three-wheelers: the auto rickshaw, and the two trailers built on to a CD70 (the Qingqi for passengers, the loader for goods).
from body import *
from cars import oval, slats


def rick():
    c = Car('rick', dict(
        len=2.66, half=.65, h=1.70, r=.205, axles=(1.12, -.92), spots=[(0, 1.12), (.57, -.92), (-.57, -.92)], waist=.7, barrel=.06, crown=.10, edge=.13, flare=0,
        side=[(-1.18, .34, 1), (.48, .30, 1), (.78, .40), (.96, .62), (.985, .86), (.93, 1.05), (.80, 1.36), (.70, 1.56), (.50, 1.645), (.0, 1.69), (-.6, 1.70), (-1.1, 1.66), (-1.27, 1.52), (-1.32, 1.1), (-1.33, .66), (-1.29, .42)],
        plan=[(.985, 0), (.965, .22), (.88, .41), (.66, .53), (.25, .60), (-.3, .64), (-1.0, .65), (-1.22, .60), (-1.31, .42), (-1.33, 0)]), faces=1500)
    b = c.bm
    c.cut('x', [(.40, .98), (.40, 1.8), (-1.5, 1.8), (-1.5, .98)], 'canvas', r=0)
    c.cut('r', [(0, .98), (.8, .98), (.8, 1.8), (0, 1.8)], 'canvas', r=0)
    c.cut('t', [(0, .42), (0, -1.4), (.8, -1.4), (.8, .42)], 'canvas', r=0)
    # Doorways: driver's and passengers', open on both sides.
    for z0, z1, y0, y1 in ((.60, .06, .40, 1.44), (-.06, -.86, .52, 1.44)):
        for f in c.region('x', fillet([(z0, y0), (z0 - (.05 if z0 > .1 else 0), y1), (z1, y1), (z1, y0)], .07)):
            b.faces.remove(f)
    c.cut('f', [(0, 1.055), (.36, 1.05), (.42, 1.10), (.375, 1.44), (.30, 1.50), (0, 1.515)], 'glass', 'rubber', .016)
    c.cut('r', [(0, 1.18), (.34, 1.18), (.34, 1.42), (0, 1.42)], 'glass', 'rubber', .016)
    for x, y in ((.30, .80),):
        c.cut('f', oval(x, y, .085, .085), 'chrome', 'gap', .006, .004, r=0); c.cut('f', oval(x, y, .06, .06), 'bulb', r=0)
    c.wrap('fx', [('f', .42, .74), ('x', .80, .74), ('x', .80, .83), ('f', .42, .84)], 'amber', r=.01)
    c.cut('f', [(0, .60), (.13, .62), (.16, .90), (0, .92)], 'black', 'chrome', .01, .008); slats(c, 0, (.66, .72, .78, .84), .11, 'trim')
    c.cut('r', [(.44, .60), (.55, .60), (.55, .80), (.44, .80)], 'red', 'chrome', .008, .004, r=.01); c.cut('r', [(.44, .60), (.55, .60), (.55, .66), (.44, .66)], 'amber', r=0)
    c.line('r', [(.38, .92), (.38, .46), (0, .46)], w=.004)
    # Painted trim: the bands of colour and steel every Lahore rickshaw wears.
    for y, m in ((.955, 'chrome'), (.90, 'red'), (.875, 'yellow')):
        c.bar('x', [(-.90 - .38 * k / 5, y) for k in range(6)], .022, .006, m)
        c.bar('r', [(-.5 + k / 8, y) for k in range(9)], .022, .006, m)
    c.bar('x', [(.66 - k * .02, .52 + k * .07) for k in range(7)], .02, .008, 'chrome')
    m = c.m
    m.box(-.60, .60, .34, .40, -1.22, .62, 'trim'); m.box(-.62, .62, .34, .74, -1.22, -.86, 'trim')
    # Seats, partition and the driver's handlebar.
    c.blob((0, .74, -.72), (.56, .07, .22), 'seat3', 4, 14, 6); c.blob((0, 1.04, -.96), (.56, .26, .06), 'seat3', 4, 14, 6, -.12)
    c.blob((0, .72, .12), (.24, .06, .18), 'seat3', 4, 12, 6); m.box(-.26, .26, .40, .68, -.04, .26, 'paint'); m.box(-.56, .56, .40, .92, -.10, -.075, 'paint')
    for x in (-.58, .58):
        for z in (-.03, -.88):
            m.box(x - .014, x + .014, .40, 1.62, z - .014, z + .014, 'chrome')
    m.box(-.56, .56, 1.00, 1.03, -.10, -.075, 'chrome')
    m.box(-.40, .40, .92, 1.02, .66, .84, 'trim')
    m.lathe(0, .60, [(.03, .42), (.03, .96), (.05, 1.0), (.05, 1.06), (0, 1.07)], 10, 'black')
    m.box(-.30, .30, 1.0, 1.03, .565, .595, 'chrome'); c.pair(lambda s: m.box(min(s * .20, s * .33), max(s * .20, s * .33), .99, 1.04, .555, .605, 'black'))
    for s in (1, -1):
        # Rear mudguards.
        P = [(-.92 + math.cos(a) * .27, .205 + math.sin(a) * .27) for a in (PI * (-.02 + 1.04 * i / 12) for i in range(13))]
        x0, x1 = sorted((s * .52, s * .69))
        for (za, ya), (zb, yb) in zip(P, P[1:]):
            m.face([(x1, ya, za), (x0, ya, za), (x0, yb, zb), (x1, yb, zb)], 'paint'); m.face([(x0, ya - .01, za), (x1, ya - .01, za), (x1, yb - .01, zb), (x0, yb - .01, zb)], 'black')
        m.box(min(s * .69, s * .695), max(s * .69, s * .695), .30, .47, -1.12, -.72, 'paint')
        c.blob((s * .66, 1.16, .74), (.075, .055, .02), 'black', 3, 10, 5); m.box(min(s * .44, s * .62), max(s * .44, s * .62), 1.14, 1.155, .735, .75, 'chrome')
    m.box(-.5, .5, .30, .345, -1.42, -1.38, 'chrome'); c.pair(lambda s: m.box(s * .40 - .02, s * .40 + .02, .31, .335, -1.40, -1.25, 'chrome'))
    m.box(-.18, .18, .42, .43, .60, .64, 'black')
    return c.build()


def fork():
    """Front mudguard and fork of the rickshaw, turning with the wheel."""
    m = Model('rick_fork')
    P = [(math.cos(a) * .255, math.sin(a) * .255) for a in (PI * (.02 + .98 * i / 14) for i in range(15))]
    for (za, ya), (zb, yb) in zip(P, P[1:]):
        for k in range(4):
            xa, xb = -.10 + .05 * k, -.05 + .05 * k
            d = lambda x: 1 - .10 * (abs(x) / .10)**2.5
            q = [(xb, ya * d(xb), za * d(xb)), (xa, ya * d(xa), za * d(xa)), (xa, yb * d(xa), zb * d(xa)), (xb, yb * d(xb), zb * d(xb))]
            m.face(q, 'paint'); m.face([(x, y * .97, z * .97) for x, y, z in q[::-1]], 'black')
    for s in (1, -1):
        m.box(s * .085 - .012, s * .085 + .012, -.02, .24, -.03, .03, 'steel')
    m.box(-.04, .04, .22, .40, -.16, -.06, 'black')
    ob = m.build(ao=16, distance=.2, smooth=50); paint(m, ob.data)
    return ob


def tubes(m, pts, r, mat):
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
        n = 7
        ring = lambda p, i: tuple(p + (u * math.cos(2 * PI * i / n) + v * math.sin(2 * PI * i / n)) * r)
        for i in range(n):
            m.face([ring(a, i), ring(a, i + 1), ring(b, i + 1), ring(b, i)], mat)


class Parts:
    blob, pair = Car.blob, Car.pair
    def __init__(self, m):
        self.m = m


def chassis(m, axle):
    for x in (-.30, .30):
        tubes(m, [(x, .40, .20), (x, .40, -1.45)], .024, 'black')
    tubes(m, [(-.30, .40, .20), (0, .42, .42), (.30, .40, .20)], .024, 'black')
    tubes(m, [(-.50, .26, axle), (.50, .26, axle)], .03, 'steel')
    for x in (-.34, .34):
        for k in range(3):
            m.box(x - .022, x + .022, .30 + k * .012, .309 + k * .012, axle - .30 + k * .06, axle + .30 - k * .06, 'black')
    for s in (1, -1):
        P = [(axle + math.cos(a) * .325, .27 + math.sin(a) * .325) for a in (PI * (.02 + .96 * i / 12) for i in range(13))]
        x0, x1 = sorted((s * .47, s * .64))
        for (za, ya), (zb, yb) in zip(P, P[1:]):
            m.face([(x1, ya, za), (x0, ya, za), (x0, yb, zb), (x1, yb, zb)], 'paint'); m.face([(x0, ya - .01, za), (x1, ya - .01, za), (x1, yb - .01, zb), (x0, yb - .01, zb)], 'black')


def finish(m):
    ob = m.build(ao=20, distance=.6, ground=0, smooth=40)
    paint(m, ob.data)
    low = ob.copy(); low.data = ob.data.copy(); low.name = m.name + '_far'; bpy.context.scene.collection.objects.link(low)
    d = low.modifiers.new('d', 'DECIMATE'); d.ratio = min(700 / len(low.data.polygons), 1)
    bpy.context.view_layer.objects.active = low; bpy.ops.object.modifier_apply(modifier='d')
    flat(low.data)
    low.hide_render = True
    return [ob, low]


def qingqi():
    """Two benches back to back under a canopy, open at the sides, painted and hung with trim."""
    m = Model('qingqi'); c = Parts(m); axle = -.72
    chassis(m, axle)
    m.box(-.46, .46, .42, .45, -1.46, .16, 'steel')
    # Side panels with painted bands.
    for s in (1, -1):
        a, b = sorted((s * .455, s * .475))
        m.prism([(a, .10), (b, .10), (b, -1.42), (a, -1.42)], .45, .72, 'paint')
        f = Frame(s * .476, 0, -.66, s, 0)
        for v, h, k in ((.47, .03, 'yellow'), (.52, .015, 'white'), (.66, .03, 'red'), (.70, .018, 'chrome')):
            m.slab(f, -.74, .74, v, v + h, 0, .006, k)
        for i in range(7):
            u = -.60 + i * .2
            m.fill(f, [[(u - .05, .595), (u, .555), (u + .05, .595), (u, .635)]], ('yellow', 'red', 'white')[i % 3], .005)
    m.box(-.46, .46, .45, .70, -.70, -.62, 'paint')
    for z, d in ((-.40, 1), (-.92, -1)):
        c.blob((0, .72, z), (.46, .055, .21), 'seat3', 4, 14, 6); m.box(-.42, .42, .45, .68, z - .16, z + .16, 'trim')
    c.blob((0, 1.0, -.66), (.46, .24, .06), 'seat3', 4, 14, 6)
    m.box(-.40, .40, .36, .385, -1.70, -1.42, 'steel')
    # Canopy: posts, a barrel roof, fringe and a rail on top.
    for x in (-.50, .50):
        tubes(m, [(x, .42, .08), (x, 1.72, .14)], .014, 'chrome'); tubes(m, [(x, .42, -1.42), (x, 1.72, -1.46)], .014, 'chrome')
        tubes(m, [(x, 1.02, -.02), (x * 1.0, 1.02, -.60)], .011, 'chrome'); tubes(m, [(x, 1.02, -.74), (x, 1.02, -1.38)], .011, 'chrome')
    n, z0, z1 = 10, .34, -1.60
    R = lambda i: (-.60 + 1.2 * i / n, 1.72 + .13 * (1 - (2 * i / n - 1)**2))
    for i in range(n):
        (xa, ya), (xb, yb) = R(i), R(i + 1)
        m.face([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], 'canvas2'); m.face([(xa, ya - .02, z1), (xb, yb - .02, z1), (xb, yb - .02, z0), (xa, ya - .02, z0)], 'canvas')
        for z, k in ((z0, 1), (z1, -1)):
            q = [(xa, 1.66, z), (xb, 1.66, z), (xb, yb, z), (xa, ya, z)]
            m.face(q[::k], 'yellow' if i % 2 else 'red'); m.face(q[::-k], 'canvas')
    for s in (1, -1):
        for i in range(16):
            a, b = z1 + (z0 - z1) * i / 16, z1 + (z0 - z1) * (i + 1) / 16
            q = [(s * .60, 1.72, a), (s * .60, 1.62, (a + b) / 2), (s * .60, 1.72, b)]
            for o in (1, -1):
                m.face(q[::o], ('red', 'yellow', 'white')[i % 3])
        tubes(m, [(s * .42, 1.86, .1), (s * .42, 1.86, -1.4)], .010, 'steel')
    for z in (.1, -.65, -1.4):
        tubes(m, [(-.42, 1.80, z), (-.42, 1.86, z), (.42, 1.86, z), (.42, 1.80, z)], .010, 'steel')
    for s in (1, -1):
        m.box(s * .40 - .045, s * .40 + .045, .50, .60, -1.475, -1.455, 'red')
    return finish(m)


def loader():
    """Goods bed with rails, roped sacks and crates."""
    m = Model('loader'); c = Parts(m); axle = -.80
    chassis(m, axle)
    m.box(-.60, .60, .54, .58, -1.62, .10, 'steel')
    for (x0, x1, z0, z1) in ((-.61, -.58, -1.62, .10), (.58, .61, -1.62, .10), (-.61, .61, .07, .10), (-.61, .61, -1.62, -1.59)):
        m.box(x0, x1, .58, .90, z0, z1, 'paint')
        m.box(x0 - .012, x1 + .012, .89, .925, z0 - .012, z1 + .012, 'steel')
    for s in (1, -1):
        f = Frame(s * .611, 0, -.76, s, 0)
        for i in range(5):
            m.slab(f, -.84 + i * .41, -.80 + i * .41, .56, .92, 0, .018, 'steel')
        for i in range(4):
            u = -.62 + i * .41
            m.fill(f, [[(u - .11, .74), (u, .66), (u + .11, .74), (u, .82)]], ('yellow', 'red')[i % 2], .006)
            m.fill(f, [[(u - .05, .74), (u, .705), (u + .05, .74), (u, .775)]], 'white', .009)
        m.box(s * .50 - .05, s * .50 + .05, .60, .68, -1.645, -1.62, 'red')
    for i, (x, y, z, a) in enumerate(((-.30, .70, -.25, 1), (.28, .70, -.25, 1), (-.29, .70, -.75, 1), (.29, .70, -.75, 1), (0, .92, -.30, 1), (-.05, .93, -.78, 1))):
        c.blob((x, y, z), (.27, .12, .23), ('sack', 'sack2')[i % 2], 3, 14, 7)
    for x, z, h in ((-.32, -1.28, .42), (.05, -1.30, .30), (.38, -1.27, .50)):
        m.box(x - .165, x + .165, .58, .58 + h, z - .24, z + .24, 'crate')
        for k in range(3):
            m.box(x - .172, x + .172, .60 + k * h / 3, .60 + k * h / 3 + .06, z - .247, z + .247, 'crate2')
    tubes(m, [(-.6, .92, -.5), (-.3, .98, -.5), (0, 1.06, -.5), (.3, .99, -.5), (.6, .92, -.5)], .008, 'white')
    tubes(m, [(-.45, .58, .10), (-.45, 1.25, .10), (.45, 1.25, .10), (.45, .58, .10)], .016, 'chrome')
    return finish(m)


