shader_type spatial;
render_mode cull_disabled;
uniform vec3 tint = vec3(1.0);
void fragment() {
	// The inside of the shell is dark lining, not paint.
	ALBEDO = FRONT_FACING ? COLOR.rgb * tint : vec3(0.045);
	ROUGHNESS = FRONT_FACING ? 0.24 : 1.0;
	METALLIC = FRONT_FACING ? 0.28 : 0.0;
	CLEARCOAT = FRONT_FACING ? 0.6 : 0.0;
	CLEARCOAT_ROUGHNESS = 0.08;
}
