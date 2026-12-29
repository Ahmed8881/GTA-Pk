shader_type spatial;
render_mode cull_back, specular_schlick_ggx;
uniform sampler2D plaster : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform float lamps = 1.0;
uniform float room = 0.0;
uniform vec3 glow = vec3(0.0);
global uniform float night;
varying vec3 at;
varying vec3 up;
void vertex() { at = VERTEX; up = NORMAL; }
void fragment() {
	vec2 g = abs(up.y) > 0.7 ? at.xz * 0.4 : vec2(at.x + at.z, at.y) * vec2(0.9, 0.35);
	ALBEDO = COLOR.rgb * mix(vec3(1.0), texture(plaster, g).rgb / textureLod(plaster, g, 10.0).rgb, 0.8);
	ROUGHNESS = 0.78;
	SPECULAR = 0.2;
	// After dark whatever lies behind the wall line is lit from inside; furnished rooms always have a lamp on.
	EMISSION = glow + ALBEDO * (vec3(1.5, 1.05, 0.6) * night * lamps * smoothstep(0.24, 0.1, at.z) + vec3(0.3, 0.26, 0.2) * room);
}
