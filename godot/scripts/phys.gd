class_name Phys
# Height field plus upright prisms, ramps and flyover decks. The same rules as the web game, so nothing walks or drives differently.

const CELL := 20.0
const STEP := 0.6

var half: float; var cx: float; var cz: float
var x0: float; var z0: float; var cell: float; var n: int
var heights: PackedFloat32Array
var polys: Array[PackedVector2Array] = []
var lo := PackedVector2Array(); var hi := PackedVector2Array()
var y0 := PackedFloat32Array(); var y1 := PackedFloat32Array()
var grid := {}
var ramps := {}
var decks := {}
var push := Vector2.ZERO # how far the last collide() moved things

func setup(p: Pack) -> void:
	var h := p.head
	half = h.half; cx = h.cx; cz = h.cz; n = int(h.n); cell = h.cell
	x0 = cx - half; z0 = cz - half
	heights = p.floats(h.heights)
	var pts := p.raw(h.solids.poly).to_vector2_array()
	var at := p.ints(h.solids.at)
	var ys := p.floats(h.solids.y)
	for i in int(h.solids.n): add_solid(pts.slice(at[i * 2], at[i * 2] + at[i * 2 + 1]), ys[i * 2], ys[i * 2 + 1])
	var r := p.floats(h.ramps)
	for i in range(0, r.size(), 8): add_ramp(r.slice(i, i + 8))

static func key(x: float, z: float) -> int: return floori(x / CELL) * 4096 + floori(z / CELL)

func put(where: Dictionary, a: Vector2, b: Vector2, what: Variant) -> void:
	for i in range(floori(a.x / CELL), floori(b.x / CELL) + 1):
		for j in range(floori(a.y / CELL), floori(b.y / CELL) + 1):
			var k := i * 4096 + j
			if where.has(k): where[k].append(what)
			else: where[k] = [what]

func add_solid(poly: PackedVector2Array, bottom: float, top: float) -> void:
	var a := poly[0]; var b := poly[0]
	for q in poly: a = a.min(q); b = b.max(q)
	var i := polys.size()
	polys.append(poly); lo.append(a); hi.append(b); y0.append(bottom); y1.append(top)
	var e := Vector2(3, 3)
	put(grid, a - e, b + e, i)

# x, z, dx, dz, length, width, low, high: a floor sloping from `high` at (x, z) down along (dx, dz).
func add_ramp(r: PackedFloat32Array) -> void:
	var e := Vector2.ONE * (r[4] + r[5])
	put(ramps, Vector2(r[0], r[1]) - e, Vector2(r[0], r[1]) + e, r)

func add_deck(a: Vector2, b: Vector2, ya: float, yb: float, w: float) -> void:
	var e := Vector2(w, w)
	put(decks, a.min(b) - e, a.max(b) + e, [a, (b - a).normalized(), maxf(a.distance_to(b), 1e-6), ya, yb, w])

# Matches the triangle split of the terrain mesh, so feet and wheels sit exactly on what is drawn.
func terrain(x: float, z: float) -> float:
	var fx := clampf((x - x0) / cell, 0.0, n - 1.001)
	var fz := clampf((z - z0) / cell, 0.0, n - 1.001)
	var i := int(fx); var j := int(fz)
	var u := fx - i; var v := fz - j
	var k := j * n + i
	if u + v <= 1.0: return heights[k] + (heights[k + 1] - heights[k]) * u + (heights[k + n] - heights[k]) * v
	return heights[k + n + 1] + (heights[k + n] - heights[k + n + 1]) * (1.0 - u) + (heights[k + 1] - heights[k + n + 1]) * (1.0 - v)

func floor_at(x: float, z: float, y: float) -> float:
	var best := terrain(x, z)
	var k := key(x, z)
	var top := y + STEP
	var p := Vector2(x, z)
	for i: int in grid.get(k, []):
		var t := y1[i]
		if t <= best or t > top: continue
		var a := lo[i]; var b := hi[i]
		if x < a.x or x > b.x or z < a.y or z > b.y: continue
		if Geometry2D.is_point_in_polygon(p, polys[i]): best = t
	for r: PackedFloat32Array in ramps.get(k, []):
		var px := x - r[0]; var pz := z - r[1]
		var along := px * r[2] + pz * r[3]
		if along < -0.2 or along > r[4] or absf(px * r[3] - pz * r[2]) > r[5] / 2.0: continue
		var h := r[7] + (r[6] - r[7]) * maxf(along, 0.0) / r[4]
		if h > best and h <= top: best = h
	for d: Array in decks.get(k, []):
		var q: Vector2 = p - d[0]
		var dir: Vector2 = d[1]
		var s := q.dot(dir)
		var length: float = d[2]
		if s < -0.6 or s > length + 0.6 or absf(q.cross(dir)) > d[5]: continue
		var h: float = d[3] + (d[4] - d[3]) * clampf(s, 0.0, length) / length
		if h > best and h <= top: best = h
	return best

# Pushes a circle out of every solid it overlaps and returns where it ends up. `push` holds the total shift.
func collide(p: Vector2, radius: float, y: float, height: float) -> Vector2:
	push = Vector2.ZERO
	for i: int in grid.get(key(p.x, p.y), []):
		if y + STEP >= y1[i] or y + height <= y0[i]: continue
		var a := lo[i]; var b := hi[i]
		if p.x < a.x - radius or p.x > b.x + radius or p.y < a.y - radius or p.y > b.y + radius: continue
		var poly := polys[i]
		var best := 1e9
		var near := Vector2.ZERO
		var last := poly[poly.size() - 1]
		for q in poly:
			var c := Geometry2D.get_closest_point_to_segment(p, last, q)
			var d := p.distance_squared_to(c)
			if d < best: best = d; near = c
			last = q
		best = sqrt(best)
		var within := Geometry2D.is_point_in_polygon(p, poly)
		if not within and best >= radius: continue
		var move := (p - near) / maxf(best, 1e-6) * (-(best + radius) if within else radius - best)
		p += move; push += move
	return p

func blocked(x: float, z: float, y: float) -> bool:
	for i: int in grid.get(key(x, z), []):
		if y >= y1[i] or y <= y0[i]: continue
		var a := lo[i]; var b := hi[i]
		if x >= a.x and x <= b.x and z >= a.y and z <= b.y and Geometry2D.is_point_in_polygon(Vector2(x, z), polys[i]): return true
	return false

func keep_in(p: Vector2) -> Vector2:
	var lim := half - 40.0
	return p.clamp(Vector2(cx - lim, cz - lim), Vector2(cx + lim, cz + lim))
