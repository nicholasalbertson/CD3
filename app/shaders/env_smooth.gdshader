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
uniform bool use_atlas = false;
uniform bool use_world_uv = false;
uniform float world_uv_scale = 0.32;

varying flat vec4 tile_custom;
varying vec3 world_vertex;

void vertex() {
	tile_custom = INSTANCE_CUSTOM;
	world_vertex = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = UV * uv_scale;
	float shade = 1.0;
	if (use_world_uv) {
		uv = world_vertex.xz * world_uv_scale;
		shade = 0.94 + tile_custom.r * 0.03;
	} else if (use_atlas) {
		float variant = clamp(floor(tile_custom.r + 0.5), 0.0, 3.0);
		vec2 cell = vec2(mod(variant, 2.0), floor(variant * 0.5));
		vec2 local = clamp(UV, vec2(0.04), vec2(0.96));
		local = local * 0.42 + vec2(0.04);
		local += (tile_custom.gb - vec2(0.5)) * 0.035;
		uv = local + cell * 0.5;
	}
	vec3 tex = use_tex ? texture(albedo_tex, uv).rgb : vec3(1.0);
	tex *= shade;
	ALBEDO = albedo_color.rgb * tex;
	if (use_normal) {
		NORMAL_MAP = texture(normal_tex, uv).rgb;
		NORMAL_MAP_DEPTH = 0.7;
	}
	EMISSION = emission_color * emission_strength;
	ROUGHNESS = roughness_amount;
}
