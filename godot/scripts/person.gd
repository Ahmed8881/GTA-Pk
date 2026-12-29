class_name Person
extends Node3D
# Somebody on foot: a dressed skeleton with idle, walk and run.

const WALK := 1.4 # metres per second the clips were captured at
const RUN := 3.07

var p := Vector2(1e6, 0); var y := 0.0; var heading := 0.0; var v := 0.0; var vy := 0.0; var grounded := true; var stride := 0.0
var half := 0.35; var length := 0.7
var bones: Skeleton3D; var anim: AnimationPlayer; var walk := "walk"; var head_parts: Array[Node3D] = []
# Crowd only
var worships := false; var pace := 1.3; var side := 1.0; var edge: Roads.Edge; var s := 0.0; var goal := Vector2.ZERO; var rest := 0.0

static func damp(a: float, b: float, k: float, dt: float) -> float: return lerpf(a, b, 1.0 - exp(-k * dt))
static func turn_to(a: float, b: float, most: float) -> float: return a + clampf(angle_difference(a, b), -most, most)

static func skeleton(S: Pack, M: Dictionary) -> Skeleton3D:
	var sk := Skeleton3D.new()
	sk.name = "Bones"
	for b: Array in M.bones:
		var i := sk.add_bone(b[0])
		if int(b[1]) >= 0: sk.set_bone_parent(i, int(b[1]))
		sk.set_bone_rest(i, Transform3D(Basis(Quaternion(b[3][0], b[3][1], b[3][2], b[3][3])).scaled_local(Pack.rgb(b[4])), Pack.rgb(b[2])))
	sk.reset_bone_poses()
	var skin := Skin.new()
	for b: Array in M.binds: skin.add_bind(int(b[0]), Pack.transform(b[1]))
	for q: Array in M.skins:
		var o := S.piece([q[0], q[1], 1])
		o.skin = skin; o.custom_aabb = AABB(Vector3(-1, -0.4, -1), Vector3(2, 2.6, 2))
		if "head" in str(q[2]).to_lower() or "opacity" in str(q[2]).to_lower(): o.set_meta("head", true)
		sk.add_child(o)
		o.skeleton = NodePath("..")
	return sk

# A rider or driver, frozen in the saddle. 0 is the player.
static func seated(S: Pack, who: int, pose: Dictionary) -> Node3D:
	var holder := Node3D.new(); var sk := skeleton(S, S.head.look if who == 0 else S.head.riders[who - 1])
	for b: String in pose.bones:
		var q: Array = pose.bones[b]
		sk.set_bone_pose_rotation(sk.find_bone(b), Quaternion(q[0], q[1], q[2], q[3]).normalized())
	sk.position = Pack.rgb(pose.at)
	holder.add_child(sk)
	if pose.head != null and S.head.helmets.has(str(who)):
		var hat: Array = S.head.helmets[str(who)]
		var o := S.piece([hat[0], hat[1], 1])
		o.position = Pack.rgb(pose.head)
		holder.add_child(o)
	return holder

static func show_head(root: Node, on: bool) -> void:
	for o in root.find_children("*", "MeshInstance3D", true, false): if o.has_meta("head"): o.visible = on

static func clips(S: Pack) -> AnimationLibrary:
	if S.made.has("clips"): return S.made["clips"]
	var lib := AnimationLibrary.new()
	for c: Dictionary in S.head.clips:
		var a := Animation.new()
		a.length = c.len; a.loop_mode = Animation.LOOP_LINEAR
		for t: Array in c.tracks:
			var dot := str(t[0]).rfind("."); var what := str(t[0]).substr(dot + 1)
			var times := S.floats(t[1]); var vals := S.floats(t[2])
			var kind := Animation.TYPE_ROTATION_3D if what == "quaternion" else Animation.TYPE_POSITION_3D if what == "position" else Animation.TYPE_SCALE_3D
			var i := a.add_track(kind); a.track_set_path(i, "Bones:" + str(t[0]).substr(0, dot))
			for k in times.size():
				match kind:
					Animation.TYPE_ROTATION_3D: a.rotation_track_insert_key(i, times[k], Quaternion(vals[k * 4], vals[k * 4 + 1], vals[k * 4 + 2], vals[k * 4 + 3]).normalized())
					Animation.TYPE_POSITION_3D: a.position_track_insert_key(i, times[k], Vector3(vals[k * 3], vals[k * 3 + 1], vals[k * 3 + 2]))
					_: a.scale_track_insert_key(i, times[k], Vector3(vals[k * 3], vals[k * 3 + 1], vals[k * 3 + 2]))
		lib.add_animation(c.name, a)
	S.made["clips"] = lib
	return lib

func build(S: Pack, M: Dictionary, walk_clip: String) -> Person:
	walk = walk_clip
	bones = skeleton(S, M)
	add_child(bones)
	anim = AnimationPlayer.new()
	anim.add_animation_library("", clips(S))
	add_child(anim)
	anim.root_node = NodePath("..")
	anim.play("idle")
	anim.seek(randf() * 2.0)
	return self

# Matches stride to distance covered, so feet do not slide.
func animate() -> void:
	var want := "idle" if v < 0.25 else walk if v < 2.6 else "run"
	if anim.current_animation != want: anim.play(want, 0.22)
	anim.speed_scale = 0.25 if not grounded else 1.0 if want == "idle" else maxf(v / (RUN if want == "run" else WALK), 0.5)
	position = Car.xz(p, y); rotation.y = heading

func walk_about(dt: float, move: Vector2, run: bool, jump: bool, cam_yaw: float, game: Node) -> void:
	var moving := move != Vector2.ZERO; var phys: Phys = game.phys
	v = damp(v, (6.2 if run else 1.9) * minf(move.length(), 1.0), 7.0 if moving else 11.0, dt)
	if moving: heading = turn_to(heading, cam_yaw + atan2(move.x, move.y), 11.0 * dt)
	var q := p + Car.ahead(heading) * v * dt
	q = phys.collide(q, half, y, 1.75); q = phys.collide(q, half, y, 1.75)
	q += game.world.trunks(q, half)
	for car: Variant in game.bodies: q = avoid(q, car)
	p = phys.keep_in(q)
	var ground := phys.floor_at(p.x, p.y, y)
	if grounded and jump: vy = 4.4; grounded = false
	if grounded and ground < y - 0.7: grounded = false; vy = 0.0
	if grounded: y = damp(y, ground, 18.0, dt)
	else:
		vy -= 12.0 * dt; y += vy * dt
		if y <= ground and vy <= 0.0: y = ground; grounded = true
	animate()
	# One footstep per stride, taken from distance walked.
	if grounded: stride += v * dt
	if stride > (1.25 if v > 3.0 else 0.74):
		stride = 0.0
		game.roads.nearest(p.x, p.y)
		game.sound.step(game.indoors or game.roads.gap > 0.0, v > 3.0)

func avoid(q: Vector2, car: Variant) -> Vector2:
	if not car.visible or absf(car.y - y) > 1.6: return q
	var d: Vector2 = q - car.p
	if d.length() > car.length / 2.0 + 2.0: return q
	var a := Car.ahead(car.heading); var l := Car.left(car.heading); var f := d.dot(a); var t := d.dot(l); var fa: float = car.length / 2.0 + half; var ta: float = car.half + half
	if absf(f) >= fa or absf(t) >= ta: return q
	if fa - absf(f) < ta - absf(t): f = signf(f) * fa
	else: t = (signf(t) if t != 0.0 else 1.0) * ta
	return car.p + a * f + l * t
