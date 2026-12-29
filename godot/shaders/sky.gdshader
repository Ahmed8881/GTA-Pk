shader_type sky;
uniform vec3 high : source_color = vec3(0.16, 0.36, 0.72);
uniform vec3 low : source_color = vec3(0.72, 0.8, 0.86);
uniform vec3 land : source_color = vec3(0.42, 0.4, 0.33);
uniform vec3 sun_tint : source_color = vec3(1.0, 0.9, 0.74);
uniform float bright = 1.0;
uniform float cover = 0.45;
global uniform float night;
// Without sin(): that falls apart into visible seams at the low precision small chips use here.
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y); }
float cloud(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.07 + 11.3; a *= 0.5; } return v; }
void sky() {
	float y = EYEDIR.y, sun = max(dot(EYEDIR, LIGHT0_DIRECTION), 0.0);
	vec3 c = mix(low, high, pow(clamp(y, 0.0, 1.0), 0.45)) * bright;
	c += sun_tint * (0.35 * pow(sun, 8.0) + 0.5 * pow(sun, 90.0)) * bright * (1.0 - night);
	if (y > 0.02 && night < 0.9) {
		vec2 p = EYEDIR.xz / (y + 0.12) * 1.3 + vec2(TIME * 0.004, 0.0);
		float d = smoothstep(cover, cover + 0.32, cloud(p)) * smoothstep(0.02, 0.18, y);
		c = mix(c, mix(low, sun_tint, 0.5) * bright * (1.25 - 0.45 * cloud(p * 1.7 + 4.0)), d * 0.85);
	}
	if (!AT_CUBEMAP_PASS) {
		if (night < 0.9) c += sun_tint * 14.0 * smoothstep(0.99985, 0.99995, sun);
		else {
			c = mix(c, vec3(4.0, 3.8, 3.3), smoothstep(0.99985, 0.99992, sun));
			vec2 g = vec2(atan(EYEDIR.z, EYEDIR.x) * 60.0, y * 75.0), q = floor(g);
			float star = hash(q);
			if (y > 0.03 && star > 0.965) c += vec3(0.8, 0.85, 1.0) * smoothstep(0.09, 0.0, length(fract(g) - 0.3 - 0.4 * vec2(hash(q + 3.0), hash(q + 7.0)))) * (star - 0.95) * 14.0;
		}
	}
	COLOR = mix(c, land * bright, smoothstep(0.0, -0.05, y));
}
