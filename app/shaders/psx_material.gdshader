shader_type spatial;
render_mode unshaded, cull_back;

// Raster precision is reduced only after the high-precision object/view transform.
uniform vec2 snap_resolution = vec2(320.0, 200.0);
uniform float jitter_strength : hint_range(0.0, 1.0) = 0.65;
uniform float affine_strength : hint_range(0.0, 1.0) = 1.0;
uniform sampler2D albedo_texture : source_color, hint_default_white, filter_nearest, repeat_enable;
uniform sampler2D top_texture : source_color, hint_default_white, filter_nearest, repeat_enable;
uniform bool use_top_texture = false;
uniform vec4 albedo_color : source_color = vec4(1.0);
uniform bool use_texture = false;
uniform bool use_vertex_color = false;
uniform bool vertex_lit = true;
// Upright artwork is anchored at its model origin, facing the camera in view space.
uniform bool billboard = false;
uniform bool flip_h = false;
uniform float alpha_cutoff : hint_range(0.0, 1.0) = 0.05;
// These are linear lighting intensities, rather than sRGB paint colors.
uniform vec3 ambient_color = vec3(0.32, 0.37, 0.46);
uniform vec3 key_color = vec3(0.72, 0.77, 0.86);
uniform vec3 light_direction = vec3(-0.45, 0.8, 0.35);
uniform vec3 point_light_positions[5];
uniform int point_light_count : hint_range(0, 5) = 0;
uniform vec3 emission_color : source_color = vec3(0.0);
uniform float emission_strength = 0.0;
uniform float outline_strength : hint_range(0.0, 1.0) = 0.0;
uniform vec3 outline_color = vec3(1.0, 0.86, 0.58);
uniform vec3 light_tint = vec3(1.0);
uniform float fog_start = 21.0;
uniform float fog_end = 42.0;
uniform vec3 fog_color = vec3(0.22, 0.12, 0.06);

varying vec3 affine_uv_w;
varying vec3 vertex_illumination;
varying vec3 vertex_tint;
varying float view_distance;
varying float top_surface;

void vertex() {
	vec4 view_position = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	if (billboard) {
		view_position = MODELVIEW_MATRIX * vec4(0.0, 0.0, 0.0, 1.0);
		view_position.xy += VERTEX.xy * vec2(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz));
	}
	vec4 clip_position = PROJECTION_MATRIX * view_position;
	float safe_w = max(abs(clip_position.w), 0.00001);
	vec2 ndc = clip_position.xy / safe_w;
	vec2 resolution = max(snap_resolution, vec2(2.0));
	vec2 pixel = (ndc * 0.5 + 0.5) * resolution;
	vec2 snapped_ndc = (floor(pixel + 0.5) / resolution) * 2.0 - 1.0;
	clip_position.xy = mix(ndc, snapped_ndc, jitter_strength) * safe_w;
	POSITION = clip_position;

	// Default varying interpolation is perspective-correct. Multiplying UV by W
	// before interpolation and dividing by interpolated W cancels that correction.
	affine_uv_w = vec3(UV * safe_w, safe_w);
	vertex_tint = use_vertex_color ? COLOR.rgb : vec3(1.0);
	view_distance = length(view_position.xyz);
	vec3 normal_world = normalize(MODEL_NORMAL_MATRIX * NORMAL);
	top_surface = abs(NORMAL.y) > 0.7 ? 1.0 : 0.0;
	float diffuse = max(dot(normal_world, normalize(light_direction)), 0.0);
	vec3 illumination = ambient_color + key_color * diffuse;
	vec3 world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	for (int i = 0; i < 5; i++) {
		if (i >= point_light_count) { break; }
		vec3 to_light = point_light_positions[i] - world_position;
		float distance_to_light = length(to_light);
		float attenuation = max(0.0, 1.0 - distance_to_light / 4.6);
		float lambert = max(0.15, dot(normal_world, to_light / max(distance_to_light, 0.001)));
		illumination += vec3(1.0, 0.56, 0.23) * attenuation * attenuation * lambert * 0.9;
	}
	vertex_illumination = vertex_lit ? illumination : vec3(1.0);
}

void fragment() {
	vec2 affine_uv = affine_uv_w.xy / max(affine_uv_w.z, 0.00001);
	vec2 uv = mix(UV, affine_uv, affine_strength);
	if (flip_h) { uv.x = 1.0 - uv.x; }
	vec4 texel = use_texture ? texture(albedo_texture, uv) : vec4(1.0);
	if (use_top_texture && top_surface > 0.5) { texel = texture(top_texture, uv); }
	if (texel.a * albedo_color.a < alpha_cutoff) { discard; }
	vec3 color = texel.rgb * albedo_color.rgb * vertex_tint * vertex_illumination;
	color *= light_tint;
	if (outline_strength > 0.0 && use_texture) {
		vec2 ts = vec2(1.0) / vec2(textureSize(albedo_texture, 0));
		float side = texture(albedo_texture, uv + vec2(ts.x * 2.0, 0.0)).a;
		float up = texture(albedo_texture, uv + vec2(0.0, ts.y * 2.0)).a;
		float rim = clamp((texel.a - min(side, up)) * 2.2, 0.0, 1.0);
		color += outline_color * rim * outline_strength;
	}
	color += emission_color * emission_strength;
	float fog_amount = clamp((view_distance - fog_start) / max(fog_end - fog_start, 0.001), 0.0, 1.0);
	ALBEDO = mix(color, fog_color, fog_amount * 0.72);
	// PSX_ALPHA_VARIANT: transparent effects insert ALPHA here; opaque assets do not.
}
