extends "res://visual_world.gd"
## Supplied CD2 artwork and brown cave surfaces. All simulation remains in simulation.gd.
## World dimensions and camera choices are presentation estimates from the references.
const CAMERA_OFFSET = Vector3(0.5, 10.5, 8.8)
const WALK_ANIM_FPS := 10.0 ## ESTIMATE presentation walk cycle rate
var artwork: Dictionary = {}
var artwork_materials: Array[ShaderMaterial] = []
var anim_sets: Dictionary = {} ## key -> {idle:{dir:tex}, walk:{dir:[tex]}, frame:float, stem:String, folder:String}
var anim_facing: Dictionary = {"Chocobo": Vector2i(0, -1), "Mog": Vector2i(1, 0), "Goblin": Vector2i(-1, 0)}
var anim_moving: Dictionary = {"Chocobo": false, "Mog": false, "Goblin": false}
var wall_cells_covered: int = 0
var wall_segments: int = 0
var cave_width: float = 0.0
var extra_foes: Array = [] ## Node3D billboards for enemies[1..]
var extra_foe_targets: Array = [] ## Vector3

func setup(sim) -> void:
	super.setup(sim)
	camera.fov = 42.0
	sync(sim, true)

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
	for d in dirs:
		var idle_path := "%s/idle/%s_idle_%s.png" % [folder, stem, d]
		if ResourceLoader.exists(idle_path):
			idle[d] = load(idle_path)
		var frames: Array = []
		for i in range(4):
			var wp := "%s/walk/%s_walk_%s_%02d.png" % [folder, stem, d, i]
			if ResourceLoader.exists(wp):
				frames.append(load(wp))
		if frames.size() > 0:
			walk[d] = frames
	var primary := "%s/%s.png" % [folder, stem]
	var fallback: Texture2D = load(primary) if ResourceLoader.exists(primary) else null
	for d in dirs:
		if not idle.has(d) and fallback:
			idle[d] = fallback
		if not walk.has(d) and walk.size() > 0:
			walk[d] = walk.values()[0]
		elif not walk.has(d) and idle.has(d):
			walk[d] = [idle[d]]
	return {"idle": idle, "walk": walk, "frame": 0.0, "stem": stem, "folder": folder}

func make_character(key: String, path: String, height: float, shadow_size: float, stem: String = "") -> Node3D:
	var root = Node3D.new()
	root.name = key
	shadow(root, shadow_size)
	var texture: Texture2D = load(path)
	var folder := path.get_base_dir()
	if stem.is_empty():
		stem = path.get_file().get_basename()
	anim_sets[key] = _load_anim_set(folder, stem)
	var idle: Dictionary = anim_sets[key]["idle"]
	if idle.has("south"):
		texture = idle["south"]
	var quad = QuadMesh.new()
	quad.size = Vector2(height * texture.get_width() / maxf(1.0, texture.get_height()), height)
	# Bottom vertices sit above ground, independent of camera pitch and animation.
	quad.center_offset = Vector3(0, height * 0.5 + 0.025, 0)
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

func make_chocobo() -> Node3D:
	return make_character("Chocobo", "res://assets/characters/chocobo/chocobo.png", 1.85, 1.05, "chocobo")

func make_moogle() -> Node3D:
	return make_character("Mog", "res://assets/characters/mog/mog.png", 1.55, 0.8, "mog")

func make_goblin() -> Node3D:
	return make_character("Goblin", "res://assets/enemies/goblins/goblin.png", 1.8, 0.9, "goblin")

func _retarget_billboard(key: String, path: String, stem: String, height: float) -> void:
	## Swap an existing billboard to another authentic primary (S1.3). No new formulas.
	if not artwork.has(key) or not ResourceLoader.exists(path):
		return
	var folder := path.get_base_dir()
	anim_sets[key] = _load_anim_set(folder, stem)
	var idle: Dictionary = anim_sets[key]["idle"]
	var texture: Texture2D = idle["south"] if idle.has("south") else load(path)
	var quad := artwork[key].mesh as QuadMesh
	if quad:
		quad.size = Vector2(height * texture.get_width() / maxf(1.0, texture.get_height()), height)
		quad.center_offset = Vector3(0, height * 0.5 + 0.025, 0)
	artwork[key].material_override.set_shader_parameter("albedo_texture", texture)

func _apply_floor_roster(sim) -> void:
	# S5 partner art + enemy kinds from sim (ESTIMATE presentation).
	match str(sim.partner_id):
		"cid":
			_retarget_billboard("Mog", "res://assets/characters/cid/cid.png", "cid", 1.7)
		"shiroma":
			if ResourceLoader.exists("res://assets/characters/shiroma/shiroma.png"):
				_retarget_billboard("Mog", "res://assets/characters/shiroma/shiroma.png", "shiroma", 1.6)
			else:
				_retarget_billboard("Mog", "res://assets/characters/mog/mog.png", "mog", 1.55)
		_:
			_retarget_billboard("Mog", "res://assets/characters/mog/mog.png", "mog", 1.55)
	var pe: Dictionary = sim.primary_enemy() if sim.has_method("primary_enemy") else {}
	var kind := str(pe.get("kind", "goblin"))
	_apply_enemy_billboard("Goblin", kind)
	_ensure_extra_foes(sim)

func _enemy_art(kind: String) -> Array:
	## [path, stem, height]
	match kind:
		"skeleton":
			return ["res://assets/enemies/skeletons/skeleton.png", "skeleton", 1.85]
		"bomb":
			return ["res://assets/enemies/bombs/bomb.png", "bomb", 1.6]
		"tonberry":
			return ["res://assets/enemies/tonberries/tonberry.png", "tonberry", 1.55]
		"malboro":
			return ["res://assets/enemies/malboros/malboro.png", "malboro", 2.0]
		"behemoth":
			if ResourceLoader.exists("res://assets/enemies/behemoths/behemoth.png"):
				return ["res://assets/enemies/behemoths/behemoth.png", "behemoth", 2.2]
			return ["res://assets/enemies/behemoths/king_behemoth_ingame_sprite.png", "king_behemoth_ingame_sprite", 2.2]
		_:
			return ["res://assets/enemies/goblins/goblin.png", "goblin", 1.8]

func _apply_enemy_billboard(key: String, kind: String) -> void:
	var art: Array = _enemy_art(kind)
	if ResourceLoader.exists(art[0]):
		_retarget_billboard(key, art[0], art[1], art[2])

func _ensure_extra_foes(sim) -> void:
	while extra_foes.size() < maxi(0, sim.enemies.size() - 1):
		var idx := extra_foes.size() + 1
		var node: Node3D = make_character("Foe%d" % idx, "res://assets/enemies/goblins/goblin.png", 1.7, 0.8, "goblin")
		actors.add_child(node)
		extra_foes.append(node)
		extra_foe_targets.append(node.position)
		anim_facing["Foe%d" % idx] = Vector2i(0, 1)
		anim_moving["Foe%d" % idx] = false
	for i in range(extra_foes.size()):
		var alive: bool = i + 1 < sim.enemies.size() and int(sim.enemies[i + 1].hp) > 0
		extra_foes[i].visible = alive
		if alive:
			_apply_enemy_billboard("Foe%d" % (i + 1), str(sim.enemies[i + 1].kind))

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

func stone_material(sim, wall: bool) -> StandardMaterial3D:
	var theme := "mysterious_dungeon"
	if sim != null and sim.has_method("theme_id"):
		theme = sim.theme_id()
	var key = "%s|%d|%s" % [theme, current_floor, wall]
	if stone_cache.has(key):
		return stone_cache[key]
	var path := "res://assets/tiles/%s/%s.png" % [theme, "wall" if wall else "floor"]
	if not ResourceLoader.exists(path):
		path = "res://assets/tiles/mysterious_dungeon/%s.png" % ("wall" if wall else "floor")
	var mat = StandardMaterial3D.new()
	mat.albedo_texture = load(path)
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	stone_cache[key] = mat
	return mat

func build_floor(sim) -> void:
	clear_effects()
	current_floor = sim.floor_number
	current_seed = sim.run_seed
	cave_width = (sim.SIZE.x - 1) * TILE
	if is_instance_valid(scenery):
		remove_child(scenery)
		scenery.queue_free()
	flames.clear()
	lights.clear()
	motes.clear()
	scenery = Node3D.new()
	scenery.name = "ThemedCave"
	add_child(scenery)
	tile_material = stone_material(sim, false)
	wall_material = stone_material(sim, true)
	var plane = PlaneMesh.new()
	plane.size = Vector2.ONE * (TILE + 0.006)
	var tiles = MultiMesh.new()
	tiles.transform_format = MultiMesh.TRANSFORM_3D
	tiles.mesh = plane
	tiles.instance_count = sim.SIZE.x * sim.SIZE.y
	floor_batch = MultiMeshInstance3D.new()
	floor_batch.name = "ContinuousFloor"
	floor_batch.multimesh = tiles
	floor_batch.material_override = tile_material
	scenery.add_child(floor_batch)
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			var cell = Vector2i(x, y)
			var pos = world_position(cell)
			tiles.set_instance_transform(y * sim.SIZE.x + x, Transform3D(Basis.IDENTITY, pos))
	build_cave_walls(sim)
	make_portal(world_position(sim.stairs))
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
	for mat in psx_material_cache.values():
		mat.set_shader_parameter("ambient_color", Vector3(0.25, 0.24, 0.23))
		mat.set_shader_parameter("key_color", Vector3(0.64, 0.61, 0.57))
		mat.set_shader_parameter("light_direction", Vector3(0.1, 0.85, 0.5))
		mat.set_shader_parameter("point_light_count", 0)
		mat.set_shader_parameter("fog_start", 14.0)
		mat.set_shader_parameter("fog_end", 32.0)
	var cave_material: ShaderMaterial = retro_material(wall_material)
	cave_material.set_shader_parameter("top_texture", tile_material.albedo_texture)
	cave_material.set_shader_parameter("use_top_texture", true)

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
	var rebuilt: bool = current_floor != sim.floor_number or current_seed != sim.run_seed
	var prev_hero := hero_target
	var prev_mog := companion_target
	var prev_gob := goblin_target
	var enemy_lost: int = maxi(0, last_enemy_hp - sim.enemy_hp)
	var hero_lost: int = maxi(0, last_hp - sim.hp)
	super.sync(sim, instant)
	if instant or rebuilt:
		focus = camera_focus(hero_target)
		camera.position = focus + CAMERA_OFFSET
		camera.look_at(focus)
		_apply_floor_roster(sim)
	# S1.2: numeric popups on top of existing burst particles from visual_world.sync
	if not instant:
		if enemy_lost > 0:
			_float_damage(goblin.position + Vector3(0, 1.7, 0), enemy_lost, Color("ffe1a1"))
		if hero_lost > 0:
			_float_damage(hero.position + Vector3(0, 1.55, 0), hero_lost, Color("f59977"))
	anim_facing["Chocobo"] = sim.facing
	anim_moving["Chocobo"] = hero_target.distance_to(prev_hero) > 0.01
	if companion_target.distance_to(prev_mog) > 0.01:
		var d: Vector3 = companion_target - prev_mog
		anim_facing["Mog"] = Vector2i(signi(d.x), signi(d.z))
		if absi(anim_facing["Mog"].x) >= absi(anim_facing["Mog"].y):
			anim_facing["Mog"].y = 0
		else:
			anim_facing["Mog"].x = 0
		anim_moving["Mog"] = true
	if goblin_target.distance_to(prev_gob) > 0.01:
		var gd: Vector3 = goblin_target - prev_gob
		anim_facing["Goblin"] = Vector2i(signi(gd.x), signi(gd.z))
		if absi(anim_facing["Goblin"].x) >= absi(anim_facing["Goblin"].y):
			anim_facing["Goblin"].y = 0
		else:
			anim_facing["Goblin"].x = 0
		anim_moving["Goblin"] = true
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

func set_retro_options(resolution: Vector2, jitter: float = 0.35, affine: float = 0.65) -> void:
	super.set_retro_options(resolution, jitter, affine)
	for mat in artwork_materials:
		mat.set_shader_parameter("snap_resolution", resolution)
		mat.set_shader_parameter("jitter_strength", jitter * 0.35)

func _apply_dir_frame(key: String, delta: float) -> void:
	if not anim_sets.has(key) or not artwork.has(key):
		return
	var anim: Dictionary = anim_sets[key]
	var facing: Vector2i = anim_facing.get(key, Vector2i(0, 1))
	var moving: bool = anim_moving.get(key, false)
	var dname := _dir_name(facing)
	var idle: Dictionary = anim["idle"]
	var walk: Dictionary = anim["walk"]
	var tex: Texture2D = null
	if moving and walk.has(dname) and (walk[dname] as Array).size() > 0:
		anim["frame"] = float(anim["frame"]) + delta * WALK_ANIM_FPS
		var frames: Array = walk[dname]
		tex = frames[int(anim["frame"]) % frames.size()]
	else:
		anim["frame"] = 0.0
		if idle.has(dname):
			tex = idle[dname]
	if tex:
		artwork[key].material_override.set_shader_parameter("albedo_texture", tex)
		artwork[key].material_override.set_shader_parameter("flip_h", false)

func _process(delta: float) -> void:
	if not is_instance_valid(hero):
		return
	if preview_mode:
		delta = 1.0 / 60.0
	clock += delta
	var moving: float = clampf(hero.position.distance_to(hero_target), 0.0, 1.0)
	hero.position = hero.position.lerp(hero_target, 1.0 - exp(-delta * 13.0))
	companion.position = companion.position.lerp(companion_target, 1.0 - exp(-delta * 10.0))
	goblin.position = goblin.position.lerp(goblin_target, 1.0 - exp(-delta * 11.0))
	for i in range(extra_foes.size()):
		if i < extra_foe_targets.size() and extra_foes[i].visible:
			extra_foes[i].position = extra_foes[i].position.lerp(extra_foe_targets[i], 1.0 - exp(-delta * 11.0))
			if extra_foes[i].position.distance_to(extra_foe_targets[i]) < 0.04:
				anim_moving["Foe%d" % (i + 1)] = false
	if hero.position.distance_to(hero_target) < 0.04:
		anim_moving["Chocobo"] = false
	if companion.position.distance_to(companion_target) < 0.04:
		anim_moving["Mog"] = false
	if goblin.position.distance_to(goblin_target) < 0.04:
		anim_moving["Goblin"] = false
	_apply_dir_frame("Chocobo", delta)
	_apply_dir_frame("Mog", delta)
	_apply_dir_frame("Goblin", delta)
	for i in range(extra_foes.size()):
		_apply_dir_frame("Foe%d" % (i + 1), delta)
	strike = maxf(0.0, strike - delta * 4.0)
	squash = maxf(0.0, squash - delta * 5.0)
	artwork.Chocobo.position.y = absf(sin(clock * 12.0)) * 0.09 * moving
	artwork.Chocobo.scale = Vector3(1.0 + squash * 0.10, 1.0 - squash * 0.08, 1.0)
	# Strike lunge toward camera plane while hit flash scales the foe (S1.2).
	artwork.Chocobo.position.z = -strike * 0.22
	artwork.Mog.position.y = absf(sin(clock * 2.8)) * 0.015
	artwork.Goblin.position.y = absf(sin(clock * 2.0)) * 0.01
	artwork.Goblin.scale = Vector3.ONE * (1.0 + strike * 0.12)
	var wanted_focus = camera_focus(hero.position)
	focus = focus.lerp(wanted_focus, 1.0 - exp(-delta * 4.0))
	camera.position = focus + CAMERA_OFFSET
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
			effect.node.scale = Vector3.ONE * maxf(0.05, effect.life / 0.65)

func enemy_screen_position() -> Vector2:
	return camera.unproject_position(goblin.position + Vector3(0, 1.9, 0))
