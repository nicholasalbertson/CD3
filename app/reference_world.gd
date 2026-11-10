extends "res://visual_world.gd"
## Original procedural billboards. All simulation remains in simulation.gd.
## World dimensions and camera choices are presentation estimates.
const CAMERA_OFFSET = Vector3(0.25, 8.0, 6.6)
const ENV_SHADER = preload("res://shaders/env_smooth.gdshader")
const DECAL_SHADER = preload("res://shaders/decal_card.gdshader")
const WALK_ANIM_FPS := 10.0 ## ESTIMATE presentation walk cycle rate
const HERO_KEY := "Pell"
const PARTNER_KEY := "Wren"
const FOE_KEY := "Cinderling"
var artwork: Dictionary = {}
var artwork_materials: Array[ShaderMaterial] = []
var anim_sets: Dictionary = {} ## key -> {idle:{dir:tex}, walk:{dir:[tex]}, frame:float, stem:String, folder:String}
var anim_facing: Dictionary = {"Pell": Vector2i(0, -1), "Wren": Vector2i(1, 0), "Cinderling": Vector2i(-1, 0)}
var anim_moving: Dictionary = {"Pell": false, "Wren": false, "Cinderling": false}
var wall_cells_covered: int = 0
var wall_segments: int = 0
var cave_width: float = 0.0
var extra_foes: Array = [] ## Node3D billboards for enemies[1..]
var extra_foe_targets: Array = [] ## Vector3
var anim_pose: Dictionary = {}
var pose_time: Dictionary = {}
var flash_time: Dictionary = {}
var shake: float = 0.0
var boss_telegraph: bool = false
var trap_markers: Array = []
var current_theme: String = ""
var billboard_fit: float = 1.0
var base_quad_size: Dictionary = {}
var camera_extra: Vector3 = Vector3.ZERO
var hit_stop: float = 0.0
var knock_time: float = 0.0
var knock_dir: Vector3 = Vector3.ZERO
var land_squash: float = 0.0
var was_moving: float = 0.0
var dissolve: float = 0.0
var last_item := Vector2i(-1, -1)
var pickups: Array = []
var low_spec: bool = false
var reduced_motion: bool = false
var shown_frame: Dictionary = {}
var frame_clock: int = 0
var paint_cache: Dictionary = {}
var torch_lights: Array = []
var torch_flames: Array = []
var place_colors: Dictionary = {}

func setup(sim) -> void:
	super.setup(sim)
	camera.fov = 36.0
	var sun := get_node_or_null("Warm_key_light") as DirectionalLight3D
	if sun:
		sun.visible = true
		sun.light_energy = 1.15
		sun.shadow_enabled = false
	sync(sim, true)

func _dir_name(facing: Vector2i) -> String:
	if facing.x > 0:
		return "east"
	if facing.x < 0:
		return "west"
	if facing.y > 0:
		return "south"
	return "north"

func _clip_frames(folder: String, stem: String, clip: String, facing_name: String) -> Array:
	var frames: Array = []
	for i in range(8):
		var path := "%s/%s/%s_%s_%s_%02d.png" % [folder, clip, stem, clip, facing_name, i]
		if ResourceLoader.exists(path):
			frames.append(load(path))
		else:
			break
	if frames.is_empty() and clip == "idle":
		var single := "%s/idle/%s_idle_%s.png" % [folder, stem, facing_name]
		if ResourceLoader.exists(single):
			frames.append(load(single))
	return frames

func _load_anim_set(folder: String, stem: String) -> Dictionary:
	var dirs := ["north", "south", "east", "west"]
	var clips := {}
	for clip in ["idle", "walk", "attack", "hit", "faint"]:
		var by_dir := {}
		for d in dirs:
			var frames := _clip_frames(folder, stem, clip, d)
			if frames.size() > 0:
				by_dir[d] = frames
		clips[clip] = by_dir
	var primary := "%s/%s.png" % [folder, stem]
	var fallback: Texture2D = load(primary) if ResourceLoader.exists(primary) else null
	for d in dirs:
		if not clips["idle"].has(d) and fallback:
			clips["idle"][d] = [fallback]
		if not clips["walk"].has(d) and clips["idle"].has(d):
			clips["walk"][d] = clips["idle"][d]
	return {"clips": clips, "frame": 0.0, "stem": stem, "folder": folder}

func _first_frame(frames: Variant) -> Texture2D:
	if frames is Array and (frames as Array).size() > 0:
		return frames[0]
	return frames

func make_character(key: String, path: String, height: float, shadow_size: float, stem: String = "") -> Node3D:
	var root = Node3D.new()
	root.name = key
	shadow(root, shadow_size)
	var texture: Texture2D = load(path)
	var folder := path.get_base_dir()
	if stem.is_empty():
		stem = path.get_file().get_basename()
	anim_sets[key] = _load_anim_set(folder, stem)
	var idle: Dictionary = anim_sets[key]["clips"]["idle"]
	if idle.has("south"):
		texture = _first_frame(idle["south"])
	var quad = QuadMesh.new()
	_fit_quad(key, quad, height, texture)
	var mat = ShaderMaterial.new()
	mat.shader = PSX_SHADER
	mat.set_shader_parameter("albedo_texture", texture)
	mat.set_shader_parameter("use_texture", true)
	mat.set_shader_parameter("vertex_lit", false)
	mat.set_shader_parameter("billboard", true)
	mat.set_shader_parameter("affine_strength", 0.0)
	mat.set_shader_parameter("jitter_strength", 0.2)
	mat.set_shader_parameter("alpha_cutoff", 0.12)
	mat.set_shader_parameter("fog_start", 1000.0)
	mat.set_shader_parameter("fog_end", 2000.0)
	mat.set_shader_parameter("flip_h", false)
	var sprite = instance(root, quad, Vector3.ZERO, mat)
	sprite.name = "Artwork"
	sprite.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	artwork[key] = sprite
	artwork_materials.append(mat)
	return root

func make_hero() -> Node3D:
	return make_character(HERO_KEY, "res://assets/characters/pell/pell.png", 1.85, 1.05, "pell")

func make_partner() -> Node3D:
	return make_character(PARTNER_KEY, "res://assets/characters/wren/wren.png", 1.35, 0.75, "wren")

func make_foe() -> Node3D:
	return make_character(FOE_KEY, "res://assets/enemies/cinderlings/cinderling.png", 1.7, 0.85, "cinderling")

func _retarget_billboard(key: String, path: String, stem: String, height: float) -> void:
	## Swap an existing billboard onto another original sheet.
	if not artwork.has(key) or not ResourceLoader.exists(path):
		return
	var folder := path.get_base_dir()
	anim_sets[key] = _load_anim_set(folder, stem)
	var idle: Dictionary = anim_sets[key]["clips"]["idle"]
	var texture: Texture2D = _first_frame(idle["south"]) if idle.has("south") else load(path)
	var quad := artwork[key].mesh as QuadMesh
	if quad:
		_fit_quad(key, quad, height, texture)
	artwork[key].material_override.set_shader_parameter("albedo_texture", texture)

func _apply_floor_roster(sim) -> void:
	match str(sim.partner_id):
		"hale":
			_retarget_billboard(PARTNER_KEY, "res://assets/characters/hale/hale.png", "hale", 1.7)
		"ivo":
			_retarget_billboard(PARTNER_KEY, "res://assets/characters/ivo/ivo.png", "ivo", 1.7)
		_:
			_retarget_billboard(PARTNER_KEY, "res://assets/characters/wren/wren.png", "wren", 1.35)
	var pe: Dictionary = sim.primary_enemy() if sim.has_method("primary_enemy") else {}
	var kind := str(pe.get("kind", "cinderling"))
	var theme := str(sim.theme_id()) if sim.has_method("theme_id") else "lantern_hollow"
	_apply_enemy_billboard(FOE_KEY, kind, theme)
	_ensure_extra_foes(sim, theme)

func _enemy_art(kind: String, theme: String = "lantern_hollow") -> Array:
	## [path, stem, height]
	match kind:
		"cinderling":
			if theme == "crystal_depths":
				return ["res://assets/enemies/glints/glint.png", "glint", 1.7]
			if theme == "ember_sanctuary":
				return ["res://assets/enemies/ashlings/ashling.png", "ashling", 1.7]
			return ["res://assets/enemies/cinderlings/cinderling.png", "cinderling", 1.7]
		"shardling":
			return ["res://assets/enemies/shardlings/shardling.png", "shardling", 1.8]
		"bramble":
			return ["res://assets/enemies/brambles/bramble.png", "bramble", 1.55]
		"mite":
			return ["res://assets/enemies/mites/mite.png", "mite", 1.45]
		"warden":
			return ["res://assets/enemies/wardens/warden.png", "warden", 2.15]
		"sentinel":
			return ["res://assets/enemies/sentinels/sentinel.png", "sentinel", 2.25]
		"ashhorn":
			return ["res://assets/enemies/ashhorns/ashhorn.png", "ashhorn", 1.7]
		_:
			return ["res://assets/enemies/cinderlings/cinderling.png", "cinderling", 1.7]

func _apply_enemy_billboard(key: String, kind: String, theme: String = "lantern_hollow") -> void:
	var art: Array = _enemy_art(kind, theme)
	if ResourceLoader.exists(art[0]):
		_retarget_billboard(key, art[0], art[1], art[2])

func _ensure_extra_foes(sim, theme: String = "lantern_hollow") -> void:
	while extra_foes.size() < maxi(0, sim.enemies.size() - 1):
		var idx := extra_foes.size() + 1
		var node: Node3D = make_character("Foe%d" % idx, "res://assets/enemies/cinderlings/cinderling.png", 1.7, 0.8, "cinderling")
		actors.add_child(node)
		extra_foes.append(node)
		extra_foe_targets.append(node.position)
		anim_facing["Foe%d" % idx] = Vector2i(0, 1)
		anim_moving["Foe%d" % idx] = false
	for i in range(extra_foes.size()):
		var alive: bool = i + 1 < sim.enemies.size() and int(sim.enemies[i + 1].hp) > 0
		extra_foes[i].visible = alive
		if alive:
			_apply_enemy_billboard("Foe%d" % (i + 1), str(sim.enemies[i + 1].kind), theme)

func burst(pos: Vector3, color: Color, count: int) -> void:
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 1.6
	for i in range(count):
		var mesh := SphereMesh.new()
		mesh.radius = 0.07
		mesh.height = 0.14
		var part := instance(self, mesh, pos, mat)
		part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var angle: float = float(i) * TAU / float(maxi(1, count))
		effects.append({"node": part, "velocity": Vector3(cos(angle) * 1.5, 1.8, sin(angle) * 1.5), "life": 0.55})

func _shockwave(pos: Vector3, color: Color) -> void:
	var mesh := TorusMesh.new()
	mesh.inner_radius = 0.12
	mesh.outer_radius = 0.28
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(color.r, color.g, color.b, 0.85)
	var ring := instance(self, mesh, pos + Vector3(0, 0.08, 0), mat)
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	effects.append({"node": ring, "velocity": Vector3.ZERO, "life": 0.35, "ring": true})

func _float_damage(pos: Vector3, amount: int, color: Color) -> void:
	var label := Label3D.new()
	label.text = "-%d" % amount
	label.font_size = 48
	label.modulate = color
	label.outline_modulate = Color(0.05, 0.02, 0.02, 0.9)
	label.outline_size = 8
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.position = pos
	label.pixel_size = 0.012
	add_child(label)
	effects.append({"node": label, "velocity": Vector3(0.15, 1.8, 0.05), "life": 0.7})

func _palette(sim) -> Dictionary:
	var town := sim != null and str(sim.status) == "town"
	if town:
		return {
			"floor": Color("d5e2c4"),
			"wall": Color("f0e2cc"),
			"trim": Color("b55232"),
			"path": Color("c4a36a"),
			"glow": Color("ffb15a"),
			"fog": Color("6e6248"),
			"floor_tex": "grass",
			"wall_tex": "wood",
		}
	var theme := "lantern_hollow"
	if sim != null and sim.has_method("theme_id"):
		theme = str(sim.theme_id())
	if theme == "crystal_depths":
		return {"floor": Color("d7e4ee"), "wall": Color("9eb4c8"), "trim": Color("e7f2f8"), "path": Color("7f98ae"), "glow": Color("9ad8ff"), "fog": Color("142838"), "floor_tex": "crystal", "wall_tex": "crystal"}
	if theme == "ember_sanctuary":
		return {"floor": Color("d8c4bc"), "wall": Color("a89084"), "trim": Color("e07a3a"), "path": Color("5a342c"), "glow": Color("ff6a2a"), "fog": Color("140a08"), "floor_tex": "lava", "wall_tex": "wall"}
	return {"floor": Color("c4a070"), "wall": Color("b09070"), "trim": Color("e2b56a"), "path": Color("8a6848"), "glow": Color("ffb45a"), "fog": Color("2a160e"), "floor_tex": "stone", "wall_tex": "wall"}

func paint(color: Color, emission: float = 0.0, tex_name: String = "") -> ShaderMaterial:
	var key := "%s|%.2f|%s" % [color, emission, tex_name]
	if paint_cache.has(key):
		return paint_cache[key]
	var mat := ShaderMaterial.new()
	mat.shader = ENV_SHADER
	mat.set_shader_parameter("albedo_color", color)
	mat.set_shader_parameter("emission_color", Vector3(color.r, color.g, color.b))
	mat.set_shader_parameter("emission_strength", emission)
	mat.set_shader_parameter("roughness_amount", 0.72 if tex_name == "wood" else 0.9)
	if tex_name != "":
		var albedo_path := "res://assets/tiles/crafted/%s.png" % tex_name
		var normal_path := "res://assets/tiles/crafted/%s_n.png" % tex_name
		if ResourceLoader.exists(albedo_path):
			mat.set_shader_parameter("use_tex", true)
			mat.set_shader_parameter("albedo_tex", load(albedo_path))
		if ResourceLoader.exists(normal_path):
			mat.set_shader_parameter("use_normal", true)
			mat.set_shader_parameter("normal_tex", load(normal_path))
	paint_cache[key] = mat
	return mat

func stone_material(sim, wall: bool) -> Material:
	var theme := "lantern_hollow"
	if sim != null and sim.has_method("theme_id"):
		theme = str(sim.theme_id())
	var town := sim != null and str(sim.status) == "town"
	var key := "%s|%d|%s|%s" % [theme, current_floor, wall, town]
	if stone_cache.has(key):
		return stone_cache[key]
	var colors: Dictionary = _palette(sim)
	var chosen: Color = colors.wall if wall else colors.floor
	var tex_name := str(colors.wall_tex if wall else colors.floor_tex)
	var mat := paint(chosen, 0.0, tex_name)
	stone_cache[key] = mat
	return mat

func build_floor(sim) -> void:
	clear_effects()
	current_floor = sim.floor_number
	current_seed = sim.run_seed
	current_theme = str(sim.theme_id()) if sim.has_method("theme_id") else "lantern_hollow"
	cave_width = (sim.SIZE.x - 1) * TILE
	if is_instance_valid(scenery):
		remove_child(scenery)
		scenery.queue_free()
	flames.clear()
	lights.clear()
	motes.clear()
	torch_lights.clear()
	torch_flames.clear()
	scenery = Node3D.new()
	scenery.name = "ThemedCave"
	add_child(scenery)
	tile_material = stone_material(sim, false)
	wall_material = stone_material(sim, true)
	var plane := BoxMesh.new()
	plane.size = Vector3(TILE * 0.985, 0.07, TILE * 0.985)
	var tiles = MultiMesh.new()
	tiles.transform_format = MultiMesh.TRANSFORM_3D
	tiles.mesh = plane
	tiles.instance_count = sim.SIZE.x * sim.SIZE.y
	floor_batch = MultiMeshInstance3D.new()
	floor_batch.name = "ContinuousFloor"
	floor_batch.multimesh = tiles
	floor_batch.material_override = tile_material
	floor_batch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	scenery.add_child(floor_batch)
	var grout := BoxMesh.new()
	grout.size = Vector3((sim.SIZE.x + 6) * TILE, 0.04, (sim.SIZE.y + 6) * TILE)
	var grout_colors: Dictionary = _palette(sim)
	var under_tex := "grass" if str(sim.status) == "town" else "dirt"
	var under_color: Color = grout_colors.floor if str(sim.status) == "town" else grout_colors.path
	var grout_node := instance(scenery, grout, Vector3((sim.SIZE.x - 1) * TILE * 0.5, -0.08, (sim.SIZE.y - 1) * TILE * 0.5), paint(under_color, 0.0, under_tex))
	grout_node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# Small tiles, not one giant plane: the PSX vertex snap breaks meshes that
	# extend far outside the frustum and leaves a void around the floor.
	var view_size := get_viewport().get_visible_rect().size
	var tall: bool = view_size.y > view_size.x
	var extra: int = 3 if low_spec else (8 if tall else 4)
	var outside: int = (sim.SIZE.x + extra * 2) * (sim.SIZE.y + extra * 2) - sim.SIZE.x * sim.SIZE.y
	var skirt_mm := MultiMesh.new()
	skirt_mm.transform_format = MultiMesh.TRANSFORM_3D
	skirt_mm.mesh = plane
	skirt_mm.instance_count = outside
	var skirt_batch := MultiMeshInstance3D.new()
	skirt_batch.name = "GroundFill"
	skirt_batch.multimesh = skirt_mm
	skirt_batch.material_override = tile_material
	scenery.add_child(skirt_batch)
	var skirt_i := 0
	for sy in range(-extra, sim.SIZE.y + extra):
		for sx in range(-extra, sim.SIZE.x + extra):
			if sx >= 0 and sy >= 0 and sx < sim.SIZE.x and sy < sim.SIZE.y:
				continue
			skirt_mm.set_instance_transform(skirt_i, Transform3D(Basis.IDENTITY, world_position(Vector2i(sx, sy)) + Vector3(0, -0.28, 0)))
			skirt_i += 1
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			var cell = Vector2i(x, y)
			var pos = world_position(cell)
			tiles.set_instance_transform(y * sim.SIZE.x + x, Transform3D(Basis.IDENTITY, pos + Vector3(0, 0.02, 0)))
	build_cave_walls(sim)
	_add_wall_trim(sim)
	make_portal(world_position(sim.stairs))
	var colors := _palette(sim)
	place_colors = colors
	if str(sim.status) == "town":
		_dress_town(colors)
	else:
		_dress_dungeon(sim, colors)
	if "stove" in sim and not sim.is_wall(sim.stove):
		var stove_root := Node3D.new()
		stove_root.name = "Stove"
		stove_root.position = world_position(sim.stove)
		scenery.add_child(stove_root)
		block(stove_root, Vector3(0, 0.2, 0), Vector3(0.55, 0.4, 0.55), wall_material, 0.02)
	bottle = make_bottle()
	scenery.add_child(bottle)
	bottle.position = world_position(sim.item)
	batch_static_scenery()
	apply_psx_materials(self)
	var ambient := Vector3(0.30, 0.20, 0.12)
	var key := Vector3(0.92, 0.62, 0.28)
	var glow := Color("ffb45a")
	if current_theme == "crystal_depths":
		ambient = Vector3(0.16, 0.24, 0.34)
		key = Vector3(0.55, 0.78, 0.98)
		glow = Color("9ad8ff")
	elif current_theme == "ember_sanctuary":
		ambient = Vector3(0.34, 0.12, 0.08)
		key = Vector3(1.05, 0.42, 0.16)
		glow = Color("ff6a2a")
	for mat in psx_material_cache.values():
		mat.set_shader_parameter("ambient_color", ambient)
		mat.set_shader_parameter("key_color", key)
		mat.set_shader_parameter("light_direction", Vector3(0.1, 0.85, 0.5))
		mat.set_shader_parameter("point_light_count", 0)
		mat.set_shader_parameter("fog_start", 16.0)
		mat.set_shader_parameter("fog_end", 400.0 if low_spec else 46.0)
		mat.set_shader_parameter("fog_color", Vector3(glow.r * 0.42, glow.g * 0.26, glow.b * 0.14))
	if not low_spec:
		_add_theme_glows(glow)
		_add_motes(glow)
		_add_light_shafts(glow)
	_grade_atmosphere(glow)
	_enable_key_light(glow)

func _add_theme_glows(glow: Color) -> void:
	for spot in [Vector3(2.2, 1.15, 2.4), Vector3(7.4, 1.35, 6.2), Vector3(11.0, 0.9, 3.5)]:
		var lamp := MeshInstance3D.new()
		var mesh := SphereMesh.new()
		mesh.radius = 0.12
		mesh.height = 0.24
		lamp.mesh = mesh
		lamp.position = spot
		var mat := StandardMaterial3D.new()
		mat.albedo_color = glow
		mat.emission_enabled = true
		mat.emission = glow
		mat.emission_energy_multiplier = 3.2
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		lamp.material_override = mat
		lamp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		scenery.add_child(lamp)
		var light := OmniLight3D.new()
		light.light_color = glow
		light.light_energy = 0.8
		light.omni_range = 4.5
		light.position = spot
		light.shadow_enabled = false
		scenery.add_child(light)

func _grade_atmosphere(glow: Color) -> void:
	if environment == null or environment.environment == null:
		return
	var env := environment.environment
	var haze: Color = place_colors.get("fog", Color(glow.r * 0.2, glow.g * 0.12, glow.b * 0.08))
	env.background_mode = Environment.BG_COLOR
	env.background_color = haze
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_density = 0.006 if low_spec else 0.02
	env.fog_light_color = haze
	env.fog_light_energy = 0.35
	env.ambient_light_color = Color(haze.r * 0.45, haze.g * 0.4, haze.b * 0.38)
	env.ambient_light_energy = 0.2 if low_spec else 0.12
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	env.adjustment_contrast = 1.06
	# SSAO is ignored by the Compatibility renderer this project uses.
	var fancy := not low_spec and DisplayServer.get_name() != "headless"
	env.ssao_enabled = fancy
	env.ssao_radius = 0.85
	env.ssao_intensity = 1.4
	env.glow_enabled = fancy
	env.glow_intensity = 0.35
	env.glow_bloom = 0.12

func _arc_pickup(from: Vector3, to: Vector3, color: Color) -> void:
	var gem := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.12
	mesh.height = 0.24
	gem.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = 2.0
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	gem.material_override = mat
	gem.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(gem)
	pickups.append({"node": gem, "from": from + Vector3(0, 0.4, 0), "to": to, "t": 0.0})

func _add_motes(glow: Color) -> void:
	for i in range(6):
		var mote := MeshInstance3D.new()
		var mesh := SphereMesh.new()
		mesh.radius = 0.045
		mesh.height = 0.09
		mote.mesh = mesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = glow
		mat.emission_enabled = true
		mat.emission = glow
		mat.emission_energy_multiplier = 2.0
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mote.material_override = mat
		mote.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var origin := Vector3(1.6 + float(i) * 1.05, 0.7 + float(i % 3) * 0.35, 1.4 + float(i % 4) * 1.3)
		mote.position = origin
		scenery.add_child(mote)
		motes.append({"node": mote, "origin": origin, "phase": float(i) * 0.7})

func _sync_trap_markers(sim) -> void:
	var cells: Array = sim.known_traps.keys()
	while trap_markers.size() < cells.size():
		var marker := MeshInstance3D.new()
		var mesh := SphereMesh.new()
		mesh.radius = 0.09
		mesh.height = 0.18
		marker.mesh = mesh
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color("ff8a2a")
		mat.emission_enabled = true
		mat.emission = Color("ff8a2a")
		mat.emission_energy_multiplier = 2.4
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		marker.material_override = mat
		marker.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(marker)
		trap_markers.append(marker)
	for i in range(trap_markers.size()):
		trap_markers[i].visible = i < cells.size()
		if trap_markers[i].visible:
			trap_markers[i].position = world_position(cells[i]) + Vector3(0, 0.42 + sin(clock * 6.0 + float(i)) * 0.04, 0)

func _add_wall_trim(sim) -> void:
	var colors: Dictionary = _palette(sim)
	var trim := paint(colors.trim)
	var cap := BoxMesh.new()
	cap.size = Vector3(TILE * 0.9, 0.07, TILE * 0.9)
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			if not sim.is_wall(Vector2i(x, y)):
				continue
			var height := 0.58 if y == sim.SIZE.y - 1 else 1.62
			var node := instance(scenery, cap, world_position(Vector2i(x, y)) + Vector3(0, height, 0), trim)
			node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _prop(mesh: Mesh, pos: Vector3, mat: Material, shadow: bool = false) -> MeshInstance3D:
	var node := instance(scenery, mesh, pos, mat)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow and not low_spec else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return node

func _house(cell: Vector2i, body_color: Color, roof_color: Color, door: Color, wide: float) -> void:
	var origin := world_position(cell)
	var plaster := paint(body_color, 0.0, "wall")
	var roof_mat := paint(roof_color, 0.0, "wood")
	var wood := paint(Color("6a4630"), 0.0, "wood")
	var glass := paint(Color("203040"))
	var body := BoxMesh.new()
	body.size = Vector3(wide, 1.15, 1.35)
	_prop(body, origin + Vector3(0, 0.62, 0), plaster, true)
	var roof := PrismMesh.new()
	roof.size = Vector3(wide + 0.28, 0.55, 1.6)
	var roof_node := _prop(roof, origin + Vector3(0, 1.4, 0), roof_mat, true)
	roof_node.rotation.y = PI * 0.5
	var door_mesh := BoxMesh.new()
	door_mesh.size = Vector3(0.38, 0.72, 0.06)
	_prop(door_mesh, origin + Vector3(0, 0.4, 0.68), paint(door, 0.0, "wood"), true)
	var win := BoxMesh.new()
	win.size = Vector3(0.28, 0.28, 0.05)
	_prop(win, origin + Vector3(-wide * 0.28, 0.78, 0.68), glass)
	_prop(win, origin + Vector3(wide * 0.28, 0.78, 0.68), glass)
	var chimney := BoxMesh.new()
	chimney.size = Vector3(0.22, 0.48, 0.22)
	_prop(chimney, origin + Vector3(wide * 0.28, 1.7, -0.2), paint(Color("6e4638"), 0.0, "wall"), true)

func _barrel(pos: Vector3) -> void:
	var wood := paint(Color("a56b3c"), 0.0, "wood")
	var iron := paint(Color("5c534c"))
	var drum := CylinderMesh.new()
	drum.top_radius = 0.26
	drum.bottom_radius = 0.26
	drum.height = 0.42
	_prop(drum, pos + Vector3(0, 0.24, 0), wood, true)
	var hoop := TorusMesh.new()
	hoop.inner_radius = 0.22
	hoop.outer_radius = 0.28
	_prop(hoop, pos + Vector3(0, 0.14, 0), iron)
	_prop(hoop, pos + Vector3(0, 0.34, 0), iron)

func _crate(pos: Vector3) -> void:
	var wood := paint(Color("b07d45"), 0.0, "wood")
	var box := BoxMesh.new()
	box.size = Vector3(0.48, 0.4, 0.48)
	_prop(box, pos + Vector3(0, 0.22, 0), wood, true)
	var slat := BoxMesh.new()
	slat.size = Vector3(0.52, 0.05, 0.08)
	_prop(slat, pos + Vector3(0, 0.34, 0.16), wood)

func _torch(pos: Vector3, glow: Color) -> void:
	var wood := paint(Color("5a3a28"), 0.0, "wood")
	var post := CylinderMesh.new()
	post.top_radius = 0.045
	post.bottom_radius = 0.06
	post.height = 0.72
	_prop(post, pos + Vector3(0, 0.4, 0), wood, true)
	var flame := SphereMesh.new()
	flame.radius = 0.16
	flame.height = 0.36
	var flame_node := _prop(flame, pos + Vector3(0, 0.86, 0), paint(glow, 2.2))
	torch_flames.append(flame_node)
	if torch_lights.size() < (2 if low_spec else 4):
		var light := OmniLight3D.new()
		light.light_color = glow
		light.light_energy = 1.35
		light.omni_range = 4.2
		light.position = pos + Vector3(0, 0.9, 0)
		light.shadow_enabled = false
		scenery.add_child(light)
		light.set_meta("base_energy", 1.35)
		light.set_meta("phase", float(torch_lights.size()) * 1.7)
		torch_lights.append(light)
		lights.append(light)
	if not low_spec:
		_soft_pool(pos + Vector3(0, 0.2, 0), glow, 1.15)

func _soft_pool(pos: Vector3, glow: Color, radius: float) -> void:
	var path := "res://assets/tiles/crafted/glow.png"
	if not ResourceLoader.exists(path):
		return
	var mat := ShaderMaterial.new()
	mat.shader = DECAL_SHADER
	mat.set_shader_parameter("albedo_tex", load(path))
	mat.set_shader_parameter("tint", Color(glow.r, glow.g, glow.b, 0.45))
	for scale in [radius, radius * 0.62]:
		var card := QuadMesh.new()
		card.orientation = PlaneMesh.FACE_Y
		card.size = Vector2(scale, scale)
		var node := instance(scenery, card, pos + Vector3(0, 0.04, 0), mat)
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _decal(pos: Vector3, file_name: String, span: float) -> void:
	var path := "res://assets/tiles/crafted/%s.png" % file_name
	if not ResourceLoader.exists(path):
		return
	var mat := ShaderMaterial.new()
	mat.shader = DECAL_SHADER
	mat.set_shader_parameter("albedo_tex", load(path))
	mat.set_shader_parameter("tint", Color(1, 1, 1, 0.9))
	var card := QuadMesh.new()
	card.orientation = PlaneMesh.FACE_Y
	card.size = Vector2(span, span)
	var node := instance(scenery, card, pos + Vector3(0, 0.06, 0), mat)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func _dress_town(colors: Dictionary) -> void:
	var leaf := paint(Color("4f8a3a"))
	var leaf_dark := paint(Color("2f6a32"))
	var wood := paint(Color("6a4630"), 0.0, "wood")
	_house(Vector2i(5, 1), Color("f3e2c4"), Color("c44832"), Color("6a3a28"), 1.7)
	_house(Vector2i(8, 1), Color("e7d3b0"), Color("8a5a32"), Color("4a3428"), 1.55)
	_house(Vector2i(11, 2), Color("d7c4a4"), Color("6e4030"), Color("3a2a24"), 1.4)
	# Market stall in the near street, off the player's start cell.
	var stall := world_position(Vector2i(6, 4))
	var post := CylinderMesh.new()
	post.top_radius = 0.05
	post.bottom_radius = 0.06
	post.height = 1.05
	for corner in [Vector3(-0.55, 0.55, -0.35), Vector3(0.55, 0.55, -0.35), Vector3(-0.55, 0.55, 0.35), Vector3(0.55, 0.55, 0.35)]:
		_prop(post, stall + corner, wood)
	var cloth := BoxMesh.new()
	cloth.size = Vector3(1.35, 0.06, 0.9)
	_prop(cloth, stall + Vector3(0, 1.12, 0), paint(Color("2f6d4a")), true)
	_crate(stall + Vector3(-0.28, 0, 0.1))
	_crate(stall + Vector3(0.22, 0, -0.05))
	_barrel(stall + Vector3(0.85, 0, 0.2))
	# Well.
	var well := world_position(Vector2i(4, 5))
	var ring := CylinderMesh.new()
	ring.top_radius = 0.42
	ring.bottom_radius = 0.46
	ring.height = 0.55
	_prop(ring, well + Vector3(0, 0.3, 0), paint(Color("8d877c"), 0.0, "stone"), true)
	var water := CylinderMesh.new()
	water.top_radius = 0.28
	water.bottom_radius = 0.28
	water.height = 0.06
	_prop(water, well + Vector3(0, 0.34, 0), paint(Color("3d6e86"), 0.15))
	# Fence along the far side of the path.
	var rail := BoxMesh.new()
	rail.size = Vector3(TILE * 0.9, 0.06, 0.06)
	for x in range(6, 10):
		_prop(post, world_position(Vector2i(x, 6)) + Vector3(0, 0.35, 0), wood)
		_prop(rail, world_position(Vector2i(x, 6)) + Vector3(TILE * 0.45, 0.48, 0), wood)
	# Foliage and flowers.
	var crown := SphereMesh.new()
	crown.radius = 0.42
	crown.height = 0.7
	for cell in [Vector2i(1, 1), Vector2i(3, 1), Vector2i(1, 8)]:
		_prop(post, world_position(cell) + Vector3(0, 0.4, 0), wood)
		_prop(crown, world_position(cell) + Vector3(0, 1.05, 0), leaf)
		_prop(crown, world_position(cell) + Vector3(0.28, 0.85, 0.1), leaf_dark)
	var bloom := SphereMesh.new()
	bloom.radius = 0.08
	bloom.height = 0.14
	var petal := paint(Color("d4526a"))
	var gold := paint(Color("e2b23a"))
	for cell in [Vector2i(3, 4), Vector2i(3, 5), Vector2i(7, 5)]:
		_prop(bloom, world_position(cell) + Vector3(-0.15, 0.1, 0), petal)
		_prop(bloom, world_position(cell) + Vector3(0.12, 0.1, 0.1), gold)
	var path := BoxMesh.new()
	path.size = Vector3(TILE * 0.55, 0.035, TILE * 0.7)
	var path_mat := paint(colors.path, 0.0, "dirt")
	for step in range(2, 8):
		_prop(path, world_position(Vector2i(2, step)) + Vector3(0.35, 0.03, 0), path_mat)
	for cell in [Vector2i(4, 3), Vector2i(7, 2), Vector2i(9, 4)]:
		_torch(world_position(cell), colors.glow)

func _open_cell(sim, cell: Vector2i) -> bool:
	return not sim.is_wall(cell) and cell != sim.player and cell != sim.follower and cell != sim.stairs and cell != sim.stove

func _pillar(pos: Vector3, mat: Material) -> void:
	var shaft := CylinderMesh.new()
	shaft.top_radius = 0.16
	shaft.bottom_radius = 0.2
	shaft.height = 1.15
	_prop(shaft, pos + Vector3(0, 0.6, 0), mat, true)
	var cap := BoxMesh.new()
	cap.size = Vector3(0.5, 0.12, 0.5)
	_prop(cap, pos + Vector3(0, 1.22, 0), mat, true)

func _arch(pos: Vector3, mat: Material) -> void:
	_pillar(pos + Vector3(-0.55, 0, 0), mat)
	_pillar(pos + Vector3(0.55, 0, 0), mat)
	var lintel := BoxMesh.new()
	lintel.size = Vector3(1.5, 0.16, 0.42)
	_prop(lintel, pos + Vector3(0, 1.35, 0), mat, true)

func _dress_dungeon(sim, colors: Dictionary) -> void:
	var theme := str(sim.theme_id()) if sim.has_method("theme_id") else "lantern_hollow"
	var stone := paint(colors.trim, 0.0, str(colors.wall_tex))
	var spots: Array[Vector2i] = [Vector2i(4, 6), Vector2i(8, 7), Vector2i(6, 2), Vector2i(9, 4), Vector2i(3, 5)]
	var limit := 2 if low_spec else 4
	var placed := 0
	for cell in spots:
		if not _open_cell(sim, cell) or placed >= limit:
			continue
		var pos := world_position(cell)
		if theme == "crystal_depths":
			if placed % 2 == 0:
				_pillar(pos, stone)
				_decal(pos + Vector3(0.4, 0, 0.2), "growth", 0.7)
			else:
				_arch(pos, stone)
		elif theme == "ember_sanctuary":
			_torch(pos, colors.glow)
			_decal(pos + Vector3(0.35, 0, 0.2), "ember", 0.8)
			if placed == 0:
				_crate(pos + Vector3(-0.55, 0, 0.1))
		else:
			if placed % 2 == 0:
				_barrel(pos)
				_crate(pos + Vector3(0.55, 0, 0.15))
			else:
				_torch(pos, colors.glow)
			_decal(pos + Vector3(0.2, 0, 0.45), "moss" if placed == 0 else "crack", 0.75)
		placed += 1

func _add_light_shafts(glow: Color) -> void:
	# Layered soft cards stand in for volumetric shafts. Hard cones read as plastic.
	for spot in [Vector3(4.2, 0.05, 3.6), Vector3(8.6, 0.05, 6.4)]:
		_soft_pool(spot, glow, 1.6)
		_soft_pool(spot + Vector3(0, 0.9, 0), glow, 0.7)

func _enable_key_light(glow: Color) -> void:
	var sun := get_node_or_null("Warm_key_light") as DirectionalLight3D
	if sun == null:
		return
	sun.visible = true
	sun.light_color = Color(1.0, 0.82, 0.62)
	sun.light_energy = 0.45 if low_spec else 0.62
	# Shadow maps stall llvmpipe. Screenshots use a display; headless tests do not.
	var show_shadows := not low_spec and DisplayServer.get_name() != "headless"
	sun.shadow_enabled = show_shadows
	sun.directional_shadow_max_distance = 26.0
	sun.shadow_bias = 0.06
	sun.shadow_normal_bias = 1.0
	for child in get_children():
		if child is DirectionalLight3D and child != sun:
			child.visible = not low_spec
			child.light_color = Color(0.62, 0.74, 0.92)
			child.light_energy = 0.22
			child.shadow_enabled = false

func build_cave_walls(sim) -> void:
	# Merge occupied rectangles so a continuous cave edge does not become a row
	# of round pillars. Every blocked cell still has visible wall geometry.
	var covered: Dictionary = {}
	wall_segments = 0
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			var cell = Vector2i(x, y)
			if not sim.is_wall(cell) or covered.has(cell): continue
			var width: int = 1
			while x + width < sim.SIZE.x and sim.is_wall(Vector2i(x + width, y)) and not covered.has(Vector2i(x + width, y)):
				width += 1
			var rows: int = 1
			var extend: bool = y < sim.SIZE.y - 1
			while extend and y + rows < sim.SIZE.y - 1:
				for dx in range(width):
					var next = Vector2i(x + dx, y + rows)
					if not sim.is_wall(next) or covered.has(next):
						extend = false
						break
				if extend: rows += 1
			for dy in range(rows):
				for dx in range(width): covered[Vector2i(x + dx, y + dy)] = true
			var height: float = 0.58 if y == sim.SIZE.y - 1 else 1.65
			var dimensions = Vector3(width * TILE + 0.03, height, rows * TILE + 0.03)
			var center = Vector3((x + (width - 1) * 0.5) * TILE, height * 0.5 - 0.02, (y + (rows - 1) * 0.5) * TILE)
			instance(scenery, cave_wall_mesh(dimensions), center, wall_material)
			wall_segments += 1
	wall_cells_covered = covered.size()

func cave_wall_mesh(dimensions: Vector3) -> ArrayMesh:
	var key = "cave_wall_" + str(dimensions)
	if mesh_cache.has(key): return mesh_cache[key]
	var source: ArrayMesh = bevel_mesh(dimensions, 0.28)
	var arrays = source.surface_get_arrays(0)
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var uvs = PackedVector2Array()
	for i in range(points.size()):
		var p: Vector3 = points[i]
		var normal: Vector3 = normals[i]
		if absf(normal.y) > 0.7:
			uvs.append(Vector2(p.x / TILE, p.z / TILE))
		elif absf(normal.x) > 0.7:
			uvs.append(Vector2(p.z / TILE, 0.5 - p.y / dimensions.y))
		else:
			uvs.append(Vector2(p.x / TILE, 0.5 - p.y / dimensions.y))
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	var mesh = ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh_cache[key] = mesh
	return mesh

func _wide_pull() -> Vector3:
	## Ultrawide views need a step back so Pell, Wren, and the foe stay in frame.
	if camera == null:
		return Vector3.ZERO
	var view := get_viewport().get_visible_rect().size
	var aspect := view.x / maxf(1.0, view.y)
	if aspect > 2.0:
		camera.fov = 50.0
	elif aspect > 1.5:
		camera.fov = 42.0
	elif not (view.y > view.x * 1.12):
		# 4:3 still has to keep the foe, who stands several tiles to the side, on screen.
		camera.fov = 48.0
		return Vector3(0, 1.5, 1.6)
	if aspect <= 1.5:
		return Vector3.ZERO
	var pull := (aspect - 1.5) * 3.2
	return Vector3(0, pull, pull * 0.8)

func camera_focus(position_value: Vector3) -> Vector3:
	var viewport_size = get_viewport().get_visible_rect().size
	var aspect: float = viewport_size.x / maxf(1.0, viewport_size.y)
	var half_width: float = CAMERA_OFFSET.length() * tan(deg_to_rad(camera.fov) * 0.5) * aspect
	var left_limit: float = maxf(TILE * 2.5, half_width - TILE * 1.1)
	var right_limit: float = cave_width - left_limit
	var x: float = clampf(position_value.x, left_limit, right_limit) if left_limit < right_limit else cave_width * 0.5
	return Vector3(x, 0, clampf(position_value.z - 0.45, TILE * 2.5, TILE * 7.5))

func make_portal(pos: Vector3) -> void:
	var root = Node3D.new()
	root.name = "StoneStairs"
	root.position = pos
	scenery.add_child(root)
	for i in range(4):
		block(root, Vector3(0, 0.04 + i * 0.045, 0.36 - i * 0.22), Vector3(0.92, 0.08, 0.28), wall_material, 0.025)

func sync(sim, instant: bool = false) -> void:
	var theme_now := str(sim.theme_id()) if sim.has_method("theme_id") else current_theme
	var rebuilt: bool = current_floor != sim.floor_number or current_seed != sim.run_seed or current_theme != theme_now
	var prev_hero := hero_target
	var prev_mog := companion_target
	var prev_gob := foe_target
	var enemy_lost: int = maxi(0, last_enemy_hp - sim.enemy_hp)
	var hero_lost: int = maxi(0, last_hp - sim.hp)
	super.sync(sim, instant)
	if instant or rebuilt:
		focus = camera_focus(hero_target)
		camera.position = focus + CAMERA_OFFSET + camera_extra + _wide_pull()
		camera.look_at(focus)
		camera.rotate_object_local(Vector3(0, 0, 1), deg_to_rad(-4.5))
		_apply_floor_roster(sim)
	# S1.2: numeric popups on top of existing burst particles from visual_world.sync
	if sim.item.x < 0 and last_item.x >= 0:
		_arc_pickup(world_position(last_item), world_position(sim.player) + Vector3(0, 1.1, 0), Color("8ff0ba"))
	last_item = sim.item
	if str(sim.status) == "lost":
		dissolve = minf(1.0, dissolve + 0.35)
	else:
		dissolve = 0.0
	if not instant:
		if enemy_lost > 0:
			_float_damage(foe.position + Vector3(0, 1.7, 0), enemy_lost, Color("ffe1a1"))
			_shockwave(foe.position, Color("ffe1a1"))
			_trigger_pose(FOE_KEY, "faint" if sim.enemy_hp <= 0 else "hit", 0.7 if sim.enemy_hp <= 0 else 0.28)
		if hero_lost > 0:
			_float_damage(hero.position + Vector3(0, 1.55, 0), hero_lost, Color("f59977"))
			_shockwave(hero.position, Color("f59977"))
			_trigger_pose(HERO_KEY, "hit", 0.32)
			_trigger_pose(PARTNER_KEY, "hit", 0.32)
			shake = minf(0.42, 0.1 + float(hero_lost) * 0.04)
			hit_stop = 0.07
			knock_time = 0.16
			var away := hero.position - foe.position
			knock_dir = away.normalized() if away.length() > 0.05 else Vector3(0, 0, 1)
		if str(sim.presented_action) == "attack":
			_trigger_pose(HERO_KEY, "attack", 0.34)
			_trigger_pose(PARTNER_KEY, "attack", 0.34)
		if str(sim.status) == "lost":
			_trigger_pose(HERO_KEY, "faint", 1.4)
			_trigger_pose(PARTNER_KEY, "faint", 1.4)
		sim.presented_action = ""
	else:
		shake = 0.0
		flash_time.clear()
	boss_telegraph = false
	for foe_state in sim.enemies:
		if str(foe_state.get("kind", "")) in ["warden", "sentinel", "ashhorn"] and float(foe_state.get("charge", 0.0)) >= 75.0 and float(foe_state.get("charge", 0.0)) < float(sim.CHARGE_LIMIT):
			boss_telegraph = true
	_sync_trap_markers(sim)
	anim_facing["Pell"] = sim.facing
	anim_moving["Pell"] = hero_target.distance_to(prev_hero) > 0.01
	if companion_target.distance_to(prev_mog) > 0.01:
		var d: Vector3 = companion_target - prev_mog
		anim_facing["Wren"] = Vector2i(signi(d.x), signi(d.z))
		if absi(anim_facing["Wren"].x) >= absi(anim_facing["Wren"].y):
			anim_facing["Wren"].y = 0
		else:
			anim_facing["Wren"].x = 0
		anim_moving["Wren"] = true
	if foe_target.distance_to(prev_gob) > 0.01:
		var gd: Vector3 = foe_target - prev_gob
		anim_facing["Cinderling"] = Vector2i(signi(gd.x), signi(gd.z))
		if absi(anim_facing["Cinderling"].x) >= absi(anim_facing["Cinderling"].y):
			anim_facing["Cinderling"].y = 0
		else:
			anim_facing["Cinderling"].x = 0
		anim_moving["Cinderling"] = true
	# Extra foes follow sim.enemies[1..]
	for i in range(extra_foes.size()):
		if i + 1 >= sim.enemies.size():
			extra_foes[i].visible = false
			continue
		var er: Dictionary = sim.enemies[i + 1]
		var alive2: bool = int(er.hp) > 0
		extra_foes[i].visible = alive2
		if not alive2:
			continue
		var tgt: Vector3 = world_position(er.pos)
		if extra_foe_targets.size() <= i:
			extra_foe_targets.append(tgt)
		var prev_t: Vector3 = extra_foe_targets[i]
		extra_foe_targets[i] = tgt
		if instant or rebuilt:
			extra_foes[i].position = tgt
		var key2 := "Foe%d" % (i + 1)
		if tgt.distance_to(prev_t) > 0.01:
			var fd: Vector3 = tgt - prev_t
			anim_facing[key2] = Vector2i(signi(fd.x), signi(fd.z))
			anim_moving[key2] = true

func _fit_quad(key: String, quad: QuadMesh, height: float, texture: Texture2D) -> void:
	var natural := Vector2(height * texture.get_width() / maxf(1.0, texture.get_height()), height)
	base_quad_size[key] = natural
	quad.size = natural * billboard_fit
	quad.center_offset = Vector3(0, quad.size.y * 0.5 + 0.025, 0)

func apply_phone_fit(resolution: Vector2) -> void:
	## Narrow and portrait views shrink the sprites and step the camera back
	## so Pell sits above the touch pad instead of filling the lower half.
	var portrait: bool = resolution.y > resolution.x * 1.12
	var cramped: bool = portrait or resolution.x < 220.0
	# Fill a tall phone with the ground instead of stepping the camera away into empty space.
	# Keep Pell readable. The extended ground and fog fill the space around the floor.
	billboard_fit = 0.78 if cramped else 1.0
	camera_extra = Vector3(0, 2.4, 1.8) if cramped else Vector3.ZERO
	if camera:
		camera.fov = 48.0 if cramped else 42.0
	for key in artwork.keys():
		var quad := artwork[key].mesh as QuadMesh
		if quad and base_quad_size.has(key):
			quad.size = base_quad_size[key] * billboard_fit
			quad.center_offset = Vector3(0, quad.size.y * 0.5 + 0.025, 0)

func hero_viewport_rect() -> Rect2:
	var height := 1.2
	var aspect := 0.7
	if artwork.has(HERO_KEY) and artwork[HERO_KEY].mesh is QuadMesh:
		var quad := artwork[HERO_KEY].mesh as QuadMesh
		height = quad.size.y
		aspect = quad.size.x / maxf(0.01, quad.size.y)
	var feet: Vector2 = camera.unproject_position(hero.position)
	var crown: Vector2 = camera.unproject_position(hero.position + Vector3(0, height, 0))
	var top: float = minf(feet.y, crown.y)
	var pix_h: float = maxf(1.0, absf(crown.y - feet.y))
	var pix_w: float = pix_h * aspect
	return Rect2(feet.x - pix_w * 0.5, top, pix_w, pix_h)

func set_retro_options(resolution: Vector2, jitter: float = 0.35, affine: float = 0.65) -> void:
	super.set_retro_options(resolution, jitter, affine)
	apply_phone_fit(resolution)
	for mat in artwork_materials:
		mat.set_shader_parameter("snap_resolution", resolution)
		mat.set_shader_parameter("jitter_strength", jitter * 0.35)

func _trigger_pose(key: String, pose: String, seconds: float) -> void:
	if str(anim_pose.get(key, "")) != pose and anim_sets.has(key):
		anim_sets[key]["frame"] = 0.0
	anim_pose[key] = pose
	pose_time[key] = seconds
	if pose == "hit":
		flash_time[key] = 0.28
		pose_time[key] = maxf(seconds, 0.55)
	elif pose == "attack":
		flash_time[key] = 0.12
		pose_time[key] = maxf(seconds, 0.62)

func _apply_dir_frame(key: String, delta: float) -> void:
	if not anim_sets.has(key) or not artwork.has(key):
		return
	var anim: Dictionary = anim_sets[key]
	var facing: Vector2i = anim_facing.get(key, Vector2i(0, 1))
	var moving: bool = anim_moving.get(key, false)
	var dname := _dir_name(facing)
	var pose := str(anim_pose.get(key, "idle"))
	if float(pose_time.get(key, 0.0)) <= 0.0:
		pose = "walk" if moving else "idle"
	var clips: Dictionary = anim["clips"]
	var bucket: Dictionary = clips.get(pose, {})
	if not bucket.has(dname):
		pose = "walk" if moving else "idle"
		bucket = clips.get(pose, {})
	if not bucket.has(dname):
		return
	var frames: Array = bucket[dname]
	var rate := WALK_ANIM_FPS
	if pose == "idle":
		rate = 2.2
	elif pose == "hit":
		rate = 7.0
	elif pose == "faint":
		rate = 6.0
	elif pose == "attack":
		rate = 8.0
	anim["frame"] = float(anim["frame"]) + delta * rate
	var index := int(anim["frame"])
	if pose == "faint" or pose == "attack" or pose == "hit":
		index = mini(index, frames.size() - 1)
	else:
		index = posmod(index, frames.size())
	var token := "%s:%d" % [pose + dname, index]
	if str(shown_frame.get(key, "")) != token:
		shown_frame[key] = token
		var tex: Texture2D = frames[index]
		artwork[key].material_override.set_shader_parameter("albedo_texture", tex)
		artwork[key].material_override.set_shader_parameter("flip_h", false)
	var tint := Color.WHITE
	var flashing := float(flash_time.get(key, 0.0)) > 0.0 and not reduced_motion
	if flashing:
		tint = Color(1.5, 1.22, 1.05)
		flash_time[key] = maxf(0.0, float(flash_time[key]) - delta)
	elif float(flash_time.get(key, 0.0)) > 0.0:
		flash_time[key] = 0.0
	if dissolve > 0.0 and (key == HERO_KEY or key == PARTNER_KEY):
		tint.a = maxf(0.05, 1.0 - dissolve)
	if flashing or dissolve > 0.0:
		shown_frame.erase(key + ":tint")
		artwork[key].material_override.set_shader_parameter("albedo_color", tint)
	elif not shown_frame.has(key + ":tint"):
		artwork[key].material_override.set_shader_parameter("albedo_color", Color.WHITE)
		shown_frame[key + ":tint"] = true

func _process(delta: float) -> void:
	if not is_instance_valid(hero):
		return
	if preview_mode:
		delta = 1.0 / 60.0
	clock += delta
	frame_clock += 1
	for i in range(torch_lights.size()):
		var lamp: OmniLight3D = torch_lights[i]
		if is_instance_valid(lamp):
			var phase := float(lamp.get_meta("phase", 0.0))
			var base := float(lamp.get_meta("base_energy", 1.2))
			lamp.light_energy = base * (0.82 + 0.18 * sin(clock * 10.0 + phase))
	for i in range(torch_flames.size()):
		var flame: Node3D = torch_flames[i]
		if is_instance_valid(flame):
			var wobble := 1.0 + sin(clock * 13.0 + float(i)) * 0.16
			flame.scale = Vector3(wobble, 0.85 + sin(clock * 17.0 + float(i)) * 0.2, wobble)
	if reduced_motion:
		hit_stop = 0.0
		land_squash = 0.0
		shake = 0.0
		knock_time = 0.0
	elif hit_stop > 0.0:
		hit_stop = maxf(0.0, hit_stop - delta)
	var motion_delta: float = delta * (0.18 if hit_stop > 0.0 else 1.0)
	var moving: float = clampf(hero.position.distance_to(hero_target), 0.0, 1.0)
	if was_moving > 0.35 and moving < 0.18:
		land_squash = 1.0
	was_moving = moving
	land_squash = maxf(0.0, land_squash - delta * 3.2)
	hero.position = hero.position.lerp(hero_target, 1.0 - exp(-motion_delta * 11.0))
	companion.position = companion.position.lerp(companion_target, 1.0 - exp(-motion_delta * 9.0))
	foe.position = foe.position.lerp(foe_target, 1.0 - exp(-motion_delta * 10.0))
	if knock_time > 0.0:
		knock_time = maxf(0.0, knock_time - delta)
		hero.position += knock_dir * knock_time * 1.4
	for i in range(extra_foes.size()):
		if i < extra_foe_targets.size() and extra_foes[i].visible:
			extra_foes[i].position = extra_foes[i].position.lerp(extra_foe_targets[i], 1.0 - exp(-delta * 11.0))
			if extra_foes[i].position.distance_to(extra_foe_targets[i]) < 0.04:
				anim_moving["Foe%d" % (i + 1)] = false
	if hero.position.distance_to(hero_target) < 0.04:
		anim_moving["Pell"] = false
	if companion.position.distance_to(companion_target) < 0.04:
		anim_moving["Wren"] = false
	if foe.position.distance_to(foe_target) < 0.04:
		anim_moving["Cinderling"] = false
	_apply_dir_frame("Pell", delta)
	_apply_dir_frame("Wren", delta)
	_apply_dir_frame("Cinderling", delta)
	for i in range(extra_foes.size()):
		_apply_dir_frame("Foe%d" % (i + 1), delta)
	strike = maxf(0.0, strike - delta * 4.0)
	squash = maxf(0.0, squash - delta * 5.0)
	artwork.Pell.position.y = absf(sin(clock * 12.0)) * 0.09 * moving
	var stretch: float = moving * 0.1
	var squat: float = land_squash * 0.16 + squash * 0.1
	artwork.Pell.scale = Vector3(1.0 - stretch + squat, 1.0 + stretch * 0.8 - squat, 1.0)
	# Strike lunge toward camera plane while hit flash scales the foe (S1.2).
	artwork.Pell.position.z = -strike * 0.22
	artwork.Wren.position.y = absf(sin(clock * 2.8)) * 0.015
	artwork.Cinderling.position.y = absf(sin(clock * 2.0)) * 0.01
	var foe_pulse := 1.0 + (sin(clock * 18.0) * 0.08 if boss_telegraph else 0.0)
	artwork.Cinderling.scale = Vector3.ONE * (1.0 + strike * 0.12) * foe_pulse
	var wanted_focus = camera_focus(hero.position)
	focus = focus.lerp(wanted_focus, 1.0 - exp(-delta * 4.0))
	shake = maxf(0.0, shake - delta * 1.3)
	for pose_key in pose_time.keys():
		pose_time[pose_key] = maxf(0.0, float(pose_time[pose_key]) - delta)
	var shake_off := Vector3.ZERO
	if shake > 0.0:
		shake_off = Vector3(sin(clock * 47.0), cos(clock * 53.0) * 0.35, sin(clock * 41.0)) * shake
	if boss_telegraph:
		shake_off += Vector3(sin(clock * 28.0), 0.0, cos(clock * 23.0)) * 0.07
	camera.position = focus + CAMERA_OFFSET + camera_extra + _wide_pull() + shake_off
	if camera:
		camera.look_at(focus)
		camera.rotate_object_local(Vector3(0, 0, 1), deg_to_rad(-4.5))
	for i in range(pickups.size() - 1, -1, -1):
		var arc: Dictionary = pickups[i]
		arc["t"] = float(arc["t"]) + delta * 1.6
		var t: float = clampf(float(arc["t"]), 0.0, 1.0)
		var pos: Vector3 = arc["from"].lerp(arc["to"], t)
		pos.y += sin(t * PI) * 0.85
		arc["node"].position = pos
		if t >= 1.0:
			arc["node"].queue_free()
			pickups.remove_at(i)
	if not low_spec and frame_clock % 2 == 0:
		for mote in motes:
			if is_instance_valid(mote["node"]):
				mote["node"].position = mote["origin"] + Vector3(sin(clock * 0.6 + float(mote["phase"])) * 0.18, sin(clock * 0.9 + float(mote["phase"])) * 0.12, 0)
	for i in range(effects.size() - 1, -1, -1):
		var effect = effects[i]
		effect.life -= delta
		if effect.life <= 0:
			effect.node.queue_free()
			effects.remove_at(i)
		else:
			var velocity: Vector3 = effect.velocity
			velocity.y -= delta * 3.2
			effect.velocity = velocity
			effect.node.position += velocity * delta
			if bool(effect.get("ring", false)):
				var grow: float = 1.0 + (0.35 - float(effect.life)) * 6.0
				effect.node.scale = Vector3(grow, 1.0, grow)
			else:
				effect.node.scale = Vector3.ONE * maxf(0.05, effect.life / 0.65)

func enemy_screen_position() -> Vector2:
	return camera.unproject_position(foe.position + Vector3(0, 1.9, 0))
