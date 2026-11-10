shader_type spatial;
render_mode diffuse_toon, specular_disabled, cull_back;

// Flat color only. No albedo texture, so floors and walls cannot pick up noise.
uniform vec4 albedo_color : source_color = vec4(0.62, 0.45, 0.32, 1.0);
uniform vec3 emission_color : source_color = vec3(0.0);
uniform float emission_strength = 0.0;

void fragment() {
	ALBEDO = albedo_color.rgb;
	EMISSION = emission_color * emission_strength;
	ROUGHNESS = 0.94;
}
