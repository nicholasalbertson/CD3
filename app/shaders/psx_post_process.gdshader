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
