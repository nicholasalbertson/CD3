extends SceneTree
## Offline authoring utility. Runtime uses the saved textures; fallback generation
## remains available when making a new theme. Run Godot --editor --import afterward.
const WorldArt = preload("res://visual_world.gd")

func _initialize() -> void:
	var world = WorldArt.new()
	var passed: bool = true
	for floor_index in range(3):
		world.current_floor = floor_index + 1
		# Keep generated experiments separate from the supplied reference artwork.
		var folder = "res://assets/generated_tiles/" + WorldArt.TILE_THEMES[floor_index]
		DirAccess.make_dir_recursive_absolute(folder)
		for wall in [false, true]:
			var paint: Color = WorldArt.WALL_COLORS[floor_index] if wall else WorldArt.FLOOR_COLORS[floor_index]
			var textures: Dictionary = world.make_texture(paint, wall)
			var prefix = folder + ("/wall" if wall else "/floor")
			passed = textures.albedo.get_image().save_png(prefix + ".png") == OK and passed
			passed = textures.normal.get_image().save_png(prefix + "_normal.png") == OK and passed
			print("BAKED ", prefix)
	world.free()
	quit(0 if passed else 1)
