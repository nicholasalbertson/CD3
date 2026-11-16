extends RefCounted
## CD3 game core (V1 rebuild). Pure rules: no nodes, no rendering, no wall-clock time.
## Presentation reads state + `events`; every state change goes through `act()`.
##
## CONFIDENCE: the action-driven ATB scheduler is the only DOCUMENTED rule
## (supplied manual summary, see MECHANICS.md). Every number, formula, table and
## AI behaviour below is an ESTIMATE authored for this rebuild, not a measured
## original-game value. Do not relabel without the L0 measurement lab.

const GameData = preload("res://game_data.gd")
static var DATA: Dictionary = GameData.load_balance()

const SAVE_VERSION := 2
const SAVE_FORMAT := "cd3-save"
const SAVE_PATH := "user://cd3_save.json"
const LEGACY_SAVE_PATH := "user://cd2_v1_save.json"

static var ATB_LIMIT: int = int(DATA.rules.atb_limit)
## ESTIMATE: enemy ATB gained per player action (before enemy speed multiplier).
static var COSTS: Dictionary = DATA.costs
const STEP_DIRS: Array[Vector2i] = [
	Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN,
	Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(1, 1)
]
static var INV_CAP: int = int(DATA.rules.inventory_cap)
static var STORAGE_CAP: int = int(DATA.rules.storage_cap)
static var MAX_ENERGY: int = int(DATA.rules.max_energy)
static var HUNGER_PERIOD: int = int(DATA.rules.hunger_period)
static var REGEN_PERIOD: int = int(DATA.rules.regen_period)
static var SPAWN_PERIOD: int = int(DATA.rules.spawn_period)
static var CRIT_DENOM: int = int(DATA.rules.crit_denom)
static var ENEMY_MISS_DENOM: int = int(DATA.rules.enemy_miss_denom)
const NO_CELL := Vector2i(-1, -1)

## V1 dungeon table. Floor counts ESTIMATE; last floor is the boss arena.
static var DUNGEONS: Array = DATA.dungeons

## ESTIMATE bestiary. speed multiplies ATB gain; art = billboard family.
static var ENEMY_DEFS: Dictionary = DATA.enemies

## ESTIMATE item table. cat: food | book | feather | claw | saddle.
static var ITEM_DEFS: Dictionary = DATA.items
## Shop stock: [item id, dungeons that must be cleared first].
static var SHOP_STOCK: Array = DATA.shop

## Authored hub. # wall, . floor, digits gates, C chest, S stove, B bed, P shop, ~ fountain.
const TOWN_MAP := [
	"#####################",
	"########1#2#3########",
	"#...................#",
	"#..C.............S..#",
	"#...................#",
	"#.........~.........#",
	"#..B.............P..#",
	"#...................#",
	"#...................#",
	"#...................#",
	"#####################",
]
const TOWN_START := Vector2i(10, 8)

# ---------------------------------------------------------------- state
var run_seed: int = 42
var status: String = "town" ## town | playing | defeated | won
var dungeon_id: int = 0 ## 0 = town
var floor_number: int = 0
var max_floors: int = 0
var size: Vector2i = Vector2i(21, 11)
var walls: Dictionary = {}
var objects: Dictionary = {} ## cell -> solid interactable kind
var rooms: Array[Rect2i] = []
var room_index: Dictionary = {} ## cell -> room idx
var seen: Dictionary = {} ## explored cells (minimap / fog)
var ground: Dictionary = {} ## cell -> item dict
var traps: Dictionary = {} ## cell -> {kind, seen}
var stairs: Vector2i = NO_CELL
var house_room: int = -1
var house_triggered: bool = false
var telegraphs: Array = [] ## {owner, cells, timer, dmg, kind}
var enemies: Array = []
var next_enemy_id: int = 1

var player: Vector2i = TOWN_START
var facing: Vector2i = Vector2i.UP
var hp: int = 24
var max_hp: int = 24
var level: int = 1
var xp: int = 0
var energy: int = MAX_ENERGY
var money: int = 60
var poison: int = 0
var claw: Dictionary = {}
var saddle: Dictionary = {}
var inventory: Array = []
var storage: Array = []
var identified: Dictionary = {}
var boss_cleared: Dictionary = {} ## int dungeon id -> true

var partner_id: String = "mog"
var partner_command: String = "assist"
var training: Dictionary = {"vitality": 0, "mog": 0}
var effects_status: Dictionary = {"guard": 0, "haste": 0, "regen": 0, "burn": 0, "blind": 0}
var talked: Dictionary = {}
var tutorial: Dictionary = {"move": false, "attack": false, "item": false, "dismissed": false}
var follower: Vector2i = TOWN_START + Vector2i.LEFT
var mog_hp: int = 20
var mog_max_hp: int = 20

var turns: int = 0 ## actions on this floor
var total_turns: int = 0
var enemy_actions: int = 0
var kills: int = 0
var deaths: int = 0
var message: String = ""
var history: Array[String] = []
var interaction: String = "" ## set when the player bumps an interactable
var events: Array = [] ## presentation events produced by the last act()
var autosave: bool = false
var save_path: String = SAVE_PATH
var last_save_error: String = ""

var rng := RandomNumberGenerator.new() ## layout
var crng := RandomNumberGenerator.new() ## combat / runtime rolls
var _flow: Dictionary = {}
var _flow_valid: bool = false

# ---------------------------------------------------------------- lifecycle
func start(seed_value: int = 42, _begin_in_town: bool = true) -> void:
	training = {"vitality": 0, "mog": 0}
	effects_status = {"guard": 0, "haste": 0, "regen": 0, "burn": 0, "blind": 0}
	partner_command = "assist"
	talked = {}
	tutorial = {"move": false, "attack": false, "item": false, "dismissed": false}
	run_seed = seed_value
	crng.seed = hash([seed_value, "combat"])
	level = 1
	xp = 0
	max_hp = _max_hp_for(1)
	hp = max_hp
	energy = MAX_ENERGY
	money = 60
	poison = 0
	claw = make_item("claw_wood")
	saddle = make_item("saddle_leather")
	inventory = [make_item("dew"), make_item("dew"), make_item("nut"), make_item("feather_escape")]
	storage = []
	identified = {}
	boss_cleared = {}
	total_turns = 0
	kills = 0
	deaths = 0
	history.clear()
	_refresh_mog(true)
	go_town()
	note("Pip's Rest. Walk into things to use them; the three gates lead below.")

func _max_hp_for(lv: int) -> int:
	return int(DATA.progression.base_hp) + int(DATA.progression.hp_per_level) * (lv - 1) + int(training.vitality) * int(DATA.training.vitality.bonus) ## ESTIMATE

func xp_to_next(lv: int) -> int:
	return int(DATA.progression.xp_linear) * lv + int(DATA.progression.xp_quadratic) * lv * lv ## ESTIMATE

func _refresh_mog(full: bool) -> void:
	mog_max_hp = 16 + 4 * level ## ESTIMATE
	if full:
		mog_hp = mog_max_hp
	mog_hp = mini(mog_hp, mog_max_hp)

func dungeon_meta(id: int = -1) -> Dictionary:
	var want: int = dungeon_id if id < 0 else id
	for d in DUNGEONS:
		if int(d.id) == want:
			return d
	return {}

func theme_id() -> String:
	if dungeon_id <= 0:
		return "town"
	return str(dungeon_meta().theme)

func is_boss_floor() -> bool:
	return dungeon_id > 0 and floor_number >= max_floors

func gate_unlocked(id: int) -> bool:
	return id == 1 or boss_cleared.has(id - 1)

func cleared_count() -> int:
	return boss_cleared.size()

func _reset_floor_state() -> void:
	walls.clear()
	objects.clear()
	rooms.clear()
	room_index.clear()
	seen.clear()
	ground.clear()
	traps.clear()
	telegraphs.clear()
	enemies.clear()
	stairs = NO_CELL
	house_room = -1
	house_triggered = false
	turns = 0
	_flow_valid = false

func go_town() -> void:
	_reset_floor_state()
	status = "town"
	dungeon_id = 0
	floor_number = 0
	max_floors = 0
	poison = 0
	size = Vector2i(TOWN_MAP[0].length(), TOWN_MAP.size())
	for y in range(size.y):
		var row: String = TOWN_MAP[y]
		for x in range(size.x):
			var c := Vector2i(x, y)
			match row[x]:
				"#": walls[c] = true
				"1": objects[c] = "gate_1"
				"2": objects[c] = "gate_2"
				"3": objects[c] = "gate_3"
				"C": objects[c] = "chest"
				"S": objects[c] = "stove"
				"B": objects[c] = "bed"
				"P": objects[c] = "shop"
				"~": objects[c] = "fountain"
			seen[c] = true
	for id in DATA.npcs:
		var cell: Array = DATA.npcs[id].cell
		objects[Vector2i(int(cell[0]), int(cell[1]))] = "npc_" + str(id)
	for key in effects_status:
		effects_status[key] = 0
	rooms.append(Rect2i(1, 2, size.x - 2, size.y - 3))
	player = TOWN_START
	follower = TOWN_START + Vector2i.LEFT
	facing = Vector2i.UP
	if mog_hp <= 0:
		mog_hp = maxi(1, mog_max_hp / 2)
	_emit({"type": "floor"})
	if autosave:
		save_game()

func enter_dungeon(id: int) -> bool:
	var meta := dungeon_meta(id)
	if meta.is_empty():
		note("No such dungeon.")
		return false
	if not gate_unlocked(id):
		note("The gate is sealed. Clear %s first." % dungeon_meta(id - 1).name)
		return false
	dungeon_id = id
	max_floors = int(meta.floors)
	floor_number = 1
	status = "playing"
	generate_floor()
	note("%s — floor 1 of %d." % [meta.name, max_floors])
	if autosave:
		save_game()
	return true

# ---------------------------------------------------------------- generation
func floor_seed() -> int:
	return hash([run_seed, dungeon_id, floor_number, deaths])

func generate_floor() -> void:
	_reset_floor_state()
	var meta := dungeon_meta()
	rng.seed = floor_seed()
	if is_boss_floor():
		_generate_arena(meta)
	else:
		_generate_rooms(meta)
	if mog_hp <= 0:
		mog_hp = maxi(1, mog_max_hp / 2) ## ESTIMATE: Mog recovers between floors
	_place_follower()
	_reveal_around_player()
	_emit({"type": "floor"})

func _fill_walls() -> void:
	for y in range(size.y):
		for x in range(size.x):
			walls[Vector2i(x, y)] = true

func _carve(c: Vector2i) -> void:
	if c.x > 0 and c.y > 0 and c.x < size.x - 1 and c.y < size.y - 1:
		walls.erase(c)

func _add_room(r: Rect2i) -> void:
	var idx := rooms.size()
	r = r.intersection(Rect2i(1, 1, size.x - 2, size.y - 2))
	rooms.append(r)
	for y in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			var c := Vector2i(x, y)
			walls.erase(c)
			room_index[c] = idx

func _generate_rooms(meta: Dictionary) -> void:
	size = meta.size
	_fill_walls()
	# ESTIMATE: sector-grid layout (rooms in a 3x3 grid joined by corridors).
	var cols := 3
	var rows := 3
	var sw: int = (size.x - 2) / cols
	var sh: int = (size.y - 2) / rows
	var nodes: Array[Vector2i] = []
	for sy in range(rows):
		for sx in range(cols):
			var ox: int = 1 + sx * sw
			var oy: int = 1 + sy * sh
			var is_room: bool = rng.randf() < 0.82
			if is_room:
				var rw: int = rng.randi_range(4, sw - 2)
				var rh: int = rng.randi_range(3, sh - 2)
				var rx: int = ox + rng.randi_range(1, sw - rw - 1)
				var ry: int = oy + rng.randi_range(1, sh - rh - 1)
				_add_room(Rect2i(rx, ry, rw, rh))
				nodes.append(Vector2i(rx + rng.randi_range(1, rw - 2), ry + rng.randi_range(1, rh - 2)))
			else:
				var jc := Vector2i(ox + sw / 2, oy + sh / 2)
				_carve(jc)
				nodes.append(jc)
	if rooms.size() < 4:
		# Deterministic fallback so every floor has enough rooms for spawns.
		for i in range(nodes.size()):
			if rooms.size() >= 4:
				break
			if not room_index.has(nodes[i]):
				_add_room(Rect2i(nodes[i].x - 2, nodes[i].y - 1, 4, 3))
	# Spanning tree over the sector grid, then a few loops.
	var linked: Dictionary = {0: true}
	var frontier: Array[int] = [0]
	var edges: Array = []
	while linked.size() < nodes.size():
		var from: int = frontier[rng.randi_range(0, frontier.size() - 1)]
		var options: Array[int] = []
		for nb in _sector_neighbors(from, cols, rows):
			if not linked.has(nb):
				options.append(nb)
		if options.is_empty():
			frontier.erase(from)
			continue
		var to: int = options[rng.randi_range(0, options.size() - 1)]
		linked[to] = true
		frontier.append(to)
		edges.append([from, to])
	for i in range(rng.randi_range(1, 3)):
		var a: int = rng.randi_range(0, nodes.size() - 1)
		var nbs := _sector_neighbors(a, cols, rows)
		edges.append([a, nbs[rng.randi_range(0, nbs.size() - 1)]])
	for e in edges:
		_carve_corridor(nodes[e[0]], nodes[e[1]])
	# Placement.
	var start_room: int = rng.randi_range(0, rooms.size() - 1)
	player = _random_cell_in(start_room)
	facing = Vector2i.DOWN
	_flow_valid = false
	var field := _flow_from(player)
	var far_room := start_room
	var far_d := -1
	for i in range(rooms.size()):
		var c := rooms[i].get_center()
		var d: int = int(field.get(c, 0))
		if i != start_room and d > far_d:
			far_d = d
			far_room = i
	stairs = _free_cell_in(far_room)
	if stairs == NO_CELL:
		stairs = rooms[far_room].get_center()
	var tier: int = int(meta.tier)
	# Monster house (ESTIMATE odds), never the start or stairs room.
	if floor_number >= 2 and rooms.size() >= 5 and rng.randf() < 0.4:
		var cands: Array[int] = []
		for i in range(rooms.size()):
			if i != start_room and i != far_room and rooms[i].get_area() >= 12:
				cands.append(i)
		if not cands.is_empty():
			house_room = cands[rng.randi_range(0, cands.size() - 1)]
	# Stove (ESTIMATE odds): solid, placed against a room corner.
	if rng.randf() < 0.45:
		var sr: int = rng.randi_range(0, rooms.size() - 1)
		var sc: Vector2i = rooms[sr].position
		if sr != house_room and sc != player and sc != stairs and _is_room_interior_safe(sc):
			objects[sc] = "stove"
	# Items.
	var item_count: int = 4 + rng.randi_range(0, 2) + tier
	for i in range(item_count):
		var ic := _free_cell_in(rng.randi_range(0, rooms.size() - 1))
		if ic != NO_CELL:
			ground[ic] = _roll_item(tier)
	# Traps (hidden).
	for i in range(2 + tier + rng.randi_range(0, 2)):
		var tc := _free_cell_in(rng.randi_range(0, rooms.size() - 1))
		if tc != NO_CELL and tc != player and not ground.has(tc):
			var kinds := ["spike", "hunger", "alarm", "sleep", "warp"]
			traps[tc] = {"kind": kinds[rng.randi_range(0, kinds.size() - 1)], "seen": false}
	# Enemies.
	var pool: Array = meta.pool
	var count: int = 4 + floor_number + tier
	for i in range(count):
		var er: int = rng.randi_range(0, rooms.size() - 1)
		if er == start_room or er == house_room:
			continue
		var ec := _free_cell_in(er)
		if ec != NO_CELL:
			_spawn(str(pool[rng.randi_range(0, pool.size() - 1)]), ec, rng.randf() < 0.5)
	if house_room >= 0:
		for i in range(5 + tier):
			var hc := _free_cell_in(house_room)
			if hc != NO_CELL:
				_spawn(str(pool[rng.randi_range(0, pool.size() - 1)]), hc, true)
		for i in range(3):
			var hi := _free_cell_in(house_room)
			if hi != NO_CELL:
				ground[hi] = _roll_item(tier)

func _generate_arena(meta: Dictionary) -> void:
	size = Vector2i(19, 15)
	_fill_walls()
	_add_room(Rect2i(3, 2, 13, 11))
	# Symmetric pillars give cover against line attacks.
	for p in [Vector2i(6, 5), Vector2i(12, 5), Vector2i(6, 9), Vector2i(12, 9)]:
		walls[p] = true
		room_index.erase(p)
	player = Vector2i(9, 11)
	facing = Vector2i.UP
	var boss := _spawn(str(meta.boss), Vector2i(9, 3), false)
	boss["boss"] = true
	note("%s bars the way!" % boss.name)

func _sector_neighbors(i: int, cols: int, rows: int) -> Array[int]:
	var out: Array[int] = []
	var x: int = i % cols
	var y: int = i / cols
	if x > 0: out.append(i - 1)
	if x < cols - 1: out.append(i + 1)
	if y > 0: out.append(i - cols)
	if y < rows - 1: out.append(i + cols)
	return out

func _carve_corridor(a: Vector2i, b: Vector2i) -> void:
	var p := a
	var horizontal_first: bool = rng.randf() < 0.5
	_carve(p)
	while p != b:
		if (horizontal_first and p.x != b.x) or p.y == b.y:
			p.x += signi(b.x - p.x)
		else:
			p.y += signi(b.y - p.y)
		_carve(p)

func _random_cell_in(room: int) -> Vector2i:
	var r: Rect2i = rooms[room]
	return Vector2i(rng.randi_range(r.position.x, r.end.x - 1), rng.randi_range(r.position.y, r.end.y - 1))

func _is_room_interior_safe(c: Vector2i) -> bool:
	# A solid object must not sit in a doorway: require walls on two sides.
	var n := 0
	for d in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		if walls.has(c + d):
			n += 1
	return n == 2

func _free_cell_in(room: int) -> Vector2i:
	for attempt in range(24):
		var c := _random_cell_in(room)
		if is_blocked(c) or c == player or c == stairs or ground.has(c) or traps.has(c) or enemy_at(c) >= 0:
			continue
		return c
	return NO_CELL

func _roll_item(tier: int) -> Dictionary:
	var roll: float = rng.randf()
	if roll < float(DATA.loot.consumable_chance):
		var pool: Array = DATA.loot.consumables[clampi(tier, 0, DATA.loot.consumables.size() - 1)]
		return make_item(str(pool[rng.randi_range(0, pool.size() - 1)]))
	if roll < float(DATA.loot.consumable_chance) + float(DATA.loot.gil_chance):
		return {"id": "gil", "amount": 15 + rng.randi_range(0, 20) * (tier + 1)}
	var claws := ["claw_wood", "claw_iron", "claw_mythril", "claw_ember"]
	var saddles := ["saddle_leather", "saddle_iron", "saddle_mythril"]
	var grade: int = clampi(tier + (1 if rng.randf() < 0.3 else 0), 0, 3)
	var it: Dictionary
	if rng.randf() < 0.55:
		it = make_item(claws[grade])
	else:
		it = make_item(saddles[mini(grade, 2)])
	it["plus"] = 1 if rng.randf() < 0.25 else 0
	it["known"] = false
	return it

func make_item(id: String) -> Dictionary:
	var def: Dictionary = ITEM_DEFS[id]
	var it := {"id": id}
	if def.cat == "claw" or def.cat == "saddle":
		it["plus"] = 0
		it["dur"] = int(def.dur)
		it["known"] = true
	return it

func _spawn(kind: String, cell: Vector2i, asleep: bool) -> Dictionary:
	var def: Dictionary = ENEMY_DEFS[kind]
	var tier: int = int(dungeon_meta().get("tier", 0))
	var boss: bool = def.get("boss", false)
	var scale: float = 1.0 if boss else 1.0 + 0.35 * tier ## ESTIMATE tier scaling
	var e := {
		"id": next_enemy_id, "kind": kind, "name": def.name, "art": def.art,
		"pos": cell, "hp": int(round(def.hp * scale)), "max_hp": int(round(def.hp * scale)),
		"atk": int(round(def.atk * scale)), "def": int(def["def"]) + (0 if boss else tier / 2),
		"speed": float(def.speed), "atb": 0.0, "xp": int(round(def.xp * scale)), "gil": int(round(def.gil * scale)),
		"state": "asleep" if asleep else "wander", "slow": 0, "cooldown": 0, "phase": 0,
		"boss": boss, "goal": NO_CELL, "facing": Vector2i.DOWN,
	}
	next_enemy_id += 1
	enemies.append(e)
	return e

# ---------------------------------------------------------------- queries
func in_bounds(c: Vector2i) -> bool:
	return c.x >= 0 and c.y >= 0 and c.x < size.x and c.y < size.y

func is_wall(c: Vector2i) -> bool:
	return not in_bounds(c) or walls.has(c)

func is_blocked(c: Vector2i) -> bool:
	return is_wall(c) or objects.has(c)

func chebyshev(a: Vector2i, b: Vector2i) -> int:
	return maxi(absi(a.x - b.x), absi(a.y - b.y))

func is_step(d: Vector2i) -> bool:
	return maxi(absi(d.x), absi(d.y)) == 1

## ESTIMATE: diagonal steps and strikes may not cut a wall corner.
func can_step(from: Vector2i, d: Vector2i) -> bool:
	if not is_step(d) or is_blocked(from + d):
		return false
	if d.x != 0 and d.y != 0:
		return not is_wall(from + Vector2i(d.x, 0)) and not is_wall(from + Vector2i(0, d.y))
	return true

func can_reach(from: Vector2i, to: Vector2i) -> bool:
	var d := to - from
	if not is_step(d):
		return false
	if d.x != 0 and d.y != 0:
		return not is_wall(from + Vector2i(d.x, 0)) and not is_wall(from + Vector2i(0, d.y))
	return true

func enemy_at(c: Vector2i) -> int:
	for i in range(enemies.size()):
		if int(enemies[i].hp) > 0 and enemies[i].pos == c:
			return i
	return -1

func alive_enemy_count() -> int:
	var n := 0
	for e in enemies:
		if int(e.hp) > 0:
			n += 1
	return n

func boss_alive() -> bool:
	for e in enemies:
		if e.boss and int(e.hp) > 0:
			return true
	return false

func mog_active() -> bool:
	return mog_hp > 0

func room_of(c: Vector2i) -> int:
	return int(room_index.get(c, -1))

func is_visible(c: Vector2i) -> bool:
	if status == "town":
		return true
	var pr := room_of(player)
	if pr >= 0 and rooms[pr].grow(1).has_point(c):
		return true
	return chebyshev(c, player) <= 2

func attack_power() -> int:
	var p: int = 3 + level
	if not claw.is_empty() and int(claw.dur) > 0:
		p += int(ITEM_DEFS[claw.id].power) + int(claw.plus)
	return p

func defense_power() -> int:
	if not saddle.is_empty() and int(saddle.dur) > 0:
		return int(ITEM_DEFS[saddle.id].power) + int(saddle.plus)
	return 0

func mog_attack() -> int:
	return 2 + level + int(training.mog) * int(DATA.training.mog.bonus) ## ESTIMATE

func item_name(it: Dictionary) -> String:
	if it.is_empty():
		return "—"
	if it.id == "gil":
		return "%d gil" % int(it.amount)
	var def: Dictionary = ITEM_DEFS[it.id]
	if def.cat == "book" and not identified.has(it.id):
		return "??? Book"
	if def.cat == "claw" or def.cat == "saddle":
		if not it.get("known", true):
			return "%s ?" % def.name
		var plus: int = int(it.plus)
		return "%s%s (%d/%d)" % [def.name, (" +%d" % plus) if plus > 0 else "", int(it.dur), int(def.dur)]
	return str(def.name)

func item_desc(it: Dictionary) -> String:
	if it.is_empty() or it.id == "gil":
		return ""
	var def: Dictionary = ITEM_DEFS[it.id]
	if def.cat == "book" and not identified.has(it.id):
		return "Unidentified. Read it or show it to a stove."
	if def.cat == "claw":
		return "Attack +%d. Wears down with each strike." % (int(def.power) + (int(it.plus) if it.get("known", true) else 0))
	if def.cat == "saddle":
		return "Defense +%d. Wears down with each hit taken." % (int(def.power) + (int(it.plus) if it.get("known", true) else 0))
	return str(def.desc)

func item_cat(it: Dictionary) -> String:
	if it.is_empty() or it.id == "gil":
		return ""
	return str(ITEM_DEFS[it.id].cat)

func sell_price(it: Dictionary) -> int:
	if it.is_empty() or it.id == "gil":
		return 0
	var base: int = int(ITEM_DEFS[it.id].price) / 2
	if it.has("plus"):
		base += 25 * int(it.plus)
	return base

func shop_stock() -> Array:
	var out: Array = []
	for row in SHOP_STOCK:
		if cleared_count() >= int(row[1]):
			out.append(str(row[0]))
	return out

func repair_cost(slot: String) -> int:
	var it: Dictionary = claw if slot == "claw" else saddle
	if it.is_empty():
		return 0
	return maxi(0, int(ITEM_DEFS[it.id].dur) - int(it.dur)) * 2 ## ESTIMATE

func adjacent_object(kind: String) -> bool:
	for d in STEP_DIRS:
		if str(objects.get(player + d, "")) == kind:
			return true
	return false

func note(text: String) -> void:
	message = text
	history.push_front(text)
	if history.size() > 6:
		history.pop_back()

func _emit(ev: Dictionary) -> void:
	events.append(ev)

# ---------------------------------------------------------------- pathing
func _flow_from(origin: Vector2i) -> Dictionary:
	var dist: Dictionary = {origin: 0}
	var queue: Array[Vector2i] = [origin]
	var i := 0
	while i < queue.size():
		var cur: Vector2i = queue[i]
		i += 1
		var nd: int = int(dist[cur]) + 1
		for d in STEP_DIRS:
			var nx: Vector2i = cur + d
			if dist.has(nx) or not can_step(cur, d):
				continue
			dist[nx] = nd
			queue.append(nx)
	return dist

func flow() -> Dictionary:
	if not _flow_valid:
		_flow = _flow_from(player)
		_flow_valid = true
	return _flow

func _occupied(c: Vector2i, ignore_id: int = -1) -> bool:
	if c == player or (mog_active() and c == follower):
		return true
	for e in enemies:
		if int(e.hp) > 0 and e.pos == c and int(e.id) != ignore_id:
			return true
	return false

func _step_by_field(from: Vector2i, field: Dictionary, ignore_id: int) -> Vector2i:
	var best := from
	var best_d: int = int(field.get(from, 1 << 20))
	for d in STEP_DIRS:
		var nx: Vector2i = from + d
		if not can_step(from, d) or _occupied(nx, ignore_id):
			continue
		var nd: int = int(field.get(nx, 1 << 20))
		if nd < best_d:
			best_d = nd
			best = nx
	return best

func _line_cells(from: Vector2i, dir: Vector2i, reach: int) -> Array:
	var out: Array = []
	var c := from
	for i in range(reach):
		if not can_step(c, dir):
			break
		c += dir
		out.append(c)
	return out

func _aligned_dir(from: Vector2i, to: Vector2i) -> Vector2i:
	var d := to - from
	if d == Vector2i.ZERO:
		return Vector2i.ZERO
	if d.x == 0 or d.y == 0 or absi(d.x) == absi(d.y):
		return Vector2i(signi(d.x), signi(d.y))
	return Vector2i.ZERO

# ---------------------------------------------------------------- the action entry point
func act(action: String, arg: Variant = null) -> bool:
	events.clear()
	interaction = ""
	if status == "defeated" or status == "won":
		if action == "continue":
			return _continue_after_result()
		return false
	if action == "save":
		return save_game()
	if action == "load":
		return load_game()
	var cost: int = -1
	match action:
		"face":
			if arg is Vector2i and is_step(arg):
				facing = arg
			return false
		"move":
			if not (arg is Vector2i):
				return false
			cost = _do_move(arg)
		"attack":
			cost = _do_attack()
		"wait":
			cost = _do_wait()
		"stairs":
			return _do_stairs()
		"use":
			cost = _do_use(int(arg))
		"equip":
			cost = _do_equip(int(arg))
		"drop":
			cost = _do_drop(int(arg))
		"forge":
			cost = _do_forge(arg)
		"identify":
			return _do_identify(int(arg))
		"store":
			return _do_store(int(arg))
		"take":
			return _do_take(int(arg))
		"train":
			return _do_train(str(arg))
		"temper":
			return _do_temper(str(arg))
		"talk":
			return _do_talk(str(arg))
		"command":
			if str(arg) not in ["assist", "guard", "hold"]:
				return false
			partner_command = str(arg)
			note("Mog: " + partner_command + ".")
			return true
		"buy":
			return _do_buy(str(arg))
		"sell":
			return _do_sell(int(arg))
		"repair":
			return _do_repair(str(arg))
		"rest":
			return _do_rest()
		"enter":
			if status != "town" or not adjacent_object("gate_%d" % int(arg)):
				note("Stand at the gate first.")
				return false
			return enter_dungeon(int(arg))
		_:
			return false
	if cost < 0:
		return false
	if action == "move" and status == "playing": tutorial["move"] = true
	if action == "use" and status == "playing": tutorial["item"] = true
	if status == "town":
		# Town is safe: no hunger, no ATB. Mog still tags along.
		_mog_follow()
		return true
	if status != "playing":
		return true ## e.g. escape feather already moved us to town
	_end_turn(cost)
	return true

func _end_turn(cost: int) -> void:
	if int(effects_status.haste) > 0:
		cost = maxi(1, int(round(cost * 0.65)))
	turns += 1
	total_turns += 1
	_flow_valid = false
	effects_status.blind = maxi(0, int(effects_status.blind) - 1)
	_mog_turn()
	_tick_survival()
	if hp > 0:
		advance_enemies(float(cost))
	if hp > 0 and turns % SPAWN_PERIOD == 0 and not is_boss_floor():
		_spawn_reinforcement()
	_reveal_around_player()
	for key in ["guard", "haste"]:
		effects_status[key] = maxi(0, int(effects_status[key]) - 1)
	if hp <= 0:
		_on_defeat()

func _tick_survival() -> void:
	if int(effects_status.burn) > 0:
		effects_status.burn = int(effects_status.burn) - 1
		_hurt_player(2, "burn")
	if int(effects_status.regen) > 0:
		effects_status.regen = int(effects_status.regen) - 1
		if hp > 0: hp = mini(max_hp, hp + 2)
	if total_turns % HUNGER_PERIOD == 0:
		energy = maxi(0, energy - 1)
	if energy <= 0:
		_hurt_player(1, "hunger")
		if total_turns % 5 == 0:
			note("You are starving!")
	elif hp > 0 and hp < max_hp and total_turns % REGEN_PERIOD == 0:
		hp += 1
	if poison > 0:
		poison -= 1
		_hurt_player(1, "poison")

func _hurt_player(amount: int, source: String) -> void:
	if amount <= 0:
		return
	if source == "enemy" and int(effects_status.guard) > 0:
		amount = maxi(1, amount - 3)
	hp = maxi(0, hp - amount)
	_emit({"type": "hurt", "target": "player", "amount": amount, "source": source})

# ---------------------------------------------------------------- player actions
func _do_move(dir: Vector2i) -> int:
	if not is_step(dir):
		return -1
	facing = dir
	var target := player + dir
	var bump := enemy_at(target)
	if bump >= 0 and can_reach(player, target):
		return _do_attack()
	if objects.has(target) and not is_wall(target):
		interaction = str(objects[target])
		_describe_interaction(interaction)
		return -1
	if not can_step(player, dir):
		note("Blocked.")
		return -1
	if mog_active() and target == follower:
		follower = player ## swap places; Mog never blocks a corridor
	player = target
	_emit({"type": "step"})
	_on_enter_cell()
	return int(COSTS.move)

func _describe_interaction(kind: String) -> void:
	match kind:
		"chest": note("Storage chest.")
		"stove": note("Stove: forge two claws or two saddles, or identify.")
		"bed": note("A soft nest. Rest to recover and save.")
		"shop": note("Pip's shop.")
		"fountain": note("The fountain murmurs.")
		"gate_1", "gate_2", "gate_3":
			var id := int(kind.substr(5))
			var meta := dungeon_meta(id)
			if gate_unlocked(id):
				note("%s — %d floors.%s" % [meta.name, int(meta.floors), " (cleared)" if boss_cleared.has(id) else ""])
			else:
				note("Sealed. Clear %s first." % dungeon_meta(id - 1).name)

func _on_enter_cell() -> void:
	if status != "playing":
		return
	if ground.has(player):
		var it: Dictionary = ground[player]
		if it.id == "gil":
			money += int(it.amount)
			ground.erase(player)
			note("Picked up %d gil." % int(it.amount))
			_emit({"type": "pickup"})
		elif inventory.size() < INV_CAP:
			inventory.append(it)
			ground.erase(player)
			note("Picked up %s." % item_name(it))
			_emit({"type": "pickup"})
		else:
			note("Bag full — %s stays on the floor." % item_name(it))
	if traps.has(player):
		_spring_trap(player)
	if status == "playing" and player == stairs:
		note("Stairs. Descend when ready.")
	var r := room_of(player)
	if r >= 0:
		if r == house_room and not house_triggered:
			house_triggered = true
			note("It's a monster house!")
			_emit({"type": "house"})
		for e in enemies:
			if int(e.hp) > 0 and str(e.state) == "asleep" and room_of(e.pos) == r:
				if r == house_room or crng.randf() < 0.7: ## ESTIMATE wake odds
					e.state = "chase"

func _spring_trap(cell: Vector2i) -> void:
	var kind := str(traps[cell].kind)
	traps.erase(cell)
	_emit({"type": "trap", "kind": kind, "cell": cell})
	match kind:
		"spike":
			var dmg: int = 3 + int(dungeon_meta().tier) * 2
			_hurt_player(dmg, "trap")
			note("Spike trap! %d damage." % dmg)
		"hunger":
			energy = maxi(0, energy - 15)
			note("A hunger trap saps your energy.")
		"alarm":
			for e in enemies:
				if int(e.hp) > 0:
					e.state = "chase"
					e.atb = maxf(float(e.atb), float(ATB_LIMIT) * 0.5)
			note("Alarm trap! Everything on the floor is awake.")
		"sleep":
			note("Sleep trap! You doze off…")
			for i in range(3):
				if hp > 0:
					advance_enemies(float(COSTS.wait))
		"warp":
			var dest := _runtime_free_cell(-1)
			if dest != NO_CELL:
				player = dest
				_place_follower()
				_flow_valid = false
			note("Warp trap! You are flung across the floor.")

func _nearest_adjacent_enemy() -> int:
	var front := enemy_at(player + facing)
	if front >= 0 and can_reach(player, player + facing):
		return front
	for d in STEP_DIRS:
		var i := enemy_at(player + d)
		if i >= 0 and can_reach(player, player + d):
			facing = d
			return i
	return -1

func _do_attack() -> int:
	if status != "playing":
		return -1
	var hit := _nearest_adjacent_enemy()
	if hit < 0:
		note("You strike at empty air.")
		_emit({"type": "swing"})
		return int(COSTS.attack)
	var e: Dictionary = enemies[hit]
	tutorial["attack"] = true
	if int(effects_status.blind) > 0 and crng.randi_range(0, 2) == 0:
		note("Blindness: your strike misses.")
		_emit({"type": "swing"})
		return int(COSTS.attack)
	var crit: bool = crng.randi_range(1, CRIT_DENOM) == 1
	var dmg: int = maxi(1, attack_power() - int(e["def"]) + crng.randi_range(-1, 1))
	if crit:
		dmg = int(ceil(dmg * 1.5))
	if not claw.is_empty() and int(claw.dur) > 0:
		claw.dur = int(claw.dur) - 1
		if int(claw.dur) == 0:
			note("Your %s breaks!" % ITEM_DEFS[claw.id].name)
			_emit({"type": "break", "slot": "claw"})
	_damage_enemy(e, dmg, crit, "player")
	return int(COSTS.attack)

func _damage_enemy(e: Dictionary, dmg: int, crit: bool, source: String) -> void:
	e["sleep"] = 0
	e.hp = maxi(0, int(e.hp) - dmg)
	if str(e.state) == "asleep" or str(e.state) == "wander":
		e.state = "chase"
	_emit({"type": "hit", "id": int(e.id), "cell": e.pos, "amount": dmg, "crit": crit, "source": source})
	if int(e.hp) > 0:
		if source == "player":
			note("%s%d damage to %s." % ["Critical! " if crit else "", dmg, e.name])
		return
	_on_enemy_death(e)

func _on_enemy_death(e: Dictionary) -> void:
	e.atb = 0.0
	e.state = "dead"
	kills += 1
	for i in range(telegraphs.size() - 1, -1, -1):
		if int(telegraphs[i].owner) == int(e.id):
			telegraphs.remove_at(i)
	money += int(e.gil)
	_emit({"type": "death", "id": int(e.id), "cell": e.pos, "boss": e.boss})
	note("%s is defeated." % e.name)
	_gain_xp(int(e.xp))
	if e.boss:
		for other in enemies:
			if int(other.hp) > 0:
				other.hp = 0
				other.state = "dead"
				_emit({"type": "death", "id": int(other.id), "cell": other.pos, "boss": false})
		telegraphs.clear()
		stairs = Vector2i(9, 2)
		var reward := make_item(["claw_iron", "claw_mythril", "claw_ember"][dungeon_id - 1])
		reward["plus"] = 1
		ground[Vector2i(9, 4)] = reward
		note("%s falls! The way out opens." % e.name)
	elif not e.boss and crng.randf() < float(DATA.loot.enemy_drop_chance) and not ground.has(e.pos) and e.pos != stairs: ## ESTIMATE drop rate
		var drops: Array = DATA.loot.enemy_consumables
		ground[e.pos] = make_item(str(drops[crng.randi_range(0, drops.size() - 1)]))

func _gain_xp(amount: int) -> void:
	xp += amount
	while xp >= xp_to_next(level):
		xp -= xp_to_next(level)
		level += 1
		var old := max_hp
		max_hp = _max_hp_for(level)
		hp = mini(max_hp, hp + (max_hp - old) + 4)
		_refresh_mog(false)
		mog_hp = mini(mog_max_hp, mog_hp + 4)
		note("Level up! Now level %d." % level)
		_emit({"type": "levelup", "level": level})

func _do_wait() -> int:
	if status != "playing":
		return -1
	var found := 0
	for d in STEP_DIRS:
		var c: Vector2i = player + d
		if traps.has(c) and not traps[c].seen:
			traps[c].seen = true
			found += 1
	note("You search… a hidden trap!" if found > 0 else "You wait.")
	return int(COSTS.wait)

func _do_stairs() -> bool:
	if status != "playing":
		return false
	if player != stairs:
		note("There are no stairs here.")
		return false
	if is_boss_floor():
		if boss_alive():
			note("The way is sealed while the guardian lives.")
			return false
		var meta := dungeon_meta()
		var first: bool = not boss_cleared.has(dungeon_id)
		boss_cleared[dungeon_id] = true
		var reward: int = int(meta.reward) if first else int(meta.reward) / 4
		money += reward
		var cleared_name: String = str(meta.name)
		go_town()
		if first and cleared_count() >= DUNGEONS.size():
			status = "won"
			note("All three guardians have fallen. Pip's Rest is safe.")
			_emit({"type": "victory"})
		else:
			note("%s cleared! +%d gil." % [cleared_name, reward])
		if autosave:
			save_game()
		return true
	floor_number += 1
	generate_floor()
	note("Floor %d of %d." % [floor_number, max_floors])
	_emit({"type": "stairs"})
	if autosave:
		save_game()
	return true

func _valid_index(arr: Array, i: int) -> bool:
	return i >= 0 and i < arr.size()

func _do_use(i: int) -> int:
	if not _valid_index(inventory, i):
		return -1
	var it: Dictionary = inventory[i]
	var cat := item_cat(it)
	if cat == "claw" or cat == "saddle":
		return _do_equip(i)
	if status == "town" and str(it.id) not in ["dew", "nut", "high_dew", "remedy"]:
		note("No need for that in town.")
		return -1
	match str(it.id):
		"high_dew":
			if hp >= max_hp: return -1
			var heal := maxi(1, int(max_hp * float(ITEM_DEFS.high_dew.heal_fraction)))
			hp = mini(max_hp, hp + heal)
			_emit({"type": "heal", "amount": heal})
			note("High Dew restores %d HP." % heal)
		"remedy":
			if poison <= 0 and int(effects_status.burn) <= 0 and int(effects_status.blind) <= 0: return -1
			poison = 0
			effects_status.burn = 0
			effects_status.blind = 0
			_emit({"type": "heal", "amount": 0})
			note("Remedy clears your ailments.")
		"ward_tonic", "swift_tonic", "regen_draught":
			var effect: String = {"ward_tonic": "guard", "swift_tonic": "haste", "regen_draught": "regen"}[str(it.id)]
			effects_status[effect] = int(ITEM_DEFS[it.id].duration)
			note(str(ITEM_DEFS[it.id].name) + " takes effect.")
			_emit({"type": "book", "kind": effect})
		"book_sleep", "book_wind":
			identified[it.id] = true
			for e in enemies:
				if int(e.hp) <= 0 or chebyshev(e.pos, player) > int(ITEM_DEFS[it.id].radius): continue
				if it.id == "book_sleep":
					if not bool(e.boss): e["sleep"] = int(ITEM_DEFS[it.id].duration)
				else:
					var away: Vector2i = e.pos - player
					away = Vector2i(signi(away.x), signi(away.y))
					if can_step(e.pos, away) and not _occupied(e.pos + away, int(e.id)): e.pos += away
					var warned: int = _owner_telegraph(e)
					if warned >= 0: telegraphs.remove_at(warned)
					e.atb = 0.0
			note(str(ITEM_DEFS[it.id].name) + " releases its magic.")
			_emit({"type": "book", "kind": "sleep" if it.id == "book_sleep" else "wind"})
		"dew":
			if hp >= max_hp and poison <= 0:
				note("You are already healthy.")
				return -1
			var heal: int = maxi(12, int(max_hp * 0.4)) ## ESTIMATE
			hp = mini(max_hp, hp + heal)
			poison = 0
			note("Dew restores %d HP." % heal)
			_emit({"type": "heal", "amount": heal})
		"nut":
			if energy >= MAX_ENERGY:
				note("You are not hungry.")
				return -1
			energy = mini(MAX_ENERGY, energy + 40) ## ESTIMATE
			note("Crunch. Energy restored.")
			_emit({"type": "eat"})
		"book_spark":
			identified[it.id] = true
			var dmg: int = 8 + level * 2 ## ESTIMATE
			var hits := 0
			for e in enemies.duplicate():
				if int(e.hp) > 0 and chebyshev(e.pos, player) <= 3:
					_damage_enemy(e, dmg, false, "book")
					hits += 1
			note("Spark Book! %d foe(s) scorched." % hits)
			_emit({"type": "book", "kind": "spark"})
		"book_chill":
			identified[it.id] = true
			var slowed := 0
			for e in enemies:
				if int(e.hp) > 0 and chebyshev(e.pos, player) <= 4:
					e.slow = 8 ## ESTIMATE enemy actions
					e.atb = 0.0
					if str(e.state) == "asleep":
						e.state = "chase"
					slowed += 1
			note("Chill Book! %d foe(s) slowed." % slowed)
			_emit({"type": "book", "kind": "chill"})
		"feather_escape":
			inventory.remove_at(i)
			go_town()
			note("The feather carries you home to Pip's Rest.")
			_emit({"type": "escape"})
			return 0
		_:
			return -1
	inventory.remove_at(i)
	return int(COSTS.item)

func _do_equip(i: int) -> int:
	if not _valid_index(inventory, i):
		return -1
	var it: Dictionary = inventory[i]
	var cat := item_cat(it)
	if cat != "claw" and cat != "saddle":
		note("That cannot be equipped.")
		return -1
	it["known"] = true
	var old: Dictionary = claw if cat == "claw" else saddle
	inventory.remove_at(i)
	if not old.is_empty():
		inventory.insert(i, old)
	if cat == "claw":
		claw = it
	else:
		saddle = it
	note("Equipped %s." % item_name(it))
	_emit({"type": "equip"})
	return int(COSTS.equip)

func _do_drop(i: int) -> int:
	if not _valid_index(inventory, i):
		return -1
	if status != "playing":
		note("Use the chest to put things away in town.")
		return -1
	if ground.has(player) or player == stairs:
		note("No room to drop that here.")
		return -1
	var it: Dictionary = inventory[i]
	inventory.remove_at(i)
	ground[player] = it
	note("Dropped %s." % item_name(it))
	return int(COSTS.equip)

## Forge: arg = [index_a, index_b] of two bag items in the same slot family,
## or ["claw"|"saddle", index] to fuse a bag item into the equipped one.
## ESTIMATE recipe: keep the stronger base, plus = a + b + 1, durability refilled.
func _do_forge(arg: Variant) -> int:
	if not adjacent_object("stove"):
		note("You need a stove to forge.")
		return -1
	if not (arg is Array) or arg.size() != 2:
		return -1
	var a: Dictionary
	var b: Dictionary
	var into_slot := ""
	if arg[0] is String:
		into_slot = str(arg[0])
		a = claw if into_slot == "claw" else saddle
		if not _valid_index(inventory, int(arg[1])) or a.is_empty():
			return -1
		b = inventory[int(arg[1])]
	else:
		if int(arg[0]) == int(arg[1]) or not _valid_index(inventory, int(arg[0])) or not _valid_index(inventory, int(arg[1])):
			return -1
		a = inventory[int(arg[0])]
		b = inventory[int(arg[1])]
	var cat := item_cat(a)
	if (cat != "claw" and cat != "saddle") or item_cat(b) != cat:
		note("Forge two claws together, or two saddles.")
		return -1
	var base_id: String = str(a.id) if int(ITEM_DEFS[a.id].power) >= int(ITEM_DEFS[b.id].power) else str(b.id)
	var result := make_item(base_id)
	result["plus"] = mini(9, int(a.plus) + int(b.plus) + 1)
	if into_slot.is_empty():
		var hi: int = maxi(int(arg[0]), int(arg[1]))
		var lo: int = mini(int(arg[0]), int(arg[1]))
		inventory.remove_at(hi)
		inventory[lo] = result
	else:
		inventory.remove_at(int(arg[1]))
		if into_slot == "claw":
			claw = result
		else:
			saddle = result
	note("Forged %s." % item_name(result))
	_emit({"type": "forge"})
	return int(COSTS.forge)

func _do_identify(i: int) -> bool:
	if not adjacent_object("stove") or not _valid_index(inventory, i):
		return false
	var it: Dictionary = inventory[i]
	if item_cat(it) == "book":
		identified[it.id] = true
	elif it.has("known"):
		it["known"] = true
	note("Identified: %s." % item_name(it))
	return true

func _do_store(i: int) -> bool:
	if status != "town" or not adjacent_object("chest") or not _valid_index(inventory, i):
		return false
	if storage.size() >= STORAGE_CAP:
		note("The chest is full.")
		return false
	var it: Dictionary = inventory[i]
	inventory.remove_at(i)
	storage.append(it)
	note("Stored %s." % item_name(it))
	return true

func _do_take(i: int) -> bool:
	if status != "town" or not adjacent_object("chest") or not _valid_index(storage, i):
		return false
	if inventory.size() >= INV_CAP:
		note("Your bag is full.")
		return false
	var it: Dictionary = storage[i]
	storage.remove_at(i)
	inventory.append(it)
	note("Took %s." % item_name(it))
	return true

func _do_buy(id: String) -> bool:
	if status != "town" or not adjacent_object("shop") or not shop_stock().has(id):
		return false
	var price: int = int(ITEM_DEFS[id].price)
	if money < price:
		note("Not enough gil.")
		return false
	if inventory.size() >= INV_CAP:
		note("Your bag is full.")
		return false
	money -= price
	var it := make_item(id)
	if item_cat(it) == "book":
		identified[id] = true
	inventory.append(it)
	note("Bought %s." % item_name(it))
	return true

func _do_sell(i: int) -> bool:
	if status != "town" or not adjacent_object("shop") or not _valid_index(inventory, i):
		return false
	var it: Dictionary = inventory[i]
	var price := sell_price(it)
	inventory.remove_at(i)
	money += price
	note("Sold for %d gil." % price)
	return true

func _do_repair(slot: String) -> bool:
	if status != "town" or not adjacent_object("shop") or (slot != "claw" and slot != "saddle"):
		return false
	var cost := repair_cost(slot)
	if cost <= 0:
		note("Nothing to repair.")
		return false
	if money < cost:
		note("Repair costs %d gil." % cost)
		return false
	money -= cost
	if slot == "claw":
		claw.dur = int(ITEM_DEFS[claw.id].dur)
	else:
		saddle.dur = int(ITEM_DEFS[saddle.id].dur)
	note("Repaired for %d gil." % cost)
	return true

func _do_rest() -> bool:
	if status != "town" or not adjacent_object("bed"):
		return false
	hp = max_hp
	energy = MAX_ENERGY
	poison = 0
	_refresh_mog(true)
	var ok := save_game()
	note("Rested and saved." if ok else "Rested. (Save failed: %s)" % last_save_error)
	_emit({"type": "rest"})
	return true

# ---------------------------------------------------------------- partner
func _place_follower() -> void:
	follower = player
	for d in STEP_DIRS:
		var c: Vector2i = player + d
		if can_step(player, d) and enemy_at(c) < 0:
			follower = c
			return

func _mog_follow() -> void:
	if partner_command == "hold": return
	if not mog_active() or chebyshev(follower, player) <= 1:
		return
	var nx := _step_by_field(follower, flow_now(), -2)
	if nx != player:
		follower = nx

func flow_now() -> Dictionary:
	_flow_valid = false
	return flow()

func _mog_turn() -> void:
	if not mog_active():
		return
	if partner_command == "guard":
		_mog_follow()
		return
	# Attack an adjacent foe (prefer the one the player is facing).
	var target := -1
	var front := enemy_at(player + facing)
	if front >= 0 and can_reach(follower, enemies[front].pos):
		target = front
	else:
		for d in STEP_DIRS:
			var i := enemy_at(follower + d)
			if i >= 0 and can_reach(follower, follower + d):
				target = i
				break
	if target >= 0:
		var e: Dictionary = enemies[target]
		var dmg: int = maxi(1, mog_attack() - int(e["def"]) + crng.randi_range(-1, 1))
		_emit({"type": "mog_attack", "cell": e.pos})
		_damage_enemy(e, dmg, false, "mog")
		return
	if partner_command == "hold": return
	if chebyshev(follower, player) > 1:
		var nx := _step_by_field(follower, flow(), -2)
		if nx != player:
			follower = nx

func _hurt_mog(amount: int) -> void:
	mog_hp = maxi(0, mog_hp - amount)
	_emit({"type": "hurt", "target": "mog", "amount": amount, "source": "enemy"})
	if mog_hp <= 0:
		note("Mog faints! He will recover on the next floor.")
		_emit({"type": "mog_down"})

# ---------------------------------------------------------------- enemies
func advance_enemies(base_amount: float) -> void:
	for e in enemies.duplicate():
		if hp <= 0:
			return
		if int(e.hp) <= 0 or str(e.state) == "asleep":
			continue
		if str(e.state) == "wander" and (room_of(e.pos) == room_of(player) and room_of(player) >= 0 or chebyshev(e.pos, player) <= 3):
			e.state = "chase"
		var speed: float = float(e.speed)
		if int(e.slow) > 0:
			speed *= 0.5
		if e.boss and int(e.phase) >= 9:
			speed *= 1.3 ## enrage
		e.atb = float(e.atb) + base_amount * speed
		while float(e.atb) >= float(ATB_LIMIT) and hp > 0 and int(e.hp) > 0:
			e.atb = float(e.atb) - float(ATB_LIMIT)
			enemy_actions += 1
			if int(e.slow) > 0:
				e.slow = int(e.slow) - 1
			if int(e.cooldown) > 0:
				e.cooldown = int(e.cooldown) - 1
			if int(e.get("sleep", 0)) > 0:
				e["sleep"] = int(e.sleep) - 1
				continue
			var was_winding: bool = _owner_telegraph(e) >= 0
			_enemy_act(e)
			# A telegraph started during this player action must stay visible for
			# at least one more player action; surplus ATB carries over.
			if not was_winding and _owner_telegraph(e) >= 0:
				break

func _owner_telegraph(e: Dictionary) -> int:
	for i in range(telegraphs.size()):
		if int(telegraphs[i].owner) == int(e.id):
			return i
	return -1

func _telegraph(e: Dictionary, cells: Array, timer: int, dmg: int, kind: String) -> void:
	telegraphs.append({"owner": int(e.id), "cells": cells, "timer": timer, "dmg": dmg, "kind": kind})
	_emit({"type": "telegraph", "id": int(e.id), "kind": kind})

func _resolve_telegraph(e: Dictionary, t: Dictionary) -> void:
	var kind := str(t.kind)
	_emit({"type": "blast", "cells": t.cells, "kind": kind})
	var cells: Array = t.cells
	if kind == "rush":
		# Move to the last free cell of the line.
		for i in range(cells.size() - 1, -1, -1):
			if not _occupied(cells[i], int(e.id)):
				e.pos = cells[i]
				break
	if player in cells:
		_strike_player(e, int(t.dmg), true)
		if kind == "cinder": effects_status.burn = maxi(int(effects_status.burn), 4)
		if kind == "dazzle": effects_status.blind = maxi(int(effects_status.blind), 4)
		if kind == "breath":
			poison = maxi(poison, 8)
			note("Bad breath! You are poisoned.")
	if mog_active() and follower in cells:
		_hurt_mog(maxi(1, int(t.dmg) / 2))
	if kind == "explode":
		for other in enemies.duplicate():
			if int(other.hp) > 0 and int(other.id) != int(e.id) and other.pos in cells:
				_damage_enemy(other, int(t.dmg), false, "blast")
		e.hp = 0
		e.state = "dead"
		_emit({"type": "death", "id": int(e.id), "cell": e.pos, "boss": false})

func _strike_player(e: Dictionary, raw: int, unavoidable: bool = false) -> void:
	if not unavoidable and crng.randi_range(1, ENEMY_MISS_DENOM) == 1:
		note("%s misses." % e.name)
		_emit({"type": "miss", "id": int(e.id)})
		return
	if partner_command == "guard" and mog_active() and chebyshev(follower, player) <= 1:
		raw = maxi(1, raw - 2)
	var dmg: int = maxi(1, raw - defense_power() + crng.randi_range(-1, 1))
	if not saddle.is_empty() and int(saddle.dur) > 0:
		saddle.dur = int(saddle.dur) - 1
		if int(saddle.dur) == 0:
			note("Your %s breaks!" % ITEM_DEFS[saddle.id].name)
			_emit({"type": "break", "slot": "saddle"})
	var hp_before: int = hp
	_hurt_player(dmg, "enemy")
	dmg = hp_before - hp
	_emit({"type": "enemy_attack", "id": int(e.id)})
	note("%s hits you for %d." % [e.name, dmg])

func _enemy_act(e: Dictionary) -> void:
	var ti := _owner_telegraph(e)
	if ti >= 0:
		var t: Dictionary = telegraphs[ti]
		t.timer = int(t.timer) - 1
		if int(t.timer) <= 0:
			telegraphs.remove_at(ti)
			_resolve_telegraph(e, t)
		return ## winding up: no other action
	if str(e.state) == "wander":
		_enemy_wander(e)
		return
	var d: int = chebyshev(e.pos, player)
	var adjacent: bool = d == 1 and can_reach(e.pos, player)
	match str(e.kind):
		"goblin":
			if adjacent and int(e.cooldown) <= 0:
				e.cooldown = 3
				_telegraph(e, [player], 1, int(e.atk) + 2, "club")
				note("The Goblin raises its club — step aside!")
				return
		"tonberry":
			if adjacent and int(e.cooldown) <= 0:
				e.cooldown = 4
				_telegraph(e, [player], 2, int(e.atk) * 2, "knife")
				note("The Tonberry steadies its knife. Move before it strikes!")
				return
		"cinder_wisp", "crystal_mite":
			if d <= 3 and int(e.cooldown) <= 0:
				e.cooldown = 4
				_telegraph(e, [player], 1, int(e.atk), "cinder" if str(e.kind) == "cinder_wisp" else "dazzle")
				return
		"skeleton":
			var dir := _aligned_dir(e.pos, player)
			if not adjacent and dir != Vector2i.ZERO and d <= 4 and int(e.cooldown) <= 0:
				var line := _line_cells(e.pos, dir, 4)
				if player in line:
					e.cooldown = 3
					_telegraph(e, line, 1, int(e.atk) + 1, "line")
					return
		"bomb":
			if int(e.hp) * 2 <= int(e.max_hp):
				_telegraph(e, _area(e.pos, 1), 2, int(e.atk) * 3, "explode")
				note("The Bomb swells — get clear!")
				return
		"malboro":
			if d <= 2 and int(e.cooldown) <= 0:
				e.cooldown = 5
				_telegraph(e, _area(e.pos, 2), 1, int(e.atk), "breath")
				return
		"warden":
			if int(e.phase) == 0 and int(e.hp) * 2 <= int(e.max_hp):
				e.phase = 1
				_summon(e, "goblin", 2)
				note("The Warden howls for help!")
				return
			if adjacent and int(e.cooldown) <= 0:
				e.cooldown = 3
				_telegraph(e, _area(e.pos, 1), 1, int(e.atk) * 2, "whirl")
				note("The Warden winds up a whirling cleave!")
				return
		"sentinel":
			if int(e.phase) == 0 and int(e.hp) * 3 <= int(e.max_hp) * 2:
				e.phase = 1
				_summon(e, "bomb", 1)
				return
			if int(e.phase) == 1 and int(e.hp) * 3 <= int(e.max_hp):
				e.phase = 2
				_summon(e, "bomb", 2)
				return
			var sdir := _aligned_dir(e.pos, player)
			if sdir != Vector2i.ZERO and int(e.cooldown) <= 0 and d >= 2:
				var lance := _line_cells(e.pos, sdir, 10)
				if player in lance:
					e.cooldown = 2
					_telegraph(e, lance, 1, int(e.atk) * 2, "line")
					note("The Sentinel levels a crystal lance!")
					return
		"behemoth":
			if int(e.phase) < 9 and int(e.hp) * 10 <= int(e.max_hp) * 3:
				e.phase = 9
				note("The Behemoth is enraged!")
			if int(e.cooldown) <= 0:
				var bdir := _aligned_dir(e.pos, player)
				if bdir != Vector2i.ZERO and d >= 2 and d <= 6:
					var path := _line_cells(e.pos, bdir, d)
					if player in path:
						e.cooldown = 3
						_telegraph(e, path, 1, int(e.atk) * 2, "rush")
						note("The Behemoth lowers its horns!")
						return
				e.cooldown = 4
				_telegraph(e, _area(player, 1), 2, int(e.atk) * 2 + 2, "meteor")
				note("The air burns — meteor incoming!")
				return
	if adjacent:
		e.facing = player - e.pos
		_strike_player(e, int(e.atk))
		return
	if mog_active() and chebyshev(e.pos, follower) == 1 and can_reach(e.pos, follower) and d > 2:
		_emit({"type": "enemy_attack", "id": int(e.id)})
		_hurt_mog(maxi(1, int(e.atk) - 1 + crng.randi_range(-1, 1)))
		return
	var nx := _step_by_field(e.pos, flow(), int(e.id))
	if nx != e.pos:
		e.facing = nx - e.pos
		e.pos = nx

func _enemy_wander(e: Dictionary) -> void:
	if rooms.is_empty():
		return
	if e.goal == NO_CELL or e.pos == e.goal or crng.randf() < 0.05:
		e.goal = rooms[crng.randi_range(0, rooms.size() - 1)].get_center()
	var best: Vector2i = e.pos
	var best_d: int = chebyshev(e.pos, e.goal)
	for d in STEP_DIRS:
		var nx: Vector2i = e.pos + d
		if can_step(e.pos, d) and not _occupied(nx, int(e.id)) and chebyshev(nx, e.goal) < best_d:
			best_d = chebyshev(nx, e.goal)
			best = nx
	if best == e.pos:
		e.goal = NO_CELL
	else:
		e.facing = best - e.pos
		e.pos = best

func _area(center: Vector2i, radius: int) -> Array:
	var out: Array = []
	for y in range(center.y - radius, center.y + radius + 1):
		for x in range(center.x - radius, center.x + radius + 1):
			var c := Vector2i(x, y)
			if not is_wall(c):
				out.append(c)
	return out

func _summon(e: Dictionary, kind: String, count: int) -> void:
	var made := 0
	for radius in [1, 2]:
		for c in _area(e.pos, radius):
			if made >= count:
				return
			if not is_blocked(c) and not _occupied(c):
				var s := _spawn(kind, c, false)
				s.state = "chase"
				s.xp = 0
				s.gil = 0
				made += 1
				_emit({"type": "summon", "cell": c})

## Runtime placement uses the combat RNG so it survives save/load.
func _runtime_free_cell(avoid_room: int) -> Vector2i:
	for attempt in range(12):
		var r: int = crng.randi_range(0, rooms.size() - 1)
		if r == avoid_room:
			continue
		var rect: Rect2i = rooms[r]
		var c := Vector2i(crng.randi_range(rect.position.x, rect.end.x - 1), crng.randi_range(rect.position.y, rect.end.y - 1))
		if is_blocked(c) or _occupied(c) or c == stairs or traps.has(c):
			continue
		return c
	return NO_CELL

func _spawn_reinforcement() -> void:
	if alive_enemy_count() >= 10 or rooms.size() < 2:
		return
	var pool: Array = dungeon_meta().pool
	var c := _runtime_free_cell(room_of(player))
	if c != NO_CELL:
		_spawn(str(pool[crng.randi_range(0, pool.size() - 1)]), c, false)

# ---------------------------------------------------------------- fog / results
func _reveal_around_player() -> void:
	if status != "playing":
		return
	var r := room_of(player)
	if r >= 0:
		var rect: Rect2i = rooms[r].grow(1)
		for y in range(rect.position.y, rect.end.y):
			for x in range(rect.position.x, rect.end.x):
				seen[Vector2i(x, y)] = true
	for y in range(player.y - 2, player.y + 3):
		for x in range(player.x - 2, player.x + 3):
			if in_bounds(Vector2i(x, y)):
				seen[Vector2i(x, y)] = true

func _on_defeat() -> void:
	# ESTIMATE penalty: the bag and half the gil are lost; equipped gear, level and
	# cleared dungeons are kept.
	status = "defeated"
	deaths += 1
	inventory.clear()
	money = money / 2
	telegraphs.clear()
	note("You collapse… Mog drags you home. The bag and half your gil are lost.")
	_emit({"type": "defeat"})

func _continue_after_result() -> bool:
	if status == "defeated":
		hp = max_hp
		energy = MAX_ENERGY
		poison = 0
		_refresh_mog(true)
		go_town()
		note("You wake in Pip's Rest. Equipped gear and experience remain.")
		return true
	if status == "won":
		status = "town"
		note("Pip's Rest is at peace. The dungeons remain open.")
		if autosave:
			save_game()
		return true
	return false

# ---------------------------------------------------------------- persistence
static func _cell_key(c: Vector2i) -> String:
	return "%d,%d" % [c.x, c.y]

static func _key_cell(k: String) -> Vector2i:
	var parts := k.split(",")
	return Vector2i(int(parts[0]), int(parts[1]))

static func _norm_item(raw: Variant) -> Dictionary:
	if typeof(raw) != TYPE_DICTIONARY or not raw.has("id"):
		return {}
	var id := str(raw.id)
	if id == "gil":
		return {"id": "gil", "amount": int(raw.get("amount", 0))}
	if not ITEM_DEFS.has(id):
		return {}
	var it := {"id": id}
	var cat := str(ITEM_DEFS[id].cat)
	if cat == "claw" or cat == "saddle":
		it["plus"] = clampi(int(raw.get("plus", 0)), 0, 9)
		it["dur"] = clampi(int(raw.get("dur", ITEM_DEFS[id].dur)), 0, int(ITEM_DEFS[id].dur))
		it["known"] = bool(raw.get("known", true))
	return it

static func _norm_items(raw: Variant, cap: int) -> Array:
	var out: Array = []
	if typeof(raw) == TYPE_ARRAY:
		for r in raw:
			var it := _norm_item(r)
			if not it.is_empty() and out.size() < cap:
				out.append(it)
	return out

func to_save_data() -> Dictionary:
	var enemy_list: Array = []
	for e in enemies:
		if int(e.hp) <= 0:
			continue
		var copy: Dictionary = e.duplicate()
		copy.pos = [e.pos.x, e.pos.y]
		copy.goal = [e.goal.x, e.goal.y]
		copy.facing = [e.facing.x, e.facing.y]
		enemy_list.append(copy)
	var ground_out := {}
	for c in ground:
		ground_out[_cell_key(c)] = ground[c]
	var traps_out := {}
	for c in traps:
		traps_out[_cell_key(c)] = traps[c]
	var seen_out: Array = []
	for c in seen:
		seen_out.append(_cell_key(c))
	var tele_out: Array = []
	for t in telegraphs:
		var cells: Array = []
		for c in t.cells:
			cells.append([c.x, c.y])
		tele_out.append({"owner": t.owner, "cells": cells, "timer": t.timer, "dmg": t.dmg, "kind": t.kind})
	var cleared: Array = []
	for k in boss_cleared:
		cleared.append(int(k))
	cleared.sort()
	var objects_out := {}
	for c in objects:
		objects_out[_cell_key(c)] = objects[c]
	return {
		"seed": run_seed, "status": status, "dungeon_id": dungeon_id, "floor": floor_number,
		"deaths": deaths, "kills": kills, "total_turns": total_turns, "turns": turns,
		"hp": hp, "max_hp": max_hp, "level": level, "xp": xp, "energy": energy, "money": money, "poison": poison,
		"claw": claw, "saddle": saddle, "inventory": inventory, "storage": storage,
		"identified": identified.keys(), "boss_cleared": cleared,
		"training": training, "effects_status": effects_status, "partner_command": partner_command, "talked": talked, "tutorial": tutorial,
		"mog_hp": mog_hp, "player": [player.x, player.y], "follower": [follower.x, follower.y],
		"facing": [facing.x, facing.y], "stairs": [stairs.x, stairs.y],
		"enemies": enemy_list, "next_enemy_id": next_enemy_id, "ground": ground_out, "traps": traps_out,
		"objects": objects_out, "seen": seen_out, "telegraphs": tele_out,
		"house_room": house_room, "house_triggered": house_triggered,
		"crng_state": str(crng.state), "wall_hash": wall_hash(), "enemy_actions": enemy_actions,
	}

func wall_hash() -> int:
	var keys: Array = walls.keys()
	keys.sort()
	return hash(keys)

func save_game(path: String = "") -> bool:
	var target: String = save_path if path.is_empty() else path
	last_save_error = ""
	var body := JSON.stringify(to_save_data())
	var header := JSON.stringify({"format": SAVE_FORMAT, "version": SAVE_VERSION, "sha256": body.sha256_text()})
	# Keep the previous good save as a backup, then write.
	# Only a primary that still validates is rotated, so a damaged primary can
	# never overwrite the good backup it was recovered from.
	if FileAccess.file_exists(target) and read_save(target).ok:
		var old := FileAccess.get_file_as_string(target)
		var bak := FileAccess.open(target + ".bak", FileAccess.WRITE)
		if bak != null:
			bak.store_string(old)
			bak.close()
	var f := FileAccess.open(target, FileAccess.WRITE)
	if f == null:
		last_save_error = "cannot open save file"
		return false
	f.store_string(header + "\n" + body)
	f.close()
	return true

static func has_save(path: String = SAVE_PATH) -> bool:
	return FileAccess.file_exists(path) or FileAccess.file_exists(path + ".bak") or FileAccess.file_exists(LEGACY_SAVE_PATH)

## Quiet JSON parse: bad input returns null without logging an engine error.
static func _parse_json(text: String) -> Variant:
	var parser := JSON.new()
	if parser.parse(text) != OK:
		return null
	return parser.data

## Returns {ok, data, error}. Never mutates state.
static func read_save(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {"ok": false, "error": "missing"}
	var text := FileAccess.get_file_as_string(path)
	var nl := text.find("\n")
	if nl > 0:
		var header = _parse_json(text.substr(0, nl))
		if typeof(header) == TYPE_DICTIONARY and str(header.get("format", "")) == SAVE_FORMAT:
			var body := text.substr(nl + 1)
			if int(header.get("version", 0)) > SAVE_VERSION:
				return {"ok": false, "error": "newer version"}
			if body.sha256_text() != str(header.get("sha256", "")):
				return {"ok": false, "error": "checksum mismatch"}
			var data = _parse_json(body)
			if typeof(data) != TYPE_DICTIONARY:
				return {"ok": false, "error": "unreadable body"}
			return {"ok": true, "data": data, "version": int(header.version)}
	# Legacy v1: a single pretty-printed JSON object with "version": 1.
	var legacy = _parse_json(text)
	if typeof(legacy) == TYPE_DICTIONARY and int(legacy.get("version", 0)) == 1:
		return {"ok": true, "data": legacy, "version": 1}
	return {"ok": false, "error": "corrupt"}

func load_game(path: String = "") -> bool:
	var target: String = save_path if path.is_empty() else path
	var res := read_save(target)
	if not res.ok:
		var first_error: String = str(res.error)
		res = read_save(target + ".bak")
		if res.ok:
			note("Save was damaged (%s); restored the backup." % first_error)
		elif target == SAVE_PATH:
			res = read_save(LEGACY_SAVE_PATH)
	if not res.ok:
		last_save_error = str(res.error)
		note("No usable save (%s)." % res.error)
		return false
	if int(res.version) == 1:
		_apply_v1(res.data)
	else:
		if not _apply_v2(res.data):
			last_save_error = "invalid contents"
			note("Save contents invalid; starting from town.")
			return false
	events.clear()
	_emit({"type": "floor"})
	return true

static func _vec(raw: Variant, fallback: Vector2i) -> Vector2i:
	if typeof(raw) == TYPE_ARRAY and raw.size() == 2:
		return Vector2i(int(raw[0]), int(raw[1]))
	return fallback

func _apply_common(d: Dictionary) -> void:
	training = {"vitality": 0, "mog": 0}
	var training_raw: Variant = d.get("training", {})
	if training_raw is Dictionary:
		for key in training:
			training[key] = clampi(int(training_raw.get(key, 0)), 0, int(DATA.training[key].max))
	effects_status = {"guard": 0, "haste": 0, "regen": 0, "burn": 0, "blind": 0}
	var effects_raw: Variant = d.get("effects_status", {})
	if effects_raw is Dictionary:
		for key in effects_status: effects_status[key] = clampi(int(effects_raw.get(key, 0)), 0, 20)
	partner_command = str(d.get("partner_command", "assist"))
	if partner_command not in ["assist", "guard", "hold"]: partner_command = "assist"
	talked = {}
	var talked_raw: Variant = d.get("talked", {})
	if talked_raw is Dictionary:
		for key in DATA.npcs:
			if talked_raw.get(key, false) == true: talked[key] = true
	tutorial = {"move": false, "attack": false, "item": false, "dismissed": false}
	var tutorial_raw: Variant = d.get("tutorial", {})
	if tutorial_raw is Dictionary:
		for key in ["move", "attack", "item", "dismissed"]:
			tutorial[key] = tutorial_raw.get(key, false) == true
	run_seed = int(d.get("seed", 42))
	deaths = int(d.get("deaths", 0))
	kills = int(d.get("kills", 0))
	total_turns = int(d.get("total_turns", 0))
	level = clampi(int(d.get("level", 1)), 1, 99)
	xp = maxi(0, int(d.get("xp", 0)))
	max_hp = _max_hp_for(level)
	hp = clampi(int(d.get("hp", max_hp)), 1, max_hp)
	energy = clampi(int(d.get("energy", MAX_ENERGY)), 0, MAX_ENERGY)
	money = maxi(0, int(d.get("money", 0)))
	boss_cleared = {}
	var bc = d.get("boss_cleared", [])
	if typeof(bc) == TYPE_ARRAY:
		for k in bc:
			boss_cleared[int(k)] = true
	elif typeof(bc) == TYPE_DICTIONARY: ## v1 stored {"1": true}
		for k in bc:
			if bc[k]:
				boss_cleared[int(str(k))] = true
	_refresh_mog(true)

func _apply_v1(d: Dictionary) -> void:
	# Migration: v1 had string items and bare durability counters. Dungeon
	# progress in a v1 save cannot be rebuilt, so the player resumes in town.
	crng.seed = hash([int(d.get("seed", 42)), "combat"])
	_apply_common(d)
	hp = max_hp
	claw = make_item("claw_wood")
	claw.dur = clampi(int(d.get("claw", 20)) * 30 / 20, 0, 30)
	saddle = make_item("saddle_leather")
	saddle.dur = clampi(int(d.get("saddle", 20)) * 30 / 20, 0, 30)
	identified = {}
	inventory = _migrate_v1_items(d.get("inventory", []), INV_CAP)
	storage = _migrate_v1_items(d.get("storage", []), STORAGE_CAP)
	go_town()
	note("Old save converted. Welcome back to Pip's Rest.")

func _migrate_v1_items(raw: Variant, cap: int) -> Array:
	var out: Array = []
	if typeof(raw) != TYPE_ARRAY:
		return out
	for r in raw:
		var id := str(r)
		if id == "claw_mat":
			money += 20
		elif id == "???":
			if out.size() < cap:
				out.append(make_item("book_spark"))
		elif ITEM_DEFS.has(id) and out.size() < cap:
			out.append(make_item(id))
	return out

func _apply_v2(d: Dictionary) -> bool:
	_apply_common(d)
	crng.seed = hash([run_seed, "combat"])
	if d.has("crng_state"):
		crng.state = int(str(d.crng_state))
	poison = maxi(0, int(d.get("poison", 0)))
	claw = _norm_item(d.get("claw", {}))
	saddle = _norm_item(d.get("saddle", {}))
	inventory = _norm_items(d.get("inventory", []), INV_CAP)
	storage = _norm_items(d.get("storage", []), STORAGE_CAP)
	identified = {}
	for k in d.get("identified", []):
		identified[str(k)] = true
	var saved_status := str(d.get("status", "town"))
	var did := int(d.get("dungeon_id", 0))
	if saved_status != "playing" or dungeon_meta(did).is_empty():
		go_town()
		var saved_player: Vector2i = _vec(d.get("player"), player)
		if not is_blocked(saved_player): player = saved_player
		var saved_follower: Vector2i = _vec(d.get("follower"), follower)
		if not is_blocked(saved_follower) and saved_follower != player:
			follower = saved_follower
		else:
			_place_follower()
		var saved_facing: Vector2i = _vec(d.get("facing"), facing)
		if is_step(saved_facing): facing = saved_facing
		if saved_status == "won":
			status = "won"
		mog_hp = clampi(int(d.get("mog_hp", mog_max_hp)), 0, mog_max_hp)
		return true
	# Rebuild the floor deterministically from the seed, then restore its contents.
	dungeon_id = did
	max_floors = int(dungeon_meta().floors)
	floor_number = clampi(int(d.get("floor", 1)), 1, max_floors)
	status = "playing"
	generate_floor()
	if int(d.get("wall_hash", 0)) != wall_hash():
		# Layout rules changed since this save: keep the character, restart the floor.
		note("The dungeon has shifted; this floor was rebuilt.")
		return true
	turns = int(d.get("turns", 0))
	enemy_actions = int(d.get("enemy_actions", 0))
	player = _vec(d.get("player"), player)
	follower = _vec(d.get("follower"), follower)
	facing = _vec(d.get("facing"), Vector2i.DOWN)
	stairs = _vec(d.get("stairs"), stairs)
	if is_blocked(player):
		generate_floor()
		return true
	mog_hp = clampi(int(d.get("mog_hp", mog_max_hp)), 0, mog_max_hp)
	next_enemy_id = int(d.get("next_enemy_id", 1))
	house_room = int(d.get("house_room", -1))
	house_triggered = bool(d.get("house_triggered", false))
	enemies.clear()
	for raw in d.get("enemies", []):
		if typeof(raw) != TYPE_DICTIONARY or not ENEMY_DEFS.has(str(raw.get("kind", ""))):
			continue
		var e: Dictionary = raw.duplicate()
		for key in ["id", "hp", "max_hp", "atk", "def", "xp", "gil", "slow", "cooldown", "phase"]:
			e[key] = int(e.get(key, 0))
		e.pos = _vec(raw.get("pos"), NO_CELL)
		e.goal = _vec(raw.get("goal"), NO_CELL)
		e.facing = _vec(raw.get("facing"), Vector2i.DOWN)
		e.atb = float(e.get("atb", 0.0))
		e.speed = float(e.get("speed", 1.0))
		e.boss = bool(e.get("boss", false))
		if not is_blocked(e.pos):
			enemies.append(e)
	ground.clear()
	var g = d.get("ground", {})
	for k in g:
		var it := _norm_item(g[k])
		if not it.is_empty():
			ground[_key_cell(str(k))] = it
	traps.clear()
	var tr = d.get("traps", {})
	for k in tr:
		traps[_key_cell(str(k))] = {"kind": str(tr[k].get("kind", "spike")), "seen": bool(tr[k].get("seen", false))}
	objects.clear()
	var ob = d.get("objects", {})
	for k in ob:
		objects[_key_cell(str(k))] = str(ob[k])
	seen.clear()
	for k in d.get("seen", []):
		seen[_key_cell(str(k))] = true
	telegraphs.clear()
	for t in d.get("telegraphs", []):
		var cells: Array = []
		for c in t.get("cells", []):
			cells.append(_vec(c, NO_CELL))
		telegraphs.append({"owner": int(t.get("owner", -1)), "cells": cells, "timer": int(t.get("timer", 1)), "dmg": int(t.get("dmg", 1)), "kind": str(t.get("kind", "line"))})
	_flow_valid = false
	return true

# ---------------------------------------------------------------- reporting
func snapshot() -> Dictionary:
	var d := to_save_data()
	d["message"] = message
	return d

func hud_text() -> String:
	if status == "town" or status == "won":
		return "Pip's Rest   Lv%d  HP %d/%d  EN %d  %d gil  Cleared %d/3" % [level, hp, max_hp, energy, money, cleared_count()]
	return "%s %dF/%d   Lv%d  HP %d/%d  EN %d  %d gil" % [dungeon_meta().name, floor_number, max_floors, level, hp, max_hp, energy, money]


# ---------------------------------------------------------------- town services and guided play
func training_cost(kind: String) -> int:
	if not DATA.training.has(kind): return 0
	var def: Dictionary = DATA.training[kind]
	var rank: int = int(training.get(kind, 0))
	return 0 if rank >= int(def.max) else int(def.base_cost) + rank * int(def.step_cost)

func _do_train(kind: String) -> bool:
	if status != "town" or not adjacent_object("shop") or cleared_count() < 1: return false
	var cost := training_cost(kind)
	if cost <= 0 or money < cost: return false
	money -= cost
	training[kind] = int(training[kind]) + 1
	max_hp = _max_hp_for(level)
	hp = mini(max_hp, hp + (2 if kind == "vitality" else 0))
	note("%s complete. %d gil spent." % [DATA.training[kind].name, cost])
	_emit({"type": "forge"})
	return true

func temper_cost(slot: String) -> int:
	if slot not in ["claw", "saddle"]: return 0
	var it: Dictionary = claw if slot == "claw" else saddle
	if it.is_empty() or int(it.plus) >= int(DATA.tempering.max_plus): return 0
	return int(DATA.tempering.base_cost) + int(it.plus) * int(DATA.tempering.step_cost)

func _do_temper(slot: String) -> bool:
	if status != "town" or not adjacent_object("stove"): return false
	var cost := temper_cost(slot)
	if cost <= 0 or money < cost: return false
	var it: Dictionary = claw if slot == "claw" else saddle
	money -= cost
	it.plus = int(it.plus) + 1
	it.dur = int(ITEM_DEFS[it.id].dur)
	note("Tempered %s. %d gil spent." % [item_name(it), cost])
	_emit({"type": "forge"})
	return true

func dialogue(id: String) -> Dictionary:
	if not DATA.npcs.has(id): return {}
	var npc: Dictionary = DATA.npcs[id]
	return {"name": npc.name, "lines": npc.lines[mini(cleared_count(), npc.lines.size() - 1)]}

func _do_talk(id: String) -> bool:
	if status != "town" or not DATA.npcs.has(id) or not adjacent_object("npc_" + id): return false
	talked[id] = true
	note(str(DATA.npcs[id].name) + ": " + str(dialogue(id).lines[0]))
	return true

func tutorial_hint() -> String:
	if bool(tutorial.get("dismissed", false)) or cleared_count() > 0: return ""
	if status == "town": return "First journey: talk to Pip, then use the first gate. Bring a Dew Bottle and an Escape Feather."
	if dungeon_id != 1 or floor_number != 1: return ""
	if not tutorial.get("move", false): return "1 / 4 · Move with the pad or arrows. Foes only act when you do."
	if not tutorial.get("attack", false): return "2 / 4 · Bump an adjacent foe or press ATK. Step away from coloured attack warnings."
	if not tutorial.get("item", false): return "3 / 4 · BAG opens safely. Use a Dew Bottle when hurt; a feather brings your bag home."
	return "4 / 4 · Find the glowing stairs and press USE. Mog orders are in the pause menu."
