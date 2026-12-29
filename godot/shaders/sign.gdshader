shader_type spatial;
render_mode specular_disabled;
uniform sampler2D sheet : source_color, filter_linear_mipmap_anisotropic;
uniform vec2 cells = vec2(1.0);
global uniform float night;
varying vec2 cell;
void vertex() { cell = INSTANCE_CUSTOM.xy + UV / cells; }
void fragment() { ALBEDO = texture(sheet, cell).rgb; EMISSION = ALBEDO * night * 0.75; }
