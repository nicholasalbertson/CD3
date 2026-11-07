extends SceneTree
const VisualWorld = preload("res://visual_world.gd")
const Simulation = preload("res://simulation.gd")
const HybridViewport = preload("res://hybrid_viewport.gd")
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
	var original_texture = world.tile_material.albedo_texture
	check("runtime_uses_authored_texture_assets", original_texture.resource_path == "res://assets/tiles/mysterious_dungeon/floor.png")
	world.build_floor(sim)
	check("floor_change_detaches_effects", world.effects.is_empty() and particle.get_parent() == null and particle.is_queued_for_deletion())
	check("same_floor_reuses_stone_textures", original_texture == world.tile_material.albedo_texture and world.stone_cache.size() == 2)
	sim.start(71)
	world.build_floor(sim)
	check("new_seed_reuses_stone_textures", original_texture == world.tile_material.albedo_texture and world.stone_cache.size() == 2)
	sim.floor_number = 2
	sim.generate_floor()
	world.build_floor(sim)
	check("second_theme_has_separate_texture_cache", original_texture != world.tile_material.albedo_texture and world.stone_cache.size() == 4)
	sim.floor_number = 1
	sim.generate_floor()
	sim.hp = 5
	sim.enemy_hp = 6
	world.sync(sim, true)
	check("restored_state_has_no_hit_flash", world.effects.is_empty() and world.strike == 0.0 and world.squash == 0.0 and world.last_hp == 5 and world.last_enemy_hp == 6)
	check("tiles_use_one_colored_multimesh", world.floor_batch.multimesh.instance_count == 143 and world.floor_batch.multimesh.use_colors and world.tile_material.vertex_color_use_as_albedo)
	check("static_scenery_is_batched", world.static_meshes_batched > 50 and world.static_batches < world.static_meshes_batched)
	var hero_meshes = world.hero.find_children("*", "MeshInstance3D", true, false)
	check("character_meshes_merge_without_losing_articulation", hero_meshes.size() < 20 and is_instance_valid(world.limbs.hero_head) and is_instance_valid(world.limbs.hero_wing_l))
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
	var measured: Array[Dictionary] = []
	for display_size in [Vector2(1440, 1080), Vector2(1920, 1080), Vector2(2520, 1080)]:
		hybrid.resize_surface(display_size)
		await process_frame
		var internal: Vector2i = hybrid.world_viewport.size
		var expected: Vector2 = display_size / hybrid.stretch_shrink
		ratios_ok = ratios_ok and absf(internal.x - expected.x) < 1.0 and absf(internal.y - expected.y) < 1.0 and internal.y <= 200
		measured.append({"display": str(display_size), "internal": str(internal)})
	check("four_three_sixteen_nine_and_ultrawide_keep_aspect", ratios_ok)
	print("ASPECT_RATIO_MEASUREMENTS ", measured)
	hybrid.target_height = 400
	hybrid.resize_surface(Vector2(1280, 800))
	await process_frame
	check("detail_mode_uses_640_by_400", hybrid.world_viewport.size == Vector2i(640, 400))
	hybrid.queue_free()
	var f1 = world.feather(temporary, Vector3.ZERO, Vector3.UP, 0.1, Color.WHITE)
	var f2 = world.feather(temporary, Vector3.ZERO, Vector3.UP * 2, 0.2, Color.WHITE)
	check("feathers_share_two_sided_material", f1.material_override == f2.material_override and f1.material_override.cull_mode == BaseMaterial3D.CULL_DISABLED)
	world.shadow(temporary, 1.0)
	world.shadow(temporary, 2.0)
	check("shadows_share_shader_material", temporary.get_child(-1).material_override == temporary.get_child(-2).material_override)
	var torch_positions_safe: bool = true
	var preferred = [Vector2i(1, 2), Vector2i(5, 1), Vector2i(10, 2), Vector2i(1, 7), Vector2i(10, 8)]
	for seed_value in range(50):
		for floor_value in range(1, 4):
			sim.start(seed_value)
			sim.floor_number = floor_value
			sim.generate_floor()
			var used: Dictionary = {}
			for wanted in preferred:
				var cell: Vector2i = world.torch_cell(sim, wanted, used)
				torch_positions_safe = torch_positions_safe and cell.x >= 0 and not sim.is_wall(cell) and not used.has(cell) and cell not in [sim.player, sim.follower, sim.enemy, sim.item, sim.stairs]
				used[cell] = true
	check("torches_clear_walls_and_actors_150_maps", torch_positions_safe)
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
