shader_type spatial;
render_mode cull_back;
uniform sampler2D stone : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D carve : repeat_enable, filter_linear_mipmap;
uniform vec3 tint = vec3(1.0);
uniform vec2 size = vec2(1.0);
uniform float bump = 0.0;
uniform float rough = 0.9;
uniform float metal = 0.0;
uniform float lit = 0.0;
uniform float stain = 0.0;
uniform bool drawn = false;
uniform bool plain = false;
global uniform float night;
varying vec3 at;
varying vec3 out_n;
void vertex() { at = VERTEX; out_n = NORMAL; }
void fragment() {
	vec3 n = abs(out_n), u = n.y > 0.75 || n.z >= n.x ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), v = n.y > 0.75 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
	vec2 s = vec2(dot(at, u), dot(at, v)) / size;
	// The baked shade is softened, or corners go black.
	vec3 c = tint * (0.3 + 0.7 * COLOR.rgb);
	if (!plain) {
		// Drawn patterns were laid out from the bottom up.
		if (drawn) c *= texture(stone, vec2(s.x, 1.0 - s.y)).rgb;
		else {
			vec3 mean = textureLod(stone, s, 10.0).rgb;
			c *= texture(stone, s).rgb / mean;
			// Weathering: large soft stains, so long walls never look printed.
			c *= mix(vec3(1.0), texture(stone, s.yx * 0.13 + 0.37).rgb / mean, stain);
		}
	}
	if (bump > 0.0) {
		vec2 b = (texture(carve, s).xy * 2.0 - 1.0) * bump;
		NORMAL = normalize(NORMAL + (VIEW_MATRIX * MODEL_MATRIX * vec4(u * b.x + v * b.y, 0.0)).xyz);
	}
	ALBEDO = c;
	ROUGHNESS = rough;
	METALLIC = metal;
	SPECULAR = 0.3;
	// Floodlights after dark: strongest near the ground, and none on paving.
	EMISSION = c * vec3(0.95, 0.72, 0.46) * night * (out_n.y > 0.8 ? 0.12 : 0.35 + 0.5 * exp(-max(at.y, 0.0) * 0.06)) + c * lit * vec3(1.0, 0.86, 0.66);
}
