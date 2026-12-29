class_name Effects
extends Node3D
# Tyre marks and tyre smoke.

const MARKS := 900
var marks := MultiMesh.new(); var at := 0; var last := {}; var puffs: Array[Sprite3D] = []; var life := {}; var speed := {}

func _init() -> void:
	var quad := PlaneMesh.new(); quad.size = Vector2.ONE
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.03, 0.03, 0.03, 0.6); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.vertex_color_use_as_albedo = true
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.cull_mode = BaseMaterial3D.CULL_DISABLED
	marks.transform_format = MultiMesh.TRANSFORM_3D; marks.use_colors = true; marks.mesh = quad; marks.instance_count = MARKS; marks.visible_instance_count = 0
	var o := MultiMeshInstance3D.new(); o.multimesh = marks; o.material_override = m; o.custom_aabb = AABB(Vector3.ONE * -1e5, Vector3.ONE * 2e5); o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(o)
	var g := Gradient.new(); g.set_color(0, Color(1, 1, 1, 0.55)); g.set_color(1, Color(1, 1, 1, 0)); g.add_point(0.5, Color(1, 1, 1, 0.22))
	var t := GradientTexture2D.new(); t.gradient = g; t.fill = GradientTexture2D.FILL_RADIAL; t.fill_from = Vector2(0.5, 0.5); t.fill_to = Vector2(1.0, 0.5)
	for i in 50:
		var s := Sprite3D.new(); s.texture = t; s.billboard = BaseMaterial3D.BILLBOARD_ENABLED; s.pixel_size = 1.0 / 64.0; s.visible = false; s.shaded = true; s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(s); puffs.append(s)

func update(dt: float, car: Car, on_road: bool, phys: Phys) -> void:
	if car and car.slip > 2.2:
		var power := minf((car.slip - 2.2) / 5.0, 1.0)
		for w in car.wheels:
			if w.front: continue
			var q := car.p + Car.ahead(car.heading) * w.at.y + Car.left(car.heading) * w.at.x
			var here := Vector3(q.x, phys.floor_at(q.x, q.y, car.y + 0.4) + 0.05, q.y)
			var was: Variant = last.get(w)
			if was != null and here.distance_to(was) < 0.25: continue
			if was != null and here.distance_to(was) < 3.0 and on_road: mark(was, here, power)
			last[w] = here
			if randf() < 0.5 * power + 0.1: puff(here, car, on_road)
	else: last.clear()
	for s in puffs:
		if not s.visible: continue
		life[s] -= dt
		if life[s] <= 0.0: s.visible = false; continue
		s.position += speed[s] * dt; speed[s] = speed[s] * exp(-1.5 * dt) + Vector3(0, 0.35 * dt, 0)
		s.scale += Vector3.ONE * dt * 1.9; s.modulate.a = minf(life[s], 1.0) * 0.5

func mark(a: Vector3, b: Vector3, power: float) -> void:
	var z := b - a; var x := Vector3.UP.cross(z).normalized() * 0.2
	marks.set_instance_transform(at % MARKS, Transform3D(x, Vector3.UP, z, (a + b) / 2.0))
	marks.set_instance_color(at % MARKS, Color(1, 1, 1, power))
	at += 1; marks.visible_instance_count = mini(at, MARKS)

func puff(p: Vector3, car: Car, on_road: bool) -> void:
	for s in puffs:
		if s.visible: continue
		s.visible = true; life[s] = 1.1 + randf() * 0.5; s.position = p + Vector3(0, 0.15, 0); s.scale = Vector3.ONE * 0.5
		s.modulate = Color("c4c2bd") if on_road else Color("a08c68") # dust when off the tarmac
		speed[s] = Vector3(car.v2.x * 0.12 + randf() - 0.5, 0.35, car.v2.y * 0.12 + randf() - 0.5)
		return
