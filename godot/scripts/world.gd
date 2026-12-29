class_name World
extends Node3D
# Puts a city on screen: buildings, roads, furniture, trees, grass, sky and the time of day.

const TIMES := [
	{ name = "Afternoon", night = 0.0, from = Vector2(52, -38), sun = Color("ffe2b8"), power = 1.65, fill = Color("bccbd8"), fill_power = 0.68, fog = Color("b4c6d2"), haze = 0.00016, high = Color("3f74b8"), low = Color("cfdfea"), glow = Color("ffe9c4"), bright = 1.7, trees = 1.0, exposure = 0.56 },
	{ name = "Sunset", night = 0.3, from = Vector2(83, -62), sun = Color("ff9450"), power = 1.4, fill = Color("b9a2ab"), fill_power = 0.6, fog = Color("c79a80"), haze = 0.00028, high = Color("4b5f94"), low = Color("f0b083"), glow = Color("ffb070"), bright = 1.0, trees = 0.6, exposure = 0.6 },
	{ name = "Night", night = 1.0, from = Vector2(40, 30), sun = Color("9db4e0"), power = 0.28, fill = Color("68789c"), fill_power = 0.5, fog = Color("10151f"), haze = 0.0005, high = Color("0a0f1c"), low = Color("182030"), glow = Color("405070"), bright = 1.0, trees = 0.13, exposure = 0.95 },
]
const CELL := 5.0 # grass squares
const REACH := 7
const TUFTS := 46

var phys: Phys; var roads: Roads; var pack: Pack
var rows := Rows.new(); var sun := DirectionalLight3D.new(); var env := Environment.new(); var sky: ShaderMaterial; var time := 0
var trees: Array[Rows.Kind] = []; var cards: Array[ShaderMaterial] = []
var grass := MultiMesh.new(); var cells := {}; var free: Array[int] = []; var bare: Array[PackedVector2Array] = []

func setup(p: Pack, ph: Phys, r: Roads, tell: Callable) -> void:
	pack = p; phys = ph; roads = r
	make_light()
	await tell.call("Raising the buildings", 0.45)
	var n := 0
	for s: Array in p.head.statics:
		var o := p.piece(s)
		o.transform = Pack.transform(s[3])
		add_child(o)
		n += 1
		if n % 120 == 0: await tell.call("Raising the buildings", 0.45 + 0.25 * n / p.head.statics.size())
	await tell.call("Furnishing the streets", 0.7)
	add_child(rows)
	rows.setup(p)
	await tell.call("Planting trees", 0.85)
	plant()
	sow()
	set_time(0)

func make_light() -> void:
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 110.0
	sun.directional_shadow_split_1 = 0.2
	sun.shadow_bias = 0.05; sun.shadow_normal_bias = 1.2
	sun.light_angular_distance = 0.0
	add_child(sun)
	sky = pack.shader("sky", {})
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new(); env.sky.sky_material = sky; env.sky.radiance_size = Sky.RADIANCE_SIZE_64
	env.sky.process_mode = Sky.PROCESS_MODE_QUALITY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES; env.tonemap_white = 6.0
	env.fog_enabled = true; env.fog_sky_affect = 0.0; env.fog_sun_scatter = 0.1
	var we := WorldEnvironment.new(); we.environment = env
	add_child(we)

func set_time(i: int) -> void:
	time = i % TIMES.size()
	var T: Dictionary = TIMES[time]
	# Colours of the sky are used as radiance, so no exposure trickery is needed there.
	RenderingServer.global_shader_parameter_set("night", T.night)
	var a := deg_to_rad(T.from.x); var b := deg_to_rad(T.from.y)
	var dir := Vector3(sin(a) * sin(b), cos(a), sin(a) * cos(b))
	sun.look_at_from_position(dir, Vector3.ZERO)
	sun.light_color = T.sun; sun.light_energy = T.power
	env.ambient_light_color = T.fill; env.ambient_light_energy = T.fill_power
	env.fog_light_color = T.fog; env.fog_density = T.haze
	env.tonemap_exposure = T.exposure
	for k: String in ["high", "low", "bright"]: sky.set_shader_parameter(k, T[k])
	sky.set_shader_parameter("sun_tint", T.glow)
	sky.set_shader_parameter("land", Color("6b6a58") if time < 2 else Color("0c0f14"))
	for c in cards: c.set_shader_parameter("dim", T.trees)
	rows.show_night(T.night > 0.0)

func plant() -> void:
	for t: Dictionary in pack.head.trees:
		var data := pack.floats(t.data)
		var leaf := pack.shader("leaf", { leaves = pack.texture(pack.head.materials[int(t.leaf[1])].map) })
		var bark: StandardMaterial3D = pack.material(t.trunk[1])
		trees.append(rows.add("tree", [[pack.mesh(t.leaf[0]), leaf, true], [pack.mesh(t.trunk[0]), bark, true]], data, pack.ints(t.cells), 110.0, int(t.cap), false, false))
		# Far away every tree is one card with a picture of the real one.
		var img := Image.create_from_data(256, 256, false, Image.FORMAT_RGBA8, pack.raw(t.card)); img.generate_mipmaps()
		var far := pack.shader("treefar", { card = ImageTexture.create_from_image(img), near = 110.0 })
		cards.append(far)
		var quad := QuadMesh.new(); quad.size = Vector2(t.w, t.h); quad.center_offset = Vector3(0, t.h / 2.0, 0)
		for c: Array in t.chunks:
			var part := data.slice(int(c[0]) * 16, (int(c[0]) + int(c[1])) * 16)
			var m := MultiMesh.new(); m.transform_format = MultiMesh.TRANSFORM_3D; m.use_colors = true; m.mesh = quad; m.instance_count = int(c[1]); m.buffer = part
			var o := MultiMeshInstance3D.new(); o.multimesh = m; o.material_override = far; o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var box := AABB(Vector3(part[3], part[7], part[11]), Vector3.ZERO)
			for i in range(0, part.size(), 16): box = box.expand(Vector3(part[i + 3], part[i + 7], part[i + 11]))
			o.custom_aabb = box.grow(16.0)
			add_child(o)

# Trunks are thin circles, checked here and not kept as solids. Returns the push.
func trunks(p: Vector2, r: float) -> Vector2:
	var out := Vector2.ZERO; var a := floori(p.x / 25.0); var b := floori(p.y / 25.0)
	for k in trees:
		for i in range(a - 1, a + 2): for j in range(b - 1, b + 2):
			var c: Variant = k.cells.get(i * 4096 + j)
			if c == null: continue
			for n in range(c.x, c.x + c.y):
				var d := p - Vector2(k.data[n * 16 + 3], k.data[n * 16 + 11]); var gap := r + 0.25 * k.data[n * 16 + 15]; var l := d.length()
				if l < gap and l > 1e-4: d *= (gap - l) / l; p += d; out += d
	return out

# ---- Grass ----
func sow() -> void:
	for a: Array in pack.head.bare:
		var poly := PackedVector2Array()
		for i in range(0, a.size(), 2): poly.append(Vector2(a[i], a[i + 1]) / 10.0)
		bare.append(poly)
	var g: Array = pack.head.grass; var slots := (REACH * 2 + 1) ** 2
	grass.transform_format = MultiMesh.TRANSFORM_3D; grass.use_colors = true; grass.mesh = pack.mesh(g[0]); grass.instance_count = slots * TUFTS
	var o := MultiMeshInstance3D.new(); o.multimesh = grass; o.custom_aabb = AABB(Vector3.ONE * -1e5, Vector3.ONE * 2e5); o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	o.material_override = pack.shader("leaf", { leaves = pack.texture(pack.head.materials[int(g[1])].map), grass = true })
	add_child(o)
	for i in slots: free.append(i)
	var none := Transform3D(Basis.from_scale(Vector3.ONE * 0.001), Vector3(0, -500, 0))
	for i in slots * TUFTS: grass.set_instance_transform(i, none)

func grows(x: float, z: float, y: float) -> bool:
	roads.nearest(x, z)
	if roads.gap < 0.35: return false
	phys.collide(Vector2(x, z), 0.4, y, 1.0)
	if phys.push != Vector2.ZERO or phys.floor_at(x, z, y + 60.0) > y + 0.05: return false
	for b in bare: if Geometry2D.is_point_in_polygon(Vector2(x, z), b): return false
	return true

func grow(at: Vector2, all := false) -> void:
	var c := Vector2i((at / CELL).floor())
	for k: Vector2i in cells.keys():
		if maxi(absi(k.x - c.x), absi(k.y - c.y)) > REACH: free.append(cells[k]); cells.erase(k)
	var left := 1000 if all else 2
	for ring in REACH + 1:
		for j in range(-ring, ring + 1):
			for i in range(-ring, ring + 1, 1 if absi(j) == ring else maxi(ring * 2, 1)):
				var k := c + Vector2i(i, j)
				if left <= 0: return
				if cells.has(k) or free.is_empty(): continue
				var slot: int = free.pop_back()
				cells[k] = slot; left -= 1
				var r := RandomNumberGenerator.new(); r.seed = hash(k)
				for n in TUFTS:
					var x := (k.x + r.randf()) * CELL; var z := (k.y + r.randf()) * CELL; var y := phys.terrain(x, z); var s := 0.55 + r.randf() * 0.75; var tone := 0.6 + r.randf() * 0.35; var turn := r.randf() * TAU; var tall := s * (0.7 + r.randf() * 0.5)
					var ok := grows(x, z, y)
					grass.set_instance_transform(slot * TUFTS + n, Transform3D(Basis(Vector3.UP, turn).scaled_local(Vector3(s, tall, s) if ok else Vector3.ONE * 0.001), Vector3(x, y - 0.015 if ok else -500.0, z)))
					grass.set_instance_color(slot * TUFTS + n, Color(tone, tone * 0.98, tone * 0.85))
