class_name Crowd
extends RefCounted
# People on the pavements and round the main monument.

const VISITORS := 7
var game: Node; var edges := {}; var people: Array[Person] = []

func setup(g: Node, count: int) -> void:
	game = g
	for e: Roads.Edge in game.roads.edges:
		if e.length > 40.0 and not e.raised and e.road.k in ["residential", "tertiary", "living_street", "tertiary_link"]: edges[e] = true
	var S: Pack = game.shared
	for i in count:
		var from: Array = S.head.people.filter(func(m: Dictionary) -> bool: return m.mosque == (i < VISITORS))
		var m: Dictionary = from[i % from.size()]
		var q := Person.new().build(S, m, m.clip)
		q.worships = i < VISITORS; q.pace = 1.1 + randf() * 0.5; q.side = -1.0 if randf() < 0.5 else 1.0; q.visible = false
		game.world.add_child(q)
		people.append(q)

func spawn(q: Person, focus: Vector2, near: float) -> void:
	var phys: Phys = game.phys; var roads: Roads = game.roads
	if q.worships:
		var at: Vector2 = game.city.stroll()
		if at.distance_to(focus) < 5.0: return
		q.p = at; q.y = phys.floor_at(at.x, at.y, game.city_pack.head.spawn.y); q.goal = game.city.stroll(); q.rest = randf() * 12.0; q.visible = true
		return
	var from := roads.around(focus, 150.0).filter(func(e: Roads.Edge) -> bool: return edges.has(e))
	for i in 40 if from.size() else 0:
		var e: Roads.Edge = from.pick_random(); var s := randf() * e.length; var o := roads.at(e, s, q.side * (e.road.w / 2.0 + 1.1)); var d := o.p.distance_to(focus); var h := phys.terrain(o.p.x, o.p.y)
		if d < near or d > 150.0 or phys.blocked(o.p.x, o.p.y, h + 1.0): continue
		q.edge = e; q.s = s; q.p = o.p; q.y = h; q.heading = o.heading; q.visible = true
		return
	q.visible = false; q.p.x = 1e6

func update(dt: float, focus: Vector2, first := false) -> void:
	var phys: Phys = game.phys; var roads: Roads = game.roads
	for q in people:
		var d := q.p.distance_to(focus)
		if first or not q.visible or d > (400.0 if q.worships else 190.0):
			if first or randf() < 0.03: spawn(q, focus, 15.0 if first else 60.0)
			if not q.visible: continue
		q.anim.active = d < 120.0
		if d > 220.0: q.visible = q.worships; continue
		var want := q.pace; var dir := q.heading
		if q.worships:
			var to := q.goal - q.p
			if q.rest > 0.0: q.rest -= dt; want = 0.0
			else: dir = atan2(to.x, to.y)
			if to.length() < 1.0: q.goal = game.city.stroll(); q.rest = 4.0 + randf() * 16.0
		else:
			q.s += q.v * dt
			if q.s > q.edge.length:
				q.s -= q.edge.length
				var n := roads.next(q.edge)
				if n: q.edge = n
			var o := roads.at(q.edge, minf(q.s + 1.5, q.edge.length), q.side * (q.edge.road.w / 2.0 + 1.1)); var to := o.p - q.p
			dir = atan2(to.x, to.y)
			if to.length() > 25.0: spawn(q, focus, 60.0); continue
		var close := []
		for car: Variant in game.bodies:
			var gap := q.p.distance_squared_to(car.p)
			if gap > 1300.0: continue
			close.append(car)
			# Jump clear of a car that is coming at them.
			var fast: float = car.v2.length()
			if fast < 3.0 or gap > (3.0 + fast * 0.7) ** 2 or absf(car.y - q.y) > 2.0: continue
			var off: Vector2 = q.p - car.p; var l := off.dot(Car.left(car.heading))
			if absf(l) < 2.4 and off.dot(Car.ahead(car.heading)) > -1.0: dir = car.heading + (1.57 if l >= 0.0 else -1.57); want = 6.0
		q.v = Person.damp(q.v, want, 6.0, dt)
		q.heading = Person.turn_to(q.heading, dir, 5.0 * dt)
		var at := phys.collide(q.p + Car.ahead(q.heading) * q.v * dt, 0.35, q.y, 1.75)
		if q.worships and q.rest <= 0.0 and phys.push != Vector2.ZERO: q.goal = game.city.stroll(); q.rest = 2.0
		for car: Variant in close: at = q.avoid(at, car)
		q.p = at; q.y = Person.damp(q.y, phys.floor_at(at.x, at.y, q.y), 15.0, dt)
		q.animate()
