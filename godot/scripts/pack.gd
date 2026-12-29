class_name Pack
# Reads the .pack files that tools/godot/export.mjs writes: meshes, materials and pictures, made on demand.

var head: Dictionary
var data: PackedByteArray
var base := 0
var made := {}

static func open(name: String) -> Pack:
	var file := FileAccess.open("res://data/%s.pack" % name, FileAccess.READ)
	if file == null: return null
	var size := file.get_32()
	var p := Pack.new()
	p.data = file.get_buffer(file.get_length() - 4).decompress(size, FileAccess.COMPRESSION_GZIP)
	if p.data.size() != size: return null
	var n := p.data.decode_u32(0)
	p.head = JSON.parse_string(p.data.slice(4, 4 + n).get_string_from_utf8())
	p.base = 4 + n
	return p

func raw(r: Array) -> PackedByteArray: return data.slice(base + int(r[0]), base + int(r[0]) + int(r[1]))
func floats(r: Array) -> PackedFloat32Array: return raw(r).to_float32_array()
func ints(r: Array) -> PackedInt32Array: return raw(r).to_int32_array()

static func transform(m: Array) -> Transform3D:
	return Transform3D(Vector3(m[0], m[1], m[2]), Vector3(m[4], m[5], m[6]), Vector3(m[8], m[9], m[10]), Vector3(m[12], m[13], m[14]))

func texture(i: int) -> Texture2D:
	if i < 0: return null
	var key := "t%d" % i
	if made.has(key): return made[key]
	var t: Dictionary = head.textures[i]
	var img := Image.new()
	if t.type == "png": img.load_png_from_buffer(raw([t.at, t.n]))
	else: img.load_webp_from_buffer(raw([t.at, t.n]))
	img.generate_mipmaps()
	made[key] = ImageTexture.create_from_image(img)
	return made[key]

func mesh(i: int) -> ArrayMesh:
	var key := "m%d" % i
	if made.has(key): return made[key]
	var m: Dictionary = head.meshes[i]
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var flags := 0
	a[Mesh.ARRAY_VERTEX] = raw(m.pos).to_vector3_array()
	a[Mesh.ARRAY_NORMAL] = raw(m.nor).to_vector3_array()
	a[Mesh.ARRAY_INDEX] = ints(m.idx)
	if m.has("uv"): a[Mesh.ARRAY_TEX_UV] = raw(m.uv).to_vector2_array()
	if m.has("uv2"): a[Mesh.ARRAY_TEX_UV2] = raw(m.uv2).to_vector2_array()
	if m.has("col"): a[Mesh.ARRAY_COLOR] = raw(m.col).to_color_array()
	if m.has("col8"):
		a[Mesh.ARRAY_CUSTOM0] = raw(m.col8)
		flags |= Mesh.ARRAY_CUSTOM_RGBA8_UNORM << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
	if m.has("cus"):
		a[Mesh.ARRAY_CUSTOM0] = floats(m.cus)
		flags |= Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT
	if m.has("bones"):
		a[Mesh.ARRAY_BONES] = ints(m.bones)
		a[Mesh.ARRAY_WEIGHTS] = floats(m.weights)
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, flags)
	made[key] = out
	return out

static func rgb(c: Array) -> Vector3: return Vector3(c[0], c[1], c[2])

func shader(name: String, values: Dictionary) -> ShaderMaterial:
	var s := ShaderMaterial.new()
	s.shader = load("res://shaders/%s.gdshader" % name)
	for k in values: if values[k] != null: s.set_shader_parameter(k, values[k])
	return s

func material(i: int) -> Material:
	var key := "a%d" % i
	if made.has(key): return made[key]
	var m: Dictionary = head.materials[i]
	var tint := rgb(m.color)
	var out: Material
	match m.sh:
		"facade":
			var L: Dictionary = m.layers
			var bytes := raw(L.buf)
			var layers: Array[Image] = []
			var n := int(L.w) * int(L.h) * 4
			for k in int(L.n):
				var img := Image.create_from_data(int(L.w), int(L.h), false, Image.FORMAT_RGBA8, bytes.slice(k * n, (k + 1) * n))
				img.generate_mipmaps()
				layers.append(img)
			var t := Texture2DArray.new()
			t.create_from_images(layers)
			out = shader("facade", { facade = t })
		"stone":
			out = shader("stone", { stone = texture(m.map), carve = texture(m.normal), tint = tint, size = Vector2(m.size[0], m.size[1]), bump = m.bump, rough = m.rough, metal = m.metal, lit = m.lit, stain = m.stain, drawn = m.drawn })
		"ground", "surface":
			out = shader(m.sh, { paint_map = texture(m.map) if m.has("map") else null, photo = texture(m.photo), bumps = texture(m.normal), steep = texture(m.steep) if m.has("steep") else null, tint = tint, size = m.size, bump = m.bump if int(m.normal) >= 0 else 0.0, walls = m.walls })
		"front": out = shader("front", { brick = texture(m.map), plaster = texture(m.normal) })
		"detail": out = shader("detail", { plaster = texture(m.map), lamps = m.night, room = 1.0 if m.room else 0.0, glow = rgb(m.glow) * 0.9 if m.has("glow") else Vector3.ZERO })
		"sign": out = shader("sign", { sheet = texture(m.map), cells = Vector2(m.sheet[0], m.sheet[1]) })
		"paint": out = shader("paint", { tint = tint })
		"dress": out = shader("dress", { skin = texture(m.map) if m.has("map") else null, tint = tint, kameez = rgb(m.kameez), shalwar = rgb(m.shalwar), vest = rgb(m.vest), shape = Vector4(m.cut[0], m.cut[1], m.cut[2], m.cut[3]) })
		_:
			var s := StandardMaterial3D.new()
			s.albedo_color = Color(tint.x, tint.y, tint.z).linear_to_srgb()
			s.vertex_color_use_as_albedo = m.vc
			s.roughness = m.rough
			s.metallic = m.metal
			s.metallic_specular = 0.4
			if m.two: s.cull_mode = BaseMaterial3D.CULL_DISABLED
			if m.has("map"): s.albedo_texture = texture(m.map)
			if m.has("normal"):
				s.normal_enabled = true
				s.normal_texture = texture(m.normal)
			if m.has("alpha"):
				s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
				s.albedo_color.a = m.alpha
			elif m.has("cut"):
				s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				s.alpha_scissor_threshold = m.cut
			if m.has("glow"):
				s.emission_enabled = true
				s.emission = Color(m.glow[0], m.glow[1], m.glow[2]).linear_to_srgb()
				if m.has("lit"):
					s.emission_operator = BaseMaterial3D.EMISSION_OP_MULTIPLY
					s.emission_texture = texture(m.lit)
			if m.has("flat"): s.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			out = s
	made[key] = out
	return out

# piece: [mesh, material, casts a shadow]
func piece(p: Array) -> MeshInstance3D:
	var o := MeshInstance3D.new()
	o.mesh = mesh(p[0])
	o.material_override = material(p[1])
	o.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if p[2] else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return o
