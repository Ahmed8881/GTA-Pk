class_name Sound
extends Node
# Every sound is worked out at start-up; there are no sound files.

const RATE := 22050

var engine: AudioStreamPlayer; var wind: AudioStreamPlayer; var road: AudioStreamPlayer; var tyres: AudioStreamPlayer; var horn_: AudioStreamPlayer
var shots: Array[AudioStreamPlayer] = []; var soft: AudioStreamWAV; var hard: AudioStreamWAV; var crash: AudioStreamWAV; var shut: AudioStreamWAV; var birds: Array[AudioStreamWAV] = []
var bird := 2.0; var turn := 0

func wav(a: PackedFloat32Array, loop: bool) -> AudioStreamWAV:
	var most := 1e-6
	for x in a: most = maxf(most, absf(x))
	var b := PackedByteArray(); b.resize(a.size() * 2)
	for i in a.size(): b.encode_s16(i * 2, int(a[i] / most * 30000.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS; w.mix_rate = RATE; w.data = b
	if loop: w.loop_mode = AudioStreamWAV.LOOP_FORWARD; w.loop_end = a.size()
	return w

# One-pole low-pass, run twice round so that a loop joins up with itself.
func low(a: PackedFloat32Array, hz: float) -> PackedFloat32Array:
	var k := 1.0 - exp(-TAU * hz / RATE); var y := 0.0; var out := a.duplicate()
	for r in 2:
		for i in a.size(): y += (a[i] - y) * k; out[i] = y
	return out

func noise(n: int) -> PackedFloat32Array:
	var a := PackedFloat32Array(); a.resize(n)
	for i in n: a[i] = randf() * 2.0 - 1.0
	return a

func burst(seconds: float, hz: float) -> AudioStreamWAV:
	var a := low(noise(int(seconds * RATE)), hz)
	for i in a.size(): a[i] *= exp(-6.0 * i / a.size())
	return wav(a, false)

func player(s: AudioStream, on := true) -> AudioStreamPlayer:
	var o := AudioStreamPlayer.new()
	o.stream = s; o.volume_linear = 0.0
	add_child(o)
	if on: o.play()
	return o

func _ready() -> void:
	# Idling at 40 Hz: two saws and a square, as the web version mixes them.
	var a := PackedFloat32Array(); a.resize(RATE)
	for i in RATE:
		var t := float(i) / RATE
		a[i] = 2.0 * fmod(t * 40.0, 1.0) - 1.0 + (0.5 if fmod(t * 40.0, 1.0) < 0.5 else -0.5) + 2.0 * fmod(t * 60.0, 1.0) - 1.0
	engine = player(wav(low(low(a, 420.0), 700.0), true))
	var n := noise(RATE * 2)
	wind = player(wav(low(n, 420.0), true)); road = player(wav(low(low(n, 240.0), 240.0), true))
	var squeal := PackedFloat32Array(); squeal.resize(RATE); var y := 0.0; var z := 0.0
	for r in 2: for i in RATE: # a narrow band round 900 Hz
		z += (n[i] - y * 0.12 - z) * TAU * 900.0 / RATE; y += z * TAU * 900.0 / RATE; squeal[i] = z; y *= 0.985; z *= 0.985
	tyres = player(wav(squeal, true))
	var h := PackedFloat32Array(); h.resize(RATE)
	for i in RATE: h[i] = (1.0 if fmod(i * 415.0 / RATE, 1.0) < 0.5 else -1.0) + (1.0 if fmod(i * 520.0 / RATE, 1.0) < 0.5 else -1.0)
	horn_ = player(wav(low(h, 3500.0), true), false)
	soft = burst(0.09, 260.0); hard = burst(0.08, 900.0); crash = burst(0.4, 500.0); shut = burst(0.18, 260.0)
	for i in 5:
		var c := PackedFloat32Array(); var base := 2300.0 + randf() * 1900.0; var phase := 0.0
		for q in 2 + randi() % 4:
			var to := base * (0.8 + randf() * 0.5); var m := int(RATE * 0.08)
			for j in m: phase += lerpf(base, to, float(j) / m) / RATE; c.append(sin(phase * TAU) * sin(PI * j / m))
			for j in int(RATE * (0.02 + randf() * 0.07)): c.append(0.0)
		birds.append(wav(c, false))
	for i in 6: shots.append(player(null, false))

func shot(s: AudioStream, loud: float) -> void:
	turn = (turn + 1) % shots.size()
	shots[turn].stream = s; shots[turn].volume_linear = loud; shots[turn].pitch_scale = 0.92 + randf() * 0.16; shots[turn].play()
func step(on_soft: bool, run: bool) -> void: shot(soft if on_soft else hard, (0.16 if on_soft else 0.12) * (1.7 if run else 1.0))
func thud(power: float) -> void: shot(crash, 0.35 + power * 0.65)
func door() -> void: shot(shut, 0.6)
func horn(on: bool) -> void:
	horn_.volume_linear = 0.14
	if on != horn_.playing: horn_.playing = on

func ease_to(o: AudioStreamPlayer, loud: float, dt: float) -> void: o.volume_linear = lerpf(o.volume_linear, loud, minf(dt * 7.0, 1.0))

func update(dt: float, car: Car, throttle: float, indoors: bool) -> void:
	var v := absf(car.speed()) if car else 0.0; var slip := car.slip if car else 0.0
	ease_to(wind, (0.02 if indoors else 0.07) + minf(v / 60.0, 1.0) * 0.25, dt)
	ease_to(road, minf(v / 30.0, 1.0) * 0.4 if car else 0.0, dt)
	ease_to(tyres, minf((slip - 2.0) / 6.0, 1.0) * 0.4 if car and slip > 2.0 else 0.0, dt)
	tyres.pitch_scale = 0.85 + minf(slip, 12.0) * 0.04
	if car:
		var span := car.top / 5.0; var gear := mini(int(v / span), 4)
		var rev := 0.25 + 0.75 * (v - gear * span) / span * (0.7 if gear else 1.0) + (0.2 if gear else 0.0)
		engine.pitch_scale = lerpf(engine.pitch_scale, (34.0 + rev * 92.0) / 40.0, minf(dt * 12.0, 1.0))
		ease_to(engine, 0.1 + rev * 0.1 + (0.12 if throttle != 0.0 else 0.0), dt)
	else: ease_to(engine, 0.0, dt)
	bird -= dt
	if bird > 0.0: return
	bird = 0.8 + randf() * 4.0
	if not indoors and v < 8.0: shot(birds.pick_random(), 0.02 + randf() * 0.04)

func hush() -> void:
	horn(false); engine.volume_linear = 0.0; tyres.volume_linear = 0.0; road.volume_linear = 0.0
