shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_back;

// albedo_color tints an original painted texture. With use_tex off, the color stands alone.
uniform vec4 albedo_color : source_color = vec4(0.62, 0.45, 0.32, 1.0);
uniform sampler2D albedo_tex : source_color, hint_default_white, filter_linear_mipmap, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap, repeat_enable;
uniform bool use_tex = false;
uniform bool use_normal = false;
uniform vec2 uv_scale = vec2(1.0, 1.0);
uniform vec3 emission_color : source_color = vec3(0.0);
uniform float emission_strength = 0.0;
uniform float roughness_amount : hint_range(0.0, 1.0) = 0.86;

void fragment() {
	vec2 uv = UV * uv_scale;
	vec3 tex = use_tex ? texture(albedo_tex, uv).rgb : vec3(1.0);
	ALBEDO = albedo_color.rgb * tex;
	if (use_normal) {
		NORMAL_MAP = texture(normal_tex, uv).rgb;
		NORMAL_MAP_DEPTH = 0.7;
	}
	EMISSION = emission_color * emission_strength;
	ROUGHNESS = roughness_amount;
}
