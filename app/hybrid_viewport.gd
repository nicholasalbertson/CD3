@tool
extends SubViewportContainer
## Add this node in an editor scene or call configure() from the main scene.
## UI belongs in a sibling CanvasLayer with a higher draw layer, never inside world_viewport.
@export_range(120, 480, 1) var target_height: int = 400
var world_viewport: SubViewport
var post_process: ColorRect
var internal_resolution = Vector2i(320, 200)

func configure(display_size: Vector2) -> void:
	name = "Retro3D"
	stretch = true
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if world_viewport == null:
		world_viewport = SubViewport.new()
		world_viewport.name = "LowResolutionWorld"
		world_viewport.own_world_3d = true
		world_viewport.msaa_3d = Viewport.MSAA_DISABLED
		world_viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
		world_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		world_viewport.handle_input_locally = false
		add_child(world_viewport)
		var post_layer = CanvasLayer.new()
		post_layer.name = "LowResolutionPostLayer"
		post_layer.layer = 128
		world_viewport.add_child(post_layer)
		post_process = ColorRect.new()
		post_process.name = "PSXPostProcess"
		post_process.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var mat = ShaderMaterial.new()
		mat.shader = preload("res://shaders/psx_post_process.gdshader")
		mat.set_shader_parameter("polish", 1.0)
		mat.set_shader_parameter("dither_strength", 0.0)
		mat.set_shader_parameter("scanline_strength", 0.0)
		post_process.material = mat
		# Process the 3D framebuffer before scaling, so the shader costs only one
		# low-resolution pass. Sampling our own ViewportTexture would feed back.
		post_layer.add_child(post_process)
	resize_surface(display_size)

func resize_surface(display_size: Vector2) -> void:
	size = display_size
	# Integer shrink avoids resampling the 3D image. Height is quantized at or below
	# target_height; the width expands for widescreen without stretching geometry.
	stretch_shrink = maxi(1, ceili(display_size.y / target_height))
	internal_resolution = Vector2i(display_size / float(stretch_shrink))
	if world_viewport != null:
		post_process.size = Vector2(internal_resolution)
		post_process.material.set_shader_parameter("render_resolution", Vector2(internal_resolution))
