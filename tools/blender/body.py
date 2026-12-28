# Car bodies. A body is the smooth solid whose outlines from the side, from above and from the front are those of the real car;
# glass, lamps, grilles, door gaps and wheel arches are then cut into its surface as real edges.
import numpy as np
import bmesh
from kit import *

SHINE = ('chrome', 'lens', 'bulb', 'red', 'amber', 'white', 'rim', 'gloss')
TONES = dict(chrome='#c9ccd0', lens='#4a4f55', bulb='#f4f6f8', red='#8c0d10', amber='#c8590c', white='#dcdedf', rim='#a9adb1', gloss='#0c0d0f',
             gap='#0b0b0c', rubber='#101113', black='#17181a', well='#0a0a0b', seat='#5a554d', seat2='#3a3835', trim='#2a2a2c', tyre='#161617', cap='#8e9296', steel='#6f7377', under='#121213', yellow='#d9a21b', seat3='#7a2418', canvas2='#23563f', sack='#c9b48a', sack2='#d8d2c0', crate='#a5763f', crate2='#8a5f30', canvas='#1a1b1d', plate='#e8e8e4')


def smooth_loop(pts, n=6):
    """Closed curve through the points; a point given as (a, b, 1) is a sharp corner."""
    out, m = [], len(pts)
    for i in range(m):
        p0, p1, p2, p3 = (pts[(i + k) % m] for k in (-1, 0, 1, 2))
        a, b, c, d = (np.array(p[:2], float) for p in (p0, p1, p2, p3))
        l = np.linalg.norm(c - b)
        t = lambda u, v, w: ((v - u) / max(np.linalg.norm(v - u), 1e-6) + (w - v) / max(np.linalg.norm(w - v), 1e-6)) / 2 * l
        t1 = (c - b) if len(p1) > 2 else t(a, b, c)
        t2 = (c - b) if len(p2) > 2 else t(b, c, d)
        k = 1 if len(p1) > 2 and len(p2) > 2 else n
        for j in range(k):
            s = j / k
            out.append((2 * s**3 - 3 * s**2 + 1) * b + (s**3 - 2 * s**2 + s) * t1 + (-2 * s**3 + 3 * s**2) * c + (s**3 - s**2) * t2)
    return np.array(out)


def sd(poly, x, y):
    """Signed distance to a closed polygon, negative inside."""
    shape = np.broadcast(x, y).shape
    x, y = np.broadcast_to(x, shape).ravel(), np.broadcast_to(y, shape).ravel()
    d, ins = np.full(x.shape, 1e9), np.zeros(x.shape, bool)
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        e = b - a
        l = max(e @ e, 1e-12)
        t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / l, 0, 1)
        d = np.minimum(d, (x - a[0] - t * e[0])**2 + (y - a[1] - t * e[1])**2)
        if a[1] != b[1]:
            ins ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
    return (np.sqrt(d) * np.where(ins, -1, 1)).reshape(shape)


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k / 4


def smin(a, b, k):
    return -smax(-a, -b, k)


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def fillet(loop, r, n=3):
    """Rounds the corners of an outline; corners on the centre line and shallow ones stay."""
    out, L = [], len(loop)
    for i in range(L):
        p, q, s = (np.array(loop[(i + k) % L][:2], float) for k in (0, -1, 1))
        a, b = q - p, s - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if len(loop[i]) > 2 or p[0] == 0 or min(la, lb) < 1e-6 or (a @ b) / (la * lb) < -.93:
            out.append(tuple(p)); continue
        k = min(r, la * .45, lb * .45)
        a, b = p + a / la * k, p + b / lb * k
        out += [tuple((1 - t)**2 * a + 2 * t * (1 - t) * p + t * t * b) for t in np.linspace(0, 1, n + 1)]
    return out


_q = 2**-.5
VIEW = dict(x=(Vector((0, 0, 1)), Vector((0, 1, 0)), Vector((1, 0, 0)), .22), f=(Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)), .12), r=(Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, -1)), .12), t=(Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)), .3),
            fx=(Vector((_q, 0, -_q)), Vector((0, 1, 0)), Vector((_q, 0, _q)), .1), rx=(Vector((_q, 0, _q)), Vector((0, 1, 0)), Vector((_q, 0, -_q)), .1))


class Body:
    def __init__(self, C):
        self.C = C
        self.side, self.plan = smooth_loop(C['side']), smooth_loop(C['plan'] + [(z, -x, *r) for z, x, *r in C['plan'][::-1] if x])
        self.house = smooth_loop(C['house']) if C.get('house') else None

    def f(self, x, y, z):
        C, ax = self.C, np.abs(x)
        crown = C.get('crown', .08)
        side = sd(self.side, z, y + crown * ax**2)
        R = C['r'] + C.get('gap', .05)
        s = C.get('barrel', .35) * (y - C.get('waist', .62))**2
        for zc in C['axles']:
            q = np.sqrt((z - zc)**2 + (y - C['r'])**2)
            s = s - C.get('flare', .016) * np.exp(-((q - R) / .07)**2)
        for y0, y1, deep, za, zb in C.get('creases', ()):     # a fold line: the panel tucks in below y0 and is back out at y1
            t = np.clip((y0 - y) / (y0 - y1), 0, 1)
            s = s + deep * np.where(y < y0, step(0, .12, t) * (1 - t), 0) * step(za, za + .3, z) * (1 - step(zb - .3, zb, z))
        d = smax(side, sd(self.plan, z, ax) + s, C.get('edge', .12))
        if self.house is not None:
            H = C['cabin']
            bend = H.get('bow', .16) * ax**2
            zz = z + bend * np.tanh((z - H.get('mid', -.3)) * 3)
            top = sd(self.house, zz, y + H.get('crown', .07) * ax**2)
            w = np.interp(z, H['z'], H['w'])
            t = np.clip((y - H['y0']) / (H['y1'] - H['y0']), -.6, 1.2)
            wide = (ax - w * (1 - (1 - H['top']) * (t * .8 + .2 * t * np.abs(t)))) * .94
            d = smin(d, smax(top, wide, H.get('edge', .11)), C.get('shoulder', .05))
        for b in C.get('cuts', ()):
            q = np.maximum.reduce([b[0] - z, z - b[1], b[2] - y, ax - b[3]])
            d = np.maximum(d, -q)
        return d

    def grad(self, p, e=.003):
        g = np.stack([self.f(*(p + np.eye(3)[i] * e).T) - self.f(*(p - np.eye(3)[i] * e).T) for i in range(3)], 1) / (2 * e)
        return g

    def project(self, p, n=4):
        for _ in range(n):
            g = self.grad(p)
            p = p - g * (self.f(*p.T) / np.maximum((g * g).sum(1), .05))[:, None]
        return p

    def mesh(self, h, faces):
        """Half body (x >= 0) as evenly spread triangles lying exactly on the solid."""
        C = self.C
        zs = np.arange(-C['len'] / 2 - 2.5 * h, C['len'] / 2 + 3 * h, h); ys = np.arange(-2 * h, C['h'] + 3 * h, h); xs = np.arange(-3 * h, C['half'] + 3 * h, h)
        X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
        D = self.f(X, Y, Z)
        inside = D < 0
        n = tuple(s - 1 for s in D.shape)
        acc, cnt = np.zeros((*n, 3)), np.zeros(n)
        corner = lambda i, j, k: tuple(slice(o, o + m) for o, m in zip((i, j, k), n))
        for ax in range(3):
            for o in ((0, 0), (0, 1), (1, 0), (1, 1)):
                a = list(o); a.insert(ax, 0); b = list(o); b.insert(ax, 1)
                da, db = D[corner(*a)], D[corner(*b)]
                hit = (da < 0) != (db < 0)
                t = np.where(hit, da / np.where(da == db, 1, da - db), 0)
                pos = [np.full(n, float(v)) for v in a]; pos[ax] = t
                acc += np.stack(pos, -1) * hit[..., None]; cnt += hit
        live = cnt > 0
        idx = np.full(n, -1); idx[live] = np.arange(live.sum())
        base = np.stack(np.nonzero(live), 1)
        v = (base + acc[live] / cnt[live][:, None]) * h + np.array([xs[0], ys[0], zs[0]])
        quads = []
        for ax in range(3):
            u, w = (ax + 1) % 3, (ax + 2) % 3
            lo = [slice(1, m) for m in n]; lo[ax] = slice(0, n[ax])
            a = inside[tuple(lo)]
            hi = list(lo); hi[ax] = slice(1, n[ax] + 1)
            b = inside[tuple(hi)]
            e = np.stack(np.nonzero(a != b), 1) + np.array([0 if i == ax else 1 for i in range(3)])
            flip = a[a != b]
            U, W = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
            c = [idx[tuple((e - q).T)] for q in (U + W, W, 0 * U, U)]
            q = np.stack(c, 1); q[~flip] = q[~flip][:, ::-1]
            quads.append(q)
        q = np.concatenate(quads)
        nb = np.concatenate([np.stack([q[:, i], q[:, (i + 1) % 4]], 1) for i in range(4)])
        for k in range(6):
            s, c = np.zeros_like(v), np.zeros(len(v))
            np.add.at(s, nb[:, 0], v[nb[:, 1]]); np.add.at(c, nb[:, 0], 1); np.add.at(s, nb[:, 1], v[nb[:, 0]]); np.add.at(c, nb[:, 1], 1)
            v = v * .5 + s / c[:, None] * .5
            v = self.project(v, 2)
        me = bpy.data.meshes.new('body'); me.from_pydata(v.tolist(), [], q.tolist())
        ob = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(faces / (len(q) * 2), 1)
        bm = bmesh.new(); bm.from_object(ob, bpy.context.evaluated_depsgraph_get())
        bpy.data.objects.remove(ob)
        for a, b in zip(bm.verts, self.project(np.array([p.co for p in bm.verts]), 3)):
            a.co = b
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True, dist=1e-4)
        bm.normal_update()
        return bm

    # Surface points, for parts that sit on the body.
    def at(self, axis, a, b, far=None):
        """The outermost point: axis 'x' takes (z, y), 'f' and 'r' take (x, y) from the front or rear, 't' takes (x, z) from above."""
        t = np.linspace(3, -.2 if axis in 'xt' else -3, 700 if axis in 'xt' else 1300)
        o = np.ones_like(t)
        p = {'x': (t, b * o, a * o), 'f': (a * o, b * o, t), 'r': (a * o, b * o, -t), 't': (a * o, t, b * o)}[axis]
        d = self.f(*p)
        i = int(np.argmax(d < 0))
        k = d[i - 1] / (d[i - 1] - d[i])
        return tuple(float(c[i - 1] + (c[i] - c[i - 1]) * k) for c in p)


SPEC = {}


class Car:
    """Half of the body with everything cut into it, mirrored at the end; `m` collects the loose parts."""
    def __init__(self, name, C, h=.045, faces=2000):
        self.name, self.C, self.B, self.m = name, C, Body(C), Model(name + '_parts')
        self.bm = self.B.mesh(h, faces)
        SPEC[name] = C
        self.names = ['paint']
        self.lay = self.bm.faces.layers.int.new('mat')

    def mat(self, n):
        if n not in self.names:
            self.names.append(n)
        return self.names.index(n)

    def region(self, axis, loop):
        """Cuts the outline into the surface and returns the faces inside it."""
        U, V, N, least = VIEW[axis]
        loop = np.array([p[:2] for p in loop], float)
        bm, L = self.bm, len(loop)
        lo, hi = loop.min(0) - .01, loop.max(0) + .01
        def over(f, lo, hi):
            a, b = [U.dot(v.co) for v in f.verts], [V.dot(v.co) for v in f.verts]
            return min(a) < hi[0] and max(a) > lo[0] and min(b) < hi[1] and max(b) > lo[1]
        faces = {f for f in bm.faces if N.dot(f.normal) > least and over(f, lo, hi)}
        for i in range(L):
            a, b = loop[i], loop[(i + 1) % L]
            e = b - a
            if e @ e < 1e-10:
                continue
            co, no = U * a[0] + V * a[1], U * -e[1] + V * e[0]
            l, r = np.minimum(a, b) - .002, np.maximum(a, b) + .002
            near = [f for f in faces if f.is_valid and over(f, l, r)]
            if not near:
                continue
            geom = list({v for f in near for v in f.verts}) + list({x for f in near for x in f.edges}) + near
            out = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no.normalized(), dist=1e-5)
            faces = {f for f in faces if f.is_valid} | {g for g in out['geom'] if isinstance(g, bmesh.types.BMFace)}
        live = [f for f in faces if f.is_valid]
        c = np.array([[U.dot(c), V.dot(c)] for c in (f.calc_center_median() for f in live)]).reshape(-1, 2)
        return [f for f, d in zip(live, sd(loop, c[:, 0], c[:, 1])) if d < 0]

    def wrap(self, view, pts, *how, r=.02):
        """A lamp round a corner: outline points as ('f' or 'r', x, y) or ('x', z, y), cut looking at the corner."""
        U, V = VIEW[view][:2]
        P = [Vector(self.B.at(*p)) for p in pts]
        self.cut(view, [(U.dot(p), V.dot(p)) for p in P], *how, r=r)

    def cut(self, axis, loop, mat, ring=None, wide=.012, deep=.005, r=.02):
        if r:
            loop = fillet(loop, r)
        fs = self.region(axis, loop)
        if not fs:
            print('EMPTY', self.name, axis, mat); return
        if ring:
            r = bmesh.ops.inset_region(self.bm, faces=fs, thickness=wide, depth=-deep, use_even_offset=False, use_boundary=False)
            for f in r['faces']:
                f[self.lay] = self.mat(ring)
        for f in fs:
            if f.is_valid:
                f[self.lay] = self.mat(mat)

    def line(self, axis, pts, mat='gap', w=.0035):
        """A thin line drawn along points on the surface: door gaps, bonnet edges."""
        for a, b in zip(pts, pts[1:]):
            a, b = np.array(a[:2], float), np.array(b[:2], float)
            e = (b - a) / np.linalg.norm(b - a)
            n = np.array([-e[1], e[0]]) * w
            a, b = a - e * w * .5, b + e * w * .5
            for f in self.region(axis, [a - n, b - n, b + n, a + n]):
                f[self.lay] = self.mat(mat)

    def bar(self, axis, pts, w, t, mat, out=0):
        """A raised strip following the surface through the points: chrome, grille bars, handles, rubbing strips."""
        P = [np.array(self.B.at(axis, *p)) for p in pts]
        N = self.B.grad(np.array(P)); N /= np.linalg.norm(N, axis=1)[:, None]
        rings = []
        for i, (p, n) in enumerate(zip(P, N)):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
            s = np.cross(n, d); s /= np.linalg.norm(s)
            rings.append([tuple(p + s * a * w / 2 + n * (b * t + out)) for a, b in ((-1, -.6), (-1, .7), (-.6, 1), (.6, 1), (1, .7), (1, -.6))])
        for flip in (1, -1):
            for a, b in zip(rings, rings[1:]):
                for i in range(5):
                    q = [(x * flip, y, z) for x, y, z in (a[i], b[i], b[i + 1], a[i + 1])]
                    self.m.face(q[::-1] if flip > 0 else q, mat)
            for r, o in ((rings[0], 1), (rings[-1], -1)):
                q = [(x * flip, y, z) for x, y, z in r]
                self.m.face(q[::o * flip], mat)

    def pair(self, fn):
        for s in (1, -1):
            fn(s)

    def blob(self, c, r, mat, e=2.0, nu=14, nv=8, tilt=0):
        """Rounded box or egg."""
        p = lambda v: math.copysign(abs(v)**(2 / e), v)
        ca, sa = math.cos(tilt), math.sin(tilt)
        def at(i, j):
            a, b = 2 * PI * i / nu, PI * j / nv - PI / 2
            x, y, z = r[0] * p(math.cos(a)) * p(math.cos(b)), r[1] * p(math.sin(b)), r[2] * p(math.sin(a)) * p(math.cos(b))
            return (c[0] + x, c[1] + y * ca - z * sa, c[2] + y * sa + z * ca)
        for j in range(nv):
            for i in range(nu):
                q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]
                self.m.face(q[:1] + q[2 if j == 0 else 1:] if j == 0 else ([q[0], q[1], q[3]] if j == nv - 1 else q), mat)

    def arches(self, clad=0):
        C = self.C
        R = C['r'] + C.get('gap', .05)
        for zc in C['axles']:
            n = 28
            ring = lambda R: [(zc + math.cos(2 * PI * i / n) * R, C['r'] + math.sin(2 * PI * i / n) * R) for i in range(n)]
            if clad:
                self.cut('x', ring(R + clad), 'black')
            for f in self.region('x', ring(R)):
                self.bm.faces.remove(f)
            low = min(p[1] for p in C['side'])
            pts = [(zc + math.cos(a) * R, C['r'] + math.sin(a) * R) for a in (PI * (-.12 + 1.24 * i / 20) for i in range(21))]
            pts = [p for p in pts if p[1] > low]
            deep = C['half'] - C.get('well', .34)
            X = [self.B.at('x', *p)[0] - .012 for p in pts]     # just inside the skin
            for s in (1, -1):
                for (a, b), (xa, xb) in zip(zip(pts, pts[1:]), zip(X, X[1:])):
                    q = [(s * xa, a[1], a[0]), (s * deep, a[1], a[0]), (s * deep, b[1], b[0]), (s * xb, b[1], b[0])]
                    self.m.face(q if s > 0 else q[::-1], 'well')
                q = [(s * deep, y, z) for z, y in pts]
                self.m.face(q[::-1] if s > 0 else q, 'well')

    def inside(self, seats, dash, floor=.3, driver=.36, tall=.62):
        """Seats, dashboard and steering wheel, dimly seen through the glass."""
        w = self.C['half']
        for z, bench in seats:
            for x in ((0,) if bench else (-driver, driver)):
                rx = w * .72 if bench else .235
                self.blob((x, floor + .16, z), (rx, .11, .25), 'seat', 4, 12, 6)
                self.blob((x, floor + .16 + tall * .52, z - .27), (rx, tall * .46, .075), 'seat', 4, 12, 6, -.22)
                for hx in ((-.35, .35) if bench else (0,)):
                    self.blob((x + hx, floor + .2 + tall * 1.08, z - .41), (.13, .09, .05), 'seat2', 3.5, 10, 6)
        # The dashboard runs from door to door and forward to the foot of the windscreen.
        top = self.base - .035
        edge = [(x, self.B.at('f', x, self.base + .01)[2] - .035) for x in np.linspace(0, w * .80, 7)]
        side = self.B.at('x', dash, top)[0] - .03
        lip = [(side, dash - .02), (side * .5, dash - .10), (0, dash - .12)]
        half = edge + [(x, min(z, edge[-1][1])) for x, z in lip]
        self.m.prism(half + [(-x, z) for x, z in half[::-1] if x > 0], floor + .10, top, 'trim', bottom=True)
        self.blob((-driver, top + .005, dash - .02), (.19, .055, .11), 'black', 3, 14, 6)
        self.m.box(-.13, .13, top - .20, top - .04, dash - .135, dash - .115, 'black'); self.m.box(-.11, .11, top - .18, top - .06, dash - .137, dash - .13, 'gloss')
        self.m.box(-w * .84, w * .84, floor - .04, floor, seats[-1][0] - .4, dash + .3, 'trim')
        # Right-hand drive.
        cx, cy, cz, n = -driver, top - .13, dash - .3, 20
        for i in range(n):
            a, b = 2 * PI * i / n, 2 * PI * (i + 1) / n
            for r0, r1, k in ((.165, .185, 0), (.185, .165, .02)):
                pt = lambda a, r, k: (cx + math.cos(a) * r, cy + math.sin(a) * r * .9, cz + math.sin(a) * r * .4 - k)
                q = [pt(a, r0, k), pt(b, r0, k), pt(b, r1, k), pt(a, r1, k)]
                self.m.face(q, 'black'); self.m.face(q[::-1], 'black')
        self.m.box(cx - .16, cx + .16, cy - .02, cy + .02, cz - .02, cz + .01, 'black')

    def build(self, far=700):
        bm, me = self.bm, bpy.data.meshes.new(self.name)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0008)
        for f in bm.faces:
            f.material_index = f[self.lay]
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(3.5), use_dissolve_boundaries=False, verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update(); bm.verts.index_update()
        P = np.array([v.co for v in bm.verts]); P[np.abs(P[:, 0]) < 2e-4, 0] = 0
        G = self.B.grad(P); G /= np.maximum(np.linalg.norm(G, axis=1), 1e-6)[:, None]
        n = len(P)
        twin = np.where(P[:, 0] == 0, np.arange(n), np.arange(n) + n)
        faces, ns, mats = [], [], []
        # Off the surface (recesses) or on a sharp edge, the flat normal is the right one.
        for f in bm.faces:
            i, fl = [v.index for v in f.verts], np.array(f.normal)
            N = [G[k] if G[k] @ fl > .75 else fl for k in i]
            faces += [i, [int(twin[k]) for k in i[::-1]]]
            ns += [(g[0], -g[2], g[1]) for g in N] + [(-g[0], -g[2], g[1]) for g in N[::-1]]
            mats += [f[self.lay]] * 2
        bm.free()
        V = np.concatenate([P, P * (-1, 1, 1)])
        me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], faces)
        me.polygons.foreach_set('use_smooth', [True] * len(faces))
        me.polygons.foreach_set('material_index', mats)
        for n in self.names:
            me.materials.append(bpy.data.materials.get(n) or bpy.data.materials.new(n))
        me.normals_split_custom_set(ns)
        ob = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(ob)
        parts = self.m.build(ao=0, smooth=40)
        parts.hide_render = False
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True); parts.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.join()
        self.m.mats = [m.name for m in ob.data.materials]
        self.m.bake(ob, ob.data, 32, .45, 0)
        paint(self.m, ob.data)
        out = [ob]
        if far:
            low = ob.copy(); low.data = ob.data.copy(); low.name = self.name + '_far'
            bpy.context.scene.collection.objects.link(low)
            m = low.modifiers.new('d', 'DECIMATE'); m.ratio = far / len(low.data.polygons)
            bpy.context.view_layer.objects.active = low
            bpy.ops.object.modifier_apply(modifier='d')
            flat(low.data)
            out.append(low)
        for o in out:
            o.hide_render = True
        print('MODEL', self.name, len(ob.data.polygons), 'triangles', len(out) > 1 and len(low.data.polygons))
        return out


def paint(m, me):
    """Four materials: paint (tinted in the game), glass, shine and detail, with the colours kept in the vertices."""
    m.colour(me, TONES, ('paint', 'glass'), SHINE)


def flat(me):
    """Seen from far away: glass and lamps join the plain material, so the whole car is two draw calls."""
    names = [m.name for m in me.materials]
    d, col = names.index('detail'), me.color_attributes[0].data
    for p in me.polygons:
        n = names[p.material_index]
        if n == 'glass':
            for i in p.loop_indices:
                col[i].color = (.022, .027, .032, 1)
        if n != 'paint':
            p.material_index = d


def wheel(name, r, width, style, spokes=10, cover='rim'):
    """Wheel at the origin with its face towards +x."""
    m = Model(name)
    w, R = width / 2, r * C_RIM.get(style, .66)
    ring = lambda prof, n, mat: [m.face([at(a, prof[j]), at(b, prof[j]), at(b, prof[j + 1]), at(a, prof[j + 1])], prof[j][2] if len(prof[j]) > 2 else mat) for a, b in ((2 * PI * i / n, 2 * PI * (i + 1) / n) for i in range(n)) for j in range(len(prof) - 1)]
    at = lambda a, p: (p[1], math.sin(a) * p[0], math.cos(a) * p[0])
    ring([(R, -w * .8), (r * .95, -w), (r, -w * .75), (r, w * .75), (r * .985, w * .9), (r * .93, w), (r * .8, w * 1.02), (R + .008, w * .88), (R, w * .86)], 28, 'tyre')
    ring([(R, w * .86, cover), (R * .93, w * .9, cover), (R * .9, w * .82, 'black' if style != 'steel' else cover), (R * .88, w * .35, 'black'), (R * .3, w * .3, 'black'), (.001, w * .3)], 28, 'black')
    hub = R * .2
    if style in ('cover', 'alloy', 'split'):
        for i in range(spokes):
            a = 2 * PI * i / spokes
            for da in ((-.12, .12) if style == 'split' else (0,)):
                half = (.62 if style == 'cover' else .36 if style == 'alloy' else .2) * PI / spokes
                pt = lambda t, rr, x: (x, math.sin(t) * rr, math.cos(t) * rr)
                a1 = a + da
                q = [(a - half * 1.1, hub * .9, w * .78), (a + half * 1.1, hub * .9, w * .78), (a1 + half, R * .92, w * .88), (a1 - half, R * .92, w * .88)]
                top = [pt(*p) for p in q]; low = [pt(p[0], p[1], p[2] - .035) for p in q]
                m.face(top, cover)
                for k in range(4):
                    m.face([low[k], low[(k + 1) % 4], top[(k + 1) % 4], top[k]], cover)
    if style == 'steel':
        ring([(R * .9, w * .82), (R * .82, w * .5), (R * .6, w * .62), (R * .4, w * .6), (hub, w * .8)], 24, cover)
        for i in range(8):
            a = 2 * PI * i / 8
            c = at(a, (R * .71, w * .585))
            m.face([(c[0] + .004, c[1] + math.sin(2 * PI * k / 8) * R * .075, c[2] + math.cos(2 * PI * k / 8) * R * .075) for k in range(8)], 'black')
    ring([(hub, w * .7), (hub, w * .88), (hub * .8, w * .94), (.001, w * .95)], 14, cover if style != 'steel' else 'chrome')
    ob = m.build(ao=16, distance=.12, smooth=35)
    m.colour(ob.data, TONES, ())
    return ob


C_RIM = dict(cover=.66, alloy=.69, split=.71, steel=.63, wire=.8)
