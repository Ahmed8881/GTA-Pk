class_name City
extends RefCounted
# What differs between the two cities besides their data: place names, where people stroll and what counts as indoors.

const SIGHTS := {
	"islamabad": [["Faisal Mosque", 70, -25, 170], ["The Centaurus, F-8", 1172, 2419, 110], ["Pakistan Monument", 2890, 4030, 110], ["Saudi Pak Tower, Blue Area", 2431, 1647, 60], ["Parliament House", 5534, -50, 95], ["D-Chowk", 5190, 30, 60]],
	"lahore": [["Minar-e-Pakistan", 0, 0, 90], ["Azadi Chowk", -325, 140, 120], ["Tomb of Allama Iqbal", 172, 510, 14], ["Samadhi of Ranjit Singh", 169, 356, 20], ["Roshnai Gate", 203, 380, 12], ["Hazuri Bagh", 219, 455, 62], ["Alamgiri Gate, Lahore Fort", 298, 443, 26], ["Lahore Fort", 511, 330, 190], ["Food Street, Fort Road", 225, 640, 60], ["Wazir Khan Mosque", 1338, 1030, 55], ["Delhi Gate", 1596, 1155, 45], ["Data Darbar", -486, 1525, 70], ["Badshahi Mosque", 62, 486, 125], ["Greater Iqbal Park", 120, 40, 330]],
}
const APEX := Vector2(-7.6, 2.8) # Faisal Mosque stands at an angle
const ANGLE := 0.2465

var id: String; var areas: Array

func _init(name: String, places: Array) -> void: id = name; areas = places

static func hall(x: float, z: float) -> Vector2: return APEX + Vector2(x, z).rotated(-ANGLE)

func stroll() -> Vector2:
	if id == "lahore": return Vector2.from_angle(randf() * TAU) * (48.0 + randf() * 55.0)
	return hall(-26.0 + randf() * 50.0, -24.0 + randf() * 48.0) if randf() < 0.55 else hall(84.0 + randf() * 100.0, -10.0 + randf() * 20.0)

func indoors(p: Vector2) -> bool:
	if id == "lahore": return false
	var q := (p - APEX).rotated(ANGLE)
	return absf(q.x) < 37.0 and absf(q.y) < 34.0

func place(p: Vector2, roads: Roads) -> String:
	for s: Array in SIGHTS[id]: if p.distance_to(Vector2(s[1], s[2])) < s[3]: return s[0]
	var area := ""; var best := 1250.0
	for a: Array in areas:
		var d := p.distance_to(Vector2(a[1], a[2])) * (3.0 if a[3] == "village" else 1.0)
		if d < best: best = d; area = a[0]
	var r := roads.nearest(p.x, p.y, false, true)
	if r and roads.gap < 6.0: return r.name + (", " + area if area else "")
	if area: return area
	if id == "lahore": return "Walled City of Lahore" if p.x > -300 and p.x < 1750 and p.y > 560 and p.y < 1750 else "Lahore"
	return "Margalla Hills" if p.y < -350 else "Islamabad"
