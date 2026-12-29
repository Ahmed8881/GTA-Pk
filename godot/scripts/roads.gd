class_name Roads
# Nearest-road lookup and the lane graph that traffic and pedestrians follow.

const CELL := 40.0
const SPEED := { trunk = 17.0, primary = 16.0, secondary = 13.0, tertiary = 11.0 }

class Road:
	var k: String; var name: String; var w: float; var one_way: bool; var drive: bool
class Edge:
	var road: Road; var pts: PackedVector2Array; var ys: PackedFloat32Array; var cum: PackedFloat32Array
	var length: float; var speed: float; var from: int; var to: int; var raised: bool
class Spot:
	var p: Vector2; var heading: float; var y: float; var on_deck: bool

var list: Array[Road] = []
var edges: Array[Edge] = []
var out := {} # node → edges that leave it
var areas := {} # 200 m square → edges
var grid := {}
var gap := 1e9 # set by nearest()

func setup(p: Pack, phys: Phys) -> void:
	var h := p.head
	var pts := p.raw(h.points).to_vector3_array()
	for r: Array in h.roads:
		var q := Road.new()
		q.k = r[0]; q.name = r[1]; q.w = r[2]; q.one_way = r[3] == 1.0; q.drive = r[4] == 1.0
		list.append(q)
		var at := int(r[5]); var n := int(r[6]); var pad := Vector2.ONE * (q.w / 2.0 + 6.0)
		for i in range(at, at + n - 1):
			var a := Vector2(pts[i].x, pts[i].y); var b := Vector2(pts[i + 1].x, pts[i + 1].y)
			var lo := (a.min(b) - pad) / CELL; var hi := (a.max(b) + pad) / CELL
			for x in range(floori(lo.x), floori(hi.x) + 1): for z in range(floori(lo.y), floori(hi.y) + 1):
				var k := x * 4096 + z
				if grid.has(k): grid[k].append([a, b, q])
				else: grid[k] = [[a, b, q]]
			if pts[i].z > -1e5: phys.add_deck(a, b, pts[i].z, pts[i + 1].z, q.w / 2.0 + 0.35)
	var e := p.ints(h.edges)
	for i in range(0, e.size(), 6):
		var q := Edge.new()
		q.road = list[e[i]]; q.from = e[i + 3]; q.to = e[i + 4]; q.raised = e[i + 5] == 1
		q.speed = SPEED.get(q.road.k, 8.0)
		var length := 0.0
		for j in range(e[i + 1], e[i + 1] + e[i + 2]):
			var a := Vector2(pts[j].x, pts[j].y)
			if q.pts.size(): length += a.distance_to(q.pts[q.pts.size() - 1])
			q.pts.append(a); q.cum.append(length)
			if pts[j].z > -1e5: q.ys.append(pts[j].z)
			var k := floori(a.x / 200.0) * 4096 + floori(a.y / 200.0)
			if not areas.has(k): areas[k] = [q]
			elif areas[k][-1] != q: areas[k].append(q)
		q.length = length
		edges.append(q)
		if out.has(q.from): out[q.from].append(q)
		else: out[q.from] = [q]

func around(p: Vector2, r: float) -> Array:
	var found := []
	for i in range(floori((p.x - r) / 200.0), floori((p.x + r) / 200.0) + 1): for j in range(floori((p.y - r) / 200.0), floori((p.y + r) / 200.0) + 1): found.append_array(areas.get(i * 4096 + j, []))
	return found

# The nearest road, with `gap` set to the distance from its edge (negative: on the road). Only sees roads within about 6 m.
func nearest(x: float, z: float, drive := false, named := false) -> Road:
	gap = 1e9
	var best: Road = null
	var p := Vector2(x, z)
	for s: Array in grid.get(floori(x / CELL) * 4096 + floori(z / CELL), []):
		var r: Road = s[2]
		if (drive and not r.drive) or (named and r.name == ""): continue
		var d := p.distance_to(Geometry2D.get_closest_point_to_segment(p, s[0], s[1])) - r.w / 2.0
		if d < gap: gap = d; best = r
	return best

# Point `s` metres along an edge, shifted `off` metres to the left (Pakistan drives on the left).
func at(e: Edge, s: float, off: float) -> Spot:
	var i := clampi(e.cum.bsearch(s), 1, e.cum.size() - 1)
	var a := e.pts[i - 1]; var b := e.pts[i]
	var t := clampf((s - e.cum[i - 1]) / maxf(e.cum[i] - e.cum[i - 1], 1e-3), 0.0, 1.0)
	var d := (b - a).normalized()
	var o := Spot.new()
	o.p = a.lerp(b, t) + Vector2(d.y, -d.x) * off
	o.heading = atan2(d.x, d.y)
	o.on_deck = e.ys.size() > 0
	if o.on_deck: o.y = lerpf(e.ys[i - 1], e.ys[i], t)
	return o

func next(e: Edge) -> Edge:
	var all: Array = out.get(e.to, [])
	var on := all.filter(func(q: Edge) -> bool: return q.to != e.from)
	# Prefer staying on the same kind of road, so main avenues stay busy.
	var same := on.filter(func(q: Edge) -> bool: return q.road.k == e.road.k)
	var pick := same if same.size() and randf() < 0.7 else on if on.size() else all
	return pick.pick_random() if pick.size() else null
