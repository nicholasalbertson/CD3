shader_type spatial;

render_mode unshaded, cull_back;

// ============================================================
// PSX Material Shader (compatible with retro_material integration)
// - Screen-space vertex jitter
// - Affine texture mapping
// - Optional texture, vertex color, emission
// - Simple point light approximation (up to 5)
// ============================================================

uniform vec4 albedo_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform bool use_texture = false;
uniform sampler2D albedo_texture : source_color, filter_nearest, repeat_enable;
uniform bool use_vertex_color = false;

uniform vec4 emission_color : source_color = vec4(0.0, 0.0, 0.0, 1.0);
uniform float emission_strength : hint_range(0.0, 16.0) = 0.0;

uniform bool enable_affine = true;
uniform float affine_strength : hint_range(0.0, 1.0) = 1.0;

uniform bool enable_jitter = true;
uniform float jitter_strength : hint_range(0.0, 1.0) = 0.65;
uniform ivec2 snap_resolution = ivec2(320, 200);

uniform float alpha_scissor : hint_range(0.0, 1.0) = 0.5;

// Point lights (filled by set_material_lights)
uniform int point_light_count = 0;
uniform vec3 point_light_positions[5];

varying vec3 v_affine;
varying vec3 v_world_pos;
varying vec3 v_vertex_color;
varying vec3 v_normal_world;

void vertex() {
	vec4 world_pos = MODEL_MATRIX * vec4(VERTEX, 1.0);
	v_world_pos = world_pos.xyz;
	v_normal_world = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	v_vertex_color = COLOR.rgb;

	vec4 view_pos = VIEW_MATRIX * world_pos;
	vec4 clip_pos = PROJECTION_MATRIX * view_pos;

	if (enable_jitter) {
		vec2 grid = vec2(snap_resolution) * (1.0 - jitter_strength * 0.5);
		grid = max(grid, vec2(1.0));
		vec2 ndc = clip_pos.xy / clip_pos.w;
		ndc = floor(ndc * grid + 0.5) / grid;
		clip_pos.xy = ndc * clip_pos.w;
	}

	POSITION = clip_pos;
	float w = clip_pos.w;
	v_affine = vec3(UV * w, w);
}

void fragment() {
	vec2 uv = UV;
	if (enable_affine && affine_strength > 0.0) {
		vec2 affine_uv = v_affine.xy / max(v_affine.z, 0.0001);
		uv = mix(UV, affine_uv, affine_strength);
	}

	vec3 base = albedo_color.rgb;
	if (use_texture) {
		base *= texture(albedo_texture, uv).rgb;
	}
	if (use_vertex_color) {
		base *= v_vertex_color;
	}

	// Simple additive point lights (no specular, PSX-style)
	vec3 lit = base * 0.15; // ambient floor
	for (int i = 0; i < point_light_count && i < 5; i++) {
		vec3 to_light = point_light_positions[i] - v_world_pos;
		float dist = length(to_light);
		float atten = 1.0 / (1.0 + dist * dist * 0.35);
		float ndotl = max(dot(normalize(v_normal_world), normalize(to_light)), 0.0);
		lit += base * ndotl * atten * 1.4;
	}

	vec3 emission = emission_color.rgb * emission_strength;
	ALBEDO = lit + emission;
	ALPHA = albedo_color.a;
	// PSX_ALPHA_VARIANT: transparent effects insert ALPHA here; opaque assets do not.
	ALPHA_SCISSOR_THRESHOLD = alpha_scissor;
}
