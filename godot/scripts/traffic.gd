class_name Traffic
extends RefCounted
# Vehicles that follow the lane graph around the player.

var game: Node; var clock := 0.0
var edges := {}; var wide := {}

func setup(g: Node, count: int) -> void:
	game = g
	for e: Roads.Edge in game.roads.edges:
		if e.length <= 25.0 or e.road.k == "service" or e.road.k.ends_with("_link"): continue
		edges[e] = true
		if e.length > 40.0 and big(e): wide[e] = true
	var mix: Array = game.city_pack.head.traffic
	for i in count:
		var car: Car = game.make_car(mix[i % mix.size()], i * 5)
		car.mount(game.shared, 1 + i % 5)
		car.mode = "traffic"; car.visible = false

static func big(e: Roads.Edge) -> bool: return e.road.k.begins_with("primary") or e.road.k.begins_with("secondary")

func lane(car: Car) -> float:
	var r := car.edge.road
	# Motorcycles, rickshaws and buses keep to the left edge.
	if car.bike or car.kind == "bus" or car.T.get("hire"): return maxf(r.w * (0.5 if r.one_way else 0.36) - 0.6 - car.half, 0.5)
	if not r.one_way: return minf(r.w * 0.24, 1.9)
	var n := maxi(1, roundi(r.w / 3.5))
	return ((n - 1) / 2.0 - car.lane_no % n) * (r.w / n)

func spawn(car: Car, focus: Vector2, near: float) -> void:
	var from: Array = game.roads.around(focus, 380.0).filter(func(e: Roads.Edge) -> bool: return edges.has(e))
	if car.kind == "bus":
		var main := from.filter(func(e: Roads.Edge) -> bool: return wide.has(e))
		if main.size(): from = main
	for i in 60 if from.size() else 0:
		var e: Roads.Edge = from.pick_random(); var s := randf() * e.length
		var o: Roads.Spot = game.roads.at(e, s, 0.0); var d := o.p.distance_to(focus)
		if d < near or d > 380.0 or game.cars.any(func(c: Car) -> bool: return c != car and c.visible and c.p.distance_squared_to(o.p) < 196.0): continue
		car.edge = e; car.s = s; car.lane_no = randi() % 3; car.v = e.speed * 0.6; car.wait = 0.0; car.nudge = Vector2.ZERO; car.off = lane(car)
		o = game.roads.at(e, s, car.off)
		car.place(o.p, o.heading, game.phys, o.y if o.on_deck else -1e9)
		car.visible = true
		return
	car.visible = false; car.p.x = 1e6

func update(dt: float, focus: Vector2, first := false) -> void:
	clock -= dt
	var again := clock <= 0.0
	if again: clock = 0.4
	for car: Car in game.cars:
		if car.mode != "traffic":
			if car.nudge != Vector2.ZERO and car.mode == "parked": car.slide(dt, game.phys)
			continue
		var dist := car.p.distance_to(focus)
		if first or (again and (dist > 460.0 or not car.visible)): spawn(car, focus, 30.0 if first else 170.0); continue
		if not car.visible: continue
		if car.nudge != Vector2.ZERO: car.slide(dt, game.phys); continue
		car.wait -= dt
		if car.wait > 0.0: car.v = 0.0; continue
		follow(car, dt, dist, focus)

func follow(car: Car, dt: float, dist: float, focus: Vector2) -> void:
	var roads: Roads = game.roads; var phys: Phys = game.phys
	# Keep a safe gap to whatever is ahead: vehicles, the player, pedestrians.
	var target := minf(car.edge.speed, car.top * 0.8); var a := Car.ahead(car.heading); var l := Car.left(car.heading); var look := 7.0 + car.v * 1.1
	for o: Variant in game.blocking:
		if o == car: continue
		var d: Vector2 = o.p - car.p; var fwd := d.dot(a)
		if fwd < 0.0 or fwd > look + 4.0 or absf(d.dot(l)) > o.half + car.half + 0.25 or absf(o.y - car.y) > 3.0: continue
		# Two cars facing off at a junction would both wait for ever; the longer-stuck one goes.
		if car.stuck > 6.0 and o is Car and o.mode == "traffic": continue
		target = minf(target, maxf(0.0, (fwd - o.length / 2.0 - car.length / 2.0 - 1.8) * 0.9))
	if car.edge.length - car.s < 14.0: target = minf(target, 6.5)
	car.stuck = car.stuck + dt if car.v < 0.3 or (car.stuck > 6.0 and car.stuck < 9.0) else 0.0
	car.v += clampf(target - car.v, -9.0 * dt, 2.6 * dt)
	car.s += car.v * dt
	while car.s > car.edge.length:
		car.s -= car.edge.length
		var next := roads.next(car.edge)
		if car.kind == "bus":
			for i in 8:
				if next == null or big(next): break
				next = roads.next(car.edge)
		if next == null: spawn(car, focus, 170.0); return
		car.edge = next
	car.off += (lane(car) - car.off) * minf(dt * 1.2, 1.0)
	# Steer towards a point ahead, so corners come out round.
	var ahead := minf(4.0 + car.v * 0.35, 9.0); var over := car.s + ahead - car.edge.length
	var o := roads.at(car.edge, minf(car.s + ahead, car.edge.length), car.off); var goal := o.p
	if over > 0.0: goal += Car.ahead(o.heading) * over
	var to := goal - car.p; var turn := angle_difference(car.heading, atan2(to.x, to.y))
	var aim := atan2(2.0 * car.base * sin(clampf(turn, -1.4, 1.4)), ahead)
	car.steer += (clampf(aim, -0.62, 0.62) - car.steer) * (1.0 - exp(-5.0 * dt))
	var yaw := car.v / car.base * tan(car.steer)
	car.heading += yaw * dt
	if car.bike: car.lean += (car.bank(yaw * car.v) - car.lean) * (1.0 - exp(-6.0 * dt))
	o = roads.at(car.edge, car.s, car.off)
	# Drift back to the lane no faster than a real car could slide across it.
	var away := o.p - car.p; var pull := minf(dt * 0.9, minf(car.v * 0.1, 1.1) * dt / maxf(away.length(), 1e-3))
	car.v2 = Car.ahead(car.heading) * car.v
	car.p += car.v2 * dt + away * pull
	if o.p.distance_to(car.p) > 12.0: car.p = o.p; car.heading = o.heading
	if dist < 200.0:
		car.settle(phys, dt)
		if dist < 60.0: car.suspend(phys, dt)
	else: car.y = (o.y if o.on_deck else phys.terrain(car.p.x, car.p.y)) + 0.04; car.pitch = 0.0; car.roll = 0.0
	car.sync(dt)
