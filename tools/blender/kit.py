# Modelling helpers for Blender. Everything is written in game axes (x east, y up, z south, metres).
import bpy, json, math, os
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

PI = math.pi


def arch(cx, y0, w, spring, rise, cusps=0, n=14, depth=0.09):
    """Mughal four-centred arch as an anticlockwise outline; cusps > 0 scallops it."""
    out = [(cx - w / 2, y0), (cx + w / 2, y0)]
    m = cusps * 6 if cusps else n
    for i in range(m + 1):
        a = PI * i / m
        x = math.cos(a)
        y = (max(1 - abs(x) ** 2.4, 0)) ** 0.5 * 0.82 + (1 - abs(x)) * 0.18
        k = 1 - depth * (1 - abs(math.sin(PI * cusps * i / m))) if cusps else 1
        out.append((cx + x * w / 2 * k, y0 + spring + y * rise * k))
    return out


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def ngon(cx, cz, r, n=8, phase=PI / 8):
    return [(cx + math.cos(phase + 2 * PI * i / n) * r, cz + math.sin(phase + 2 * PI * i / n) * r) for i in range(n)]


class Frame:
    """A vertical plane: origin, outward normal (nx, nz); u runs to the right as seen from outside."""
    def __init__(self, x, y, z, nx, nz):
        l = math.hypot(nx, nz)
        self.o, self.n, self.u = (x, y, z), (nx / l, nz / l), (nz / l, -nx / l)

    def __call__(self, u, v, w=0):
        o, n, a = self.o, self.n, self.u
        return (o[0] + a[0] * u + n[0] * w, o[1] + v, o[2] + a[1] * u + n[1] * w)

    def back(self, thick):
        o, n = self.o, self.n
        return Frame(o[0] - n[0] * thick, o[1], o[2] - n[1] * thick, -n[0], -n[1])

    def move(self, u=0, v=0, w=0):
        return Frame(*self(u, v, w), *self.n)


class Model:
    def __init__(self, name):
        self.name, self.v, self.f, self.m, self.mats = name, [], [], [], []
        self.solids, self.ramps = [], []

    def mat(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def face(self, pts, mat):
        i = len(self.v)
        self.v += pts
        self.f.append(tuple(range(i, i + len(pts))))
        self.m.append(self.mat(mat))

    def solid(self, poly, y0, y1):
        self.solids.append([[round(c, 2) for p in poly for c in p], round(y0, 2), round(y1, 2)])

    def ramp(self, x, z, dx, dz, length, width, y1, y0):
        self.ramps.append(dict(x=x, z=z, dx=dx, dz=dz, len=length, width=width, y1=y1, y0=y0))

    def fill(self, F, loops, mat, w=0):
        """Flat face with holes: loops[0] is the outline."""
        pts = [p for l in loops for p in l]
        for t in tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in loops]):
            a, b, c = (pts[i] for i in t)
            s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(s) < 1e-7:
                continue
            self.face([F(*p, w) for p in ((a, b, c) if s > 0 else (a, c, b))], mat)

    def edge(self, F, loop, w0, w1, mat, inside=False):
        """Side walls of an anticlockwise loop between depths w0 (front) and w1 (back)."""
        for i, a in enumerate(loop):
            b = loop[(i + 1) % len(loop)]
            q = [F(*a, w0), F(*a, w1), F(*b, w1), F(*b, w0)]
            self.face(q[::-1] if inside else q, mat)

    def plate(self, F, outer, holes, mat, w=0, side=0):
        """Wall face. Each hole is (loop, depth, back material or None[, holes inside the back])."""
        self.fill(F, [outer] + [h[0] for h in holes], mat, w)
        for h in holes:
            loop, d, back = h[:3]
            self.edge(F, loop, w, w - d, h[4] if len(h) > 4 else mat, True)
            if back:
                self.plate(F, loop, h[3] if len(h) > 3 else [], back, w - d)
        if side:
            self.edge(F, outer, w, w - side, mat)

    def screen(self, F, outer, holes, thick, mat, inner=None):
        """A wall seen from both sides, with openings right through it."""
        self.plate(F, outer, [(h, thick, None) for h in holes], mat, side=thick)
        flip = lambda l: [(-u, v) for u, v in reversed(l)]
        self.fill(F.back(thick), [flip(outer)] + [flip(h) for h in holes], inner or mat)

    def prism(self, poly, y0, y1, mat, top=None, bottom=False):
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) > 0:
            poly = poly[::-1]
        for a, b in zip(poly, poly[1:] + poly[:1]):
            self.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], mat)
        if top is not False:
            self.face([(p[0], y1, p[1]) for p in poly], top or mat)
        if bottom:
            self.face([(p[0], y0, p[1]) for p in poly[::-1]], mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, bottom=True, top=None):
        self.prism([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1, mat, top, bottom)

    def slab(self, F, u0, u1, v0, v1, w0, w1, mat):
        """Box in wall coordinates, standing out from w0 to w1."""
        l = rect(u0, v0, u1, v1)
        self.fill(F, [l], mat, w1)
        self.edge(F, l, w1, w0, mat)

    def lathe(self, cx, cz, profile, n, mat, phase=None, flute=None, half=None):
        """Turns [(radius, y)] (bottom to top) round an axis. flute(angle, t) scales the radius."""
        ph = PI / n if phase is None else phase
        a0, a1 = half or (0, 2 * PI)
        ring = lambda j, i: (lambda a, r, y: (cx + math.cos(a) * r, y, cz + math.sin(a) * r))(
            ph + a0 + (a1 - a0) * i / n if not half else a0 + (a1 - a0) * i / n,
            profile[j][0] * (flute(2 * PI * i / n, j / (len(profile) - 1)) if flute else 1), profile[j][1])
        for j in range(len(profile) - 1):
            m = profile[j][2] if len(profile[j]) > 2 else mat
            for i in range(n):
                a, b, c, d = ring(j, i), ring(j, i + 1), ring(j + 1, i + 1), ring(j + 1, i)
                if profile[j][0] < 1e-4:
                    self.face([a, d, c], m)
                elif profile[j + 1][0] < 1e-4:
                    self.face([a, d, b], m)
                else:
                    self.face([a, d, c, b], m)

    def merlons(self, F, u0, u1, v, size, mat, t=0.35, inlay=None):
        """A row of leaf-shaped battlements."""
        n = max(round((u1 - u0) / size), 1)
        s = (u1 - u0) / n
        leaf = [(-.46, 0), (.46, 0), (.46, .42), (.40, .62), (.24, .82), (.08, .95), (0, 1.12), (-.08, .95), (-.24, .82), (-.40, .62), (-.46, .42)]
        for i in range(n):
            c = u0 + s * (i + .5)
            l = [(c + x * s, v + y * s) for x, y in leaf]
            self.fill(F, [l], mat)
            self.edge(F, l, 0, -t, mat)
            self.fill(F.back(t), [[(-u, y) for u, y in reversed(l)]], mat)

    def dome(self, cx, cz, y, r, h, mat, n=32, bulge=1.08, finial=0, gold='gold', flute=None):
        """Bulbous Mughal dome with an inverted lotus and a pinnacle."""
        prof = []
        for i in range(17):
            t = i / 16
            a = -0.42 + (PI / 2 + 0.42) * t
            rr = math.cos(a) ** 0.9 * r * bulge
            yy = (math.sin(a) + math.sin(0.42)) / (1 + math.sin(0.42))
            # The crown draws up into a slight point.
            prof.append((max(rr, 0.02 * r), y + h * (yy * .94 + .06 * t ** 6)))
        prof[-1] = (0.05 * r, prof[-1][1])
        self.lathe(cx, cz, prof, n, mat, flute=flute)
        top = prof[-1][1]
        self.lathe(cx, cz, [(r * .36, top - h * .075), (r * .33, top - h * .03), (r * .16, top + h * .015), (r * .06, top + h * .05)], max(n // 2, 8), mat, flute=lambda a, t: 1 + .06 * math.cos(a * 8))
        if finial:
            f, q = finial, top + h * .03
            k = f * .085
            self.lathe(cx, cz, [(k * .5, q), (k * .4, q + f * .12), (k * 1.3, q + f * .22), (k * .4, q + f * .34), (k * 1, q + f * .44), (k * .3, q + f * .55), (k * .65, q + f * .64), (k * .2, q + f * .74), (0, q + f)], 10, gold)

    def kiosk(self, cx, cz, y, r, mat, dome='marble', n=8, col=None, h=None, eave=1.5, seg=16):
        """Chhatri: columns, arches, a sloping eave and a dome. Returns the height of its tip."""
        h = h or r * 1.7
        col = col or r * .11
        phase = PI / n
        pts = ngon(cx, cz, r, n, phase)
        for (x, z), (x2, z2) in zip(pts, pts[1:] + pts[:1]):
            self.lathe(x, z, [(col * 1.5, y), (col * 1.5, y + h * .1), (col, y + h * .14), (col * .85, y + h * .66), (col * 1.4, y + h * .72), (col * 1.4, y + h * .76)], 6, mat)
            mx, mz = (x + x2) / 2, (z + z2) / 2
            w = math.hypot(x2 - x, z2 - z)
            F = Frame(mx, y, mz, mx - cx, mz - cz)
            a = arch(0, h * .58, w * .8, 0, h * .3, 0, 8)
            self.screen(F, [(-w / 2, h * .62), a[0], *a[2:][::-1][:0], *[p for p in reversed(a[2:])], a[1], (w / 2, h * .62), (w / 2, h), (-w / 2, h)], [], col * 1.4, mat)
        self.lathe(cx, cz, [(r * .9, y + h), (r * eave, y + h * .9), (r * eave, y + h * .94), (r * .98, y + h * 1.1), (r * .98, y + h * 1.18), (r * .8, y + h * 1.2)], n, mat, phase=phase)
        self.lathe(cx, cz, [(0, y + h * .98), (r * .95, y + h * .98)], n, mat, phase=phase)
        self.dome(cx, cz, y + h * 1.18, r * .78, r * 1.05, dome, seg, finial=r * .9)
        return y + h * 1.18 + r * 2

    # ---- out ----
    def finish(self, out, **how):
        export([self.build(**how)], out, self.name)
        with open(os.path.join(out, self.name + '.json'), 'w') as f:
            json.dump(dict(solids=self.solids, ramps=self.ramps), f, separators=(',', ':'))

    def build(self, ao=24, distance=6, ground=None, smooth=35, bevel=0, paint=None, keep=()):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(x, -z, y) for x, y, z in self.v], [], self.f)
        for n in self.mats:
            me.materials.append(bpy.data.materials.get(n) or bpy.data.materials.new(n))
        me.polygons.foreach_set('material_index', self.m)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.001)
        if bevel:
            es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
            bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        uv = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            n = f.normal
            for l in f.loops:
                x, y, z = l.vert.co
                l[uv].uv = (x, y) if abs(n.z) > .75 else ((y if n.x > 0 else -y) if abs(n.x) > abs(n.y) else (x if n.y < 0 else -x), z)
        bm.to_mesh(me); bm.free()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(smooth))
        if ao:
            self.bake(ob, me, ao, distance, ground)
        ob.hide_render = True     # or it would shade the next one
        if paint:
            self.colour(me, paint, keep)
        print('MODEL', self.name, len(me.polygons), 'triangles', len(me.vertices), 'vertices', len(self.solids), 'solids')
        return ob

    def colour(self, me, paint, keep, shine=()):
        """Moves plain colours into the vertices, so that all those parts share one material."""
        lin = lambda h: [((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294 for v in (int(h[i:i + 2], 16) for i in (1, 3, 5))]
        tone = [lin(paint[n]) if n in paint else [1, 1, 1] for n in self.mats]
        slot = [keep.index(n) if n in keep else len(keep) + (n in shine) for n in self.mats]
        col = me.color_attributes[0].data
        for p in me.polygons:
            t = tone[p.material_index]
            low = .7 if self.mats[p.material_index] == 'paint' else .42     # soft shade: corners never go black
            for i in p.loop_indices:
                c = col[i].color
                col[i].color = (*((low + (1 - low) * c[k]) * t[k] for k in range(3)), 1)
        slots = [slot[p.material_index] for p in me.polygons]
        me.materials.clear()
        for n in (*keep, 'detail', *(['shine'] if shine else [])):
            me.materials.append(bpy.data.materials.get(n) or bpy.data.materials.new(n))
        me.polygons.foreach_set('material_index', slots)

    def bake(self, ob, me, samples, distance, ground):
        """Ambient occlusion into vertex colours: soft contact shadows that cost nothing in the game."""
        sc = bpy.context.scene
        sc.render.engine = 'CYCLES'
        sc.cycles.device, sc.cycles.samples = 'CPU', samples
        sc.world = sc.world or bpy.data.worlds.new('w')
        sc.world.light_settings.distance = distance
        me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        me.color_attributes.active_color_index = 0
        me.color_attributes.render_color_index = 0
        plane = None
        if ground is not None:
            bpy.ops.mesh.primitive_plane_add(size=2000, location=(0, 0, ground))
            plane = bpy.context.object
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True); bpy.context.view_layer.objects.active = ob
        sc.render.bake.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type='AO')
        if plane:
            bpy.data.objects.remove(plane)


def export(objects, out, name):
    os.makedirs(out, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), use_selection=True, export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
    for o in objects:
        bpy.data.objects.remove(o)
