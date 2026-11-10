extends SceneTree
const VisualWorld = preload("res://reference_world.gd")
const Simulation = preload("res://simulation.gd")
const HybridViewport = preload("res://hybrid_viewport.gd")
const TouchControls = preload("res://touch_controls.gd")
var checks: Array[Dictionary] = []

func _initialize() -> void:
	run.call_deferred()

func check(name: String, passed: bool) -> void:
	checks.append({"name": name, "passed": passed})
	print("PASS " if passed else "FAIL ", name)

func run() -> void:
	var sim = Simulation.new()
	sim.start(42)
	var world = VisualWorld.new()
	root.add_child(world)
	world.setup(sim)
	world.set_process(false)
	var temporary = Node3D.new()
	world.add_child(temporary)
	var count: int = temporary.get_child_count()
	check("zero_length_limb_skipped", world.limb(temporary, Vector3.ONE, Vector3.ONE, 0.1, Color.WHITE) == null and temporary.get_child_count() == count)
	var downward = world.limb(temporary, Vector3.UP, Vector3.ZERO, 0.1, Color.WHITE)
	check("downward_taper_orientation", (downward.quaternion * Vector3.UP).dot(Vector3.DOWN) > 0.9999)
	var upward = world.limb(temporary, Vector3.ZERO, Vector3.UP, 0.1, Color.WHITE)
	check("upward_taper_orientation", (upward.quaternion * Vector3.UP).dot(Vector3.UP) > 0.9999)
	var bevel = world.bevel_mesh(Vector3.ZERO)
	var finite: bool = true
	for surface in range(bevel.get_surface_count()):
		for vertex in bevel.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]:
			finite = finite and vertex.is_finite()
	check("zero_axis_bevel_is_finite", finite and bevel.get_surface_count() == 1)
	var arrays = bevel.surface_get_arrays(0)
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var geometric_normal = (vertices[1] - vertices[0]).cross(vertices[2] - vertices[0])
	check("custom_mesh_uses_godot_front_face_winding", geometric_normal.dot(normals[0]) < 0.0)
	world.burst(Vector3(2, 1, 2), Color.WHITE, 3)
	var old_velocity: Vector3 = world.effects[0].velocity
	var old_position: Vector3 = world.effects[0].node.position
	var simulation_before = sim.snapshot()
	world._process(0.1)
	var velocity: Vector3 = world.effects[0].velocity
	check("particle_gravity_persists", is_equal_approx(velocity.y, old_velocity.y - 0.32))
	check("particle_position_uses_updated_velocity", world.effects[0].node.position.is_equal_approx(old_position + velocity * 0.1))
	check("animation_does_not_advance_simulation", simulation_before == sim.snapshot())
	var particle = world.effects[0].node
	var original_floor: Material = world.tile_material
	var floor_color: Color = world.tile_material.get_shader_parameter("albedo_color")
	check("runtime_uses_smooth_floor_color", world.tile_material is ShaderMaterial and floor_color.r > 0.4 and floor_color.g > 0.2)
	world.build_floor(sim)
	check("floor_change_detaches_effects", world.effects.is_empty() and particle.get_parent() == null and particle.is_queued_for_deletion())
	check("same_floor_reuses_stone_materials", original_floor == world.tile_material and world.stone_cache.size() == 2)
	sim.start(71)
	world.build_floor(sim)
	check("new_seed_reuses_stone_materials", original_floor == world.tile_material and world.stone_cache.size() == 2)
	sim.floor_number = 2
	sim.generate_floor()
	world.build_floor(sim)
	check("later_floors_reuse_lantern_materials", world.stone_cache.size() == 4 and world.tile_material is ShaderMaterial)
	sim.floor_number = 1
	sim.generate_floor()
	sim.hp = 5
	sim.enemy_hp = 6
	world.sync(sim, true)
	check("restored_state_has_no_hit_flash", world.effects.is_empty() and world.strike == 0.0 and world.squash == 0.0 and world.last_hp == 5 and world.last_enemy_hp == 6)
	var floor_span: float = world.floor_batch.multimesh.mesh.get_aabb().size.x
	check("continuous_floor_has_no_artificial_grid_gaps", world.floor_batch.multimesh.instance_count == 143 and floor_span >= world.TILE * 0.8 and not world.floor_batch.multimesh.use_colors)
	check("cave_walls_cover_blocked_cells_in_continuous_runs", world.wall_cells_covered == sim.walls.size() and world.wall_segments < world.wall_cells_covered)
	var hero_meshes = world.hero.find_children("*", "MeshInstance3D", true, false)
	check("character_uses_actual_billboard_art", hero_meshes.size() == 2 and world.artwork.Pell.material_override.get_shader_parameter("billboard") == true and world.limbs.is_empty())
	var source_assets_ok: bool = true
	var anchored: bool = true
	for sprite in world.artwork.values():
		var texture: Texture2D = sprite.material_override.get_shader_parameter("albedo_texture")
		var image: Image = texture.get_image()
		var quad: QuadMesh = sprite.mesh
		source_assets_ok = source_assets_ok and image.get_pixel(0, 0).a < 0.01 and image.get_pixel(image.get_width() / 2, image.get_height() / 2).a > 0.8
		source_assets_ok = source_assets_ok and is_equal_approx(quad.size.x / quad.size.y, float(image.get_width()) / image.get_height())
		var bottom: float = quad.center_offset.y - quad.size.y * 0.5 + sprite.position.y
		anchored = anchored and bottom > 0.0 and bottom < 0.1
	check("artwork_has_real_alpha_and_original_aspect", source_assets_ok)
	check("billboard_feet_remain_above_floor", anchored)
	var precise_transform: Transform3D = world.hero.transform
	world.set_retro_options(Vector2(640, 400), 1.0, 1.0)
	check("retro_controls_leave_gameplay_transforms_precise", world.hero.transform == precise_transform)
	check("camera_allows_perspective_affine_warp", world.camera.projection == Camera3D.PROJECTION_PERSPECTIVE)
	var hybrid = HybridViewport.new()
	root.add_child(hybrid)
	hybrid.target_height = 200
	hybrid.configure(Vector2(1280, 800))
	await process_frame
	check("classic_world_resolution_is_independent", hybrid.world_viewport.size == Vector2i(320, 200) and hybrid.post_process.size == Vector2(320, 200))
	check("post_process_runs_inside_low_resolution_world", hybrid.post_process.get_viewport() == hybrid.world_viewport and hybrid.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST)
	var ratios_ok: bool = true
	var characters_framed: bool = true
	var measured: Array[Dictionary] = []
	world.reparent(hybrid.world_viewport)
	for display_size in [Vector2(1440, 1080), Vector2(1920, 1080), Vector2(2520, 1080)]:
		hybrid.resize_surface(display_size)
		await process_frame
		var internal: Vector2i = hybrid.world_viewport.size
		world.sync(sim, true)
		for actor in [world.hero, world.companion, world.foe]:
			var screen: Vector2 = world.camera.unproject_position(actor.position)
			characters_framed = characters_framed and screen.x > 10 and screen.x < internal.x - 10
		var expected: Vector2 = display_size / hybrid.stretch_shrink
		ratios_ok = ratios_ok and absf(internal.x - expected.x) < 1.0 and absf(internal.y - expected.y) < 1.0 and internal.y <= 200
		measured.append({"display": str(display_size), "internal": str(internal)})
	check("four_three_sixteen_nine_and_ultrawide_keep_aspect", ratios_ok)
	check("reference_camera_keeps_characters_in_frame_across_aspects", characters_framed)
	print("ASPECT_RATIO_MEASUREMENTS ", measured)
	var phone_clear: bool = true
	var phone_safe: bool = true
	var phone_notes: Array[Dictionary] = []
	for phone_size in [Vector2(390, 844), Vector2(844, 390), Vector2(360, 780)]:
		hybrid.target_height = 240
		hybrid.resize_surface(phone_size)
		await process_frame
		var phone_internal: Vector2i = hybrid.world_viewport.size
		world.set_retro_options(Vector2(phone_internal), 0.35, 0.65)
		world.sync(sim, true)
		var notch := 47.0
		var home := 34.0
		var safe := Rect2(0, notch, phone_size.x, phone_size.y - notch - home)
		if phone_size.x > phone_size.y:
			safe = Rect2(notch, home, phone_size.x - notch - home, phone_size.y - home)
		var metrics: Dictionary = TouchControls.control_rects(phone_size, safe)
		for control_name in ["dpad", "actions", "utils"]:
			var box: Rect2 = metrics[control_name]
			phone_safe = phone_safe and safe.encloses(box)
		var hero_internal: Rect2 = world.hero_viewport_rect()
		var to_display := Vector2(phone_size.x / float(phone_internal.x), phone_size.y / float(phone_internal.y))
		var hero_display := Rect2(hero_internal.position * to_display, hero_internal.size * to_display)
		var blocked: bool = hero_display.intersects(metrics.dpad) or hero_display.intersects(metrics.actions) or hero_display.intersects(metrics.utils)
		var on_screen: bool = hero_display.position.x > 1.0 and hero_display.end.x < phone_size.x - 1.0 and hero_display.position.y > 1.0 and hero_display.end.y < phone_size.y - 1.0
		phone_clear = phone_clear and not blocked and on_screen
		phone_notes.append({"display": str(phone_size), "hero": str(hero_display), "blocked": blocked, "on_screen": on_screen, "dpad": str(metrics.dpad)})
	check("phone_layouts_keep_pell_clear_of_touch_controls", phone_clear)
	check("phone_controls_stay_inside_safe_area", phone_safe)
	print("PHONE_LAYOUT ", phone_notes)
	world.set_retro_options(Vector2(640, 400), 0.35, 0.65)
	hybrid.target_height = 400
	hybrid.resize_surface(Vector2(1280, 800))
	await process_frame
	check("detail_mode_uses_640_by_400", hybrid.world_viewport.size == Vector2i(640, 400))
	world.reparent(root)
	hybrid.queue_free()
	var f1 = world.feather(temporary, Vector3.ZERO, Vector3.UP, 0.1, Color.WHITE)
	var f2 = world.feather(temporary, Vector3.ZERO, Vector3.UP * 2, 0.2, Color.WHITE)
	check("feathers_share_two_sided_material", f1.material_override == f2.material_override and f1.material_override.cull_mode == BaseMaterial3D.CULL_DISABLED)
	world.shadow(temporary, 1.0)
	world.shadow(temporary, 2.0)
	check("shadows_share_shader_material", temporary.get_child(-1).material_override == temporary.get_child(-2).material_override)
	var cave_masks_match: bool = true
	var probe = VisualWorld.new()
	probe.scenery = Node3D.new()
	probe.add_child(probe.scenery)
	probe.wall_material = StandardMaterial3D.new()
	root.add_child(probe)
	for seed_value in range(50):
		for floor_value in range(1, 4):
			sim.start(seed_value)
			sim.floor_number = floor_value
			sim.generate_floor()
			for child in probe.scenery.get_children(): child.free()
			probe.build_cave_walls(sim)
			var bounds: Array[AABB] = []
			for child in probe.scenery.get_children(): bounds.append(child.transform * child.get_aabb())
			for y in range(sim.SIZE.y):
				for x in range(sim.SIZE.x):
					var cell = Vector2i(x, y)
					var has_wall: bool = false
					for box in bounds:
						has_wall = has_wall or box.has_point(probe.world_position(cell) + Vector3.UP * 0.1)
					cave_masks_match = cave_masks_match and has_wall == sim.is_wall(cell)
	check("cave_geometry_matches_collision_on_150_maps", cave_masks_match)
	probe.free()
	var passed: bool = true
	for item in checks:
		passed = passed and item.passed
	DirAccess.make_dir_recursive_absolute("res://artifacts")
	var output = FileAccess.open("res://artifacts/render-regressions.json", FileAccess.WRITE)
	output.store_string(JSON.stringify({"passed": passed, "checks": checks, "engine": Engine.get_version_info().string}, "  "))
	output.close()
	print("RENDER_REGRESSIONS ", checks.size(), " passed=", passed)
	world.queue_free()
	quit(0 if passed else 1)
