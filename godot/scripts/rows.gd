class_name Rows
extends Node3D
# Hundreds of thousands of house fronts, lamps, signs and trees: one MultiMesh per kind, refilled from ready-made rows of 25 m squares near the player.

const CELL := 25.0
const ROW := 16 # floats: a 3x4 transform and four more for tint or sign cell

class Kind:
	var name: String; var nodes: Array[MultiMeshInstance3D] = []; var multi: Array[MultiMesh] = []
	var data: PackedFloat32Array; var cells := {}; var reach: float; var cap: int; var ahead: bool; var night: bool

var kinds: Array[Kind] = []
var at := Vector2(1e9, 0); var yaw := 0.0
var queue: Array[Kind] = []

func add(name: String, parts: Array, data: PackedFloat32Array, cells: PackedInt32Array, reach: float, cap: int, ahead: bool, custom: bool) -> Kind:
	var k := Kind.new()
	k.name = name; k.data = data; k.reach = reach; k.cap = cap; k.ahead = ahead; k.night = name.ends_with("glow")
	for i in range(0, cells.size(), 3): k.cells[cells[i]] = Vector2i(cells[i + 1], cells[i + 2])
	for part: Array in parts:
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_3D
		m.use_colors = not custom; m.use_custom_data = custom
		m.mesh = part[0]
		var o := MultiMeshInstance3D.new()
		o.multimesh = m
		o.material_override = part[1]
		o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if part[2] else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		o.custom_aabb = AABB(Vector3(-1e5, -1e4, -1e5), Vector3(2e5, 2e4, 2e5))
		add_child(o)
		k.nodes.append(o); k.multi.append(m)
	kinds.append(k)
	return k

func setup(p: Pack) -> void:
	for name: String in p.head.kinds:
		var k: Dictionary = p.head.kinds[name]
		var custom := false; var parts := []
		for q: Array in k.parts:
			var sh: String = p.head.materials[int(q[1])].sh
			if sh in ["front", "detail", "sign"]: custom = true
			parts.append([p.mesh(q[0]), p.material(q[1]), k.shadow])
		if name.ends_with("glow"): for q: Array in parts: q[1] = p.shader("glow", {})
		add(name, parts, p.floats(k.data), p.ints(k.cells), k.reach, int(k.cap), k.ahead, custom)

func show_night(on: bool) -> void:
	for k in kinds: if k.night: for o in k.nodes: o.visible = on

# Heavy kinds are only drawn in front of the camera, so turning round refills them too.
func update(p: Vector2, facing: float, all := false) -> void:
	var moved := p.distance_to(at) > 10.0
	if moved or absf(angle_difference(facing, yaw)) > 0.3:
		if moved: at = p
		yaw = facing
		for k in kinds: if (moved or k.ahead) and not queue.has(k): queue.append(k)
	# A few kinds each frame keeps the refill out of sight.
	var left := kinds.size() if all else 5
	while left > 0 and queue.size(): fill(queue.pop_front()); left -= 1

func fill(k: Kind) -> void:
	var span := ceili(k.reach / CELL); var cx := floori(at.x / CELL); var cz := floori(at.y / CELL)
	var look := Vector2(sin(yaw), cos(yaw)); var found: Array[Vector3i] = []; var room := (k.reach + 18.0) * (k.reach + 18.0)
	for i in range(cx - span, cx + span + 1):
		for j in range(cz - span, cz + span + 1):
			var c: Variant = k.cells.get(i * 4096 + j)
			if c == null: continue
			var d := Vector2((i + 0.5) * CELL, (j + 0.5) * CELL) - at
			var far := d.length_squared()
			if far > room: continue
			if k.ahead and far > 1300.0 and d.dot(look) < sqrt(far) * 0.32 - 18.0: continue
			found.append(Vector3i(int(far), c.x, c.y))
	# Nearest squares first, so that a full buffer only ever drops the farthest things.
	found.sort()
	var rows := PackedFloat32Array(); var n := 0
	for f in found:
		if n + f.z > k.cap * 2: break
		rows.append_array(k.data.slice(f.y * ROW, (f.y + f.z) * ROW)); n += f.z
	for m in k.multi:
		m.instance_count = n
		if n: m.buffer = rows
