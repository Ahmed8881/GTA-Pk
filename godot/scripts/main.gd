extends Node
# Login, city choice, then the game itself: input, camera, getting in and out, screen display.

# A start-screen gate for one player, not real security.
const USER := "ahmed"
const PASS := "5bcdf4e91bc064c5cd516237201d3cd1afc0a42885ed6af4a81a90081de145a8"
const GOLD := Color("d8a83c")
const KEYS := {
	forward = [KEY_W, KEY_UP], back = [KEY_S, KEY_DOWN], left = [KEY_A, KEY_LEFT], right = [KEY_D, KEY_RIGHT], run = [KEY_SHIFT], jump = [KEY_SPACE],
	use = [KEY_E, KEY_F], view = [KEY_V], time = [KEY_T], horn = [KEY_H], home = [KEY_R], keys = [KEY_K],
}
const PAD := { jump = JOY_BUTTON_A, use = JOY_BUTTON_Y, view = JOY_BUTTON_BACK, horn = JOY_BUTTON_LEFT_STICK, time = JOY_BUTTON_DPAD_UP, run = JOY_BUTTON_X }

static var known := false # stays logged in when changing city

var shared: Pack; var city_pack: Pack; var city: City; var phys := Phys.new(); var roads := Roads.new(); var world: World
var cars: Array[Car] = []; var bodies := []; var blocking := []; var plates: Texture2D
var player: Person; var car: Car; var traffic := Traffic.new(); var crowd := Crowd.new(); var sound := Sound.new(); var effects: Effects
var camera := Camera3D.new(); var playing := false; var indoors := false
var yaw := 0.0; var tilt := 0.12; var dist := 4.0; var idle := 9.0; var now := 4.0; var first := false; var bob := 0.0
var ui := CanvasLayer.new(); var screen: Control; var hud: Control; var pause: Control
var place_l: Label; var speed_l: Label; var hint_l: Label; var keys_l: Control; var map: ColorRect; var arrow: Polygon2D
var clock := 0.0; var slow := 0.0; var frames := 0; var before := 0.0

func _ready() -> void:
	seed(int(Time.get_unix_time_from_system()))
	process_mode = Node.PROCESS_MODE_ALWAYS
	if not InputMap.has_action("use"): bind()
	add_child(ui); add_child(sound)
	var font := SystemFont.new(); font.font_names = ["Segoe UI", "Noto Sans", "Arial"]
	var bold := SystemFont.new(); bold.font_names = font.font_names; bold.font_weight = 600
	var th := Theme.new(); th.default_font = font; th.default_font_size = 17
	th.set_font("font", "Button", bold)
	for s: Array in [["normal", GOLD], ["hover", GOLD.lightened(0.15)], ["pressed", GOLD.darkened(0.15)], ["disabled", Color("7d8584")]]: th.set_stylebox(s[0], "Button", box(s[1], 4, 12))
	for s: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_disabled_color"]: th.set_color(s, "Button", Color("1c1605"))
	var ring := box(Color.TRANSPARENT, 5, 0); ring.set_border_width_all(3); ring.border_color = Color("f7e3ad"); ring.set_expand_margin_all(3)
	th.set_stylebox("focus", "Button", ring); th.set_stylebox("focus", "LineEdit", ring)
	th.set_stylebox("normal", "LineEdit", box(Color("f7f4ec"), 4, 11)); th.set_color("font_color", "LineEdit", Color("14201f")); th.set_color("caret_color", "LineEdit", Color("14201f"))
	th.set_color("font_color", "Label", Color("f7f4ec"))
	screen = Control.new(); screen.theme = th; screen.set_anchors_preset(Control.PRESET_FULL_RECT); ui.add_child(screen)
	hud = Control.new(); hud.theme = th; hud.set_anchors_preset(Control.PRESET_FULL_RECT); hud.mouse_filter = Control.MOUSE_FILTER_IGNORE; hud.visible = false; ui.add_child(hud)
	backdrop()
	if known: choose()
	else: login()

func bind() -> void:
	for a: String in KEYS:
		InputMap.add_action(a, 0.3)
		for k: int in KEYS[a]:
			var e := InputEventKey.new(); e.physical_keycode = k as Key; InputMap.action_add_event(a, e)
		if PAD.has(a): var b := InputEventJoypadButton.new(); b.button_index = PAD[a]; InputMap.action_add_event(a, b)
	for q: Array in [["left", JOY_AXIS_LEFT_X, -1.0], ["right", JOY_AXIS_LEFT_X, 1.0], ["forward", JOY_AXIS_LEFT_Y, -1.0], ["back", JOY_AXIS_LEFT_Y, 1.0], ["forward", JOY_AXIS_TRIGGER_RIGHT, 1.0], ["back", JOY_AXIS_TRIGGER_LEFT, 1.0]]:
		var m := InputEventJoypadMotion.new(); m.axis = q[1]; m.axis_value = q[2]; InputMap.action_add_event(q[0], m)

# ---- Screens ----
func box(c: Color, r: int, pad: int) -> StyleBoxFlat:
	var b := StyleBoxFlat.new(); b.bg_color = c; b.set_corner_radius_all(r); b.set_content_margin_all(pad)
	return b

func text(s: String, size: int, tone := Color("f7f4ec")) -> Label:
	var l := Label.new(); l.text = s; l.add_theme_font_size_override("font_size", size); l.add_theme_color_override("font_color", tone)
	return l

func backdrop() -> void:
	var g := Gradient.new(); g.set_color(0, Color("22343c")); g.set_color(1, Color("b59a6c")); g.add_point(0.62, Color("6d7f80"))
	var t := GradientTexture2D.new(); t.gradient = g; t.fill_to = Vector2(0, 1)
	var r := TextureRect.new(); r.texture = t; r.set_anchors_preset(Control.PRESET_FULL_RECT); r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; screen.add_child(r)

func clear() -> void:
	for c in screen.get_children().slice(1): c.queue_free()

func login() -> void:
	var p := PanelContainer.new(); var b := box(Color(0.078, 0.118, 0.133, 0.85), 6, 30); b.border_width_top = 4; b.border_color = GOLD
	p.add_theme_stylebox_override("panel", b)
	p.set_anchors_and_offsets_preset(Control.PRESET_CENTER_LEFT); p.offset_left = 90; p.grow_vertical = Control.GROW_DIRECTION_BOTH; p.custom_minimum_size.x = 350
	var v := VBoxContainer.new(); v.add_theme_constant_override("separation", 8); p.add_child(v)
	v.add_child(text("Pakistan", 42)); v.add_child(text("Walk, ride and drive through its cities", 16, Color("c8d0cf")))
	v.add_child(text("Username", 15)); var user := LineEdit.new(); v.add_child(user)
	v.add_child(text("Password", 15)); var word := LineEdit.new(); word.secret = true; word.keep_editing_on_text_submit = true; v.add_child(word)
	var wrong := text("", 15, Color("ffb4a4")); v.add_child(wrong)
	var go := Button.new(); go.text = "Log in"; v.add_child(go)
	var enter := func(_t := "") -> void:
		if check(user.text, word.text): known = true; choose()
		else: wrong.text = "Wrong username or password."; word.grab_focus(); word.edit(); word.select_all()
	go.pressed.connect(enter); word.text_submitted.connect(enter); user.text_submitted.connect(func(_t: String) -> void: word.grab_focus())
	screen.add_child(p); user.grab_focus()

static func check(user: String, word: String) -> bool:
	return user.strip_edges().to_lower() == USER and word.replace(" ", "").sha256_text() == PASS

func choose() -> void:
	clear()
	var v := VBoxContainer.new(); v.set_anchors_and_offsets_preset(Control.PRESET_CENTER); v.grow_horizontal = Control.GROW_DIRECTION_BOTH; v.grow_vertical = Control.GROW_DIRECTION_BOTH; v.add_theme_constant_override("separation", 10)
	v.add_child(text("Where do you want to go?", 40)); var note := text("Pick a city. Only that one is loaded.", 17, Color("dfe5e2")); v.add_child(note)
	var h := HBoxContainer.new(); h.add_theme_constant_override("separation", 24); v.add_child(h)
	for c: Array in [["lahore", "Lahore", "Minar-e-Pakistan, Azadi Chowk and the Walled City"], ["islamabad", "Islamabad", "Faisal Mosque, Blue Area and Centaurus"]]:
		var b := Button.new(); b.custom_minimum_size = Vector2(470, 356); b.tooltip_text = c[1]
		for s: String in ["normal", "hover", "pressed", "disabled"]:
			var st := box(Color(0.078, 0.125, 0.122, 0.92), 6, 0)
			if s != "normal" and s != "disabled": st.set_border_width_all(3); st.border_color = GOLD
			b.add_theme_stylebox_override(s, st)
		var inner := VBoxContainer.new(); inner.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 3); inner.mouse_filter = Control.MOUSE_FILTER_IGNORE; b.add_child(inner)
		var img := Image.new(); img.load_webp_from_buffer(FileAccess.get_file_as_bytes("res://data/%s.card" % c[0]))
		var t := TextureRect.new(); t.texture = ImageTexture.create_from_image(img); t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; t.custom_minimum_size.y = 262; t.mouse_filter = Control.MOUSE_FILTER_IGNORE; inner.add_child(t)
		for l: Label in [text("  " + c[1], 27), text("   " + c[2], 15, Color("c8d0cf"))]: inner.add_child(l)
		b.pressed.connect(func() -> void: start(c[0]))
		h.add_child(b)
	screen.add_child(v); (h.get_child(0) as Button).grab_focus()

# ---- Loading ----
func start(name_: String) -> void:
	clear()
	var v := VBoxContainer.new(); v.set_anchors_and_offsets_preset(Control.PRESET_CENTER); v.grow_horizontal = Control.GROW_DIRECTION_BOTH; v.custom_minimum_size.x = 460; v.add_theme_constant_override("separation", 14)
	v.add_child(text(name_.capitalize(), 40)); var l := text("Opening the map", 17); v.add_child(l)
	var bar := ProgressBar.new(); bar.show_percentage = false; bar.max_value = 1.0; bar.custom_minimum_size.y = 8; bar.add_theme_stylebox_override("background", box(Color(0, 0, 0, 0.35), 4, 0)); bar.add_theme_stylebox_override("fill", box(GOLD, 4, 0)); v.add_child(bar)
	screen.add_child(v)
	var tell := func(s: String, k: float) -> void:
		l.text = s; bar.value = k
		await get_tree().process_frame
		await get_tree().process_frame
	await tell.call("Opening the map", 0.05)
	shared = Pack.open("shared"); city_pack = Pack.open(name_)
	if shared == null or city_pack == null:
		l.text = "The files in godot/data are missing or damaged. Run: node tools/godot/export.mjs"
		return
	await tell.call("Laying out the streets", 0.25)
	var H := city_pack.head
	city = City.new(name_, H.places); phys.setup(city_pack); roads.setup(city_pack, phys)
	plates = city_pack.texture(H.plates)
	world = World.new(); world.process_mode = Node.PROCESS_MODE_PAUSABLE; add_child(world); world.add_child(camera); effects = Effects.new(); world.add_child(effects)
	await world.setup(city_pack, phys, roads, tell)
	await tell.call("Starting the engines", 0.93)
	var i := 0
	for q: Array in H.parked:
		var c := make_car(q[0], i)
		c.place(Vector2(q[1], q[2]), q[3], phys); i += 1
	player = Person.new().build(shared, shared.head.look, "walk"); world.add_child(player)
	traffic.setup(self, 26); crowd.setup(self, 20)
	make_hud()
	respawn()
	camera.far = 7500.0; camera.current = true
	world.rows.update(player.p, yaw, true); world.grow(player.p, true)
	step(0.01)
	# A few frames behind the curtain, so that shaders are ready before the player looks.
	await tell.call("Almost there", 1.0)
	for k in 6: await get_tree().process_frame
	screen.visible = false; hud.visible = true; playing = true
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func make_car(type: String, n: int) -> Car:
	var c := Car.new().build(shared, type, n, plates)
	cars.append(c); bodies.append(c)
	if c.rear: bodies.append(c.rear)
	world.add_child(c)
	return c

func respawn() -> void:
	var s: Dictionary = city_pack.head.spawn
	leave(true)
	player.p = Vector2(s.x, s.z); player.y = s.y; player.heading = s.heading; player.vy = 0.0; player.v = 0.0; player.grounded = true
	yaw = s.heading; tilt = 0.02; now = 1.0
	blocking = []
	traffic.update(0.01, player.p, true); crowd.update(0.01, player.p, true)

# ---- Input ----
func _unhandled_input(e: InputEvent) -> void:
	if not playing: return
	if e.is_action_pressed("ui_cancel"): hold(not get_tree().paused); return
	if get_tree().paused:
		if e is InputEventMouseButton and e.pressed: hold(false)
		return
	if e is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED: look(e.relative * Vector2(0.0024, 0.002))
	elif e is InputEventMouseButton and e.pressed:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP: dist = maxf(dist - 0.5, 2.2)
		if e.button_index == MOUSE_BUTTON_WHEEL_DOWN: dist = minf(dist + 0.5, 9.0)

func look(d: Vector2) -> void: yaw -= d.x; tilt = clampf(tilt + d.y, -0.55, 1.2); idle = 0.0

func hold(on: bool) -> void:
	get_tree().paused = on; pause.visible = on
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if on else Input.MOUSE_MODE_CAPTURED
	if on: sound.hush()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and playing and not get_tree().paused and not OS.has_feature("movie") and DisplayServer.get_name() != "headless" and not get_meta("watched", false): hold(true)

# ---- Getting in and out ----
func nearest_car() -> Car:
	var best: Car = null; var d := 2.2
	for c in cars:
		var q := c.p.distance_to(player.p) - c.length / 2.0
		if c.visible and q < d and absf(c.y - player.y) < 2.0: d = q; best = c
	return best

func enter(c: Car) -> void:
	c.mode = "player"; c.nudge = Vector2.ZERO; c.mount(shared, 0); car = c
	player.visible = false
	yaw = c.heading; idle = 9.0; tilt = 0.16
	sound.door()

func leave(force := false) -> void:
	if car == null or (not force and absf(car.speed()) > 7.0): return
	car.body.visible = true
	# Right-hand drive: step out on the right unless something is in the way.
	for side: float in ([1.0, -1.0] if car.bike or car.kind == "bus" else [-1.0, 1.0]):
		player.p = car.p + Car.left(car.heading) * side * (car.half + 0.6); player.y = phys.floor_at(player.p.x, player.p.y, car.y + 0.3)
		if not phys.blocked(player.p.x, player.p.y, player.y + 1.0): break
	player.heading = car.heading; player.v = 0.0; player.vy = 0.0; player.grounded = true; player.visible = true
	car.mode = "parked"; car.v2 = Vector2.ZERO; car.locked = false; car.burn = 0.0; car.slip = 0.0; car.mount(shared, -1)
	if car.bike: car.stand()
	car = null
	sound.hush(); sound.door()

# ---- Every frame ----
func _process(dt: float) -> void:
	if not playing or get_tree().paused: return
	step(minf(dt, 0.05))
	adapt(dt)

func step(dt: float) -> void:
	var move := Vector2(Input.get_axis("right", "left"), Input.get_axis("back", "forward"))
	var stick := Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
	if stick.length() > 0.2: look(stick * dt * 2.6)
	if Input.is_action_just_pressed("use"):
		var c := null if car else nearest_car()
		if c: enter(c)
		else: leave()
	if Input.is_action_just_pressed("home"): respawn()
	if Input.is_action_just_pressed("time"): world.set_time(world.time + 1)
	if Input.is_action_just_pressed("view"): first = not first
	if Input.is_action_just_pressed("keys"): keys_l.visible = not keys_l.visible
	if car:
		car.drive(dt, move.y, move.x, Input.is_action_pressed("jump"), self)
		player.p = car.p; player.y = car.y
	else: player.walk_about(dt, move, Input.is_action_pressed("run"), Input.is_action_just_pressed("jump"), yaw, self)
	sound.horn(car != null and Input.is_action_pressed("horn"))
	var f := player.p
	blocking = []
	for c in cars: if c.visible and c.p.distance_squared_to(f) < 211600.0: blocking.append(c)
	if car == null: blocking.append(player)
	for q in crowd.people: if q.visible and not q.worships: blocking.append(q)
	traffic.update(dt, f); crowd.update(dt, f)
	indoors = city.indoors(f)
	var on_road := false
	if car: roads.nearest(f.x, f.y, true); on_road = roads.gap < 0.5
	effects.update(dt, car, on_road, phys)
	sound.update(dt, car, move.y if car else 0.0, indoors)
	follow(dt)
	var night: bool = World.TIMES[world.time].night > 0.0
	for c in cars:
		if c.mode == "parked": c.visible = c.p.distance_to(f) < 500.0
		c.detail(camera.position.distance_to(c.position))
		c.lamps(shared, night and c.mode != "parked")
	show_hud(dt)
	var a := -camera.basis.z
	world.rows.update(f, atan2(a.x, a.z)); world.grow(f)

func follow(dt: float) -> void:
	idle += dt
	var at := car.p if car else player.p; var y := car.y if car else player.y; var h := car.heading if car else player.heading; var fast := car.speed() if car else 0.0
	if car == null: player.visible = not first
	camera.near = 0.08 if first else 0.25
	if car:
		car.body.visible = not (first and car.kind == "bus")
		if car.rider: car.rider.visible = not first or car.bike; Person.show_head(car.rider, not first)
	if first:
		if car and idle > 1.2: yaw += angle_difference(yaw, h) * (1.0 - exp(-7.0 * dt)); tilt += ((0.3 if car.bike else 0.04) - tilt) * (1.0 - exp(-3.0 * dt))
		# Eyes at head height with a gentle step bob, or in the driver's seat (on the right in Pakistan).
		bob += 0.0 if car else player.v * dt * (2.5 if player.v > 3.0 else 4.25)
		var k := 0.0 if car else minf(player.v / 2.0, 1.0); var sway := sin(bob) * 0.014 * k; var seat := Vector3(0, 1.66 + sin(bob * 2.0) * 0.022 * k, 0.12)
		if car: seat = Vector3(0, car.T.seat + 0.8, 0.1) if car.bike else Vector3(-0.7, 2.1, car.T.seatZ) if car.kind == "bus" else Pack.rgb(car.T.eye) if car.T.get("eye") else Vector3(-car.half * 0.42, 0.98, 0.1)
		if car and not car.bike and car.kind != "bus" and car.T.get("eye"): seat.x = -absf(seat.x) if seat.x != 0.0 else 0.0
		var q := at + Car.left(h) * seat.x + Car.ahead(h) * seat.z
		camera.position = Vector3(q.x - cos(yaw) * sway, y + seat.y, q.y + sin(yaw) * sway)
		camera.look_at(camera.position + Vector3(sin(yaw) * cos(tilt), -sin(tilt), cos(yaw) * cos(tilt)))
		if car: camera.rotate_object_local(Vector3.BACK, car.roll + car.lean)
		camera.fov = 70.0 + minf(absf(fast) * 0.2, 10.0)
		return
	if car and idle > 1.2 and absf(fast) > 2.0:
		# Drift back behind the car once the mouse has been still for a moment.
		yaw += angle_difference(yaw, h + (PI if fast < -2.0 else 0.0)) * minf(dt * 3.0, 1.0); tilt += (0.16 - tilt) * minf(dt * 2.0, 1.0)
	var high := 1.55; var reach := dist
	if car: high = 2.6 if car.kind == "bus" else 1.25; reach += (0.4 if car.bike else 2.6) + maxf(car.length - 5.0, 0.0) * 0.9 + absf(fast) * 0.035
	var aim := Vector3(at.x, y + high, at.y); var back := Vector3(-sin(yaw) * cos(tilt), sin(tilt), -cos(yaw) * cos(tilt)); var d := 0.4
	while d < reach:
		var q := aim + back * d
		if q.y < phys.terrain(q.x, q.z) + 0.3 or phys.blocked(q.x, q.z, q.y): break
		d += 0.25
	now = minf(minf(now + dt * 8.0, maxf(d - 0.3, 0.5)), reach)
	var eye := aim + back * now; eye.y = maxf(eye.y, y + 0.25)
	# Look slightly over the shoulder on foot so the player does not block the view.
	if car == null: var o := Vector3(-cos(yaw), 0, sin(yaw)) * 0.35; aim += o; eye += o
	camera.look_at_from_position(eye, aim)
	camera.fov += (62.0 + minf(absf(fast) * 0.35, 16.0) - camera.fov) * minf(dt * 4.0, 1.0)

# Trades resolution for smoothness on slower machines, but only while that actually helps.
func adapt(dt: float) -> void:
	if dt > 0.2: return
	slow += dt * 1000.0; frames += 1
	if frames < 90: return
	var avg := slow / frames; var view := get_viewport(); slow = 0.0; frames = 0
	if before > 0.0 and before < INF and avg > before * 0.93: view.scaling_3d_scale = minf(view.scaling_3d_scale / 0.85, 1.0); before = INF
	elif avg > 21.0 and view.scaling_3d_scale > 0.55 and before != INF: before = avg; view.scaling_3d_scale *= 0.85
	elif before != INF: before = 0.0

# ---- Screen display ----
func make_hud() -> void:
	var M: Dictionary = city_pack.head.minimap
	map = ColorRect.new(); map.material = city_pack.shader("map", { city = city_pack.texture(M.map) }); map.size = Vector2(206, 206); map.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_KEEP_SIZE, 22); hud.add_child(map)
	arrow = Polygon2D.new(); arrow.polygon = PackedVector2Array([Vector2(0, -11), Vector2(8, 9), Vector2(0, 5), Vector2(-8, 9)]); arrow.color = Color("e23d2e"); arrow.position = Vector2(103, 103 * 1.18); map.add_child(arrow)
	place_l = text("", 22); place_l.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT); place_l.position += Vector2(246, -58)
	speed_l = text("", 46); speed_l.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT); speed_l.grow_horizontal = Control.GROW_DIRECTION_BEGIN; speed_l.grow_vertical = Control.GROW_DIRECTION_BEGIN; speed_l.offset_right = -28; speed_l.offset_bottom = -20
	hint_l = text("", 18); hint_l.add_theme_stylebox_override("normal", box(Color(0.078, 0.118, 0.133, 0.78), 4, 9)); hint_l.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM); hint_l.grow_horizontal = Control.GROW_DIRECTION_BOTH; hint_l.position.y -= 130
	var keys := RichTextLabel.new(); keys.bbcode_enabled = true; keys.fit_content = true; keys.mouse_filter = Control.MOUSE_FILTER_IGNORE
	keys.text = "[center]"
	for k: Array in [["W A S D", "move"], ["Mouse", "look"], ["Shift", "run"], ["Space", "jump / handbrake"], ["E", "enter or leave"], ["V", "first person"], ["T", "time of day"], ["H", "horn"], ["R", "back to start"], ["K", "hide keys"], ["Esc", "pause"]]: keys.text += "[color=#f0c866]%s[/color] %s    " % k
	keys.add_theme_font_size_override("normal_font_size", 14); keys.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.55)); keys.add_theme_constant_override("outline_size", 4)
	keys.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE); keys.offset_top = 12; keys_l = keys; hud.add_child(keys)
	var credit := text("Map data © OpenStreetMap contributors", 11, Color(1, 1, 1, 0.75)); credit.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT); credit.grow_horizontal = Control.GROW_DIRECTION_BEGIN; credit.grow_vertical = Control.GROW_DIRECTION_BEGIN; credit.offset_right = -8; credit.offset_bottom = -3; credit.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	for l: Label in [place_l, speed_l, hint_l, credit]:
		if l != hint_l: l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8)); l.add_theme_constant_override("shadow_offset_y", 1); l.add_theme_constant_override("shadow_outline_size", 4)
		hud.add_child(l)
	pause = CenterContainer.new(); pause.set_anchors_preset(Control.PRESET_FULL_RECT); pause.visible = false
	var v := VBoxContainer.new(); v.custom_minimum_size.x = 290; v.add_theme_constant_override("separation", 10); pause.add_child(v)
	for q: Array in [["Continue", func() -> void: hold(false)], ["Change city", func() -> void: get_tree().paused = false; get_tree().reload_current_scene()], ["Quit", func() -> void: get_tree().quit()]]:
		var b := Button.new(); b.text = q[0]; b.pressed.connect(q[1]); v.add_child(b)
	hud.add_child(pause)

func show_hud(dt: float) -> void:
	var M: Dictionary = city_pack.head.minimap; var f := player.p; var m: ShaderMaterial = map.material
	m.set_shader_parameter("centre", (f * M.k + Vector2(M.ox, M.oz)) / 2400.0); m.set_shader_parameter("turn", PI - yaw); m.set_shader_parameter("span", 0.0306 if car else 0.0191)
	arrow.rotation = yaw - (car.heading if car else player.heading)
	clock -= dt
	if clock > 0.0: return
	clock = 0.15
	speed_l.visible = car != null
	if car: speed_l.text = "%d km/h" % roundi(car.v2.length() * 3.6)
	place_l.text = city.place(f, roads)
	var by := null if car else nearest_car()
	hint_l.visible = by != null
	if by: hint_l.text = "Press E to %s the %s" % ["ride" if by.bike else "drive", by.T.name]
