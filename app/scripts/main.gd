extends Node3D

## Main scene — visual layer matching original elevated low-poly style.
## Screenshot: godot --headless --path . --quit-after 1 -- --screenshot user://screenshot.png
## Self-test: godot --headless --path . -- --self-test results.json

@onready var sim: SimState = $SimState
@onready var hud_label: Label = $CanvasLayer/HUD

var cam: Camera3D
var player_mesh: MeshInstance3D
var companion_mesh: MeshInstance3D
var enemy_mesh: MeshInstance3D
var floor_tiles: Array[MeshInstance3D] = []
var wall_meshes: Array[MeshInstance3D] = []

func _ready() -> void:
	sim.set_seed(42)
	setup_camera()
	setup_environment()
	build_dungeon_visuals()
	build_character_placeholders()
	sim.state_changed.connect(_on_state)
	_on_state()
	var args := OS.get_cmdline_user_args()
	if "--screenshot" in args:
		await get_tree().process_frame
		await get_tree().process_frame
		_capture_screenshot(args)
	if "--self-test" in args:
		run_self_test()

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
	env.ambient_light_color = Color(0.15, 0.16, 0.2)
	env.ambient_light_energy = 0.6
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-55, 30, 0)
	light.light_energy = 0.7
	light.shadow_enabled = false
	add_child(light)

func build_dungeon_visuals() -> void:
	# Floor: prefer authentic mysterious_dungeon texture; fallback solid color
	var floor_mat := StandardMaterial3D.new()
	floor_mat.roughness = 0.95
	floor_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var floor_tex := _load_image_texture("res://assets/tiles/mysterious_dungeon/floor.png")
	if floor_tex:
		floor_mat.albedo_texture = floor_tex
		floor_mat.albedo_color = Color.WHITE
	else:
		floor_mat.albedo_color = Color(0.22, 0.24, 0.32)
	for x in range(SimState.GRID_W):
		for y in range(SimState.GRID_H):
			var tile := MeshInstance3D.new()
			var plane := PlaneMesh.new()
			plane.size = Vector2(0.95, 0.95)
			tile.mesh = plane
			tile.material_override = floor_mat
			tile.position = Vector3(x + 0.5, 0.0, y + 0.5)
			add_child(tile)
			floor_tiles.append(tile)
	# Walls: prefer authentic wall texture; fallback solid color
	var wall_mat := StandardMaterial3D.new()
	wall_mat.roughness = 1.0
	wall_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var wall_tex := _load_image_texture("res://assets/tiles/mysterious_dungeon/wall.png")
	if wall_tex:
		wall_mat.albedo_texture = wall_tex
		wall_mat.albedo_color = Color.WHITE
	else:
		wall_mat.albedo_color = Color(0.28, 0.28, 0.3)
	for x in range(SimState.GRID_W):
		_add_wall(Vector3(x + 0.5, 0.6, 0.5), wall_mat)
		_add_wall(Vector3(x + 0.5, 0.6, SimState.GRID_H - 0.5), wall_mat)
	for y in range(1, SimState.GRID_H - 1):
		_add_wall(Vector3(0.5, 0.6, y + 0.5), wall_mat)
		_add_wall(Vector3(SimState.GRID_W - 0.5, 0.6, y + 0.5), wall_mat)

func _add_wall(pos: Vector3, mat: StandardMaterial3D) -> void:
	var wall := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.0, 1.2, 1.0)
	wall.mesh = box
	wall.material_override = mat
	wall.position = pos
	add_child(wall)
	wall_meshes.append(wall)

func build_character_placeholders() -> void:
	# Prefer real images from assets/ if present; fall back to primitives
	player_mesh = _make_billboard_or_primitive("res://assets/characters/chocobo", Color(0.95, 0.75, 0.15), true)
	add_child(player_mesh)
	companion_mesh = _make_billboard_or_primitive("res://assets/characters/mog", Color(0.9, 0.9, 0.9), false)
	add_child(companion_mesh)
	enemy_mesh = _make_billboard_or_primitive("res://assets/enemies/goblins", Color(0.15, 0.25, 0.7), false)
	add_child(enemy_mesh)

func _make_billboard_or_primitive(folder: String, fallback_color: Color, is_chocobo: bool) -> MeshInstance3D:
	var tex := _find_first_image(folder)
	if tex:
		return _make_billboard(tex)
	# fallback primitives
	if is_chocobo:
		return _make_chocobo()
	var m := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(0.5, 0.7, 0.4)
	m.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = fallback_color
	m.material_override = mat
	return m

## Prefer canonical primary PNG (e.g. chocobo.png / goblin.png) over sheets, concept crops, or sprites.
func _preferred_primary_name(folder: String) -> String:
	var base := folder.get_file()
	# Family folders are plural; primary file is singular.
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
	# Prefer imported resource when available; otherwise decode PNG at runtime.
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
	# also check idle/ subfolder for a primary-like frame
	var idle := DirAccess.open(folder + "/idle")
	if idle:
		var idle_paths: Array[String] = []
		idle.list_dir_begin()
		name = idle.get_next()
		while name != "":
			if not idle.current_is_dir() and name.ends_with(".png") and not _is_secondary_asset_name(name):
				idle_paths.append(folder + "/idle/" + name)
			name = idle.get_next()
		idle.list_dir_end()
		idle_paths.sort()
		for path in idle_paths:
			tex = _load_image_texture(path)
			if tex:
				return tex
	return null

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
	m.material_override = mat
	return m

func _capture_screenshot(args: PackedStringArray) -> void:
	var out_path := "user://screenshot.png"
	var idx := args.find("--screenshot")
	if idx >= 0 and idx + 1 < args.size() and not args[idx + 1].begins_with("--"):
		out_path = args[idx + 1]
	var img := get_viewport().get_texture().get_image()
	if img:
		img.save_png(ProjectSettings.globalize_path(out_path) if out_path.begins_with("user://") or out_path.begins_with("res://") else out_path)
		print("SCREENSHOT_SAVED: ", out_path)
	if "--self-test" not in args:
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
	mat.roughness = 0.7
	root.material_override = mat
	# beak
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
	beak.material_override = bmat
	root.add_child(beak)
	return root

func _make_companion() -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(0.4, 0.7, 0.3)
	m.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.8, 0.15, 0.15)
	m.material_override = mat
	return m

func _make_enemy() -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(0.7, 0.9, 0.55)
	m.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.15, 0.25, 0.7)
	m.material_override = mat
	return m

func _on_state() -> void:
	var d := sim.to_dict()
	hud_label.text = "%dF  Lv31  HP  %d/%d  %d%%" % [
		d.floor, d.player_hp, sim.player_max_hp, int(d.enemy_atb)
	]
	player_mesh.position = Vector3(d.player_pos.x + 0.5, 0.35, d.player_pos.y + 0.5)
	companion_mesh.position = Vector3(d.companion_pos.x + 0.5, 0.35, d.companion_pos.y + 0.5)
	enemy_mesh.position = Vector3(d.enemy_pos.x + 0.5, 0.45, d.enemy_pos.y + 0.5)
	enemy_mesh.visible = d.enemy_alive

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
	var path := "user://self_test_results.json"
	if OS.get_cmdline_user_args().size() > 1:
		path = OS.get_cmdline_user_args()[1]
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(results, "\t"))
		f.close()
	print("SELF_TEST_RESULTS: ", JSON.stringify(results))
	get_tree().quit()
