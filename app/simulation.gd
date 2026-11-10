extends RefCounted
# Every numerical gameplay value is an ESTIMATED prototype design choice.
# Roadmap slices S2–S5 land here; promote via L0 measurement lab only.
const SIZE = Vector2i(13, 11)
const MAX_HP = 20
const HEAL = 10
const ATB_LIMIT = 100
const CHARGE_LIMIT = 150 ## ESTIMATE multi-turn charge threshold (S2.4)
const COSTS = {"move": 25, "attack": 40, "heal": 50, "wait": 25, "forge": 30}
const STEP_DIRS = [
	Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN,
	Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(1, 1)
]
const PLAYER_DAMAGE = 6 ## ESTIMATE
const ENEMY_DAMAGE = 3 ## ESTIMATE
const HOOK_MAX = 20 ## ESTIMATE lantern-hook durability
const COAT_MAX = 20 ## ESTIMATE travel-coat durability
const INV_CAP = 12 ## ESTIMATE
const SAVE_VERSION := 4
const SAVE_PATH := "user://ashlantern_save.json"
const LEGACY_SAVE_PATH := "user://cd2_v1_save.json" ## pre-rename saves; loaded once, rewritten on the next save
const BOSS_KINDS := ["warden", "sentinel", "ashhorn"]
const PARTNER_MIGRATION := {"mog": "wren", "cid": "hale", "shiroma": "ivo"}
const ITEM_MIGRATION := {"claw_mat": "hook_mat", "feather_escape": "hearth_token"}
## V1 dungeon table (see V1_REBUILD.md). Floors and boss HP are ESTIMATE.
const DUNGEONS := [
	{"id": 1, "name": "Lantern Hollow", "theme": "lantern_hollow", "floors": 3, "boss_kind": "warden", "boss_hp": 30, "boss_name": "Hollow Warden"},
	{"id": 2, "name": "Crystal Depths", "theme": "crystal_depths", "floors": 4, "boss_kind": "sentinel", "boss_hp": 36, "boss_name": "Crystal Sentinel"},
	{"id": 3, "name": "Ember Sanctuary", "theme": "ember_sanctuary", "floors": 5, "boss_kind": "ashhorn", "boss_hp": 32, "boss_name": "Ember Ashhorn"},
]

var run_seed: int = 42
var dungeon_id: int = 1 ## 0 = town, 1–3 = dungeons
var floor_number: int = 1
var max_floors: int = 3
var player = Vector2i(2, 3)
var follower = Vector2i(1, 3)
var facing = Vector2i.RIGHT
var stairs = Vector2i(10, 8)
var item = Vector2i(4, 3)
var stove = Vector2i(5, 5)
var nut = Vector2i(-1, -1) ## S6 floor nut pickup
var enemy = Vector2i(7, 3) ## legacy mirror of primary enemy
var walls: Dictionary = {}
var room_tags: Dictionary = {} ## cell -> corridor|junction|terminator|secret|house
var secrets_known: Dictionary = {} ## revealed secret cells
var traps: Dictionary = {} ## cell -> spike|hunger|alarm
var hp: int = MAX_HP
var energy: int = 100 ## hunger/energy ESTIMATE economy
var bottles: int = 1
var enemy_hp: int = 12
var enemy_atb: int = 0
var enemy_actions: int = 0
var turns: int = 0
var status: String = "playing" ## town | playing | won | lost
var message: String = "Find the stair lantern. Your actions wake the hollow."
var history: Array[String] = []
var rng = RandomNumberGenerator.new()
var xp: int = 0 ## S6 ESTIMATE progression stub
var level: int = 1
var boss_cleared: Dictionary = {} ## dungeon_id -> bool
var storage: Array = [] ## town chest

## S2: multi-enemy records {pos, hp, atb, speed, state, kind, charge}
var enemies: Array = []
## Gear / inventory / money (ESTIMATE). Hook is the weapon; coat is the worn guard.
var hook_durability: int = HOOK_MAX
var coat_durability: int = COAT_MAX
var inventory: Array = [] ## dew, nut, hook_mat, ???, book_spark, book_chill, hearth_token
var money: int = 50 ## ESTIMATE
## V1 production partner is Wren. Hale (loose) and Ivo (close) are debug-only ids.
var partner_id: String = "wren"
var wren_order: String = "follow" ## follow | guard | lure. ESTIMATE tactics.
var hook_bonus: int = 0 ## ESTIMATE forge upgrade, added to strike damage
var hook_affix: String = "" ## ESTIMATE: bright adds 1 damage
var coat_guard: int = 0 ## ESTIMATE ward book, absorbs one hit
var known_traps: Dictionary = {} ## cell -> kind, revealed when the player steps adjacent
var presented_action: String = "" ## last spent action, for presentation only; not part of the save or snapshot
var last_callout: String = "" ## hit, crit, miss, combo. Presentation only.
var last_damage: int = 0
## Status turns. ESTIMATE durations. 0 means clear.
var poison: int = 0
var sleep_turns: int = 0
var confusion: int = 0
var gear_rank: int = 0 ## ESTIMATE, rises as dungeons are cleared
var hard_mode: bool = false ## ESTIMATE optional harder rules
var bonus_depth: int = 0 ## deepest bonus-dungeon floor reached
var tutorial_step: int = 0 ## 1–7 active, -1 finished or skipped, 0 not started
var tutorial_done: bool = false
var run_kills: int = 0
var run_hurt: int = 0
var lowest_energy: int = 100
var wren_level: int = 1
var wren_cover: int = 0 ## ESTIMATE: hits Wren will shoulder this floor
var team_meter: int = 0 ## ESTIMATE 0–100. A full meter is one linked blow.
const TEAM_NEED := 100
const SIGHT_RADIUS := 4 ## ESTIMATE lantern curse
var best_floor: int = 0 ## deepest endless floor written to the local board

func dungeon_meta() -> Dictionary:
	for d in DUNGEONS:
		if int(d.id) == dungeon_id:
			return d
	return DUNGEONS[0]

func start(seed_value: int = 42, begin_in_town: bool = false) -> void:
	run_seed = seed_value
	floor_number = 1
	dungeon_id = 1
	max_floors = int(dungeon_meta().floors)
	hp = MAX_HP
	energy = 100
	bottles = 1
	turns = 0
	enemy_actions = 0
	hook_durability = HOOK_MAX
	coat_durability = COAT_MAX
	inventory = ["dew", "book_spark", "hearth_token"]
	storage = []
	money = 50
	xp = 0
	level = 1
	secrets_known.clear()
	traps.clear()
	boss_cleared.clear()
	history.clear()
	partner_id = "wren"
	wren_order = "follow"
	hook_bonus = 0
	hook_affix = ""
	coat_guard = 0
	poison = 0
	sleep_turns = 0
	confusion = 0
	gear_rank = 0
	hard_mode = false
	bonus_depth = 0
	tutorial_step = 0
	tutorial_done = false
	run_kills = 0
	run_hurt = 0
	lowest_energy = 100
	wren_level = 1
	wren_cover = 0
	team_meter = 0
	_load_board()
	known_traps.clear()
	presented_action = ""
	if begin_in_town:
		go_town()
	else:
		status = "playing"
		generate_floor()
		note("Lantern Hollow awaits. Hunger ticks every step.")

func go_town() -> void:
	status = "town"
	dungeon_id = 0
	enemies.clear()
	walls.clear()
	traps.clear()
	known_traps.clear()
	room_tags.clear()
	_push_legacy()
	note("Pip's Rest. Pell and Wren. 1–3 enter a dungeon · Tab help · K save · L load.")

func enter_dungeon(id: int) -> bool:
	if status != "town" and status != "won" and status != "lost":
		# Allow from town primarily.
		pass
	if id < 1 or id > DUNGEONS.size():
		note("No such dungeon.")
		return false
	dungeon_id = id
	floor_number = 1
	max_floors = int(dungeon_meta().floors)
	status = "playing"
	turns = 0
	generate_floor()
	if id == 1 and not tutorial_done:
		tutorial_step = 1
	note("%s — floor 1/%d. Watch traps and hunger." % [dungeon_meta().name, max_floors])
	return true

func theme_id() -> String:
	if dungeon_id == 4:
		var cycle := ["lantern_hollow", "crystal_depths", "ember_sanctuary"]
		return cycle[(maxi(1, floor_number) - 1) % cycle.size()]
	if status == "town" or dungeon_id <= 0:
		return "lantern_hollow"
	return str(dungeon_meta().theme)

func _make_enemy(pos: Vector2i, kind: String, speed: float, charges: bool = false) -> Dictionary:
	return {
		"pos": pos,
		"hp": 12,
		"atb": 0.0,
		"speed": speed,
		"state": "chase",
		"kind": kind,
		"charge": 0.0,
		"charges": charges,
		"role": _role_for_kind(kind),
	}

func _role_for_kind(kind: String) -> String:
	match kind.to_lower():
		"bramble", "ashling":
			return "ranged"
		"mite":
			return "caller"
		"shardling":
			return "flee"
		"glint":
			return "chase"
		_:
			return "chase"

func _push_legacy() -> void:
	var e := primary_enemy()
	if e.is_empty():
		enemy = Vector2i(-1, -1)
		enemy_hp = 0
		enemy_atb = 0
	else:
		enemy = e.pos
		enemy_hp = int(e.hp)
		enemy_atb = int(e.atb)

func _pull_legacy() -> void:
	# Tests mutate enemy / enemy_hp / enemy_atb directly — mirror into primary.
	if enemies.is_empty():
		enemies.append(_make_enemy(enemy, "cinderling", 1.0))
	enemies[0].pos = enemy
	enemies[0].hp = enemy_hp
	enemies[0].atb = float(enemy_atb)

func primary_enemy() -> Dictionary:
	for e in enemies:
		if int(e.hp) > 0:
			return e
	return {}

func enemy_at(cell: Vector2i) -> int:
	for i in range(enemies.size()):
		if int(enemies[i].hp) > 0 and enemies[i].pos == cell:
			return i
	return -1

func alive_enemy_count() -> int:
	var n := 0
	for e in enemies:
		if int(e.hp) > 0:
			n += 1
	return n

func generate_floor() -> void:
	rng.seed = run_seed + floor_number * 7919
	walls.clear()
	room_tags.clear()
	ice_tiles.clear()
	fire_tiles.clear()
	seen_cells.clear()
	floor_curse = ""
	# Border walls.
	for y in range(SIZE.y):
		for x in range(SIZE.x):
			var p = Vector2i(x, y)
			if x == 0 or y == 0 or x == SIZE.x - 1 or y == SIZE.y - 1:
				walls[p] = true
	# S4 ESTIMATE: fill interior as walls, carve rooms + spine corridor.
	for y in range(1, SIZE.y - 1):
		for x in range(1, SIZE.x - 1):
			walls[Vector2i(x, y)] = true
	var room_count := mini(20, 6 + floor_number * 2) ## ESTIMATE depth scale
	var rooms: Array = []
	for i in range(room_count):
		var rw := rng.randi_range(2, 3)
		var rh := rng.randi_range(2, 3)
		var rx := rng.randi_range(1, SIZE.x - 2 - rw)
		var ry := rng.randi_range(1, SIZE.y - 2 - rh)
		# Keep spine row y=3 mostly open for legacy spawn compatibility.
		if ry <= 3 and ry + rh > 3:
			ry = 4 if rh + 4 < SIZE.y - 1 else 1
		var room := Rect2i(rx, ry, rw, rh)
		rooms.append(room)
		_carve_room(room)
	# Guaranteed spine corridor and columns for spawns used by tests.
	for x in range(1, SIZE.x - 1):
		walls.erase(Vector2i(x, 3))
		room_tags[Vector2i(x, 3)] = "corridor"
	for y in range(1, SIZE.y - 1):
		walls.erase(Vector2i(2, y))
		walls.erase(Vector2i(10, y))
	# Connect room centers to spine.
	for room in rooms:
		var center := Vector2i(room.position.x + room.size.x / 2, room.position.y + room.size.y / 2)
		_carve_line(center, Vector2i(center.x, 3))
		_carve_line(Vector2i(center.x, 3), Vector2i(2, 3))
		var exits := _count_open_neighbors(center)
		if exits >= 3:
			room_tags[center] = "junction"
		elif exits == 1:
			room_tags[center] = "terminator"
		else:
			room_tags[center] = "corridor"
	traps.clear()
	known_traps.clear()
	# Hidden/secret stub (S4.3): mark one carved cell off-spine if available.
	var secret := Vector2i(8, 7)
	if not is_wall(secret):
		room_tags[secret] = "secret"
	# V1 monster house: a tagged room that ambushes when entered.
	var house := Vector2i(7, 6)
	walls.erase(house)
	room_tags[house] = "house"
	var shrine := Vector2i(3, 7)
	if not is_wall(shrine) and shrine != stairs and shrine != stove and shrine != player and shrine != item:
		room_tags[shrine] = "shrine"
	_tag_floor_events()
	player = Vector2i(2, 3)
	follower = Vector2i(1, 3)
	facing = Vector2i.RIGHT
	item = Vector2i(4, 3)
	stairs = Vector2i(10, 8)
	stove = Vector2i(5, 5)
	walls.erase(item)
	walls.erase(stairs)
	walls.erase(stove)
	walls.erase(player)
	walls.erase(follower)
	room_tags[stairs] = "terminator"
	room_tags[stove] = "terminator"
	# V1 traps (ESTIMATE): a few spikes/hunger/alarm on open cells.
	for tcell in [Vector2i(5, 3), Vector2i(8, 3), Vector2i(6, 4)]:
		if not is_wall(tcell) and tcell != player and tcell != stairs:
			var roll := rng.randf()
			traps[tcell] = "spike" if roll < 0.45 else ("hunger" if roll < 0.8 else "alarm")
	# One extra off-spine trap (ESTIMATE). Keeps the y=3 approach readable.
	var extra := Vector2i(rng.randi_range(3, 9), rng.randi_range(6, 8))
	if not is_wall(extra) and extra != stairs and extra != player and extra != stove and extra != item and extra != house and not traps.has(extra):
		var extra_roll := rng.randf()
		traps[extra] = "spike" if extra_roll < 0.5 else ("hunger" if extra_roll < 0.8 else "alarm")
	enemies.clear()
	enemies.append(_make_enemy(Vector2i(7, 3), "cinderling", 1.0, false))
	walls.erase(enemies[0].pos)
	# Depth-scaled spawns by dungeon floor (ESTIMATE).
	if floor_number >= 2:
		var second := Vector2i(9, 3)
		if second != player and second != follower and not is_wall(second):
			var shard := _make_enemy(second, "shardling", 1.5, true)
			if floor_number >= 3:
				shard["role"] = "flee"
			enemies.append(shard)
	if floor_number >= 3 and dungeon_id >= 2:
		var bomb_pos := Vector2i(6, 5)
		walls.erase(bomb_pos)
		if enemy_at(bomb_pos) < 0:
			var pod := _make_enemy(bomb_pos, "bramble", 0.8, false)
			pod["role"] = "ranged"
			enemies.append(pod)
	if floor_number >= 4:
		var ton_pos := Vector2i(8, 5)
		walls.erase(ton_pos)
		if enemy_at(ton_pos) < 0:
			var mite := _make_enemy(ton_pos, "mite", 1.1, true)
			mite["role"] = "caller"
			enemies.append(mite)
	# Boss on the final floor. The endless gallery instead posts a warden every fourth landing.
	if dungeon_id == 4 and floor_number > 0 and floor_number % 4 == 0:
		var gate_pos := Vector2i(10, 5)
		walls.erase(gate_pos)
		enemies.clear()
		var gate := _make_enemy(gate_pos, "warden", 1.15, true)
		gate.hp = 28 ## ESTIMATE gallery landing
		gate.max_hp = 28
		gate.phase = 1
		gate.state = "boss"
		enemies.append(gate)
		note("A gallery landing. The warden holds the stair. ESTIMATE.")
	elif floor_number >= max_floors:
		var meta := dungeon_meta()
		var boss_pos := Vector2i(10, 5)
		walls.erase(boss_pos)
		# Replace living foes with the boss gate.
		enemies.clear()
		var boss := _make_enemy(boss_pos, str(meta.boss_kind), 1.15, true)
		boss.hp = int(meta.boss_hp)
		boss.max_hp = int(meta.boss_hp)
		boss.phase = 1
		boss.windup = 0
		boss.state = "boss"
		if dungeon_id == 4:
			boss.kind = "warden"
			boss.hp = 40 ## ESTIMATE gallery warden
			boss.max_hp = 40
		enemies.append(boss)
		for tagged in room_tags.keys():
			if str(room_tags[tagged]) == "house":
				room_tags[tagged] = "corridor"
		if dungeon_id == 4:
			note("Gallery floor — the warden blocks the way. ESTIMATE.")
		else:
			note("Boss floor — %s blocks the way out of %s." % [str(meta.get("boss_name", "the warden")), meta.name])
	if dungeon_id == 4:
		bonus_depth = maxi(bonus_depth, floor_number)
	nut = Vector2i(3, 5)
	walls.erase(nut)
	if nut == item or nut == stove or nut == stairs:
		nut = Vector2i(4, 5)
		walls.erase(nut)
	enemy_actions = 0
	_mark_sight()
	_push_legacy()

func _carve_room(room: Rect2i) -> void:
	for y in range(room.position.y, room.position.y + room.size.y):
		for x in range(room.position.x, room.position.x + room.size.x):
			var p := Vector2i(x, y)
			if p.x <= 0 or p.y <= 0 or p.x >= SIZE.x - 1 or p.y >= SIZE.y - 1:
				continue
			walls.erase(p)
			room_tags[p] = "corridor"

func _carve_line(a: Vector2i, b: Vector2i) -> void:
	var p := a
	walls.erase(p)
	while p != b:
		if p.x != b.x:
			p.x += 1 if b.x > p.x else -1
		elif p.y != b.y:
			p.y += 1 if b.y > p.y else -1
		if p.x > 0 and p.y > 0 and p.x < SIZE.x - 1 and p.y < SIZE.y - 1:
			walls.erase(p)
			if not room_tags.has(p):
				room_tags[p] = "corridor"

func _count_open_neighbors(cell: Vector2i) -> int:
	var n := 0
	for d in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		if not is_wall(cell + d):
			n += 1
	return n

func note(value: String) -> void:
	message = value
	history.push_front(value)
	if history.size() > 4:
		history.pop_back()

func idle(_seconds: float) -> void:
	pass

func is_wall(p: Vector2i) -> bool:
	return p.x < 0 or p.y < 0 or p.x >= SIZE.x or p.y >= SIZE.y or walls.has(p)

func enemy_alive() -> bool:
	return alive_enemy_count() > 0

func distance(a: Vector2i, b: Vector2i) -> int:
	# Manhattan retained for path costs; adjacency uses chebyshev.
	return absi(a.x - b.x) + absi(a.y - b.y)

func chebyshev(a: Vector2i, b: Vector2i) -> int:
	return maxi(absi(a.x - b.x), absi(a.y - b.y))

func is_step(dir: Vector2i) -> bool:
	return maxi(absi(dir.x), absi(dir.y)) == 1

func partner_follow_step(previous: Vector2i) -> void:
	# ESTIMATE partner AI. Hale lags. Wren fetches a nut when hunger is loud.
	if partner_id == "wren" and wren_order == "stay":
		return
	if partner_id == "wren" and wren_order == "follow" and energy < 25 and nut.x >= 0:
		var fetch: Vector2i = _step_toward(follower, nut, [player])
		if fetch != follower and enemy_at(fetch) < 0:
			follower = fetch
			note("Wren darts toward the nut. Eat.")
		return
	if partner_id == "wren" and wren_order == "guard" and distance(follower, player) <= 2:
		return
	if partner_id == "wren" and wren_order == "lure":
		var quarry: Dictionary = primary_enemy()
		if not quarry.is_empty() and distance(follower, quarry.pos) <= 2:
			return
		if not quarry.is_empty():
			var lure: Vector2i = _step_toward(follower, quarry.pos, [player])
			if lure != follower and enemy_at(lure) < 0:
				follower = lure
			return
	if partner_id == "hale":
		if distance(follower, player) <= 2:
			return
		var step := _step_toward(follower, player, [player])
		if step != follower:
			follower = step
		return
	if previous != player and not is_wall(previous) and enemy_at(previous) < 0:
		follower = previous
		return
	if distance(follower, player) > 1:
		var step2 := _step_toward(follower, player, [player])
		if step2 != follower and enemy_at(step2) < 0:
			follower = step2

func _step_toward(from: Vector2i, to: Vector2i, blocked: Array) -> Vector2i:
	var best := from
	var best_d := distance(from, to)
	for d in STEP_DIRS:
		var n: Vector2i = from + d
		if is_wall(n) or n in blocked:
			continue
		var dd := distance(n, to)
		if dd < best_d:
			best_d = dd
			best = n
	return best

func _all_bosses_cleared() -> bool:
	for d in DUNGEONS:
		if int(d.id) == 4:
			continue
		if not boss_cleared.get(int(d.id), false):
			return false
	return true

func _spring_trap(cell: Vector2i) -> void:
	var kind := str(traps.get(cell, ""))
	traps.erase(cell)
	known_traps.erase(cell)
	match kind:
		"spike":
			hp = maxi(0, hp - 3)
			note("Spike trap! −3 HP.")
		"hunger":
			energy = maxi(0, energy - 15)
			note("Hunger trap drains you (−15 EN).")
		"alarm":
			for i in range(enemies.size()):
				enemies[i]["atb"] = float(ATB_LIMIT)
			note("Alarm trap! Enemies surge.")
		_:
			note("A trap clicks harmlessly.")

func _trigger_monster_house(entrance: Vector2i) -> void:
	## ESTIMATE fairness: floor 1 rushes one, floor 2 rushes two, later floors three. The entrance stays open.
	room_tags[player] = "junction"
	var cap := 1 if floor_number <= 1 else 2 ## ESTIMATE: deeper floors still rush two, not a mob
	if alive_enemy_count() >= 4:
		cap = 0
	elif alive_enemy_count() >= 3:
		cap = mini(cap, 1)
	var spawned := 0
	for d in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN, Vector2i(1, 1), Vector2i(-1, 1), Vector2i(1, -1), Vector2i(-1, -1)]:
		var p: Vector2i = player + d
		if p == entrance or p == stairs or p == item or p == stove:
			continue
		if is_wall(p) or enemy_at(p) >= 0 or p == follower:
			continue
		enemies.append(_make_enemy(p, "cinderling", 1.05, false))
		spawned += 1
		if spawned >= cap:
			break
	note("The den wakes. %d cinderlings rush in." % spawned)

func _boss_name(kind: String) -> String:
	for d in DUNGEONS:
		if str(d.boss_kind) == kind:
			return str(d.boss_name)
	return "The foe"

func _migrate_partner(raw: String) -> String:
	if PARTNER_MIGRATION.has(raw):
		return str(PARTNER_MIGRATION[raw])
	if raw in ["wren", "hale", "ivo"]:
		return raw
	return "wren"

func _migrate_items(raw) -> Array:
	var out: Array = []
	if typeof(raw) != TYPE_ARRAY:
		return out
	for item_id in raw:
		var name := str(item_id)
		out.append(str(ITEM_MIGRATION.get(name, name)))
	return out

func _reveal_nearby_traps() -> void:
	for cell in traps.keys():
		if chebyshev(cell, player) <= 1:
			known_traps[cell] = str(traps[cell])

func save_game(path: String = SAVE_PATH) -> bool:
	var payload := {
		"version": SAVE_VERSION,
		"seed": run_seed,
		"status": status,
		"dungeon_id": dungeon_id,
		"floor": floor_number,
		"hp": hp,
		"energy": energy,
		"bottles": bottles,
		"money": money,
		"inventory": inventory.duplicate(),
		"storage": storage.duplicate(),
		"hook": hook_durability,
		"coat": coat_durability,
		"xp": xp,
		"level": level,
		"boss_cleared": boss_cleared.duplicate(),
		"partner": partner_id,
		"wren_order": wren_order,
		"hook_bonus": hook_bonus,
		"hook_affix": hook_affix,
		"coat_guard": coat_guard,
		"player": [player.x, player.y],
		"follower": [follower.x, follower.y],
		"poison": poison,
		"sleep": sleep_turns,
		"confusion": confusion,
		"gear_rank": gear_rank,
		"hard_mode": hard_mode,
		"bonus_depth": bonus_depth,
		"tutorial_step": tutorial_step,
		"tutorial_done": tutorial_done,
		"run_kills": run_kills,
		"run_hurt": run_hurt,
		"lowest_energy": lowest_energy,
		"wren_level": wren_level,
		"team_meter": team_meter,
		"best_floor": best_floor,
		"forge_stock": forge_stock.duplicate(),
	}
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(payload, "\t"))
	f.close()
	note("Game saved.")
	return true

func _json_skip(state: Dictionary) -> void:
	var text := str(state.s)
	var i := int(state.i)
	while i < text.length():
		var c := text.substr(i, 1)
		if c != " " and c != "\t" and c != "\n" and c != "\r":
			break
		i += 1
	state.i = i

func _json_literal(state: Dictionary, word: String) -> bool:
	var text := str(state.s)
	var i := int(state.i)
	if text.substr(i, word.length()) != word:
		return false
	state.i = i + word.length()
	return true

func _json_string(state: Dictionary) -> bool:
	var text := str(state.s)
	var i := int(state.i)
	if i >= text.length() or text.substr(i, 1) != "\"":
		return false
	i += 1
	while i < text.length():
		var c := text.substr(i, 1)
		if c == "\\":
			i += 2
			continue
		if c == "\"":
			state.i = i + 1
			return true
		i += 1
	return false

func _json_number(state: Dictionary) -> bool:
	var text := str(state.s)
	var i := int(state.i)
	var start := i
	if i < text.length() and text.substr(i, 1) == "-":
		i += 1
	var digits := false
	while i < text.length() and text.substr(i, 1) >= "0" and text.substr(i, 1) <= "9":
		digits = true
		i += 1
	if i < text.length() and text.substr(i, 1) == ".":
		i += 1
		while i < text.length() and text.substr(i, 1) >= "0" and text.substr(i, 1) <= "9":
			digits = true
			i += 1
	if not digits or i == start:
		return false
	if i < text.length() and (text.substr(i, 1) == "e" or text.substr(i, 1) == "E"):
		i += 1
		if i < text.length() and (text.substr(i, 1) == "+" or text.substr(i, 1) == "-"):
			i += 1
		var exp := false
		while i < text.length() and text.substr(i, 1) >= "0" and text.substr(i, 1) <= "9":
			exp = true
			i += 1
		if not exp:
			return false
	state.i = i
	return true

func _json_value(state: Dictionary) -> bool:
	_json_skip(state)
	var text := str(state.s)
	var i := int(state.i)
	if i >= text.length():
		return false
	var c := text.substr(i, 1)
	if c == "{":
		return _json_object(state)
	if c == "[":
		return _json_array(state)
	if c == "\"":
		return _json_string(state)
	if c == "t":
		return _json_literal(state, "true")
	if c == "f":
		return _json_literal(state, "false")
	if c == "n":
		return _json_literal(state, "null")
	return _json_number(state)

func _json_object(state: Dictionary) -> bool:
	var text := str(state.s)
	state.i = int(state.i) + 1
	_json_skip(state)
	if int(state.i) < text.length() and text.substr(int(state.i), 1) == "}":
		state.i = int(state.i) + 1
		return true
	while true:
		_json_skip(state)
		if not _json_string(state):
			return false
		_json_skip(state)
		if int(state.i) >= text.length() or text.substr(int(state.i), 1) != ":":
			return false
		state.i = int(state.i) + 1
		if not _json_value(state):
			return false
		_json_skip(state)
		if int(state.i) >= text.length():
			return false
		var c := text.substr(int(state.i), 1)
		state.i = int(state.i) + 1
		if c == "}":
			return true
		if c != ",":
			return false
	return false

func _json_array(state: Dictionary) -> bool:
	var text := str(state.s)
	state.i = int(state.i) + 1
	_json_skip(state)
	if int(state.i) < text.length() and text.substr(int(state.i), 1) == "]":
		state.i = int(state.i) + 1
		return true
	while true:
		if not _json_value(state):
			return false
		_json_skip(state)
		if int(state.i) >= text.length():
			return false
		var c := text.substr(int(state.i), 1)
		state.i = int(state.i) + 1
		if c == "]":
			return true
		if c != ",":
			return false
	return false

func _read_save_object(text: String):
	var trimmed := text.strip_edges()
	var state := {"i": 0, "s": trimmed}
	if not _json_value(state):
		return null
	_json_skip(state)
	if int(state.i) != trimmed.length():
		return null
	# The scanner already proved this is JSON, so the engine parser will not error.
	var data = JSON.parse_string(trimmed)
	if typeof(data) != TYPE_DICTIONARY:
		return null
	return data

func load_game(path: String = SAVE_PATH) -> bool:
	if path == SAVE_PATH and not FileAccess.file_exists(path) and FileAccess.file_exists(LEGACY_SAVE_PATH):
		path = LEGACY_SAVE_PATH
	if not FileAccess.file_exists(path):
		note("No save found.")
		return false
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return false
	var data = _read_save_object(f.get_as_text())
	f.close()
	if typeof(data) != TYPE_DICTIONARY:
		note("Save corrupt.")
		return false
	var ver := int(data.get("version", 1))
	if ver < 1 or ver > SAVE_VERSION:
		note("Save corrupt.")
		return false
	if data.has("inventory") and typeof(data["inventory"]) != TYPE_ARRAY:
		note("Save corrupt.")
		return false
	if data.has("storage") and typeof(data["storage"]) != TYPE_ARRAY:
		note("Save corrupt.")
		return false
	var next_status := str(data.get("status", "town"))
	if next_status not in ["town", "playing", "won", "lost"]:
		note("Save corrupt.")
		return false
	run_seed = int(data.get("seed", 42))
	status = next_status
	dungeon_id = int(data.get("dungeon_id", 0))
	floor_number = int(data.get("floor", 1))
	hp = int(data.get("hp", MAX_HP))
	energy = int(data.get("energy", 100))
	bottles = int(data.get("bottles", 1))
	money = int(data.get("money", 50))
	inventory = _migrate_items(data.get("inventory", []))
	storage = _migrate_items(data.get("storage", []))
	hook_durability = int(data.get("hook", data.get("claw", HOOK_MAX)))
	coat_durability = int(data.get("coat", data.get("saddle", COAT_MAX)))
	xp = int(data.get("xp", 0))
	level = int(data.get("level", 1))
	boss_cleared = {}
	var raw_bosses = data.get("boss_cleared", {})
	if typeof(raw_bosses) == TYPE_DICTIONARY:
		for boss_key in raw_bosses.keys():
			boss_cleared[int(boss_key)] = bool(raw_bosses[boss_key])
	partner_id = _migrate_partner(str(data.get("partner", "wren")))
	wren_order = str(data.get("wren_order", "follow"))
	if wren_order not in ["follow", "guard", "lure", "stay", "sync", "cover"]:
		wren_order = "follow"
	hook_bonus = int(data.get("hook_bonus", 0))
	hook_affix = str(data.get("hook_affix", ""))
	coat_guard = int(data.get("coat_guard", 0))
	poison = int(data.get("poison", 0))
	sleep_turns = int(data.get("sleep", 0))
	confusion = int(data.get("confusion", 0))
	gear_rank = int(data.get("gear_rank", mini(3, boss_cleared.size())))
	hard_mode = bool(data.get("hard_mode", false))
	bonus_depth = int(data.get("bonus_depth", 0))
	tutorial_step = int(data.get("tutorial_step", 0))
	tutorial_done = bool(data.get("tutorial_done", false))
	run_kills = int(data.get("run_kills", 0))
	run_hurt = int(data.get("run_hurt", 0))
	lowest_energy = int(data.get("lowest_energy", energy))
	wren_level = maxi(1, int(data.get("wren_level", 1)))
	team_meter = clampi(int(data.get("team_meter", 0)), 0, TEAM_NEED)
	best_floor = maxi(best_floor, int(data.get("best_floor", 0)))
	forge_stock.clear()
	var raw_stock = data.get("forge_stock", {})
	if typeof(raw_stock) == TYPE_DICTIONARY:
		for stock_key in raw_stock.keys():
			forge_stock[str(stock_key)] = int(raw_stock[stock_key])
	var loaded_status := status
	if status == "playing" and dungeon_id >= 1:
		if dungeon_id == 4:
			max_floors = 4 ## ESTIMATE bonus depth
		else:
			max_floors = int(dungeon_meta().floors)
		generate_floor()
		_restore_actor(data, "player", true)
		_restore_actor(data, "follower", false)
	else:
		go_town()
		if loaded_status == "won":
			status = "won"
	note("Save loaded.")
	return true

func _restore_actor(data: Dictionary, key: String, is_player: bool) -> void:
	## Schema v3 and older omit the cell. v4 restores it when the floor still has that tile open.
	if not data.has(key) or typeof(data[key]) != TYPE_ARRAY:
		return
	var raw: Array = data[key]
	if raw.size() < 2:
		return
	var cell := Vector2i(int(raw[0]), int(raw[1]))
	if is_wall(cell):
		return
	if is_player:
		if enemy_at(cell) >= 0:
			return
		player = cell
	else:
		if cell == player or enemy_at(cell) >= 0:
			return
		follower = cell

func shop_special() -> String:
	## ESTIMATE shelf. The offered good depends on the journey seed, not a copied shop table.
	var shelf: Array[String] = ["book_sleep", "book_purge", "coat_plate", "nut"]
	return shelf[posmod(run_seed, shelf.size())]

func _cleared_count() -> int:
	var n := 0
	for id in [1, 2, 3]:
		if boss_cleared.get(id, false):
			n += 1
	return n

func _town_line(action: String) -> String:
	var n := _cleared_count()
	match action:
		"talk_smith":
			if n >= 3:
				return "Hale sets the hammer down. \"Three depths, and the hook still holds. Rest. I will mind the stove.\""
			if n >= 1:
				return "Hale nods at the soot on your coat. \"One depth down. Leave the hook if it cracks. I still do not march.\""
			return "Hale taps the stove. \"Leave the hook here if it cracks. I mend. I do not march.\""
		"talk_shop":
			if n >= 2:
				return "The stall keeper lowers her voice. \"The shelf is thin. Take oil if you are going under again.\""
			return "The stall keeper counts coins. \"Dew, nuts, and whatever the shelf picked this morning.\""
		"talk_store":
			if n >= 1:
				return "The chest clerk taps a slate. \"I kept what you stored. The depths do not give it back themselves.\""
			return "The chest clerk nods. \"Bracket keys put a thing in, and take a thing out. The town keeps it.\""
		_:
			return "Pip's Rest is quiet."

func _tag_floor_events() -> void:
	var theme := theme_id()
	if theme == "crystal_depths":
		_tag_open(Vector2i(5, 7), "well")
		_tag_open(Vector2i(9, 6), "lore")
	elif theme == "ember_sanctuary":
		_tag_open(Vector2i(5, 7), "kiln")
		_tag_open(Vector2i(4, 8), "lore")
	else:
		_tag_open(Vector2i(5, 7), "echo")
		_tag_open(Vector2i(6, 8), "lore")
	_tag_open(Vector2i(8, 4), "vault")
	_plant_secret_wall()

func _tag_open(cell: Vector2i, tag: String) -> void:
	if is_wall(cell) or cell == player or cell == follower or cell == stairs or cell == stove or cell == item or cell == nut:
		return
	if room_tags.get(cell, "") in ["house", "shrine", "secret"]:
		return
	room_tags[cell] = tag

var secret_walls: Dictionary = {}
var floor_curse: String = ""
var hunger_ward: int = 0 ## ESTIMATE steps of softer hunger
var ice_tiles: Dictionary = {}
var fire_tiles: Dictionary = {}
var seen_cells: Dictionary = {}

func _plant_secret_wall() -> void:
	secret_walls.clear()
	for y in range(2, SIZE.y - 2):
		for x in range(2, SIZE.x - 2):
			var cell := Vector2i(x, y)
			if is_wall(cell) and _count_open_neighbors(cell) >= 1 and cell != stairs:
				secret_walls[cell] = true
				return

func _apply_floor_curse() -> void:
	ice_tiles.clear()
	fire_tiles.clear()
	if floor_number < 2 or status != "playing":
		floor_curse = ""
		_mark_sight()
		return
	match theme_id():
		"crystal_depths":
			floor_curse = "slip"
			energy = maxi(0, energy - 1)
			_plant_ice()
			note("Cursed floor: the crystal slicks the ground. Ice slides you one tile. −1 EN. ESTIMATE.")
		"ember_sanctuary":
			floor_curse = "scorch"
			energy = maxi(0, energy - 2)
			_plant_fire()
			note("Cursed floor: the kiln drinks 2 energy. Fire spreads off the road. ESTIMATE.")
		_:
			floor_curse = "dim"
			if hp > 8:
				hp -= 1
			note("Cursed floor: the lantern dims. You see %d tiles. −1 HP. ESTIMATE." % SIGHT_RADIUS)
	if floor_curse == "dim":
		seen_cells.clear()
	_mark_sight()

func _road_cell(cell: Vector2i) -> bool:
	## The sweep walks the spine and the two columns. Curses stay off that road.
	return cell.y == 3 or cell.x == 2 or cell.x == 10 or cell == stairs or cell == stove or cell == player or cell == item or cell == nut

func _plant_ice() -> void:
	for cell in [Vector2i(6, 6), Vector2i(8, 6), Vector2i(4, 7)]:
		if not is_wall(cell) and not _road_cell(cell) and not traps.has(cell):
			ice_tiles[cell] = true

func _plant_fire() -> void:
	for cell in [Vector2i(7, 7), Vector2i(9, 6)]:
		if not is_wall(cell) and not _road_cell(cell) and not traps.has(cell):
			fire_tiles[cell] = true

func _spread_fire() -> void:
	if floor_curse != "scorch" or fire_tiles.size() >= 6:
		return
	var keys: Array = fire_tiles.keys()
	if keys.is_empty():
		return
	var origin: Vector2i = keys[posmod(turns, keys.size())]
	for dir in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		var nxt: Vector2i = origin + dir
		if is_wall(nxt) or fire_tiles.has(nxt) or _road_cell(nxt) or nxt.y < 6:
			continue
		fire_tiles[nxt] = true
		return

func _mark_sight() -> void:
	if floor_curse != "dim":
		for y in range(SIZE.y):
			for x in range(SIZE.x):
				seen_cells[Vector2i(x, y)] = true
		return
	for y in range(SIZE.y):
		for x in range(SIZE.x):
			var cell := Vector2i(x, y)
			if chebyshev(cell, player) <= SIGHT_RADIUS:
				seen_cells[cell] = true

func in_sight(cell: Vector2i) -> bool:
	if floor_curse != "dim":
		return true
	return seen_cells.has(cell)

func _slide_open(cell: Vector2i) -> bool:
	return not is_wall(cell) and enemy_at(cell) < 0 and cell != follower

func _player_cornered() -> bool:
	var open_n := 0
	var foes := 0
	for dir in STEP_DIRS:
		var nxt: Vector2i = player + dir
		if enemy_at(nxt) >= 0:
			foes += 1
		elif not is_wall(nxt) and nxt != follower:
			open_n += 1
	return open_n <= 1 or foes >= 2

func _wren_react(action: String) -> void:
	## ESTIMATE. Wren only does this once she has a second level, so a fresh run is unchanged.
	if wren_level < 2 or partner_id != "wren" or status != "playing":
		return
	if chebyshev(follower, player) > 1:
		return
	if action != "heal" and hp > 0 and hp <= 6 and team_meter >= 40:
		team_meter -= 40
		hp = mini(MAX_HP, hp + 4) ## ESTIMATE: she spends the link, not your dew
		note("Wren steadies you from the link. +4 HP. ESTIMATE.")
	if _player_cornered() and wren_cover <= 0:
		wren_cover = 1
		note("Wren steps into the corner and braces. ESTIMATE.")

func _record_board() -> void:
	if dungeon_id != 4 or floor_number <= 0:
		return
	bonus_depth = maxi(bonus_depth, floor_number)
	best_floor = maxi(best_floor, floor_number)
	var path := "user://ashlantern_board.json"
	var rows: Array = []
	if FileAccess.file_exists(path):
		var old := FileAccess.open(path, FileAccess.READ)
		if old != null:
			var parsed = JSON.parse_string(old.get_as_text())
			old.close()
			if typeof(parsed) == TYPE_DICTIONARY and parsed.has("rows"):
				rows = parsed["rows"]
	rows.append({"floor": floor_number, "seed": run_seed})
	rows.sort_custom(func(a, b): return int(a.get("floor", 0)) > int(b.get("floor", 0)))
	if rows.size() > 5:
		rows = rows.slice(0, 5)
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return
	file.store_string(JSON.stringify({"best": best_floor, "rows": rows}))
	file.close()

func _load_board() -> void:
	var path := "user://ashlantern_board.json"
	if not FileAccess.file_exists(path):
		return
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		return
	var parsed = JSON.parse_string(file.get_as_text())
	file.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		best_floor = maxi(best_floor, int(parsed.get("best", 0)))

func _lore_note() -> String:
	match theme_id():
		"crystal_depths":
			return "A glass slip reads: the depths keep what the lantern forgets. Wren sniffs the cold."
		"ember_sanctuary":
			return "A kiln tag reads: the last fire was banked, not killed. Carry water, not pride."
		_:
			return "A soot-stained scrap reads: Pip's Rest was a crossroads. The hollow ate the other three roads."

var forge_stock: Dictionary = {} ## material name -> count. ESTIMATE dungeon metals.

func _material_name() -> String:
	match theme_id():
		"crystal_depths":
			return "prism_shard"
		"ember_sanctuary":
			return "kiln_scale"
		_:
			return "cinder_chip"

func _gain_material() -> void:
	var name := _material_name()
	forge_stock[name] = int(forge_stock.get(name, 0)) + 1

func _forge_preview() -> String:
	var lines := "Forge. Two matching metals. 8 coins. Sharpness hook +1, guard +1, element affix, or hunger ward 8 steps. Cap %d. ESTIMATE." % gear_cap()
	if forge_stock.is_empty():
		return lines + " No metal yet. Clear a floor to find some."
	var detail := ""
	for key in forge_stock.keys():
		var count := int(forge_stock[key])
		var next := hook_bonus + 1 if count >= 2 else hook_bonus
		detail += " %s x%d -> hook +%d." % [key, count, next]
	return lines + detail

func _forge_craft(action: String) -> bool:
	if action == "forge_look":
		note(_forge_preview())
		return false
	var result := "sharp"
	if action == "forge_fuse_guard":
		result = "guard"
	elif action == "forge_fuse_element":
		result = "element"
	elif action == "forge_fuse_hunger":
		result = "hunger"
	elif action != "forge_fuse":
		return false
	if status != "town" and player != stove:
		note("Fuse at the stove, or ask Hale in town.")
		return false
	var picked := ""
	for key in forge_stock.keys():
		if int(forge_stock[key]) >= 2:
			picked = str(key)
			break
	if picked == "":
		note(_forge_preview())
		return false
	if result == "sharp" and hook_bonus >= gear_cap():
		note("The hook is at its cap (%d). ESTIMATE." % gear_cap())
		return false
	if money < 8:
		note("Fusion costs 8 coins. You have %d." % money)
		return false
	forge_stock[picked] = int(forge_stock[picked]) - 2
	money -= 8
	if result == "guard":
		coat_guard += 1
		note("Fused 2 %s into a guard plate. Coat ward +1. ESTIMATE." % picked)
	elif result == "element":
		hook_affix = picked.trim_suffix("_chip").trim_suffix("_shard").trim_suffix("_scale")
		if hook_affix == "cinder" or hook_affix == "prism" or hook_affix == "kiln":
			pass
		note("Fused 2 %s. The hook takes a %s affix. ESTIMATE." % [picked, hook_affix])
	elif result == "hunger":
		hunger_ward += 8
		note("Fused 2 %s into a hunger ward. %d softer steps. ESTIMATE." % [picked, hunger_ward])
	else:
		hook_bonus += 1
		note("Fused 2 %s. Hook bonus is now +%d. ESTIMATE." % [picked, hook_bonus])
	return true

func gear_cap() -> int:
	## ESTIMATE: one forge step at the start, one more for each cleared dungeon, never above 3.
	return mini(3, 1 + gear_rank)

func act(action: String, direction: Vector2i = Vector2i.ZERO) -> bool:
	# Town hub actions (V1). A finished run stays in the hub with status won.
	var in_hub := status == "town" or status == "won"
	if action == "talk_smith" or action == "talk_shop" or action == "talk_store":
		note(_town_line(action))
		return false
	if action == "order_stay":
		wren_order = "stay"
		note("Wren sits. She will not follow until you call her.")
		_advance_tutorial(action)
		return false
	if action == "tutorial_skip":
		tutorial_done = true
		tutorial_step = -1
		note("Tutorial skipped. The save remembers that.")
		return false
	if action == "set_hard":
		hard_mode = not hard_mode
		note("Harder rules %s. ESTIMATE: hunger and blows hit harder." % ("on" if hard_mode else "off"))
		return false
	if action == "enter_bonus":
		return enter_bonus()
	if action == "return_town":
		return _return_to_town()
	if in_hub:
		if action == "enter_1":
			return enter_dungeon(1)
		if action == "enter_2":
			return enter_dungeon(2)
		if action == "enter_3":
			return enter_dungeon(3)
		if action == "store_item" or action == "take_item":
			pass
		elif action == "save":
			return save_game()
		elif action == "load":
			return load_game()
		elif action == "rest":
			hp = MAX_HP
			energy = 100
			hook_durability = HOOK_MAX
			coat_durability = COAT_MAX
			if bottles < 2:
				bottles += 1 ## ESTIMATE: Hale sends you out with a spare dew
			note("You rest in Pip's Rest. Hale mends your gear. ESTIMATE.")
			return true
		elif action == "buy_nut":
			if money < 10:
				note("A nut costs 10.")
				return false
			if inventory.size() >= INV_CAP:
				note("Inventory full.")
				return false
			money -= 10
			inventory.append("nut")
			note("Bought a nut for 10. ESTIMATE price.")
			return true
		elif action == "buy_spark":
			if inventory.has("book_spark"):
				note("You already carry a spark book.")
				return false
			if money < 28 or inventory.size() >= INV_CAP:
				note("A spark book costs 28, and you need room.")
				return false
			money -= 28
			inventory.append("book_spark")
			note("Bought a spark book for 28. ESTIMATE price.")
			return true
		elif action == "buy_special":
			var goods := shop_special()
			var price := 22 ## ESTIMATE
			if inventory.has(goods) and goods != "nut":
				note("You already carry today's %s." % goods)
				return false
			if money < price or inventory.size() >= INV_CAP:
				note("Today's good costs %d, and you need room." % price)
				return false
			money -= price
			inventory.append(goods)
			note("Bought %s for %d. ESTIMATE. The shelf changes with the journey." % [goods, price])
			return true
		elif action == "buy_dew":
			if money < 12:
				note("A dew bottle costs 12.")
				return false
			money -= 12
			bottles += 1
			if inventory.size() < INV_CAP:
				inventory.append("dew")
			note("Bought a dew bottle for 12. ESTIMATE price.")
			return true
		elif action not in ["store_item", "take_item", "cycle_partner", "rest", "buy_dew", "buy_nut", "buy_spark"]:
			note("Pip's Rest. 1–3 enter a dungeon. Chest, save, and Wren are here.")
			return false
	if status != "playing" and not in_hub:
		return false
	if in_hub and action not in ["store_item", "take_item", "cycle_partner", "enter_1", "enter_2", "enter_3", "save", "load", "rest", "buy_dew", "buy_nut", "buy_spark", "buy_special", "talk_smith", "talk_shop", "talk_store"]:
		return false
	_pull_legacy()
	if sleep_turns > 0 and action in ["move", "attack", "heal", "wait", "forge", "stairs", "book_spark", "book_chill", "book_mend", "book_ward", "book_sleep"]:
		sleep_turns -= 1
		note("Sleep holds you. SLP %d. ESTIMATE." % sleep_turns)
		presented_action = "wait"
		turns += 1
		_tick_hunger_and_status()
		advance_enemies(float(COSTS.get("wait", 25)))
		if hp <= 0:
			_on_defeat()
		_push_legacy()
		return true
	if action == "order_follow" or action == "order_guard" or action == "order_lure":
		wren_order = action.trim_prefix("order_")
		note("Wren takes the %s order." % wren_order)
		_advance_tutorial(action)
		_push_legacy()
		return false
	if action == "order_cover":
		if wren_level < 2:
			note("Wren is not ready to cover you. She needs another level.")
			_push_legacy()
			return false
		wren_order = "cover"
		wren_cover = wren_level ## ESTIMATE: one shouldered hit per level
		note("Wren braces. She will shoulder %d blow%s." % [wren_cover, "" if wren_cover == 1 else "s"])
		_push_legacy()
		return false
	if action == "forge_look" or action.begins_with("forge_fuse"):
		return _forge_craft(action)
	if action == "order_sync":
		if wren_level < 2:
			note("Wren is not ready to strike with you.")
			_push_legacy()
			return false
		wren_order = "sync"
		note("Wren matches your step. The next blow is shared.")
		_push_legacy()
		return false
	if action == "order_mark":
		if wren_level < 3:
			note("Wren cannot mark a floor yet.")
			_push_legacy()
			return false
		for trap_cell in traps.keys():
			known_traps[trap_cell] = true
		note("Wren marks every trap she can smell. Level %d." % wren_level)
		_push_legacy()
		return false
	if action == "face":
		if is_step(direction):
			facing = direction
		_push_legacy()
		return false
	var previous = player
	if action == "move":
		if not is_step(direction):
			_push_legacy()
			return false
		if confusion > 0:
			direction = Vector2i(-direction.x, -direction.y)
		facing = direction
		var target = player + direction
		if is_wall(target):
			if secret_walls.has(target):
				walls.erase(target)
				secret_walls.erase(target)
				note("A loose stone gives way. A hidden pocket opens.")
			else:
				note("Stone blocks the way. No action spent.")
				_push_legacy()
				return false
		var bump := enemy_at(target)
		if bump >= 0:
			facing = direction
			_push_legacy()
			return act("attack")
		if target == follower:
			follower = previous
		player = target
		var slid := false
		if ice_tiles.has(player):
			var slide: Vector2i = player + facing
			if _slide_open(slide):
				player = slide
				slid = true
		if item == player:
			bottles += 1
			inventory.append("dew")
			item = Vector2i(-1, -1)
			note("Dew bottle collected. Press H to heal.")
		elif nut == player:
			inventory.append("nut")
			energy = mini(100, energy + 20) ## ESTIMATE nut hunger restore
			nut = Vector2i(-1, -1)
			note("Nut gathered. Hunger eases (+20 EN).")
		elif stove == player:
			note("Stove here. Press F to forge.")
		elif room_tags.get(player, "") == "secret":
			secrets_known[player] = true
			if inventory.size() < INV_CAP:
				inventory.append("???")
				note("Secret cache: unidentified item (???). Stand on stove to ID.")
			else:
				note("Secret room noted on your map.")
		elif room_tags.get(player, "") == "shrine":
			room_tags[player] = "corridor"
			hp = mini(MAX_HP, hp + 4) ## ESTIMATE
			energy = mini(100, energy + 8) ## ESTIMATE
			note("A quiet shrine. You breathe. +4 HP, +8 EN. ESTIMATE.")
		elif room_tags.get(player, "") == "house":
			_trigger_monster_house(previous)
		elif room_tags.get(player, "") == "echo":
			room_tags[player] = "corridor"
			hook_durability = mini(HOOK_MAX, hook_durability + 6) ## ESTIMATE
			if inventory.size() < INV_CAP and posmod(run_seed + player.x, 2) == 0:
				inventory.append("sealed_bundle")
			note("An echo chamber answers the lantern. The hook steadies (+6). ESTIMATE.")
		elif room_tags.get(player, "") == "well":
			room_tags[player] = "corridor"
			for trap_cell in traps.keys():
				known_traps[trap_cell] = true
			note("A still well shows every trap on this floor. Wren's ears stay up.")
		elif room_tags.get(player, "") == "kiln":
			room_tags[player] = "corridor"
			bottles += 1 ## ESTIMATE
			energy = mini(100, energy + 12)
			note("A banked kiln leaves a dew and a little warmth (+12 EN). ESTIMATE.")
		elif room_tags.get(player, "") == "vault":
			room_tags[player] = "corridor"
			money += 15 ## ESTIMATE
			if inventory.size() < INV_CAP:
				inventory.append("lamp_oil")
			note("A sealed vault. 15 coins and a vial of lamp oil. ESTIMATE.")
		elif room_tags.get(player, "") == "lore":
			room_tags[player] = "corridor"
			if inventory.size() < INV_CAP:
				inventory.append("lore_" + theme_id())
			note(_lore_note())
		elif traps.has(player):
			_spring_trap(player)
		else:
			note("The ice carries you one tile." if slid else "You step; the hollow stirs.")
		_mark_sight()
	elif action == "attack":
		var hit := enemy_at(player + facing)
		if hit >= 0 and hook_durability > 0:
			var dmg := PLAYER_DAMAGE + hook_bonus
			if hook_affix != "":
				dmg += 1 ## bright, cinder, prism, or kiln. ESTIMATE
			var synced := wren_order == "sync" and wren_level >= 2 and chebyshev(follower, player) <= 1
			if synced:
				dmg += mini(2, wren_level) ## ESTIMATE: Wren adds her weight when she is in step
			last_damage = dmg
			last_callout = "COMBO" if synced else ("CRIT" if dmg >= 8 else "HIT")
			if wren_level >= 2 and chebyshev(follower, player) <= 2:
				team_meter = mini(TEAM_NEED, team_meter + 20) ## ESTIMATE link charge
			var before_hp := int(enemies[hit]["hp"])
			enemies[hit]["hp"] = maxi(0, before_hp - dmg)
			hook_durability = maxi(0, hook_durability - 1)
			if int(enemies[hit]["hp"]) <= 0:
				enemies[hit]["atb"] = 0.0
				enemies[hit]["state"] = "dead"
				run_kills += 1
				money += 5 ## ESTIMATE
				xp += 8 ## ESTIMATE
				var leveled := false
				while xp >= level * 20:
					xp -= level * 20
					level += 1
					wren_level += 1
					hp = mini(MAX_HP, hp + 2)
					leveled = true
				note(("Level up! Now Lv%d." % level) if leveled else "Foe falls. The path clears.")
			else:
				note("Lantern strike: %d damage." % dmg)
			_maybe_boss_phase(hit, before_hp)
		elif hit >= 0 and hook_durability <= 0:
			var dmg := 2 ## ESTIMATE: a cracked hook still scrapes
			var before_hp := int(enemies[hit]["hp"])
			enemies[hit]["hp"] = maxi(0, before_hp - dmg)
			if int(enemies[hit]["hp"]) <= 0:
				enemies[hit]["atb"] = 0.0
				enemies[hit]["state"] = "dead"
				run_kills += 1
				money += 5
				note("The cracked hook still fells the foe. ESTIMATE.")
			else:
				note("Cracked hook scrapes for %d. Find a stove. ESTIMATE." % dmg)
			_maybe_boss_phase(hit, before_hp)
		elif hook_durability <= 0:
			note("The lantern hook is cracked. Find a stove.")
			_push_legacy()
			return false
		else:
			last_callout = "MISS"
			last_damage = 0
			note("Your strike meets empty air.")
	elif action == "use_oil":
		if not inventory.has("lamp_oil"):
			note("No lamp oil.")
			_push_legacy()
			return false
		inventory.erase("lamp_oil")
		energy = mini(100, energy + 15) ## ESTIMATE
		note("Lamp oil steadies the hunger (+15 EN). ESTIMATE.")
	elif action == "heal":
		if (bottles <= 0 and inventory.count("dew") + inventory.count("nut") == 0) or hp == MAX_HP:
			note("No healing needed." if hp == MAX_HP else "No dew or nuts left.")
			_push_legacy()
			return false
		if bottles > 0:
			bottles -= 1
			if inventory.has("dew"):
				inventory.erase("dew")
		elif inventory.has("dew"):
			inventory.erase("dew")
		elif inventory.has("nut"):
			inventory.erase("nut")
		var restored = mini(HEAL, MAX_HP - hp)
		hp += restored
		note("Dew restores %d HP." % restored)
	elif action == "forge":
		# ESTIMATE stove recipe: hook_mat restores hook durability.
		if player != stove:
			note("Stand on the stove to forge.")
			_push_legacy()
			return false
		if inventory.has("???"):
			inventory.erase("???")
			inventory.append("hook_mat")
			note("Identified: hook stock.")
		elif inventory.has("sealed_bundle"):
			inventory.erase("sealed_bundle")
			var found := "lamp_oil" if posmod(run_seed + floor_number, 2) == 0 else "wren_charm"
			inventory.append(found)
			note("Identified: %s. ESTIMATE." % found)
		elif inventory.has("wren_charm"):
			inventory.erase("wren_charm")
			wren_level = maxi(wren_level, 2)
			note("The charm teaches Wren to strike with you. ESTIMATE.")
		elif inventory.has("affix_bright"):
			inventory.erase("affix_bright")
			hook_affix = "bright"
			note("The hook takes a bright affix. ESTIMATE.")
		elif inventory.has("coat_plate"):
			inventory.erase("coat_plate")
			coat_durability = COAT_MAX
			coat_guard += 1
			note("The coat takes a plate. ESTIMATE.")
		elif inventory.has("hook_mat") and money >= 10 and hook_bonus < gear_cap():
			inventory.erase("hook_mat")
			money -= 10
			hook_bonus += 1
			hook_durability = HOOK_MAX
			note("Hale's method upgrades the hook. ESTIMATE.")
		elif inventory.has("hook_mat"):
			inventory.erase("hook_mat")
			hook_durability = HOOK_MAX
			note("The lantern hook is whole again.")
		else:
			if inventory.has("dew") or bottles > 0:
				if inventory.has("dew"):
					inventory.erase("dew")
				elif bottles > 0:
					bottles -= 1
				hook_durability = mini(HOOK_MAX, hook_durability + 8)
				note("Stove mends the hook (+8).")
			else:
				hook_durability = mini(HOOK_MAX, hook_durability + 4)
				note("The stove's warmth mends the hook a little (+4). ESTIMATE.")
	elif action == "stairs":
		if player != stairs:
			note("Stand on the glowing stairs to descend.")
			_push_legacy()
			return false
		if dungeon_id == 4 and floor_number % 4 == 0 and enemy_alive():
			note("The warden still holds this landing.")
			_push_legacy()
			return false
		if floor_number >= max_floors and dungeon_id != 4:
			if enemy_alive():
				note("Defeat the boss before the exit opens.")
				_push_legacy()
				return false
			var cleared_name := str(dungeon_meta().name)
			var cleared_id := dungeon_id
			boss_cleared[cleared_id] = true
			gear_rank = mini(3, gear_rank + 1)
			money += 25 ## ESTIMATE clear reward
			go_town()
			if _all_bosses_cleared():
				status = "won"
				note("All three dungeons cleared — V1 loop complete.")
			else:
				note("%s cleared! Back in Pip's Rest." % cleared_name)
		else:
			_gain_material()
			floor_number += 1
			if dungeon_id == 4:
				max_floors = maxi(max_floors, floor_number + 4)
				_record_board()
			generate_floor()
			if dungeon_id == 3:
				energy = mini(100, energy + 32) ## ESTIMATE: Ember floors give a heat-break so the long run stays fair
				hp = mini(MAX_HP, hp + 4) ## ESTIMATE: the same breath steadies a bruised warden
				if floor_number >= max_floors:
					bottles += 2 ## ESTIMATE: the last hearth stocks two dew for the ashhorn
					hook_durability = HOOK_MAX ## ESTIMATE: and mends the hook for that fight
			note("Floor %d/%d. Gear and hunger carry onward." % [floor_number, max_floors])
			_apply_floor_curse()
		_push_legacy()
		return true
	elif action == "wait":
		note("You wait deliberately. The enemy gains progress.")
	elif action == "book_spark":
		if not inventory.has("book_spark"):
			note("No spark book.")
			_push_legacy()
			return false
		inventory.erase("book_spark")
		for i in range(enemies.size()):
			if int(enemies[i]["hp"]) > 0 and chebyshev(enemies[i]["pos"], player) <= 2:
				enemies[i]["hp"] = maxi(0, int(enemies[i]["hp"]) - 8)
		note("Spark book scorches nearby foes! ESTIMATE.")
	elif action == "book_mend":
		if not inventory.has("book_mend"):
			note("No mend book.")
			_push_legacy()
			return false
		inventory.erase("book_mend")
		hook_durability = mini(HOOK_MAX, hook_durability + 8)
		note("Mend book repairs the hook (+8). ESTIMATE.")
	elif action == "book_ward":
		if not inventory.has("book_ward"):
			note("No ward book.")
			_push_legacy()
			return false
		inventory.erase("book_ward")
		coat_guard += 1
		note("Ward book waits on the next blow. ESTIMATE.")
	elif action == "book_purge":
		if not inventory.has("book_purge"):
			note("No purge book.")
			_push_legacy()
			return false
		inventory.erase("book_purge")
		poison = 0
		sleep_turns = 0
		confusion = 0
		note("Purge book clears poison, sleep, and confusion. ESTIMATE.")
	elif action == "book_sleep":
		if not inventory.has("book_sleep"):
			note("No sleep book.")
			_push_legacy()
			return false
		inventory.erase("book_sleep")
		for i in range(enemies.size()):
			if int(enemies[i]["hp"]) > 0 and chebyshev(enemies[i]["pos"], player) <= 2:
				enemies[i]["sleep"] = 3 ## ESTIMATE: the casting round plus two still turns
		note("Sleep book stills nearby foes. ESTIMATE.")
	elif action == "book_chill":
		if not inventory.has("book_chill"):
			note("No chill book.")
			_push_legacy()
			return false
		inventory.erase("book_chill")
		for i in range(enemies.size()):
			if int(enemies[i]["hp"]) > 0:
				enemies[i]["atb"] = 0.0
				enemies[i]["speed"] = maxf(0.5, float(enemies[i]["speed"]) * 0.5)
		note("Chill book slows the pack. ESTIMATE.")
	elif action == "team_strike":
		if wren_level < 2 or team_meter < TEAM_NEED:
			note("The link is not charged. Wren needs level 2 and a full meter. ESTIMATE.")
			_push_legacy()
			return false
		if chebyshev(follower, player) > 1:
			note("Wren needs to be beside you for the link.")
			_push_legacy()
			return false
		var linked := enemy_at(player + facing)
		if linked < 0 or hook_durability <= 0:
			note("The link finds no foe.")
			_push_legacy()
			return false
		team_meter = 0
		var link_dmg := PLAYER_DAMAGE + 4 ## ESTIMATE charged team blow, apart from a normal strike
		last_damage = link_dmg
		last_callout = "LINK"
		var before_link := int(enemies[linked]["hp"])
		enemies[linked]["hp"] = maxi(0, before_link - link_dmg)
		hook_durability = maxi(0, hook_durability - 1)
		if int(enemies[linked]["hp"]) <= 0:
			enemies[linked]["atb"] = 0.0
			enemies[linked]["state"] = "dead"
			run_kills += 1
			money += 5
			note("Wren and Pell land the link. The foe falls. ESTIMATE.")
		else:
			note("Linked blow: %d. ESTIMATE." % link_dmg)
	elif action == "hearth_token" or action == "feather_escape":
		if not inventory.has("hearth_token"):
			note("No hearth token.")
			_push_legacy()
			return false
		inventory.erase("hearth_token")
		go_town()
		note("The hearth token pulls you back to Pip's Rest.")
		_push_legacy()
		return true
	elif action == "cycle_partner":
		# V1 keeps one partner on the journey. Hale and Ivo stay debug-only.
		note("Wren stays. Hale and Ivo are off duty.")
		partner_id = "wren"
		_push_legacy()
		return false
	elif action == "store_item":
		if inventory.is_empty():
			note("Nothing to store.")
			_push_legacy()
			return false
		var moved: String = str(inventory.pop_back())
		storage.append(moved)
		note("Stored %s in the town chest." % moved)
		_push_legacy()
		return false
	elif action == "take_item":
		if storage.is_empty():
			note("Chest is empty.")
			_push_legacy()
			return false
		if inventory.size() >= INV_CAP:
			note("Inventory full.")
			_push_legacy()
			return false
		inventory.append(str(storage.pop_back()))
		note("Took %s from the chest." % inventory[inventory.size() - 1])
		_push_legacy()
		return false
	elif action == "save":
		var ok_s := save_game()
		_push_legacy()
		return ok_s
	elif action == "load":
		var ok_l := load_game()
		_push_legacy()
		return ok_l
	else:
		_push_legacy()
		return false
	if action == "move" and player != previous:
		_reveal_nearby_traps()
	presented_action = action
	turns += 1
	_tick_hunger_and_status()
	_advance_tutorial(action)
	partner_follow_step(previous)
	if turns == 5 and inventory.size() < INV_CAP and not inventory.has("hook_mat"):
		inventory.append("hook_mat")
	advance_enemies(float(COSTS.get(action, 25)))
	_wren_react(action)
	if coat_durability > 0 and hp < MAX_HP:
		pass # placeholder for damage reduction hook
	if hp <= 0:
		_on_defeat()
	_push_legacy()
	return true

func _tick_hunger_and_status() -> void:
	var hunger_drain := 2 if status == "playing" and floor_number >= 2 else 1 ## ESTIMATE: deeper floors bite harder
	if hunger_ward > 0 and status == "playing":
		hunger_ward -= 1
		hunger_drain = maxi(0, hunger_drain - 1) ## ESTIMATE hunger ward
	if dungeon_id == 3 and status == "playing":
		hunger_drain = 1 ## ESTIMATE: Ember's heat is the tax, not a double hunger tick
	if hard_mode and status == "playing":
		hunger_drain += 1 ## ESTIMATE
	var before_hp := hp
	energy = maxi(0, energy - hunger_drain)
	lowest_energy = mini(lowest_energy, energy)
	if energy == 0:
		hp = maxi(0, hp - 1)
		note("Starving. Wren whines and the dark takes 1 HP.")
	elif energy == 20:
		note(message + " Wren's ears flatten.")
	if poison > 0 and status == "playing":
		hp = maxi(0, hp - 1) ## ESTIMATE
		poison -= 1
		note("Poison bites. PSN %d. Wren wrinkles her nose. ESTIMATE." % poison)
	if confusion > 0:
		confusion -= 1
	if status == "playing" and fire_tiles.has(player):
		energy = maxi(0, energy - 1) ## ESTIMATE: standing in the kiln's fire
		note("The flame licks the lantern. −1 EN. ESTIMATE.")
	if status == "playing":
		_spread_fire()
	run_hurt += maxi(0, before_hp - hp)

func _maybe_boss_phase(index: int, before_hp: int) -> void:
	var foe: Dictionary = enemies[index]
	if str(foe.get("kind", "")) not in BOSS_KINDS and str(foe.get("state", "")) != "boss":
		return
	var max_hp := int(foe.get("max_hp", before_hp))
	if max_hp <= 0:
		return
	var now := int(foe.get("hp", 0))
	var phase := int(foe.get("phase", 1))
	if phase < 2 and now > 0 and now * 2 <= max_hp and before_hp * 2 > max_hp:
		foe["phase"] = 2
		foe["windup"] = 1
		foe["speed"] = float(foe.get("speed", 1.0)) * 1.15 ## ESTIMATE
		enemies[index] = foe
		note("The foe rears back. A second phase is coming. ESTIMATE.")

func _advance_tutorial(action: String) -> void:
	if tutorial_done or tutorial_step <= 0:
		return
	var step := tutorial_step
	if step == 1 and action == "move":
		tutorial_step = 2
	elif step == 2 and action == "attack":
		tutorial_step = 3
	elif step == 3:
		tutorial_step = 4
	elif step == 4 and (known_traps.size() > 0 or "trap" in message.to_lower()):
		tutorial_step = 5
	elif step == 5 and (action == "heal" or "collected" in message.to_lower() or "gathered" in message.to_lower() or inventory.has("dew")):
		tutorial_step = 6
	elif step == 6 and (player == stairs or action == "stairs"):
		tutorial_step = 7
	elif step == 7 and action.begins_with("order_"):
		tutorial_step = -1
		tutorial_done = true

func enter_bonus() -> bool:
	if status != "won" and not _all_bosses_cleared():
		note("Clear the three dungeons before the gallery.")
		return false
	dungeon_id = 4
	floor_number = 1
	max_floors = 99 ## ESTIMATE endless gallery. A warden waits on every fourth landing.
	status = "playing"
	turns = 0
	_load_board()
	if hard_mode:
		note("The ash gallery opens under harder rules. It does not end. Best floor %d. ESTIMATE." % best_floor)
	else:
		note("The ash gallery opens and does not end. Best floor %d. ESTIMATE." % best_floor)
	generate_floor()
	return true

func tutorial_line() -> String:
	match tutorial_step:
		1:
			return "Tutorial: move with WASD or the pad. Backspace skips."
		2:
			return "Tutorial: bump a foe to strike."
		3:
			return "Tutorial: hunger falls every step. Eat before it empties."
		4:
			return "Tutorial: step beside a marked tile to learn the trap."
		5:
			return "Tutorial: pick up dew, or press H to drink."
		6:
			return "Tutorial: stand on the stairs and take them."
		7:
			return "Tutorial: order Wren to follow, guard, or lure."
		_:
			return ""

func campaign_fingerprint() -> String:
	var inv := ",".join(inventory)
	var box := ",".join(storage)
	var bosses := ""
	for key in boss_cleared.keys():
		bosses += "%s:%s;" % [str(key), str(boss_cleared[key])]
	return "st%s|d%d|f%d|hp%d|en%d|$%d|inv%s|box%s|hk%d|ct%d|hb%d|af%s|cg%d|sd%d|p%d,%d|tut%d|g%d|psn%d|hard%s|%s" % [
		status, dungeon_id, floor_number, hp, energy, money, inv, box,
		hook_durability, coat_durability, hook_bonus, hook_affix, coat_guard, run_seed,
		player.x, player.y, tutorial_step, gear_rank, poison, "1" if hard_mode else "0", bosses
	]

func play_campaign_slice() -> void:
	## A short town-and-dungeon run used by the save tests and the web reload probe.
	start(42, true)
	act("rest")
	act("buy_nut")
	act("store_item")
	act("enter_1")
	act("move", Vector2i.RIGHT)
	act("move", Vector2i.RIGHT)
	hook_bonus = 1
	hook_affix = "bright"
	coat_guard = 1
	tutorial_step = 4

func summary_lines() -> PackedStringArray:
	return PackedStringArray([
		"Kills %d   hurt %d   lowest EN %d" % [run_kills, run_hurt, lowest_energy],
		"Gear rank %d   hard %s   gallery floor %d" % [gear_rank, "on" if hard_mode else "off", bonus_depth],
	])

func fuzz_steps(seed_value: int, count: int) -> bool:
	var roll := RandomNumberGenerator.new()
	roll.seed = seed_value
	var names: Array[String] = ["move", "wait", "attack", "heal", "stairs", "forge", "order_guard", "order_follow"]
	for _i in range(count):
		if status == "lost" or status == "won":
			return hp >= 0 and hp <= MAX_HP
		var picked: String = names[roll.randi() % names.size()]
		var step: Vector2i = STEP_DIRS[roll.randi() % STEP_DIRS.size()]
		act(picked, step)
		if hp < 0 or hp > MAX_HP or energy < 0 or energy > 120:
			return false
		if player.x < 0 or player.y < 0 or player.x >= SIZE.x or player.y >= SIZE.y:
			return false
		if status not in ["town", "playing", "won", "lost"]:
			return false
	return true

func _return_to_town() -> bool:
	## Death keeps the halved purse and an empty pack. A clear keeps the rewards.
	## Either way the player is standing in Pip's Rest again, able to leave.
	if status == "lost":
		var kept_money := money
		go_town()
		player = Vector2i(2, 3)
		follower = Vector2i(1, 3)
		facing = Vector2i.RIGHT
		money = kept_money
		hp = MAX_HP
		energy = 100
		bottles = 0
		inventory.clear()
		hook_durability = HOOK_MAX
		coat_durability = COAT_MAX
		note("Back in Pip's Rest. The pack is empty. Half your coins remain.")
		return true
	if status == "won":
		status = "town"
		player = Vector2i(2, 3)
		follower = Vector2i(1, 3)
		facing = Vector2i.RIGHT
		note("Pip's Rest. The three depths stay lit.")
		return true
	if status == "town":
		return false
	go_town()
	note("You walk back into Pip's Rest.")
	return true

func _on_defeat() -> void:
	# S3.5 ESTIMATE death penalty: lose inventory, half money, keep status lost for tests.
	if dungeon_id == 4:
		_record_board()
	status = "lost"
	inventory.clear()
	bottles = 0
	money = int(money / 2.0)
	hook_durability = 0
	note("Ejected from the dungeon. Inventory lost; half money remains. Press R to retry.")

func advance_enemies(base_amount: float) -> void:
	if not enemy_alive():
		for i in range(enemies.size()):
			enemies[i].atb = 0.0
		return
	for i in range(enemies.size()):
		if int(enemies[i]["hp"]) <= 0:
			enemies[i]["atb"] = 0.0
			continue
		if int(enemies[i].get("sleep", 0)) > 0:
			enemies[i]["sleep"] = int(enemies[i]["sleep"]) - 1
			enemies[i]["state"] = "sleep"
			continue
		if int(enemies[i].get("windup", 0)) > 0:
			enemies[i]["windup"] = int(enemies[i]["windup"]) - 1
			enemies[i]["state"] = "telegraph"
			note("%s telegraphs the next blow." % _boss_name(str(enemies[i].get("kind", ""))))
			continue
		var amount: float = base_amount * float(enemies[i]["speed"])
		if enemies[i]["charges"] and chebyshev(enemies[i]["pos"], player) > 2:
			enemies[i]["state"] = "charge"
			var before_charge := float(enemies[i]["charge"])
			enemies[i]["charge"] = before_charge + amount
			if str(enemies[i]["kind"]) in BOSS_KINDS and before_charge < 75.0 and float(enemies[i]["charge"]) >= 75.0 and float(enemies[i]["charge"]) < float(CHARGE_LIMIT):
				note("%s gathers a blast." % _boss_name(str(enemies[i]["kind"])))
			if float(enemies[i]["charge"]) >= float(CHARGE_LIMIT) and hp > 0:
				enemies[i]["charge"] = 0.0
				enemies[i]["state"] = "attack"
				enemy_actions += 1
				var dmg := ENEMY_DAMAGE
				if dungeon_id == 3:
					dmg = maxi(1, dmg - 1) ## ESTIMATE
				if coat_durability > 0:
					coat_durability = maxi(0, coat_durability - 1)
				else:
					dmg += 1 ## ESTIMATE: broken coat
				hp = maxi(0, hp - dmg)
				note("Charged blast hits for %d!" % dmg)
			continue
		enemies[i]["state"] = "chase"
		enemies[i]["atb"] = float(enemies[i]["atb"]) + amount
		while float(enemies[i]["atb"]) >= float(ATB_LIMIT) and hp > 0 and int(enemies[i]["hp"]) > 0:
			enemies[i]["atb"] = float(enemies[i]["atb"]) - float(ATB_LIMIT)
			enemy_actions += 1
			var gap := chebyshev(enemies[i]["pos"], player)
			var role := str(enemies[i].get("role", "chase"))
			if floor_curse == "dim" and gap > SIGHT_RADIUS + 1:
				enemies[i]["state"] = "wait"
				continue
			if role == "caller" and not bool(enemies[i].get("called", false)) and gap <= 5:
				enemies[i]["called"] = true
				for j in range(enemies.size()):
					if j != i and int(enemies[j]["hp"]) > 0:
						enemies[j]["atb"] = minf(float(ATB_LIMIT), float(enemies[j]["atb"]) + 40.0)
				note("A foe calls for help.")
			if role == "ranged" and gap <= 1:
				enemies[i]["state"] = "aim"
				var backed := _step_away(enemies[i]["pos"])
				if backed != enemies[i]["pos"]:
					enemies[i]["pos"] = backed
				note("The shooter slips back to range.")
			elif role == "ranged" and gap <= 4:
				enemies[i]["state"] = "attack"
				_hurt_player(ENEMY_DAMAGE, "A shot finds you for %d.")
			elif role == "flee" and int(enemies[i]["hp"]) <= 6:
				enemies[i]["state"] = "flee"
				var away := _step_away(enemies[i]["pos"])
				if away != enemies[i]["pos"]:
					enemies[i]["pos"] = away
			elif role == "venom" and gap <= 1:
				enemies[i]["state"] = "attack"
				_hurt_player(ENEMY_DAMAGE, "A venomous foe bites for %d.")
				poison = maxi(poison, 3) ## ESTIMATE
			elif gap <= 1:
				enemies[i]["state"] = "attack"
				_hurt_player(ENEMY_DAMAGE, "Foe lashes out: %d damage.")
			else:
				enemies[i]["state"] = "chase"
				var blocked: Array = [follower]
				for j in range(enemies.size()):
					if j != i and int(enemies[j]["hp"]) > 0:
						blocked.append(enemies[j]["pos"])
				var nxt := next_enemy_step_from(enemies[i]["pos"], blocked)
				if nxt != enemies[i]["pos"]:
					enemies[i]["pos"] = nxt
	_push_legacy()

func _hurt_player(amount: int, text: String) -> void:
	if coat_guard > 0:
		coat_guard -= 1
		note("The ward turns the blow.")
		return
	var dealt := amount
	if wren_cover > 0 and chebyshev(follower, player) <= 1:
		wren_cover -= 1
		dealt = maxi(1, dealt - mini(2, wren_level)) ## ESTIMATE: Wren's shoulder scales with her level
		note("Wren shoulders part of the blow.")
	if dungeon_id == 3:
		dealt = maxi(1, dealt - 1) ## ESTIMATE: Ember bites, but not harder than the shorter dungeons
	if hard_mode:
		dealt += 1 ## ESTIMATE
	if coat_durability > 0:
		coat_durability = maxi(0, coat_durability - 1)
	else:
		dealt += 1
	hp = maxi(0, hp - dealt)
	note(text % dealt)

func _step_away(from: Vector2i) -> Vector2i:
	var best := from
	var best_d := distance(from, player)
	for d in STEP_DIRS:
		var n: Vector2i = from + d
		if is_wall(n) or enemy_at(n) >= 0 or n == follower or n == player:
			continue
		var dd := distance(n, player)
		if dd > best_d:
			best_d = dd
			best = n
	return best

func advance_enemy(amount: int) -> void:
	# Legacy name used by older call sites.
	advance_enemies(float(amount))

func auto_step() -> Vector2i:
	## One legal step toward the stairs. Does not spend a turn by itself.
	if status != "playing" or player == stairs:
		return Vector2i.ZERO
	var origin: Vector2i = player
	var queue: Array[Vector2i] = [origin]
	var parent := {origin: origin}
	var index := 0
	while index < queue.size():
		var current: Vector2i = queue[index]
		index += 1
		if current == stairs and current != origin:
			var step: Vector2i = current
			while parent[step] != origin:
				step = parent[step]
			return step - origin
		for d in STEP_DIRS:
			var nxt: Vector2i = current + d
			if parent.has(nxt) or is_wall(nxt) or enemy_at(nxt) >= 0 or nxt == follower:
				continue
			parent[nxt] = current
			queue.append(nxt)
	return Vector2i.ZERO

func next_enemy_step() -> Vector2i:
	_pull_legacy()
	var e := primary_enemy()
	if e.is_empty():
		return enemy
	return next_enemy_step_from(e.pos, [follower])

func next_enemy_step_from(start: Vector2i, blocked: Array) -> Vector2i:
	var queue: Array[Vector2i] = [start]
	var parents: Dictionary = {start: start}
	var i = 0
	while i < queue.size():
		var current = queue[i]
		i += 1
		if current == player:
			var step = current
			while parents[step] != start:
				step = parents[step]
			return step
		for d in STEP_DIRS:
			var next: Vector2i = current + d
			if is_wall(next) or next in blocked or parents.has(next):
				continue
			# Soft-block other living enemies.
			var other := false
			for e in enemies:
				if int(e.hp) > 0 and e.pos == next and e.pos != start:
					other = true
					break
			if other:
				continue
			parents[next] = current
			queue.append(next)
	return start

func snapshot() -> Dictionary:
	_push_legacy()
	var enemy_list: Array = []
	for e in enemies:
		enemy_list.append({
			"pos": [e.pos.x, e.pos.y],
			"hp": int(e.hp),
			"atb": int(e.atb),
			"speed": e.speed,
			"state": e.state,
			"kind": e.kind,
			"charge": int(e.charge),
		})
	return {
		"seed": run_seed, "floor": floor_number, "max_floors": max_floors,
		"hp": hp, "energy": energy, "bottles": bottles,
		"player": [player.x, player.y], "follower": [follower.x, follower.y],
		"enemy": [enemy.x, enemy.y], "enemy_hp": enemy_hp, "atb": enemy_atb,
		"enemy_actions": enemy_actions, "turns": turns, "status": status,
		"enemies": enemy_list, "partner": partner_id, "wren_order": wren_order,
		"hook": hook_durability, "coat": coat_durability, "hook_bonus": hook_bonus, "hook_affix": hook_affix,
		"money": money, "inventory": inventory.duplicate(),
		"theme": theme_id(), "xp": xp, "level": level,
		"nut": [nut.x, nut.y],
	}

func hud_text() -> String:
	_push_legacy()
	var charge_mark := ""
	var e := primary_enemy()
	if not e.is_empty() and str(e.state) == "charge":
		charge_mark = "*"
	return "FLOOR %d / %d   HP %d / %d   ENERGY %d   DEW %d   ATB %d / %d%s" % [
		floor_number, max_floors, hp, MAX_HP, energy, bottles, enemy_atb, ATB_LIMIT, charge_mark]
