shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, shadows_disabled;
uniform sampler2D card : source_color, filter_linear_mipmap;
uniform float dim = 1.0;
uniform float near = 110.0;
varying float shade;
void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz;
	vec2 d = normalize(CAMERA_POSITION_WORLD.xz - root.xz);
	float s = distance(root.xz, CAMERA_POSITION_WORLD.xz) < near ? 0.0 : length(MODEL_MATRIX[0].xyz);
	VERTEX = (VIEW_MATRIX * vec4(root + vec3(d.y * VERTEX.x, VERTEX.y, -d.x * VERTEX.x) * s, 1.0)).xyz;
	shade = COLOR.r;
}
void fragment() {
	vec4 t = texture(card, UV);
	if (t.a < 0.35) discard;
	ALBEDO = t.rgb * 2.0 * shade * dim;
}
