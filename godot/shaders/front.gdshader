shader_type spatial;
render_mode specular_disabled;
uniform sampler2D brick : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D plaster : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
varying vec3 at;
varying vec3 out_n;
varying vec3 paint;
void vertex() {
	at = vec3(VERTEX.x * length(MODEL_MATRIX[0].xyz) + MODEL_MATRIX[3].x + MODEL_MATRIX[3].z, VERTEX.y + MODEL_MATRIX[3].y, VERTEX.z);
	out_n = NORMAL;
	paint = COLOR.rgb * INSTANCE_CUSTOM.rgb;
}
vec3 even(sampler2D t, vec2 p) { return texture(t, p).rgb / textureLod(t, p, 10.0).rgb; }
void fragment() {
	vec2 q = abs(out_n.y) > 0.7 ? at.xz : vec2(at.x + at.z, at.y);
	// A tint with no blue in it means bare brick.
	vec3 c = paint.b < 0.004 ? even(brick, q / 1.05) * vec3(0.3, 0.17, 0.115) * paint.r : paint * even(plaster, q / 3.4);
	ALBEDO = c * mix(vec3(1.0), even(plaster, q * vec2(0.23, 0.05)), 0.45);
}
