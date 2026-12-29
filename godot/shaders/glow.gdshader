shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
uniform float strength = 1.0;
void vertex() {
	// Pools of light lie on the road, so they are drawn a little closer than it.
	POSITION = PROJECTION_MATRIX * MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	POSITION.z += 0.0004 * POSITION.w * clamp(20.0 / POSITION.w, 0.0, 1.0);
}
void fragment() {
	float r = length(UV * 2.0 - 1.0);
	ALBEDO = COLOR.rgb * strength * pow(clamp(1.0 - r, 0.0, 1.0), 2.0);
}
