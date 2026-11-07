extends SceneTree
## GPU checks: run with a display, not --headless (which has no shader output).
const PSX = preload("res://shaders/psx_material.gdshader")
const POST = preload("res://shaders/psx_post_process.gdshader")
var checks: Array[Dictionary] = []

func _initialize() -> void:
	run.call_deferred()

func check(label: String, passed: bool, detail: Dictionary = {}) -> void:
	checks.append({"name": label, "passed": passed, "detail": detail})
	print("PASS " if passed else "FAIL ", label, " ", detail)

func frame(viewport: SubViewport) -> Image:
	await process_frame
	await RenderingServer.frame_post_draw
	return viewport.get_texture().get_image()

func different(a: Image, b: Image) -> int:
	var count: int = 0
	for y in range(a.get_height()):
		for x in range(a.get_width()):
			if a.get_pixel(x, y) != b.get_pixel(x, y):
				count += 1
	return count

func run() -> void:
	var viewport = SubViewport.new()
	viewport.size = Vector2i(256, 192)
	viewport.own_world_3d = true
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	var environment = WorldEnvironment.new()
	var settings = Environment.new()
	settings.background_mode = Environment.BG_COLOR
	settings.background_color = Color.BLACK
	environment.environment = settings
	viewport.add_child(environment)
	var camera = Camera3D.new()
	camera.position = Vector3(0.13, 1.45, 2.6)
	viewport.add_child(camera)
	camera.look_at(Vector3(0, 0, -0.5))
	camera.current = true
	var plane = MeshInstance3D.new()
	var mesh = PlaneMesh.new()
	mesh.size = Vector2(3.2, 4.0)
	plane.mesh = mesh
	var checker = Image.create(64, 64, false, Image.FORMAT_RGB8)
	for y in range(64):
		for x in range(64):
			checker.set_pixel(x, y, Color("e5ad62") if (int(x / 4) + int(y / 4)) % 2 == 0 else Color("264c78"))
	var mat = ShaderMaterial.new()
	mat.shader = PSX
	mat.set_shader_parameter("use_texture", true)
	mat.set_shader_parameter("albedo_texture", ImageTexture.create_from_image(checker))
	mat.set_shader_parameter("vertex_lit", false)
	mat.set_shader_parameter("snap_resolution", Vector2(viewport.size))
	mat.set_shader_parameter("jitter_strength", 0.0)
	mat.set_shader_parameter("affine_strength", 0.0)
	plane.material_override = mat
	viewport.add_child(plane)
	await frame(viewport)
	var perspective = await frame(viewport)
	mat.set_shader_parameter("affine_strength", 1.0)
	var affine = await frame(viewport)
	var affine_changed: int = different(perspective, affine)
	check("affine_mapping_changes_oblique_texture", affine_changed > 1000, {"changed_pixels": affine_changed})
	perspective.save_png("res://artifacts/shader-perspective.png")
	affine.save_png("res://artifacts/shader-affine.png")
	mat.set_shader_parameter("affine_strength", 0.0)
	var precise_transform: Transform3D = plane.transform
	var precise_camera: Transform3D = camera.transform
	mat.set_shader_parameter("jitter_strength", 1.0)
	var snapped = await frame(viewport)
	var snapped_changed: int = different(perspective, snapped)
	check("screen_space_snapping_changes_rasterization", snapped_changed > 100, {"changed_pixels": snapped_changed})
	check("raster_snapping_preserves_world_transforms", plane.transform == precise_transform and camera.transform == precise_camera)
	snapped.save_png("res://artifacts/shader-snapped.png")
	# A fractional camera move should produce new snapping thresholds, independently
	# of gameplay updates. Preserve full precision in the camera transform.
	camera.position.x += 0.017
	var translated = await frame(viewport)
	check("fractional_camera_translation_updates_snapped_output", different(snapped, translated) > 100 and is_equal_approx(camera.position.x, precise_camera.origin.x + 0.017))
	# The character batching pass bakes albedo colors into vertex colors. Verify
	# that its color space matches an equivalent unmerged material on this backend.
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("jitter_strength", 0.0)
	var paint = Color("e6a832")
	mat.set_shader_parameter("albedo_color", paint)
	var painted = await frame(viewport)
	var arrays = mesh.surface_get_arrays(0)
	var vertex_colors = PackedColorArray()
	vertex_colors.resize(arrays[Mesh.ARRAY_VERTEX].size())
	var render_method := str(ProjectSettings.get_setting("rendering/renderer/rendering_method", "gl_compatibility"))
	vertex_colors.fill(paint if render_method == "gl_compatibility" else paint.srgb_to_linear())
	arrays[Mesh.ARRAY_COLOR] = vertex_colors
	var colored_mesh = ArrayMesh.new()
	colored_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	plane.mesh = colored_mesh
	mat.set_shader_parameter("albedo_color", Color.WHITE)
	mat.set_shader_parameter("use_vertex_color", true)
	var baked = await frame(viewport)
	check("batched_vertex_colors_preserve_material_albedo", different(painted, baked) < 100, {"changed_pixels": different(painted, baked)})
	viewport.queue_free()
	await process_frame

	var palette_view = SubViewport.new()
	palette_view.size = Vector2i(64, 64)
	palette_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(palette_view)
	var background = ColorRect.new()
	background.size = Vector2(64, 64)
	background.color = Color(0.411, 0.411, 0.411)
	palette_view.add_child(background)
	var post = ColorRect.new()
	post.size = Vector2(64, 64)
	var post_mat = ShaderMaterial.new()
	post_mat.shader = POST
	post_mat.set_shader_parameter("render_resolution", Vector2(64, 64))
	post_mat.set_shader_parameter("scanline_strength", 0.0)
	post_mat.set_shader_parameter("vignette_strength", 0.0)
	post_mat.set_shader_parameter("dither_strength", 1.0)
	post.material = post_mat
	palette_view.add_child(post)
	await frame(palette_view)
	var palette = await frame(palette_view)
	var levels: Dictionary = {}
	var repeats: bool = true
	var quantized: bool = true
	for y in range(16):
		for x in range(16):
			var pixel: Color = palette.get_pixel(x, y)
			levels[pixel.r8] = true
			quantized = quantized and absf(pixel.r * 31.0 - roundf(pixel.r * 31.0)) < 0.07
			repeats = repeats and pixel == palette.get_pixel(x + 4, y + 4)
	check("rgb555_palette_is_quantized", quantized, {"output_levels": levels.keys()})
	check("bayer_dither_repeats_every_four_pixels", repeats and levels.size() == 2)
	palette.save_png("res://artifacts/shader-dither.png")
	post_mat.set_shader_parameter("rgb565", true)
	var palette565 = await frame(palette_view)
	var green_63: bool = true
	var distinct_green: bool = false
	for y in range(4):
		for x in range(4):
			var pixel: Color = palette565.get_pixel(x, y)
			green_63 = green_63 and absf(pixel.g * 63.0 - roundf(pixel.g * 63.0)) < 0.14
			distinct_green = distinct_green or pixel.g8 != pixel.r8
	check("rgb565_has_independent_six_bit_green", green_63 and distinct_green)
	var passed: bool = true
	for item in checks:
		passed = passed and item.passed
	var output = FileAccess.open("res://artifacts/shader-verification.json", FileAccess.WRITE)
	output.store_string(JSON.stringify({"passed": passed, "engine": Engine.get_version_info().string, "checks": checks}, "  "))
	output.close()
	print("SHADER_VERIFICATION ", checks.size(), " passed=", passed)
	palette_view.queue_free()
	quit(0 if passed else 1)
