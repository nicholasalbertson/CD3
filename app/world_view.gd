extends "res://reference_world.gd"
## Entity-driven world presentation for the V1 core (variable map sizes, town
## props, any number of foes, ground items, traps, telegraphed attacks).
## Reads simulation state and its per-action `events`; never changes rules.
## All sizes, colours and timings here are presentation ESTIMATEs.

const WALL_HEIGHT := 0.95
const VIEW_OFFSET := Vector3(0.0, 13.6, 11.2) ## higher than the prototype so ~13x8 tiles are readable
const VOID := Vector2i(-99, -99)
const BOSS_LOOK := {
	"cinder_wisp": {"scale": 0.85, "tint": Color(1.3, 0.65, 0.35)},
	"crystal_mite": {"scale": 0.8, "tint": Color(0.65, 1.3, 1.3)},
	"warden": {"scale": 1.3, "tint": Color(1.15, 0.8, 0.75)},
	"sentinel": {"scale": 1.3, "tint": Color(0.8, 0.95, 1.25)},
	"behemoth": {"scale": 1.25, "tint": Color(1.15, 0.85, 0.7)},
}
const THEME_LOOK := {
	"town": {"ambient": Vector3(0.7, 0.68, 0.6), "key": Vector3(0.6, 0.56, 0.46), "floor": Color(1.25, 1.6, 0.95), "wall": Color(1.5, 1.4, 1.25), "tiles": "mysterious_dungeon"},
	"mysterious_dungeon": {"ambient": Vector3(0.3, 0.28, 0.27), "key": Vector3(0.36, 0.34, 0.31), "floor": Color(1.7, 1.55, 1.4), "wall": Color(1.5, 1.4, 1.3), "tiles": "mysterious_dungeon"},
	"crystal_depths": {"ambient": Vector3(0.17, 0.21, 0.29), "key": Vector3(0.36, 0.42, 0.52), "floor": Color.WHITE, "wall": Color.WHITE, "tiles": "crystal_depths"},
	"ember_sanctuary": {"ambient": Vector3(0.27, 0.17, 0.13), "key": Vector3(0.5, 0.36, 0.28), "floor": Color.WHITE, "wall": Color.WHITE, "tiles": "ember_sanctuary"},
}
const GATE_GLOW := [Color("ffd98a"), Color("8fe6ff"), Color("ff8a4a")]

var built_key: String = ""
var foe_slots: Array = [] ## {node, key, id, target, kind, dying}
var slot_of: Dictionary = {} ## enemy id -> slot index
var markers: Node3D
var marker_sig: int = 0
var bobbers: Array[Node3D] = []
var pulsers: Array[Node3D] = []
var lunges: Dictionary = {} ## billboard key -> {dir, t}
var flashes: Dictionary = {} ## billboard key -> seconds left
var base_tint: Dictionary = {} ## billboard key -> Color
var static_lights: Array[Vector3] = []
var floor_cells: int = 0
var open_cells: int = 0
var map_size: Vector2i = Vector2i.ZERO
var theme_key: String = ""
var shopkeeper: Node3D
var mog_visible: bool = true
var wall_boxes: Array[AABB] = []
var floor_mesh: MeshInstance3D
var wall_mesh: MeshInstance3D

func setup(sim) -> void:
	super.setup(sim)
	goblin.visible = false ## legacy single-foe node; foes use pooled slots
	camera.far = 90.0

func _key_for(sim) -> String:
	return "%d|%d|%d|%d|%s|%d" % [sim.run_seed, sim.dungeon_id, sim.floor_number, sim.deaths, sim.status == "town" or sim.dungeon_id == 0, sim.walls.size()]

func stone_material(sim, wall: bool) -> StandardMaterial3D:
	var look: Dictionary = THEME_LOOK.get(theme_key, THEME_LOOK["mysterious_dungeon"])
	var key := "%s|%s" % [theme_key, wall]
	if stone_cache.has(key):
		return stone_cache[key]
	var path := "res://assets/tiles/%s/%s.png" % [look.tiles, "wall" if wall else "floor"]
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = load(path)
	mat.albedo_color = (look.wall as Color) * Color(0.72, 0.72, 0.76) if wall else look.floor
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	if not wall:
		mat.vertex_color_use_as_albedo = true
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	stone_cache[key] = mat
	return mat

func _wall_shown(sim, cell: Vector2i) -> bool:
	# Only walls that border walkable space get geometry; the rest is void.
	if not sim.is_wall(cell) or not sim.in_bounds(cell):
		return false
	for y in range(-1, 2):
		for x in range(-1, 2):
			var n := cell + Vector2i(x, y)
			if sim.in_bounds(n) and not sim.is_wall(n):
				return true
	return false

func build_floor(sim) -> void:
	clear_effects()
	built_key = _key_for(sim)
	current_floor = sim.floor_number
	current_seed = sim.run_seed
	map_size = sim.size
	theme_key = sim.theme_id()
	cave_width = (sim.size.x - 1) * TILE
	if is_instance_valid(scenery):
		remove_child(scenery)
		scenery.queue_free()
	flames.clear()
	lights.clear()
	motes.clear()
	bobbers.clear()
	pulsers.clear()
	static_lights.clear()
	shopkeeper = null
	artwork.erase("Shopkeeper")
	scenery = Node3D.new()
	scenery.name = "World"
	add_child(scenery)
	tile_material = stone_material(sim, false)
	wall_material = stone_material(sim, true)
	var open: Array[Vector2i] = []
	for y in range(sim.size.y):
		for x in range(sim.size.x):
			if not sim.is_wall(Vector2i(x, y)):
				open.append(Vector2i(x, y))
	open_cells = open.size()
	# One merged floor mesh (single draw call) with baked corner darkening next to walls.
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var half: float = TILE * 0.5 + 0.003
	for cell in open:
		var p: Vector3 = world_position(cell)
		var quad: Array = []
		for corner in [Vector2i(-1, -1), Vector2i(1, -1), Vector2i(1, 1), Vector2i(-1, 1)]:
			var blocked := 0
			for a in [0, corner.x]:
				for b in [0, corner.y]:
					if sim.is_wall(cell + Vector2i(a, b)):
						blocked += 1
			var shade: float = 1.0 - 0.16 * blocked
			quad.append([p + Vector3(corner.x * half, 0, corner.y * half), Vector2((corner.x + 1) * 0.5, (corner.y + 1) * 0.5), Color(shade, shade, shade)])
		for idx in [0, 1, 2, 0, 2, 3]:
			st.set_normal(Vector3.UP)
			st.set_uv(quad[idx][1])
			st.set_color(quad[idx][2])
			st.add_vertex(quad[idx][0])
	floor_cells = open.size()
	floor_batch = null
	floor_mesh = MeshInstance3D.new()
	floor_mesh.name = "ContinuousFloor"
	floor_mesh.mesh = st.commit()
	floor_mesh.material_override = tile_material
	scenery.add_child(floor_mesh)
	build_cave_walls(sim)
	build_rock_caps(sim)
	for cell in sim.objects:
		_build_prop(sim, cell, str(sim.objects[cell]))
	batch_static_scenery()
	apply_psx_materials(self)
	_apply_theme_lighting()
	# Fresh dynamic layer and foe pool mapping for this floor.
	if is_instance_valid(markers):
		markers.queue_free()
	markers = Node3D.new()
	markers.name = "Markers"
	add_child(markers)
	marker_sig = -1
	slot_of.clear()
	for slot in foe_slots:
		slot.id = -1
		slot.dying = 0.0
		slot.node.visible = false

func _apply_theme_lighting() -> void:
	var look: Dictionary = THEME_LOOK.get(theme_key, THEME_LOOK["mysterious_dungeon"])
	for mat in psx_material_cache.values():
		mat.set_shader_parameter("ambient_color", look.ambient)
		mat.set_shader_parameter("key_color", look.key)
		mat.set_shader_parameter("light_direction", Vector3(0.1, 0.85, 0.5))
		mat.set_shader_parameter("fog_start", 20.0)
		mat.set_shader_parameter("fog_end", 40.0)
	_push_lights()

func _push_lights() -> void:
	# Light 0 is the hero's lantern; the rest are the nearest static glows.
	var positions := PackedVector3Array()
	var origin: Vector3 = hero.position if is_instance_valid(hero) else Vector3.ZERO
	positions.append(origin + Vector3(0, 1.1, 0.2))
	var near: Array = static_lights.duplicate()
	near.sort_custom(func(a: Vector3, b: Vector3) -> bool: return a.distance_squared_to(origin) < b.distance_squared_to(origin))
	for i in range(mini(4, near.size())):
		positions.append(near[i])
	var count := positions.size()
	while positions.size() < 5:
		positions.append(Vector3.ZERO)
	for mat in psx_material_cache.values():
		mat.set_shader_parameter("point_light_positions", positions)
		mat.set_shader_parameter("point_light_count", count)
		mat.set_shader_parameter("point_light_radius", 9.5)
		mat.set_shader_parameter("point_light_strength", 0.55 if theme_key == "town" else 1.15)

func build_cave_walls(sim) -> void:
	# Blocked cells merge into rectangles, then into one mesh (single draw call).
	var covered: Dictionary = {}
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	wall_segments = 0
	wall_boxes.clear()
	for y in range(sim.size.y):
		for x in range(sim.size.x):
			var cell := Vector2i(x, y)
			if covered.has(cell) or not _wall_shown(sim, cell):
				continue
			var width := 1
			while _wall_shown(sim, Vector2i(x + width, y)) and not covered.has(Vector2i(x + width, y)):
				width += 1
			var rows := 1
			var extend := true
			while extend:
				for dx in range(width):
					var next := Vector2i(x + dx, y + rows)
					if covered.has(next) or not _wall_shown(sim, next):
						extend = false
						break
				if extend:
					rows += 1
			for dy in range(rows):
				for dx in range(width):
					covered[Vector2i(x + dx, y + dy)] = true
			var dimensions := Vector3(width * TILE + 0.03, WALL_HEIGHT, rows * TILE + 0.03)
			var center := Vector3((x + (width - 1) * 0.5) * TILE, WALL_HEIGHT * 0.5 - 0.02, (y + (rows - 1) * 0.5) * TILE)
			st.append_from(cave_wall_mesh(dimensions), 0, Transform3D(Basis.IDENTITY, center))
			wall_boxes.append(AABB(center - dimensions * 0.5, dimensions))
			wall_segments += 1
	wall_cells_covered = covered.size()
	wall_mesh = MeshInstance3D.new()
	wall_mesh.name = "CaveWalls"
	wall_mesh.mesh = st.commit()
	wall_mesh.material_override = wall_material
	scenery.add_child(wall_mesh)

## Solid rock that is not next to walkable space gets a flat cap at wall height,
## and the cap continues past the map edge, so the camera never shows empty void.
const CAP_MARGIN := 12
var cap_mesh: MeshInstance3D
var cap_cells: int = 0

func build_rock_caps(sim) -> void:
	var key := "%s|cap" % theme_key
	if not stone_cache.has(key):
		var mat: StandardMaterial3D = stone_material(sim, true).duplicate()
		mat.vertex_color_use_as_albedo = true
		stone_cache[key] = mat
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var half: float = TILE * 0.5 + 0.003
	var top: float = WALL_HEIGHT - 0.02
	cap_cells = 0
	for y in range(-CAP_MARGIN, sim.size.y + CAP_MARGIN):
		for x in range(-CAP_MARGIN, sim.size.x + CAP_MARGIN):
			var cell := Vector2i(x, y)
			if sim.in_bounds(cell) and (not sim.is_wall(cell) or _wall_shown(sim, cell)):
				continue
			# Fade with distance from the playable area so the edge reads as depth.
			var out: int = maxi(maxi(-x, x - sim.size.x + 1), maxi(-y, y - sim.size.y + 1))
			var shade: float = clampf(0.62 - 0.04 * maxi(0, out), 0.14, 0.62)
			var p := Vector3(x * TILE, top, y * TILE)
			var quad: Array = []
			for corner in [Vector2i(-1, -1), Vector2i(1, -1), Vector2i(1, 1), Vector2i(-1, 1)]:
				quad.append([p + Vector3(corner.x * half, 0, corner.y * half), Vector2((corner.x + 1) * 0.5, (corner.y + 1) * 0.5)])
			for idx in [0, 1, 2, 0, 2, 3]:
				st.set_normal(Vector3.UP)
				st.set_uv(quad[idx][1])
				st.set_color(Color(shade, shade, shade))
				st.add_vertex(quad[idx][0])
			cap_cells += 1
	cap_mesh = MeshInstance3D.new()
	cap_mesh.name = "RockCaps"
	cap_mesh.mesh = st.commit()
	cap_mesh.material_override = stone_cache[key]
	scenery.add_child(cap_mesh)

func _build_prop(sim, cell: Vector2i, kind: String) -> void:
	var root := Node3D.new()
	root.name = "Prop_%s_%d_%d" % [kind, cell.x, cell.y]
	root.position = world_position(cell)
	scenery.add_child(root)
	if kind.begins_with("npc_"):
		var id: String = kind.trim_prefix("npc_")
		var person: Dictionary = sim.DATA.npcs[id]
		cone(root, Vector3(0, 0.48, 0), 0.28, 0.9, Color(str(person.color)), 0.18)
		orb(root, Vector3(0, 1.1, 0), Vector3.ONE * 0.22, Color("e4c49b"))
		var name_label := Label3D.new()
		name_label.text = str(person.name)
		name_label.position = Vector3(0, 1.65, 0)
		name_label.font_size = 36
		name_label.pixel_size = 0.009
		name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		root.add_child(name_label)
		return
	match kind:
		"stove":
			block(root, Vector3(0, 0.3, 0), Vector3(0.95, 0.6, 0.95), material(Color("5b4a44")), 0.05)
			block(root, Vector3(0, 0.66, 0), Vector3(0.6, 0.12, 0.6), material(Color("ff9a3c"), 0.5, 0.0, 1.6), 0.02)
			static_lights.append(root.position + Vector3(0, 1.0, 0))
		"chest":
			block(root, Vector3(0, 0.25, 0), Vector3(0.9, 0.5, 0.6), material(Color("7a4b24")), 0.04)
			block(root, Vector3(0, 0.56, 0), Vector3(0.94, 0.14, 0.64), material(Color("c9a24a"), 0.4, 0.3), 0.04)
		"bed":
			cone(root, Vector3(0, 0.12, 0), 0.62, 0.24, Color("b9a15a"), 0.5)
			orb(root, Vector3(0, 0.3, 0), Vector3(0.42, 0.14, 0.42), Color("efe6c2"))
		"fountain":
			cone(root, Vector3(0, 0.2, 0), 0.68, 0.4, Color("8f8a86"), 0.6)
			cone(root, Vector3(0, 0.43, 0), 0.5, 0.06, Color("58b8e8"), 0.5)
			cone(root, Vector3(0, 0.75, 0), 0.1, 0.7, Color("a9a39d"), 0.08)
		"shop":
			block(root, Vector3(0, 0.3, 0.3), Vector3(1.3, 0.6, 0.45), material(Color("8a5a2e")), 0.04)
			block(root, Vector3(0, 0.63, 0.3), Vector3(1.36, 0.08, 0.5), material(Color("d8c088")), 0.02)
			shopkeeper = make_character("Shopkeeper", "res://assets/characters/cid/cid.png", 1.65, 0.8, "cid")
			shopkeeper.position = Vector3(0, 0, -0.25)
			root.add_child(shopkeeper)
		"gate_1", "gate_2", "gate_3":
			var id := int(kind.substr(5))
			var open: bool = sim.gate_unlocked(id)
			var glow: Color = GATE_GLOW[id - 1] if open else Color("3a3a40")
			block(root, Vector3(-0.55, 0.8, 0), Vector3(0.28, 1.6, 0.5), material(Color("6c6258")), 0.04)
			block(root, Vector3(0.55, 0.8, 0), Vector3(0.28, 1.6, 0.5), material(Color("6c6258")), 0.04)
			block(root, Vector3(0, 1.66, 0), Vector3(1.4, 0.26, 0.56), material(Color("7d7266")), 0.04)
			block(root, Vector3(0, 0.75, -0.1), Vector3(0.84, 1.5, 0.08), material(glow, 0.5, 0.0, 1.5 if open else 0.1), 0.01)
			if open:
				static_lights.append(root.position + Vector3(0, 1.0, 0.8))

func camera_focus(position_value: Vector3) -> Vector3:
	return Vector3(position_value.x, 0, position_value.z - 0.45)

func _update_camera_mode() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	var size_px: Vector2 = vp.get_visible_rect().size
	var portrait: bool = size_px.y > size_px.x * 1.05
	camera.keep_aspect = Camera3D.KEEP_WIDTH if portrait else Camera3D.KEEP_HEIGHT
	camera.fov = 28.0 if portrait else 42.0 ## portrait: ~9 tiles across, same tile size as landscape

# ---------------------------------------------------------------- foes
func _slot_for(e: Dictionary) -> Dictionary:
	var id := int(e.id)
	if slot_of.has(id):
		return foe_slots[slot_of[id]]
	var idx := -1
	for i in range(foe_slots.size()):
		if int(foe_slots[i].id) < 0 and float(foe_slots[i].dying) <= 0.0:
			idx = i
			break
	if idx < 0:
		idx = foe_slots.size()
		var key := "Foe%d" % idx
		var node: Node3D = make_character(key, "res://assets/enemies/goblins/goblin.png", 1.7, 0.85, "goblin")
		actors.add_child(node)
		_retro_register(key)
		foe_slots.append({"node": node, "key": key, "id": -1, "target": Vector3.ZERO, "kind": "", "dying": 0.0})
		anim_facing[key] = Vector2i(0, 1)
		anim_moving[key] = false
	var slot: Dictionary = foe_slots[idx]
	slot.id = id
	slot_of[id] = idx
	if str(slot.kind) != str(e.kind):
		slot.kind = str(e.kind)
		var art: Array = _enemy_art(str(e.art))
		_retarget_billboard(slot.key, art[0], art[1], art[2])
	var look: Dictionary = BOSS_LOOK.get(str(e.kind), {"scale": 1.0, "tint": Color.WHITE})
	slot.node.scale = Vector3.ONE * float(look.scale)
	base_tint[slot.key] = look.tint
	slot.target = world_position(e.pos)
	slot.node.position = slot.target
	slot.dying = 0.0
	return slot

func _retro_register(key: String) -> void:
	artwork[key].material_override.set_shader_parameter("snap_resolution", internal_resolution)

func _slot_by_id(id: int) -> Dictionary:
	if slot_of.has(id):
		return foe_slots[slot_of[id]]
	return {}

# ---------------------------------------------------------------- dynamic markers
func _marker_signature(sim) -> int:
	var parts: Array = [sim.stairs, sim.ground.size(), sim.telegraphs.size()]
	for c in sim.ground:
		parts.append(c)
		parts.append(sim.ground[c].id)
	for c in sim.traps:
		if sim.traps[c].seen:
			parts.append(c)
	for t in sim.telegraphs:
		parts.append(t.cells)
		parts.append(t.timer)
		parts.append(t.kind)
	return hash(parts)

func _rebuild_markers(sim) -> void:
	for child in markers.get_children():
		markers.remove_child(child)
		child.queue_free()
	bobbers.clear()
	pulsers.clear()
	if sim.stairs != sim.NO_CELL:
		var stair_root := Node3D.new()
		stair_root.position = world_position(sim.stairs)
		markers.add_child(stair_root)
		for i in range(4):
			block(stair_root, Vector3(0, 0.04 + i * 0.045, 0.36 - i * 0.22), Vector3(0.92, 0.08, 0.28), wall_material, 0.025)
		block(stair_root, Vector3(0, 0.03, 0), Vector3(1.2, 0.03, 1.2), material(Color("fff0b0"), 0.5, 0.0, 0.9), 0.01)
	for c in sim.ground:
		var it: Dictionary = sim.ground[c]
		var node := Node3D.new()
		node.position = world_position(c)
		markers.add_child(node)
		match str(sim.item_cat(it)) if it.id != "gil" else "gil":
			"gil": orb(node, Vector3(0, 0.2, 0), Vector3.ONE * 0.16, Color("ffd24a"), 0.3, 0.6)
			"food":
				if it.id == "dew":
					node.add_child(make_bottle())
				else:
					orb(node, Vector3(0, 0.2, 0), Vector3(0.2, 0.16, 0.2), Color("9a6a32"))
			"book": block(node, Vector3(0, 0.2, 0), Vector3(0.34, 0.1, 0.42), material(Color("4a6ad8"), 0.6, 0.0, 0.3), 0.02)
			"feather": cone(node, Vector3(0, 0.3, 0), 0.1, 0.5, Color("f4f4ff"))
			"claw": cone(node, Vector3(0, 0.26, 0), 0.14, 0.44, Color("cfd4dc"))
			"saddle": block(node, Vector3(0, 0.18, 0), Vector3(0.44, 0.16, 0.34), material(Color("b0562e")), 0.05)
		bobbers.append(node)
	for c in sim.traps:
		if sim.traps[c].seen:
			var trap := Node3D.new()
			trap.position = world_position(c)
			markers.add_child(trap)
			block(trap, Vector3(0, 0.03, 0), Vector3(0.8, 0.04, 0.8), material(effect_color(str(sim.traps[c].kind)), 0.6, 0.0, 0.3), 0.01)
	var drawn: Dictionary = {}
	for t in sim.telegraphs:
		for c in t.cells:
			if drawn.has(c):
				continue
			drawn[c] = true
			var warn := Node3D.new()
			warn.position = world_position(c)
			markers.add_child(warn)
			block(warn, Vector3(0, 0.035, 0), Vector3(1.25, 0.03, 1.25), material(effect_color(str(t.kind)), 0.5, 0.0, 1.4 if int(t.timer) <= 1 else 0.7), 0.01)
			pulsers.append(warn)
	apply_psx_materials(markers)
	_apply_theme_lighting()

# ---------------------------------------------------------------- sync
func _face_from(delta: Vector3) -> Vector2i:
	if absf(delta.x) >= absf(delta.z):
		return Vector2i(signi(int(signf(delta.x))), 0)
	return Vector2i(0, signi(int(signf(delta.z))))

func _float_text(pos: Vector3, text: String, color: Color, size_px: int = 48) -> void:
	var label := Label3D.new()
	label.text = text
	label.font_size = size_px
	label.modulate = color
	label.outline_modulate = Color(0.05, 0.02, 0.02, 0.9)
	label.outline_size = 8
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.position = pos
	label.pixel_size = 0.012
	add_child(label)
	effects.append({"node": label, "velocity": Vector3(0.1, 1.9, 0.0), "life": 0.8})

func sync(sim, instant: bool = false) -> void:
	if built_key != _key_for(sim):
		build_floor(sim)
		instant = true
	_update_camera_mode()
	var prev_hero := hero_target
	var prev_mog := companion_target
	hero_target = world_position(sim.player)
	companion_target = world_position(sim.follower)
	mog_visible = sim.mog_active()
	companion.visible = mog_visible
	if instant:
		clear_effects()
		lunges.clear()
		flashes.clear()
		strike = 0.0
		squash = 0.0
		hero.position = hero_target
		companion.position = companion_target
		focus = camera_focus(hero_target)
		camera.position = focus + VIEW_OFFSET
		camera.look_at(focus)
	anim_facing["Chocobo"] = sim.facing
	if hero_target.distance_to(prev_hero) > 0.01:
		anim_moving["Chocobo"] = true
	if companion_target.distance_to(prev_mog) > 0.01:
		anim_facing["Mog"] = _face_from(companion_target - prev_mog)
		anim_moving["Mog"] = true
	# Foes.
	var alive: Dictionary = {}
	for e in sim.enemies:
		if int(e.hp) <= 0:
			continue
		alive[int(e.id)] = true
		var slot := _slot_for(e)
		var tgt: Vector3 = world_position(e.pos)
		if tgt.distance_to(slot.target) > 0.01:
			anim_facing[slot.key] = _face_from(tgt - slot.target)
			anim_moving[slot.key] = true
		slot.target = tgt
		if instant:
			slot.node.position = tgt
		slot.node.visible = sim.is_visible(e.pos)
		var tint: Color = BOSS_LOOK.get(str(e.kind), {"tint": Color.WHITE}).tint
		if str(e.state) == "asleep" or int(e.get("sleep", 0)) > 0:
			tint = tint * Color(0.5, 0.5, 0.62)
		elif int(e.slow) > 0:
			tint = tint * Color(0.6, 0.8, 1.3)
		base_tint[slot.key] = tint
	for id in slot_of.keys():
		if not alive.has(id):
			var gone: Dictionary = foe_slots[slot_of[id]]
			slot_of.erase(id)
			gone.id = -1
			if instant or float(gone.dying) <= 0.0:
				gone.dying = 0.0 if instant else 0.35
				gone.node.visible = not instant
	if not instant:
		_play_events(sim)
	var sig := _marker_signature(sim)
	if sig != marker_sig:
		marker_sig = sig
		_rebuild_markers(sim)
	last_hp = sim.hp

func _play_events(sim) -> void:
	for ev in sim.events:
		match str(ev.type):
			"hit":
				var at: Vector3 = world_position(ev.cell)
				_float_text(at + Vector3(0, 1.7, 0), ("%d!" if ev.crit else "%d") % int(ev.amount), Color("fff2a8") if ev.crit else Color("ffe1a1"), 64 if ev.crit else 48)
				burst(at + Vector3(0, 0.9, 0), Color("ffe1a1"), 12 if ev.crit else 7)
				var hit_slot := _slot_by_id(int(ev.id))
				if not hit_slot.is_empty():
					flashes[hit_slot.key] = 0.18
				var who := "Chocobo" if str(ev.source) == "player" else ("Mog" if str(ev.source) == "mog" else "")
				if who != "":
					var from: Vector3 = hero_target if who == "Chocobo" else companion_target
					lunges[who] = {"dir": (at - from).normalized(), "t": 0.0}
					if who == "Chocobo":
						strike = 1.0
			"swing":
				lunges["Chocobo"] = {"dir": Vector3(sim.facing.x, 0, sim.facing.y).normalized(), "t": 0.0}
			"hurt":
				var target_pos: Vector3 = hero.position if str(ev.target) == "player" else companion.position
				_float_text(target_pos + Vector3(0, 1.6, 0), "%d" % int(ev.amount), Color("ff8a70"))
				flashes["Chocobo" if str(ev.target) == "player" else "Mog"] = 0.2
				if str(ev.target) == "player":
					squash = 1.0
					burst(hero.position + Vector3(0, 0.8, 0), Color("f59977"), 6)
			"enemy_attack":
				var atk_slot := _slot_by_id(int(ev.id))
				if not atk_slot.is_empty():
					lunges[atk_slot.key] = {"dir": (hero_target - atk_slot.target).normalized(), "t": 0.0}
			"death":
				burst(world_position(ev.cell) + Vector3(0, 0.7, 0), Color("d8d0ff") if not ev.boss else Color("fff0a0"), 26 if ev.boss else 12)
			"heal":
				_float_text(hero.position + Vector3(0, 1.6, 0), "+%d" % int(ev.amount), Color("8ff0ba"))
				burst(hero.position + Vector3(0, 0.5, 0), Color("8ff0ba"), 14)
			"eat", "pickup", "equip", "forge", "rest":
				burst(hero.position + Vector3(0, 0.4, 0), Color("ffe9a0"), 6)
			"levelup":
				_float_text(hero.position + Vector3(0, 2.1, 0), "LEVEL %d" % int(ev.level), Color("fff27a"), 56)
				burst(hero.position + Vector3(0, 1.0, 0), Color("fff27a"), 22)
			"blast":
				var n := 0
				for c in ev.cells:
					if n < 12:
						burst(world_position(c) + Vector3(0, 0.3, 0), effect_color(str(ev.kind)), 4)
					n += 1
			"book":
				burst(hero.position + Vector3(0, 1.0, 0), effect_color(str(ev.kind)), 28)
			"trap":
				burst(world_position(ev.cell) + Vector3(0, 0.2, 0), effect_color(str(ev.kind)), 10)
			"summon":
				burst(world_position(ev.cell) + Vector3(0, 0.5, 0), Color("c08aff"), 10)
			"mog_down":
				burst(companion.position + Vector3(0, 0.6, 0), Color.WHITE, 12)

# ---------------------------------------------------------------- per-frame
func _animate_key(key: String, delta: float, idle_phase: float) -> void:
	if not artwork.has(key):
		return
	var sprite: MeshInstance3D = artwork[key]
	var offset := Vector3.ZERO
	if lunges.has(key):
		var l: Dictionary = lunges[key]
		l.t = float(l.t) + delta * 5.5
		if float(l.t) >= 1.0:
			lunges.erase(key)
		else:
			offset = (l.dir as Vector3) * sin(float(l.t) * PI) * 0.55
	offset.y += absf(sin(clock * 2.4 + idle_phase)) * 0.02
	if anim_moving.get(key, false):
		offset.y += absf(sin(clock * 12.0)) * 0.08
	sprite.position = offset
	var tint: Color = base_tint.get(key, Color.WHITE)
	if flashes.has(key):
		flashes[key] = float(flashes[key]) - delta
		if float(flashes[key]) <= 0.0:
			flashes.erase(key)
		else:
			tint = Color(2.4, 2.2, 2.0)
	sprite.material_override.set_shader_parameter("albedo_color", tint)
	_apply_dir_frame(key, delta)

func _process(delta: float) -> void:
	if not is_instance_valid(hero):
		return
	if preview_mode:
		delta = 1.0 / 60.0
	clock += delta
	hero.position = hero.position.lerp(hero_target, 1.0 - exp(-delta * 14.0))
	companion.position = companion.position.lerp(companion_target, 1.0 - exp(-delta * 11.0))
	if hero.position.distance_to(hero_target) < 0.04:
		anim_moving["Chocobo"] = false
	if companion.position.distance_to(companion_target) < 0.04:
		anim_moving["Mog"] = false
	strike = maxf(0.0, strike - delta * 4.0)
	squash = maxf(0.0, squash - delta * 5.0)
	_animate_key("Chocobo", delta, 0.0)
	_animate_key("Mog", delta, 1.3)
	artwork.Chocobo.scale = Vector3(1.0 + squash * 0.12, 1.0 - squash * 0.1, 1.0)
	if is_instance_valid(shopkeeper):
		_animate_key("Shopkeeper", delta, 2.1)
	for slot in foe_slots:
		var node: Node3D = slot.node
		if float(slot.dying) > 0.0:
			slot.dying = float(slot.dying) - delta
			var k: float = clampf(float(slot.dying) / 0.35, 0.0, 1.0)
			artwork[slot.key].scale = Vector3(k, k, 1.0)
			if float(slot.dying) <= 0.0:
				node.visible = false
				artwork[slot.key].scale = Vector3.ONE
			continue
		if int(slot.id) < 0 or not node.visible:
			continue
		node.position = node.position.lerp(slot.target, 1.0 - exp(-delta * 12.0))
		if node.position.distance_to(slot.target) < 0.04:
			anim_moving[slot.key] = false
		_animate_key(slot.key, delta, float(slot.id))
	for i in range(bobbers.size()):
		if is_instance_valid(bobbers[i]):
			bobbers[i].position.y = 0.06 + sin(clock * 2.6 + i) * 0.05
	var pulse: float = 0.82 + 0.18 * sin(clock * 9.0)
	for node in pulsers:
		if is_instance_valid(node):
			node.scale = Vector3(pulse, 1.0, pulse)
	var wanted := camera_focus(hero.position)
	focus = focus.lerp(wanted, 1.0 - exp(-delta * 5.0))
	camera.position = focus + VIEW_OFFSET
	_push_lights()
	for i in range(effects.size() - 1, -1, -1):
		var effect: Dictionary = effects[i]
		effect.life -= delta
		if effect.life <= 0:
			effect.node.queue_free()
			effects.remove_at(i)
		else:
			var velocity: Vector3 = effect.velocity
			velocity.y -= delta * 3.2
			effect.velocity = velocity
			effect.node.position += velocity * delta
			if not effect.node is Label3D:
				effect.node.scale = Vector3.ONE * maxf(0.05, effect.life / 0.65)

func enemy_screen_position() -> Vector2:
	return camera.unproject_position(hero.position + Vector3(0, 1.9, 0))


static func effect_color(kind: String) -> Color:
	var palette := {"line": "55d8ff", "rush": "ff974f", "meteor": "ff4c24", "explode": "ff772d", "breath": "95d84a", "club": "ffc254", "knife": "cf85ff", "cinder": "ff8050", "dazzle": "e6efff", "spark": "ffd957", "chill": "75c8ff", "sleep": "bd97ff", "wind": "a0f0d0", "guard": "a5d9ff", "haste": "ffe58a", "regen": "77e6a6", "spike": "e58f85", "hunger": "d9bd65", "alarm": "f05d5d", "warp": "947bff"}
	return Color(str(palette.get(kind, "e5b775")))
