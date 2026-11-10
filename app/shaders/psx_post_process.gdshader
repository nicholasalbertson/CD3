shader_type canvas_item;
render_mode unshaded;

// This node is drawn before the high-resolution UI CanvasLayer.
uniform sampler2D screen_texture : hint_screen_texture, filter_nearest, repeat_disable;
uniform vec2 render_resolution = vec2(320.0, 200.0);
uniform bool rgb565 = false;
uniform float dither_strength : hint_range(0.0, 1.0) = 0.7;
uniform float scanline_strength : hint_range(0.0, 0.2) = 0.025;
uniform float vignette_strength : hint_range(0.0, 0.5) = 0.12;
// 1 skips the posterize, dither, and scanline so smooth environment colors stay smooth.
// Character sprites are still sampled nearest-neighbor by the viewport.
uniform float polish : hint_range(0.0, 1.0) = 0.0;
// 0 leaves the picture alone. Above that, luminance is pulled toward a 3-stop area palette.
uniform float grade_mix : hint_range(0.0, 1.0) = 0.0;
uniform vec3 grade_lo = vec3(1.0);
uniform vec3 grade_mid = vec3(1.0);
uniform vec3 grade_hi = vec3(1.0);
// 0 leaves the frame lit. A positive radius darkens everything outside the lantern.
uniform vec2 light_uv = vec2(0.5, 0.45);
uniform float light_radius : hint_range(0.0, 1.0) = 0.0;

float bayer4(ivec2 pixel) {
	int x = pixel.x & 3;
	int y = pixel.y & 3;
	int low = 2 * ((x & 1) ^ (y & 1)) + (y & 1);
	int high = 2 * (((x >> 1) & 1) ^ ((y >> 1) & 1)) + ((y >> 1) & 1);
	return (float(low * 4 + high) + 0.5) / 16.0 - 0.5;
}

void fragment() {
	vec2 resolution = max(render_resolution, vec2(2.0));
	ivec2 pixel = ivec2(floor(SCREEN_UV * resolution));
	// Sample at internal-pixel centers, retaining sharp nearest-neighbor scaling.
	vec2 uv = (vec2(pixel) + vec2(0.5)) / resolution;
	vec3 color = texture(screen_texture, uv).rgb;
	if (grade_mix > 0.001) {
		float luma = dot(color, vec3(0.299, 0.587, 0.114));
		vec3 graded = mix(grade_lo, grade_mid, smoothstep(0.05, 0.45, luma));
		graded = mix(graded, grade_hi, smoothstep(0.45, 0.92, luma));
		color = mix(color, graded * (0.65 + 0.35 * color), grade_mix);
	}
	if (light_radius > 0.001) {
		float dist = length((SCREEN_UV - light_uv) * vec2(1.15, 0.9));
		float shade = smoothstep(light_radius, light_radius + 0.22, dist);
		color *= mix(1.0, 0.07, shade);
	}
	vec2 centered = SCREEN_UV * 2.0 - 1.0;
	float vignette = smoothstep(0.3, 1.25, length(centered * vec2(0.8, 1.0)));
	color *= 1.0 - vignette * vignette_strength;
	if (polish < 0.5) {
		vec3 levels = rgb565 ? vec3(31.0, 63.0, 31.0) : vec3(31.0);
		float dither = bayer4(pixel) * dither_strength;
		color = floor(clamp(color, vec3(0.0), vec3(1.0)) * levels + vec3(0.5 + dither)) / levels;
		color *= 1.0 - float(pixel.y & 1) * scanline_strength;
	}
	COLOR = vec4(clamp(color, vec3(0.0), vec3(1.0)), 1.0);
}
