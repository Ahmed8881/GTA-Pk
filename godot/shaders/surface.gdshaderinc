// A photo laid over the ground by position and divided by its own average, so painted colours keep their overall tone.
uniform sampler2D paint_map : source_color, repeat_enable, filter_linear_mipmap_anisotropic, hint_default_white;
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D steep : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : repeat_enable, filter_linear_mipmap;
uniform vec3 tint = vec3(1.0);
uniform float size = 3.0;
uniform float bump = 0.0;
uniform bool walls = false;
varying vec2 spot;
void vertex() { spot = walls && abs(NORMAL.y) <= 0.6 ? vec2(VERTEX.x + VERTEX.z, VERTEX.y) : VERTEX.xz; }
vec3 even(sampler2D t, vec2 p) { return texture(t, p).rgb / textureLod(t, p, 10.0).rgb; }
void fragment() {
	vec3 base = texture(paint_map, UV).rgb * tint;
	vec2 a = spot / size, b = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * spot / (size * 5.3);
	vec3 close = even(photo, a), wide = even(photo, b);
#ifdef HILLS
	close = mix(close, even(steep, a), smoothstep(0.125, 0.07, base.g));
	// Bare and paved ground keeps the grain of the photo but not its green and pink flecks.
	close = mix(vec3(dot(close, vec3(0.3333))), close, smoothstep(0.0, 0.05, base.g - max(base.r, base.b)));
	ALBEDO = base * close * mix(vec3(1.0), wide, 0.55);
#else
	ALBEDO = base * close * mix(vec3(1.0), wide, 0.4);
#endif
	if (bump > 0.0) {
		vec2 n = (texture(bumps, a).xy * 2.0 - 1.0) * bump;
		NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(n.x, 0.0, -n.y, 0.0)).xyz);
	}
}
