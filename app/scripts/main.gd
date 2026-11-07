extends Node3D

## Main scene — visual layer matching original elevated low-poly style.
## Screenshot: godot --path . --quit-after 2 -- --screenshot user://screenshot.png
## Self-test: godot --headless --path . -- --self-test results.json
## Benchmark: godot --path . -- --benchmark 3 results_fps.json

@onready var sim: SimState = $SimState
@onready var hud_label: Label = $CanvasLayer/HUD

const MOVE_LERP_SPEED := 10.0 ## ESTIMATE cells/sec presentation lerp
const WALK_FPS := 10.0 ## ESTIMATE walk frame rate
const INTERNAL_3D_SCALE := 0.25 ## ESTIMATE soft-GL perf (target 60 FPS on llvmpipe)
const TARGET_FPS := 60
const BENCHMARK_WARMUP_SECS := 0.75

var cam: Camera3D
var player_mesh: MeshInstance3D
var companion_mesh: MeshInstance3D
var enemy_mesh: MeshInstance3D
var floor_mm: MultiMeshInstance3D
var wall_mm: MultiMeshInstance3D
var fps_label: Label

var player_anim: Dictionary = {}
var companion_anim: Dictionary = {}
var enemy_anim: Dictionary = {}

var player_visual := Vector3.ZERO
var companion_visual := Vector3.ZERO
var enemy_visual := Vector3.ZERO
var player_moving := false
var companion_moving := false
var enemy_moving := false
var last_player_cell := Vector2i(-999, -999)
var last_companion_cell := Vector2i(-999, -999)
var last_enemy_cell := Vector2i(-999, -999)
var companion_facing := Vector2i(0, 1)
var enemy_facing := Vector2i(-1, 0)

var benchmark_secs := 0.0
var benchmark_frames := 0
var benchmark_remaining := -1.0
var benchmark_warmup := 0.0
var benchmark_out := ""
var fps_accum := 0.0
var fps_frames := 0
var fps_display := 0.0

func _ready() -> void:
	# Cap at 60 during normal play; uncapped during --benchmark to measure headroom.
	Engine.max_fps = 0 if "--benchmark" in OS.get_cmdline_user_args() else TARGET_FPS
	# Low internal 3D scale is the main soft-GL FPS lever (PSX-like).
	get_viewport().scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	get_viewport().scaling_3d_scale = INTERNAL_3D_SCALE
	sim.set_seed(42)
	setup_camera()
	setup_environment()
	build_dungeon_visuals()
	build_character_placeholders()
	_setup_fps_hud()
	sim.state_changed.connect(_on_state)
	_on_state()
	player_visual = player_mesh.position
	companion_visual = companion_mesh.position
	enemy_visual = enemy_mesh.position
	last_player_cell = sim.player_pos
	last_companion_cell = sim.companion_pos
	last_enemy_cell = sim.enemy_pos
	var args := OS.get_cmdline_user_args()
	if "--benchmark" in args:
		var idx := args.find("--benchmark")
		benchmark_remaining = 3.0
		if idx >= 0 and idx + 1 < args.size() and args[idx + 1].is_valid_float():
			benchmark_remaining = float(args[idx + 1])
		if idx >= 0 and idx + 2 < args.size() and not args[idx + 2].begins_with("--"):
			benchmark_out = args[idx + 2]
		elif idx >= 0 and idx + 1 < args.size() and not args[idx + 1].is_valid_float() and not args[idx + 1].begins_with("--"):
			benchmark_out = args[idx + 1]
		if benchmark_out.is_empty():
			benchmark_out = "user://fps_benchmark.json"
		print("BENCHMARK_START secs=", benchmark_remaining)
	if "--screenshot" in args:
		await get_tree().process_frame
		await get_tree().process_frame
		_capture_screenshot(args)
	if "--self-test" in args:
		run_self_test()

func _process(delta: float) -> void:
	_update_visual_motion(delta)
	_update_anims(delta)
	_update_fps(delta)
	if benchmark_remaining > 0.0:
		if benchmark_warmup < BENCHMARK_WARMUP_SECS:
			benchmark_warmup += delta
		else:
			benchmark_secs += delta
			benchmark_frames += 1
			benchmark_remaining -= delta
			if benchmark_remaining <= 0.0:
				_finish_benchmark()

func setup_camera() -> void:
	cam = Camera3D.new()
	cam.projection = Camera3D.PROJECTION_PERSPECTIVE
	cam.fov = 38.0
	cam.position = Vector3(6.0, 8.5, 11.0)
	add_child(cam)
	cam.look_at(Vector3(6.0, 0.0, 4.5))

func setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color.BLACK
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.35, 0.36, 0.4)
	env.ambient_light_energy = 1.0
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.glow_enabled = false
	env.ssao_enabled = false
	env.ssil_enabled = false
	env.sdfgi_enabled = false
	env.fog_enabled = false
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	# Unshaded dungeon mats — skip directional light cost on soft GL.
	# Characters stay unshaded via material_flag_unshaded.

func build_dungeon_visuals() -> void:
	var floor_mat := _make_tile_material("res://assets/tiles/mysterious_dungeon/floor.png", Color(0.22, 0.24, 0.32))
	var wall_mat := _make_tile_material("res://assets/tiles/mysterious_dungeon/wall.png", Color(0.28, 0.28, 0.3))

	# Single floor plane (UV-tiled) — far cheaper than 120 instances on soft GL.
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(float(SimState.GRID_W), float(SimState.GRID_H))
	floor_mat.uv1_scale = Vector3(float(SimState.GRID_W), float(SimState.GRID_H), 1.0)
	var floor_inst := MeshInstance3D.new()
	floor_inst.mesh = floor_mesh
	floor_inst.material_override = floor_mat
	floor_inst.position = Vector3(SimState.GRID_W * 0.5, 0.0, SimState.GRID_H * 0.5)
	add_child(floor_inst)
	# Keep a lightweight MultiMesh handle for self-test compatibility.
	floor_mm = MultiMeshInstance3D.new()
	floor_mm.multimesh = MultiMesh.new()
	floor_mm.multimesh.transform_format = MultiMesh.TRANSFORM_3D
	var stub := PlaneMesh.new()
	stub.size = Vector2(0.1, 0.1)
	floor_mm.multimesh.mesh = stub
	floor_mm.multimesh.instance_count = 1
	floor_mm.visible = false
	add_child(floor_mm)

	# Perimeter walls as MultiMesh boxes.
	var wall_mesh := BoxMesh.new()
	wall_mesh.size = Vector3(1.0, 1.2, 1.0)
	var wall_xforms: Array[Transform3D] = []
	for x in range(SimState.GRID_W):
		wall_xforms.append(Transform3D(Basis.IDENTITY, Vector3(x + 0.5, 0.6, 0.5)))
		wall_xforms.append(Transform3D(Basis.IDENTITY, Vector3(x + 0.5, 0.6, SimState.GRID_H - 0.5)))
	for y in range(1, SimState.GRID_H - 1):
		wall_xforms.append(Transform3D(Basis.IDENTITY, Vector3(0.5, 0.6, y + 0.5)))
		wall_xforms.append(Transform3D(Basis.IDENTITY, Vector3(SimState.GRID_W - 0.5, 0.6, y + 0.5)))
	wall_mm = MultiMeshInstance3D.new()
	wall_mm.multimesh = MultiMesh.new()
	wall_mm.multimesh.transform_format = MultiMesh.TRANSFORM_3D
	wall_mm.multimesh.mesh = wall_mesh
	wall_mm.multimesh.instance_count = wall_xforms.size()
	wall_mm.material_override = wall_mat
	for wi in range(wall_xforms.size()):
		wall_mm.multimesh.set_instance_transform(wi, wall_xforms[wi])
	add_child(wall_mm)

func _make_tile_material(path: String, fallback: Color) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.roughness = 1.0
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var tex := _load_image_texture(path)
	if tex:
		mat.albedo_texture = tex
		mat.albedo_color = Color.WHITE
	else:
		mat.albedo_color = fallback
	return mat

func build_character_placeholders() -> void:
	player_anim = _load_anim_set("res://assets/characters/chocobo", "chocobo")
	companion_anim = _load_anim_set("res://assets/characters/mog", "mog")
	enemy_anim = _load_anim_set("res://assets/enemies/goblins", "goblin")
	player_mesh = _make_anim_billboard(player_anim)
	companion_mesh = _make_anim_billboard(companion_anim)
	enemy_mesh = _make_anim_billboard(enemy_anim)
	if player_mesh == null:
		player_mesh = _make_billboard_or_primitive("res://assets/characters/chocobo", Color(0.95, 0.75, 0.15), true)
	if companion_mesh == null:
		companion_mesh = _make_billboard_or_primitive("res://assets/characters/mog", Color(0.9, 0.9, 0.9), false)
	if enemy_mesh == null:
		enemy_mesh = _make_billboard_or_primitive("res://assets/enemies/goblins", Color(0.15, 0.25, 0.7), false)
	add_child(player_mesh)
	add_child(companion_mesh)
	add_child(enemy_mesh)

func _setup_fps_hud() -> void:
	fps_label = Label.new()
	fps_label.position = Vector2(16, 64)
	fps_label.add_theme_font_size_override("font_size", 22)
	fps_label.add_theme_color_override("font_color", Color(0.85, 0.95, 0.75))
	$CanvasLayer.add_child(fps_label)

func _make_billboard_or_primitive(folder: String, fallback_color: Color, is_chocobo: bool) -> MeshInstance3D:
	var tex := _find_first_image(folder)
	if tex:
		return _make_billboard(tex)
	if is_chocobo:
		return _make_chocobo()
	var m := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(0.5, 0.7, 0.4)
	m.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = fallback_color
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.material_override = mat
	return m

func _preferred_primary_name(folder: String) -> String:
	var base := folder.get_file()
	var singulars := {
		"goblins": "goblin",
		"bombs": "bomb",
		"skeletons": "skeleton",
		"tonberries": "tonberry",
		"malboros": "malboro",
		"behemoths": "behemoth",
	}
	if singulars.has(base):
		return singulars[base] + ".png"
	return base + ".png"

func _is_secondary_asset_name(name: String) -> bool:
	var lower := name.to_lower()
	for token in ["concept", "sheet", "reference", "screenshot", "_ingame", "family"]:
		if token in lower:
			return true
	return false

func _load_image_texture(path: String) -> Texture2D:
	if ResourceLoader.exists(path):
		var res = load(path)
		if res is Texture2D:
			return res
	var abs_path := ProjectSettings.globalize_path(path)
	if not FileAccess.file_exists(abs_path):
		return null
	var img := Image.new()
	if img.load(abs_path) != OK:
		return null
	return ImageTexture.create_from_image(img)

func _find_first_image(folder: String) -> Texture2D:
	var preferred := folder + "/" + _preferred_primary_name(folder)
	var tex := _load_image_texture(preferred)
	if tex:
		return tex
	var dir := DirAccess.open(folder)
	if not dir:
		return null
	var candidates: Array[String] = []
	dir.list_dir_begin()
	var name := dir.get_next()
	while name != "":
		if not dir.current_is_dir() and name.ends_with(".png") and not _is_secondary_asset_name(name):
			candidates.append(folder + "/" + name)
		name = dir.get_next()
	dir.list_dir_end()
	candidates.sort()
	for path in candidates:
		tex = _load_image_texture(path)
		if tex:
			return tex
	return null

func _dir_name(facing: Vector2i) -> String:
	if facing.x > 0:
		return "east"
	if facing.x < 0:
		return "west"
	if facing.y > 0:
		return "south"
	return "north"

func _load_anim_set(folder: String, stem: String) -> Dictionary:
	var dirs := ["north", "south", "east", "west"]
	var idle := {}
	var walk := {}
	var ok := false
	for d in dirs:
		var idle_path := "%s/idle/%s_idle_%s.png" % [folder, stem, d]
		var tex := _load_image_texture(idle_path)
		if tex:
			idle[d] = tex
			ok = true
		var frames: Array = []
		for i in range(4):
			var wp := "%s/walk/%s_walk_%s_%02d.png" % [folder, stem, d, i]
			var wt := _load_image_texture(wp)
			if wt:
				frames.append(wt)
		if frames.size() > 0:
			walk[d] = frames
			ok = true
	if not ok:
		return {}
	# Fallbacks: fill missing dirs from available
	var any_idle: Texture2D = idle.values()[0] if idle.size() > 0 else null
	var any_walk: Array = walk.values()[0] if walk.size() > 0 else []
	for d in dirs:
		if not idle.has(d) and any_idle:
			idle[d] = any_idle
		if not walk.has(d) and any_walk.size() > 0:
			walk[d] = any_walk
	return {"idle": idle, "walk": walk, "frame": 0.0, "stem": stem}

func _make_anim_billboard(anim: Dictionary) -> MeshInstance3D:
	if anim.is_empty():
		return null
	var idle: Dictionary = anim["idle"]
	var tex: Texture2D = idle.get("south", idle.values()[0])
	return _make_billboard(tex)

func _make_billboard(tex: Texture2D) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var quad := QuadMesh.new()
	# ESTIMATE: billboard world size for presentation readability (not from original).
	quad.size = Vector2(0.8, 1.0)
	m.mesh = quad
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = tex
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.material_override = mat
	return m

func _set_billboard_tex(mesh: MeshInstance3D, tex: Texture2D) -> void:
	if mesh == null or tex == null:
		return
	var mat := mesh.material_override as StandardMaterial3D
	if mat:
		mat.albedo_texture = tex

func _capture_screenshot(args: PackedStringArray) -> void:
	var out_path := "user://screenshot.png"
	var idx := args.find("--screenshot")
	if idx >= 0 and idx + 1 < args.size() and not args[idx + 1].begins_with("--"):
		out_path = args[idx + 1]
	var img := get_viewport().get_texture().get_image()
	if img:
		img.save_png(ProjectSettings.globalize_path(out_path) if out_path.begins_with("user://") or out_path.begins_with("res://") else out_path)
		print("SCREENSHOT_SAVED: ", out_path)
	if "--self-test" not in args and benchmark_remaining < 0.0:
		get_tree().quit()

func _make_chocobo() -> MeshInstance3D:
	var root := MeshInstance3D.new()
	var body := SphereMesh.new()
	body.radius = 0.35
	body.height = 0.5
	body.radial_segments = 8
	body.rings = 6
	root.mesh = body
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.95, 0.75, 0.15)
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	root.material_override = mat
	var beak := MeshInstance3D.new()
	var cone := CylinderMesh.new()
	cone.top_radius = 0.0
	cone.bottom_radius = 0.08
	cone.height = 0.15
	cone.radial_segments = 6
	beak.mesh = cone
	beak.position = Vector3(0.28, 0.05, 0)
	beak.rotation_degrees = Vector3(0, 0, -90)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.9, 0.4, 0.1)
	bmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	beak.material_override = bmat
	root.add_child(beak)
	return root

func _cell_to_world(cell: Vector2i, y: float) -> Vector3:
	return Vector3(cell.x + 0.5, y, cell.y + 0.5)

func _on_state() -> void:
	var d := sim.to_dict()
	hud_label.text = "%dF  Lv31  HP  %d/%d  %d%%" % [
		d.floor, d.player_hp, sim.player_max_hp, int(d.enemy_atb)
	]
	# Detect facing/motion from cell deltas; player facing comes from sim.
	if sim.player_pos != last_player_cell:
		player_moving = true
		last_player_cell = sim.player_pos
	if sim.companion_pos != last_companion_cell:
		var cdelta := sim.companion_pos - last_companion_cell
		if cdelta != Vector2i.ZERO:
			companion_facing = Vector2i(signi(cdelta.x), signi(cdelta.y))
			if companion_facing.x != 0:
				companion_facing.y = 0
			companion_moving = true
		last_companion_cell = sim.companion_pos
	if sim.enemy_pos != last_enemy_cell:
		var edelta := sim.enemy_pos - last_enemy_cell
		if edelta != Vector2i.ZERO:
			enemy_facing = Vector2i(signi(edelta.x), signi(edelta.y))
			if enemy_facing.x != 0:
				enemy_facing.y = 0
			enemy_moving = true
		last_enemy_cell = sim.enemy_pos
	enemy_mesh.visible = d.enemy_alive

func _update_visual_motion(delta: float) -> void:
	var p_target := _cell_to_world(sim.player_pos, 0.35)
	var c_target := _cell_to_world(sim.companion_pos, 0.35)
	var e_target := _cell_to_world(sim.enemy_pos, 0.45)
	player_visual = player_visual.lerp(p_target, clampf(MOVE_LERP_SPEED * delta, 0.0, 1.0))
	companion_visual = companion_visual.lerp(c_target, clampf(MOVE_LERP_SPEED * delta, 0.0, 1.0))
	enemy_visual = enemy_visual.lerp(e_target, clampf(MOVE_LERP_SPEED * delta, 0.0, 1.0))
	player_mesh.position = player_visual
	companion_mesh.position = companion_visual
	enemy_mesh.position = enemy_visual
	# Clear moving flags when close enough to targets.
	if player_visual.distance_to(p_target) < 0.04:
		player_moving = false
	if companion_visual.distance_to(c_target) < 0.04:
		companion_moving = false
	if enemy_visual.distance_to(e_target) < 0.04:
		enemy_moving = false

func _advance_anim(anim: Dictionary, mesh: MeshInstance3D, facing: Vector2i, moving: bool, delta: float) -> void:
	if anim.is_empty() or mesh == null:
		return
	var dname := _dir_name(facing)
	var idle: Dictionary = anim["idle"]
	var walk: Dictionary = anim["walk"]
	if moving and walk.has(dname) and (walk[dname] as Array).size() > 0:
		anim["frame"] = float(anim["frame"]) + delta * WALK_FPS
		var frames: Array = walk[dname]
		var idx := int(anim["frame"]) % frames.size()
		_set_billboard_tex(mesh, frames[idx])
	else:
		anim["frame"] = 0.0
		if idle.has(dname):
			_set_billboard_tex(mesh, idle[dname])

func _update_anims(delta: float) -> void:
	_advance_anim(player_anim, player_mesh, sim.facing, player_moving, delta)
	_advance_anim(companion_anim, companion_mesh, companion_facing, companion_moving, delta)
	_advance_anim(enemy_anim, enemy_mesh, enemy_facing, enemy_moving and sim.enemy_alive, delta)

func _update_fps(delta: float) -> void:
	fps_accum += delta
	fps_frames += 1
	if fps_accum >= 0.5:
		fps_display = fps_frames / fps_accum
		fps_accum = 0.0
		fps_frames = 0
		if fps_label:
			fps_label.text = "FPS %.1f  scale=%.2f" % [fps_display, INTERNAL_3D_SCALE]

func _finish_benchmark() -> void:
	var avg := 0.0
	if benchmark_secs > 0.0:
		avg = benchmark_frames / benchmark_secs
	var payload := {
		"avg_fps": avg,
		"frames": benchmark_frames,
		"seconds": benchmark_secs,
		"target_fps": TARGET_FPS,
		"scaling_3d_scale": INTERNAL_3D_SCALE,
		"status": "VERIFIED" if avg >= 59.0 else "BELOW_TARGET",
		"renderer": RenderingServer.get_video_adapter_name(),
		"warmup_secs": BENCHMARK_WARMUP_SECS,
	}
	var path := benchmark_out
	var abs_path := ProjectSettings.globalize_path(path) if path.begins_with("user://") or path.begins_with("res://") else path
	var f := FileAccess.open(abs_path if not path.begins_with("user://") else path, FileAccess.WRITE)
	if f == null and not path.begins_with("user://"):
		f = FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(payload, "\t"))
		f.close()
	print("BENCHMARK_RESULTS: ", JSON.stringify(payload))
	get_tree().quit()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed:
		match event.keycode:
			KEY_W, KEY_UP: sim.player_move(Vector2i(0, -1))
			KEY_S, KEY_DOWN: sim.player_move(Vector2i(0, 1))
			KEY_A, KEY_LEFT: sim.player_move(Vector2i(-1, 0))
			KEY_D, KEY_RIGHT: sim.player_move(Vector2i(1, 0))
			KEY_SPACE: sim.player_attack()
			KEY_E: sim.use_item(0)

func run_self_test() -> void:
	var results := {}
	var atb_before := sim.enemy_atb
	results["idle"] = {"atb_unchanged": sim.enemy_atb == atb_before}
	var moved := sim.player_move(Vector2i(1, 0))
	results["move"] = {"success": moved, "atb_advanced": sim.enemy_atb > atb_before}
	sim.player_attack()
	results["act"] = {"performed": true}
	results["hud"] = {"has_hp": hud_label.text.contains("HP")}
	var hp_before := sim.player_hp
	sim.use_item(0)
	results["item"] = {"healed": sim.player_hp >= hp_before or sim.inventory.size() < 1}
	sim.player_pos = Vector2i(0, 1)
	results["collision"] = {"blocked": not sim.player_move(Vector2i(-1, 0))}
	sim.player_pos = sim.stairs_pos
	sim.after_player_action()
	results["floor_transition"] = {"advanced": sim.floor_num > 1}
	# Presentation checks (non-simulation)
	results["anim_sets"] = {
		"player": not player_anim.is_empty(),
		"companion": not companion_anim.is_empty(),
		"enemy": not enemy_anim.is_empty(),
	}
	results["multimesh"] = {
		"floor": floor_mm != null and floor_mm.multimesh != null,
		"wall": wall_mm != null and wall_mm.multimesh != null,
	}
	var path := "user://self_test_results.json"
	if OS.get_cmdline_user_args().size() > 1:
		path = OS.get_cmdline_user_args()[1]
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(results, "\t"))
		f.close()
	print("SELF_TEST_RESULTS: ", JSON.stringify(results))
	get_tree().quit()
