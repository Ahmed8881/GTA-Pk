extends SceneTree
# Checks collision and roads without opening a window: godot --headless --path godot -s test.gd

var bad := 0
func ok(yes: bool, what: String) -> void:
	print("ok   " if yes else "FAIL ", what)
	if not yes: bad += 1

func _initialize() -> void:
	var main: GDScript = load("res://scripts/main.gd")
	ok(not main.check("ahmed", "wrong") and not main.check("someone", ""), "login refuses a wrong name or password")
	var flat := Phys.new(); flat.half = 100; flat.x0 = -100; flat.z0 = -100; flat.cell = 20; flat.n = 11; flat.heights.resize(121)
	flat.add_solid(PackedVector2Array([Vector2(0, 0), Vector2(10, 0), Vector2(10, 10), Vector2(0, 10)]), 0, 5)
	ok(absf(flat.collide(Vector2(-0.2, 5), 0.5, 0, 1.75).x + 0.5) < 1e-4, "walls push out")
	ok(flat.floor_at(5, 5, 5) == 5.0 and flat.floor_at(5, 5, 0) == 0.0, "roofs can be stood on, but not from below")
	flat.add_ramp(PackedFloat32Array([30, 0, 0, 1, 10, 4, 0, 5]))
	var y := 0.0; var smooth := true
	for i in 51: var h := flat.floor_at(30, 10 - i * 0.2, y); smooth = smooth and h >= y - 1e-3 and h - y < 0.2; y = h
	ok(smooth and y > 4.9, "ramps join two levels smoothly")
	for name: String in ["lahore", "islamabad"]:
		var p := Pack.open(name); var phys := Phys.new(); var roads := Roads.new()
		phys.setup(p); roads.setup(p, phys)
		ok(phys.polys.size() > 70000 and roads.edges.size() > 10000, "%s: %d solids, %d lanes" % [name, phys.polys.size(), roads.edges.size()])
		var s: Dictionary = p.head.spawn
		ok(absf(phys.floor_at(s.x, s.z, s.y) - s.y) < 0.3 and not phys.blocked(s.x, s.z, s.y + 1.0), name + ": the start is on solid, open ground")
		var a := Roads.Spot.new(); var left := true
		for i in 200: var e: Roads.Edge = roads.edges[i * 37]; a = roads.at(e, 5, 0); left = left and roads.at(e, 5, 2).p.distance_to(a.p + Car.left(a.heading) * 2.0) < 1e-3
		ok(left, name + ": lanes lie on the left")
		if name == "lahore":
			var worst := 0.0; var high := 0
			for e in roads.edges:
				if e.ys.is_empty() or not ("Azadi" in e.road.name or "Circular" in e.road.name): continue
				var h := roads.at(e, 0, 0).y; var d := 0.0
				while d < e.length: a = roads.at(e, d, 0); var n := phys.floor_at(a.p.x, a.p.y, h); worst = maxf(worst, absf(n - a.y)); h = n; d += 0.5; high += 1 if h - phys.terrain(a.p.x, a.p.y) > 6.0 else 0
			ok(worst < 0.35 and high > 500, "Azadi Chowk: wheels stay on the flyover (off by at most %.2f m)" % worst)
	print("all good" if bad == 0 else "%d failed" % bad)
	quit(bad)
