class_name Car
extends Node3D
# Every vehicle: driving, springs, wheels, crashes. Position is kept as `p` (x, z) plus `y`; heading 0 looks along +z.

const GRAVITY := 9.8

var type: String; var kind: String; var T: Dictionary
var p := Vector2(1e6, 0); var y := 0.0; var heading := 0.0; var v2 := Vector2.ZERO; var vy := 0.0
var steer := 0.0; var pitch := 0.0; var roll := 0.0; var lean := 0.0; var dive := 0.0; var lean_v := 0.0; var dive_v := 0.0
var slip := 0.0; var turn := 0.0; var mode := "parked"; var wait := 0.0; var nudge := Vector2.ZERO
var top: float; var accel: float; var grip: float; var length: float; var half: float; var base: float
var bike := false; var circles: PackedFloat32Array; var locked := false; var burn := 0.0
var body: Node3D; var near: Node3D; var far: Array[Node3D] = []; var wheels: Array[Wheel] = []
var tail: Node3D; var tail_len := 0.0; var tail_angle := 0.0; var was := 0.0; var rear: Rear
var boss: Car = null # only the rear half of an articulated bus has one
var rider: Node3D; var seats := {}; var beams: MeshInstance3D
# Traffic only
var edge: Roads.Edge; var s := 0.0; var lane_no := 0; var v := 0.0; var off := 0.0; var stuck := 0.0

class Wheel:
	var pivot: Node3D; var mesh: Node3D; var front: bool; var side: float; var disc: MeshInstance3D; var paint: StandardMaterial3D
	var base: Basis; var spin := 0.0; var rate := 0.0; var drop := 0.0; var rest := 0.0; var at: Vector2
class Rear:
	var boss: Car; var p := Vector2.ZERO; var y := 0.0; var heading := 0.0; var v2 := Vector2.ZERO
	var length := 7.4; var half := 1.275; var circles: PackedFloat32Array; var bike := false; var kind := "bus"
	var visible: bool: get = seen
	func seen() -> bool: return boss.visible

static func ahead(h: float) -> Vector2: return Vector2(sin(h), cos(h))
static func left(h: float) -> Vector2: return Vector2(cos(h), -sin(h))
static func xz(o: Vector2, h: float) -> Vector3: return Vector3(o.x, h, o.y)

static func rings(len_: float, r: float) -> PackedFloat32Array:
	var end := maxf(len_ / 2.0 - r, 0.0); var n := maxi(ceili(end / r), 1); var out := PackedFloat32Array()
	for i in n * 2 + 1: out.append((float(i) / n - 1.0) * end)
	return out

func build(S: Pack, name_: String, n: int, plates: Texture2D) -> Car:
	var M: Dictionary = S.head.vehicles[name_]
	type = name_; kind = M.type; T = M.T; bike = M.bike
	top = M.feel[0]; accel = M.feel[1]; grip = M.feel[2]
	length = T.len; half = T.half; base = T.axles[0] - T.axles[1]
	circles = rings(length, half)
	var all: Array[Node3D] = []
	var cell := Vector2(randi() % 7, randi() % 16)
	for q: Dictionary in M.nodes:
		var o: Node3D
		if q.has("p"):
			o = S.piece(q.p)
			var m: Dictionary = S.head.materials[int(q.p[1])]
			if m.sh == "paint" and M.paint.size():
				var tone: Array = M.paint[n % M.paint.size()]
				var key := "paint%s" % [tone]
				if not S.made.has(key): S.made[key] = S.shader("paint", { tint = Pack.rgb(tone) })
				o.material_override = S.made[key]
			if q.has("plate"):
				# Everybody gets a number of their own out of the sheet; column 7 is the yellow one for buses.
				var uv := S.raw(S.head.meshes[int(q.p[0])].uv).to_vector2_array()
				var low := uv[0]
				for u in uv: low = low.min(u)
				var pm := StandardMaterial3D.new()
				pm.albedo_texture = plates
				pm.uv1_offset = Vector3(((7.0 if kind == "bus" else cell.x) - roundf(low.x * 8.0)) / 8.0, (cell.y - roundf(low.y * 16.0)) / 16.0, 0)
				o.material_override = pm
		else: o = Node3D.new()
		o.transform = Transform3D(Basis(Quaternion(q.q[0], q.q[1], q.q[2], q.q[3])).scaled_local(Pack.rgb(q.s)), Pack.rgb(q.at))
		all.append(o)
		if int(q.up) >= 0: all[int(q.up)].add_child(o)
	add_child(all[0])
	all[0].transform = Transform3D.IDENTITY
	body = all[int(M.body)]
	near = all[int(M.near)] if int(M.near) >= 0 else null
	for i in M.far: far.append(all[int(i)]); all[int(i)].visible = false
	for q: Dictionary in M.wheels:
		var w := Wheel.new()
		w.pivot = all[int(q.pivot)]; w.mesh = all[int(q.mesh)]; w.front = q.front == true; w.side = q.side
		w.base = Basis(Quaternion(M.nodes[int(q.mesh)].q[0], M.nodes[int(q.mesh)].q[1], M.nodes[int(q.mesh)].q[2], M.nodes[int(q.mesh)].q[3]))
		if w.side > 0.0: w.base = Basis.IDENTITY if kind != "sports" else w.base
		w.rest = w.pivot.position.y; w.at = Vector2(w.pivot.position.x, w.pivot.position.z)
		if int(q.disc) >= 0:
			w.disc = all[int(q.disc)]
			w.paint = w.disc.material_override.duplicate()
			w.disc.material_override = w.paint
			w.disc.visible = false
		wheels.append(w)
	if M.tail:
		tail = all[int(M.tail[0])]; tail_len = M.tail[1]
		rear = Rear.new(); rear.boss = self; rear.half = half; rear.circles = rings(rear.length, half)
	return self

func place(at: Vector2, h: float, phys: Phys, level := -1e9) -> void:
	p = at; heading = h; v2 = Vector2.ZERO; vy = 0.0
	y = phys.floor_at(p.x, p.y, level if level > -1e8 else phys.terrain(p.x, p.y))
	if bike and mode == "parked": stand()
	tail_angle = 0.0; was = h
	settle(phys, 1.0); sync(0.0)

# On the side stand.
func stand() -> void: lean = -0.16; steer = 0.3; dive = 0.0; sync(0.0)

# Swaps in whoever is riding: somebody in traffic, or the player.
func mount(S: Pack, who: int) -> void:
	if rider: rider.visible = false
	rider = null
	if who < 0 or not S.head.poses.has(type): return
	if not seats.has(who):
		seats[who] = Person.seated(S, who, S.head.poses[type][who])
		(near if near else body).add_child(seats[who])
	rider = seats[who]; rider.visible = true

func speed() -> float: return v2.dot(ahead(heading))

# Follow the ground under the four corners.
func settle(phys: Phys, dt: float) -> void:
	var a := ahead(heading) * length * 0.3; var w := left(heading) * half * 0.8; var h := y + 0.3
	var f := phys.floor_at(p.x + a.x, p.y + a.y, h); var b := phys.floor_at(p.x - a.x, p.y - a.y, h)
	var l := phys.floor_at(p.x + w.x, p.y + w.y, h); var r := phys.floor_at(p.x - w.x, p.y - w.y, h)
	var ground := (f + b + l + r) / 4.0 + 0.04; var k := minf(dt * 14.0, 1.0)
	if y > ground + 0.12 and dt < 1.0: vy -= GRAVITY * dt; y = maxf(y + vy * dt, ground)
	else: y += (ground - y) * minf(dt * 22.0, 1.0); vy = 0.0
	pitch += (-atan2(f - b, length * 0.6) - pitch) * k
	roll += ((0.0 if bike else atan2(l - r, half * 1.6)) - roll) * k

func sync(dt: float) -> void:
	position = xz(p, y); rotation = Vector3(pitch, heading, roll)
	body.rotation = Vector3(dive, 0, lean)
	if tail:
		# The rear section follows its hitch like a trailer.
		tail_angle = clampf(tail_angle - angle_difference(was, heading) - speed() * sin(tail_angle) * dt / tail_len, -0.8, 0.8)
		was = heading
		tail.rotation.y = tail_angle
		rear.heading = heading + tail_angle; rear.y = y; rear.v2 = v2
		rear.p = p - ahead(heading) * 5.2 - ahead(rear.heading) * 3.7
	var rolling: float = speed() / T.r
	for w in wheels:
		# Driven wheels can spin faster than the road, and the handbrake locks the rear pair.
		var stop := locked and not w.front
		w.rate += ((0.0 if stop else rolling + (0.0 if w.front else burn)) - w.rate) * (1.0 - exp(-(14.0 if stop else 25.0) * dt))
		w.spin = fmod(w.spin + w.rate * dt, TAU)
		w.mesh.basis = Basis(Vector3.RIGHT, w.spin * w.side) * w.base
		w.pivot.position.y = w.rest + w.drop
		# Ackermann: the inside wheel turns a little more than the outside one.
		if w.front: w.pivot.rotation.y = steer * (1.0 + 0.12 * signf(steer) * signf(w.at.x))
		if w.disc:
			var blur := clampf((absf(w.rate) - 18.0) / 26.0, 0.0, 1.0)
			w.disc.visible = blur > 0.02
			if w.disc.visible: w.paint.albedo_color.a = blur * 0.92

# Each wheel rides its own spring, so bumps and kerbs move the wheel first and the body after.
func suspend(phys: Phys, dt: float) -> void:
	var a := ahead(heading); var l := left(heading); var sp := sin(pitch); var sr := sin(roll)
	for w in wheels:
		var q := p + a * w.at.y + l * w.at.x
		var want := clampf(phys.floor_at(q.x, q.y, y + 0.4) + 0.04 - (y - sp * w.at.y + sr * w.at.x), -0.09, 0.09)
		w.drop += (want - w.drop) * (1.0 - exp(-28.0 * dt))

func drive(dt: float, throttle: float, wheel: float, brake: bool, game: Node) -> void:
	var a := ahead(heading); var l := left(heading)
	var f := v2.dot(a); var side := v2.dot(l); var sp := absf(f); var before := f
	if throttle > 0.0: f += (14.0 if f < -0.5 else accel * maxf(1.0 - (sp / top) ** 2, 0.0)) * throttle * dt
	if throttle < 0.0: f += (15.0 if f > 0.5 else accel * 0.7 if f > -11.0 else 0.0) * throttle * dt
	if brake: f -= signf(f) * minf(7.0 * dt, sp)
	if throttle == 0.0: f -= signf(f) * minf((1.4 + sp * 0.07) * dt, sp)
	if sp > 0.4 or throttle != 0.0: f += sin(pitch) * GRAVITY * 0.7 * dt
	# A rider only turns as hard as the bike can bank.
	var most := minf(0.6, atan(5.0 * base / maxf(sp * sp, 1.0))) if bike else 0.62 / (1.0 + sp * 0.075)
	# Hands turn the wheel at a finite rate and it self-centres faster than it turns in.
	var want := wheel * most; var rate := (2.6 if absf(want) < absf(steer) else 1.5) / (1.0 + sp * 0.02)
	turn += (clampf((want - steer) * 9.0, -rate, rate) - turn) * (1.0 - exp(-16.0 * dt))
	steer += turn * dt
	locked = brake and sp > 0.5
	burn = accel * (1.0 - f / 9.0) * 1.6 if throttle > 0.0 and f > -0.5 and f < 9.0 else 0.0
	var loose := brake and sp > 6.0
	side *= exp(-(1.3 if loose else grip) * dt)
	var yaw := f / base * tan(steer) * (1.7 if loose else 1.0)
	# Momentum keeps pointing the old way while the nose turns, which is what makes it slide.
	v2 = a * f + l * side
	heading += yaw * dt
	# Body roll and pitch are damped springs. Motorcycles bank into the bend instead.
	var lean_to := bank(yaw * f) if bike else clampf(yaw * f * 0.006, -0.06, 0.06)
	var dive_to := clampf(-(f - before) / maxf(dt, 1e-3) * 0.0032, -0.03, 0.042)
	lean_v += ((lean_to - lean) * 70.0 - lean_v * 9.0) * dt; lean += lean_v * dt
	dive_v += ((dive_to - dive) * 80.0 - dive_v * 8.0) * dt; dive += dive_v * dt
	slip = absf(side) if sp > 5.0 else 3.0 if burn > 5.0 else 0.0
	var steps := maxi(ceili(v2.length() * dt / 0.5), 1)
	for i in steps: p += v2 * dt / steps; crash(game)
	settle(game.phys, dt); suspend(game.phys, dt); sync(dt)

func bank(a: float) -> float: return clampf(-atan(a / GRAVITY), -0.62, 0.62)

# Circles along the body against walls, trees and other vehicles.
func crash(game: Node) -> void:
	p = game.phys.keep_in(p)
	for o in circles:
		var q := p + ahead(heading) * o
		game.phys.collide(q, half, y, 1.5)
		if game.phys.push != Vector2.ZERO: bounce(game.phys.push, o, game)
		var shove: Vector2 = game.world.trunks(q, half)
		if shove != Vector2.ZERO: bounce(shove, o, game)
		for other: Variant in game.bodies:
			if other == self or other.boss == self or not other.visible or absf(other.y - y) > 2.5: continue
			if other.p.distance_to(p) > (other.length + length) / 2.0: continue
			var dir := ahead(other.heading)
			for r: float in other.circles:
				var d: Vector2 = q - other.p - dir * r
				var far_ := d.length(); var gap: float = half + other.half
				if far_ >= gap or far_ < 1e-4: continue
				d *= (gap - far_) / far_
				# Heavy things give way less: a bus barely moves, a motorcycle is thrown.
				var give := 0.04 if other.kind == "bus" else 0.9 if other.bike else 0.5
				var hit: Car = other.boss if other.boss else other
				hit.p -= d * give; hit.wait = 3.0; hit.nudge = v2 * 0.7 * give
				bounce(d * (1.0 - give), o, game)

func bounce(push: Vector2, o: float, game: Node) -> void:
	var n := push.normalized(); var into := v2.dot(n)
	p += push
	if into < 0.0:
		v2 -= n * into * 1.25
		heading += clampf(n.dot(left(heading)) * o * -into * 0.004, -0.05, 0.05)
		if into < -3.0: game.sound.thud(minf(-into / 20.0, 1.0))

# Shoved by the player: skid to a stop, then carry on.
func slide(dt: float, phys: Phys) -> void:
	p = phys.collide(p + nudge * dt, half, y, 1.5)
	nudge *= exp(-2.5 * dt)
	if nudge.length() < 0.3: nudge = Vector2.ZERO
	settle(phys, dt); sync(0.0)

func detail(d: float) -> void:
	if near == null: return
	var close := d < 38.0
	if near.visible == close: return
	near.visible = close
	for o in far: o.visible = not close

# Headlamps and tail lamps after dark are painted glows; real lights would be too slow on small graphics chips.
func lamps(S: Pack, on: bool) -> void:
	if beams == null:
		if not on: return
		beams = MeshInstance3D.new()
		var key := "beams" + type
		if not S.made.has(key): S.made[key] = beam_mesh()
		beams.mesh = S.made[key]
		if not S.made.has("glow"): S.made["glow"] = S.shader("glow", {})
		beams.material_override = S.made["glow"]
		beams.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(beams)
	beams.visible = on

func beam_mesh() -> ArrayMesh:
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var L := length / 2.0; var w := 0.0 if bike else half * 0.72
	var card := func(at: Vector3, u: Vector3, r: Vector3, c: Color) -> void:
		for q: Vector2 in [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)]:
			st.set_color(c); st.set_uv(q); st.add_vertex(at + r * (q.x - 0.5) + u * (q.y - 0.5))
	card.call(Vector3(0, 0.2, L + 19.0), Vector3(0, 0, 44), Vector3(9.0 if bike else 15.0, 0, 0), Color(0.62, 0.57, 0.45))
	for x: float in ([0.0] if bike else [-w, w]):
		card.call(Vector3(x, 0.72, L + 0.06), Vector3(0, 0.75, 0), Vector3(0.75, 0, 0), Color(1, 0.95, 0.8))
		card.call(Vector3(x, 0.78, -L - 0.05), Vector3(0, 0.42, 0), Vector3(0.42, 0, 0), Color(1, 0.05, 0.03))
	return st.commit()
