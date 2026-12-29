shader_type spatial;
render_mode cull_disabled, specular_disabled;
uniform sampler2D leaves : source_color, filter_linear_mipmap;
uniform bool grass = false;
varying vec3 crown;
void vertex() {
	if (grass) {
		vec3 root = MODEL_MATRIX[3].xyz;
		float tip = 1.0 - UV.y;
		VERTEX *= 1.0 - smoothstep(19.0, 32.0, distance(root.xz, CAMERA_POSITION_WORLD.xz));
		VERTEX.x += tip * tip * (0.035 * sin(TIME * 1.7 + root.x * 0.5 + root.z * 0.3) + 0.015 * sin(TIME * 4.3 + root.x * 2.0));
	}
	// Leaves shade like one round crown, so both sides of a card keep the same normal.
	crown = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}
void fragment() {
	vec4 t = texture(leaves, UV);
	NORMAL = normalize(crown);
	ALBEDO = t.rgb * COLOR.rgb;
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = 0.42;
}
