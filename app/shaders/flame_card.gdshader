shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_opaque;

uniform sampler2D albedo_tex : source_color, hint_default_white, filter_linear, repeat_disable;
uniform vec4 tint : source_color = vec4(1.0, 0.7, 0.3, 1.0);
uniform float frames = 4.0;
uniform float fps = 9.0;

void vertex() {
	vec3 pos = MODEL_MATRIX[3].xyz;
	float sx = length(MODEL_MATRIX[0].xyz);
	float sy = length(MODEL_MATRIX[1].xyz);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(
		vec4(sx, 0.0, 0.0, 0.0),
		vec4(0.0, sy, 0.0, 0.0),
		vec4(0.0, 0.0, sx, 0.0),
		vec4(pos, 1.0)
	);
}

void fragment() {
	float frame = floor(mod(TIME * fps, frames));
	vec2 uv = vec2((UV.x + frame) / frames, UV.y);
	vec4 tex = texture(albedo_tex, uv);
	ALBEDO = tex.rgb * tint.rgb;
	ALPHA = tex.a * tint.a;
	EMISSION = ALBEDO * 1.6;
}
