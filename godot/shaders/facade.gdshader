shader_type spatial;
render_mode cull_disabled, specular_disabled;
uniform sampler2DArray facade : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
global uniform float night;
varying vec3 at;
varying vec3 out_n;
varying vec4 paint;
void vertex() { at = VERTEX; out_n = NORMAL; paint = CUSTOM0 * 1.1; }
void fragment() {
	vec4 wall = texture(facade, vec3(UV, floor(UV2.x + 0.5)));
	// Paint tints the walls and leaves the glass alone.
	vec3 base = wall.rgb * mix(paint.rgb, vec3(1.0), wall.a);
	vec3 ray = normalize(at - CAMERA_POSITION_WORLD), up = reflect(ray, normalize(out_n));
	float facing = 1.0 - abs(dot(ray, normalize(out_n)));
	vec3 sky = mix(vec3(1.15, 1.12, 1.02), vec3(0.34, 0.56, 0.95), smoothstep(0.0, 0.55, up.y));
	sky = mix(vec3(0.16, 0.17, 0.13), sky, smoothstep(-0.06, 0.05, up.y)) * (1.0 - 0.95 * night);
	float k = wall.a * (0.16 + 0.6 * facing * facing * facing);
	ALBEDO = base * (1.0 - k);
	// Some rooms have their lamps on; white tubes and yellow bulbs.
	vec3 room = floor(vec3(at.x + at.z, at.y, at.x - at.z) / vec3(2.7, 3.3, 9.0));
	float dice = fract(sin(dot(room, vec3(12.99, 78.23, 37.72))) * 43758.5);
	EMISSION = sky * k + wall.a * night * step(0.62, dice) * mix(vec3(1.5, 0.9, 0.4), vec3(0.95, 1.05, 1.1), step(0.86, dice));
}
