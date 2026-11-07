shader_type canvas_item;

render_mode unshaded;

// ============================================================
// PSX Post-Process Shader
// Full-screen effect for the SubViewportContainer ColorRect
// - 15-bit / 16-bit color depth reduction
// - Ordered 4×4 Bayer dithering
// - Optional CRT scanlines
// ============================================================

uniform sampler2D screen_texture : hint_screen_texture, filter_nearest;

uniform bool enable_color_reduction = true;
uniform int color_bits : hint_range(1, 8) = 5;          // 5 = classic 15-bit (32 levels)
uniform float dither_strength : hint_range(0.0, 2.0) = 1.0;

uniform bool enable_scanlines = true;
uniform float scanline_opacity : hint_range(0.0, 1.0) = 0.25;
uniform float scanline_frequency : hint_range(0.5, 4.0) = 1.0;

// Classic 4x4 Bayer matrix (normalized 0–1)
const float bayer_4x4[16] = float[](
	 0.0/16.0,  8.0/16.0,  2.0/16.0, 10.0/16.0,
	12.0/16.0,  4.0/16.0, 14.0/16.0,  6.0/16.0,
	 3.0/16.0, 11.0/16.0,  1.0/16.0,  9.0/16.0,
	15.0/16.0,  7.0/16.0, 13.0/16.0,  5.0/16.0
);

float get_bayer(ivec2 p) {
	int idx = (p.x & 3) + (p.y & 3) * 4;
	return bayer_4x4[idx];
}

void fragment() {
	vec2 uv = SCREEN_UV;
	vec4 col = textureLod(screen_texture, uv, 0.0);

	if (enable_color_reduction) {
		float levels = exp2(float(color_bits)) - 1.0;   // 5 bits → 31

		// Ordered dither
		ivec2 pixel = ivec2(FRAGCOORD.xy);
		float d = get_bayer(pixel);
		col.rgb += (d - 0.5) * dither_strength / levels;

		// Quantize
		col.rgb = floor(clamp(col.rgb, 0.0, 1.0) * levels + 0.5) / levels;
	}

	// Optional CRT-style scanlines (subtle, performance-friendly)
	if (enable_scanlines && scanline_opacity > 0.0) {
		float scan = sin(FRAGCOORD.y * scanline_frequency * 3.14159) * 0.5 + 0.5;
		scan = pow(scan, 1.5); // sharper dark bands
		col.rgb *= mix(1.0, scan, scanline_opacity);
	}

	COLOR = col;
}
