shader_type canvas_item;
uniform sampler2D city : source_color, repeat_disable, filter_linear_mipmap;
uniform vec2 centre;
uniform float turn = 0.0;
uniform float span = 0.05;
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p), c = cos(turn), s = sin(turn);
	vec2 q = (p + vec2(0.0, -0.18)) * span;
	vec2 at = centre + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
	vec4 m = texture(city, at);
	COLOR = vec4(mix(m.rgb, vec3(0.08, 0.12, 0.13), smoothstep(0.955, 0.965, r)), 1.0 - smoothstep(0.985, 1.0, r));
}
