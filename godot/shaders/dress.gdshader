shader_type spatial;
render_mode cull_disabled;
uniform sampler2D skin : source_color, hint_default_white, filter_linear_mipmap;
uniform vec3 tint = vec3(1.0);
uniform vec3 kameez;
uniform vec3 shalwar;
uniform vec3 vest;
uniform vec4 shape;
uniform float cut = 0.0;
varying vec4 cloth;
void vertex() { cloth = CUSTOM0; }
void fragment() {
	vec4 t = texture(skin, UV);
	vec3 c = t.rgb * tint, r = cloth.yzw;
	if (cut > 0.0) { ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = cut; }
	if (cloth.x > 0.5) {
		c = cloth.x > 2.5 ? shalwar : kameez;
		// Long soft folds and a fine weave.
		float fold = sin(r.x * 95.0 + sin(r.y * 9.0) * 1.7) * sin(r.z * 80.0 + r.y * 5.0), front = step(shape.w, r.z), ax = abs(r.x);
		c *= 0.95 + 0.06 * fold;
		// Buttoned placket down the chest.
		c *= 1.0 - 0.3 * front * step(shape.y + 0.22, r.y) * (1.0 - smoothstep(0.0, 0.0035, abs(ax - 0.016)));
		float open = 0.018 + max(r.y - shape.z + 0.2, 0.0) * 0.42;
		if (shape.x > 0.5 && cloth.x > 1.5 && cloth.x < 2.5 && r.y > shape.y - 0.03 && (front < 0.5 || ax > open)) c = vest * (0.92 + 0.1 * fold);
	}
	ALBEDO = c;
	ROUGHNESS = 0.9;
	SPECULAR = 0.2;
}
