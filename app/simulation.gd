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
const CLAW_MAX = 20 ## ESTIMATE durability
const SADDLE_MAX = 20 ## ESTIMATE durability
const INV_CAP = 12 ## ESTIMATE
const SAVE_PATH := "user://cd2_v1_save.json"
## V1 locked dungeon table (see V1_REBUILD.md). Floors ESTIMATE.
const DUNGEONS := [
	{"id": 1, "name": "Lantern Hollow", "theme": "mysterious_dungeon", "floors": 3, "boss_kind": "goblin", "boss_hp": 30},
	{"id": 2, "name": "Crystal Depths", "theme": "crystal_depths", "floors": 4, "boss_kind": "skeleton", "boss_hp": 36},
	{"id": 3, "name": "Ember Sanctuary", "theme": "ember_sanctuary", "floors": 5, "boss_kind": "behemoth", "boss_hp": 48},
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
## S3: gear / inventory / money (ESTIMATE)
var claw_durability: int = CLAW_MAX
var saddle_durability: int = SADDLE_MAX
var inventory: Array = [] ## dew, nut, claw_mat, ???, book_spark, book_chill, feather_escape
var money: int = 50 ## ESTIMATE
## V1: one partner role (Mog). Extra skins are debug-only.
var partner_id: String = "mog"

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
	claw_durability = CLAW_MAX
	saddle_durability = SADDLE_MAX
	inventory = ["dew", "book_spark", "feather_escape"]
	storage = []
	money = 50
	xp = 0
	level = 1
	secrets_known.clear()
	traps.clear()
	boss_cleared.clear()
	history.clear()
	partner_id = "mog"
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
	room_tags.clear()
	_push_legacy()
	note("Pip's Rest. 1–3 enter a dungeon · Tab help · K save · L load.")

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
	note("%s — floor 1/%d. Watch traps and hunger." % [dungeon_meta().name, max_floors])
	return true

func theme_id() -> String:
	if status == "town" or dungeon_id <= 0:
		return "mysterious_dungeon"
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
	}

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
		enemies.append(_make_enemy(enemy, "goblin", 1.0))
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
	# Hidden/secret stub (S4.3): mark one carved cell off-spine if available.
	var secret := Vector2i(8, 7)
	if not is_wall(secret):
		room_tags[secret] = "secret"
	# V1 monster house: a tagged room that ambushes when entered.
	var house := Vector2i(7, 6)
	walls.erase(house)
	room_tags[house] = "house"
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
	enemies.clear()
	enemies.append(_make_enemy(Vector2i(7, 3), "goblin", 1.0, false))
	walls.erase(enemies[0].pos)
	# Depth-scaled spawns by dungeon floor (ESTIMATE).
	if floor_number >= 2:
		var second := Vector2i(9, 3)
		if second != player and second != follower and not is_wall(second):
			enemies.append(_make_enemy(second, "skeleton", 1.5, true))
	if floor_number >= 3 and dungeon_id >= 2:
		var bomb_pos := Vector2i(6, 5)
		walls.erase(bomb_pos)
		if enemy_at(bomb_pos) < 0:
			enemies.append(_make_enemy(bomb_pos, "bomb", 0.8, false))
	if floor_number >= 4:
		var ton_pos := Vector2i(8, 5)
		walls.erase(ton_pos)
		if enemy_at(ton_pos) < 0:
			enemies.append(_make_enemy(ton_pos, "tonberry", 1.2, true))
	# Boss on final floor of the dungeon.
	if floor_number >= max_floors:
		var meta := dungeon_meta()
		var boss_pos := Vector2i(10, 5)
		walls.erase(boss_pos)
		# Replace living foes with the boss gate.
		enemies.clear()
		var boss := _make_enemy(boss_pos, str(meta.boss_kind), 1.15, true)
		boss.hp = int(meta.boss_hp)
		boss.state = "boss"
		enemies.append(boss)
		note("Boss floor — defeat the warden to clear %s." % meta.name)
	nut = Vector2i(3, 5)
	walls.erase(nut)
	if nut == item or nut == stove or nut == stairs:
		nut = Vector2i(4, 5)
		walls.erase(nut)
	enemy_actions = 0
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
	# S5.1 ESTIMATE partner AI.
	if partner_id == "cid":
		# Loose follow: only move if farther than 2 tiles (Manhattan).
		if distance(follower, player) <= 2:
			return
		var step := _step_toward(follower, player, [player])
		if step != follower:
			follower = step
		return
	# mog / shiroma: occupy previous player tile when vacated (classic), else step closer.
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
		if not boss_cleared.get(int(d.id), false):
			return false
	return true

func _spring_trap(cell: Vector2i) -> void:
	var kind := str(traps.get(cell, ""))
	traps.erase(cell)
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

func _trigger_monster_house() -> void:
	room_tags[player] = "junction"
	var spawned := 0
	for d in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN, Vector2i(1, 1), Vector2i(-1, 1)]:
		var p: Vector2i = player + d
		if is_wall(p) or enemy_at(p) >= 0 or p == follower:
			continue
		enemies.append(_make_enemy(p, "goblin", 1.2, false))
		spawned += 1
		if spawned >= 3:
			break
	note("Monster house! %d foes pour in." % spawned)

func save_game(path: String = SAVE_PATH) -> bool:
	var payload := {
		"version": 1,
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
		"claw": claw_durability,
		"saddle": saddle_durability,
		"xp": xp,
		"level": level,
		"boss_cleared": boss_cleared.duplicate(),
		"partner": partner_id,
	}
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(payload, "\t"))
	f.close()
	note("Game saved.")
	return true

func load_game(path: String = SAVE_PATH) -> bool:
	if not FileAccess.file_exists(path):
		note("No save found.")
		return false
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return false
	var data = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(data) != TYPE_DICTIONARY:
		note("Save corrupt.")
		return false
	run_seed = int(data.get("seed", 42))
	status = str(data.get("status", "town"))
	dungeon_id = int(data.get("dungeon_id", 0))
	floor_number = int(data.get("floor", 1))
	hp = int(data.get("hp", MAX_HP))
	energy = int(data.get("energy", 100))
	bottles = int(data.get("bottles", 1))
	money = int(data.get("money", 50))
	inventory = data.get("inventory", [])
	storage = data.get("storage", [])
	claw_durability = int(data.get("claw", CLAW_MAX))
	saddle_durability = int(data.get("saddle", SADDLE_MAX))
	xp = int(data.get("xp", 0))
	level = int(data.get("level", 1))
	boss_cleared = data.get("boss_cleared", {})
	partner_id = str(data.get("partner", "mog"))
	if status == "playing" and dungeon_id >= 1:
		max_floors = int(dungeon_meta().floors)
		generate_floor()
	else:
		go_town()
	note("Save loaded.")
	return true

func act(action: String, direction: Vector2i = Vector2i.ZERO) -> bool:
	# Town hub actions (V1).
	if status == "town":
		if action == "enter_1":
			return enter_dungeon(1)
		if action == "enter_2":
			return enter_dungeon(2)
		if action == "enter_3":
			return enter_dungeon(3)
		if action == "store_item" or action == "take_item":
			# Fall through to shared handlers below by temporarily allowing.
			pass
		elif action == "save":
			return save_game()
		elif action == "load":
			return load_game()
		elif action not in ["store_item", "take_item", "cycle_partner"]:
			note("In town: press 1–3 to enter a dungeon.")
			return false
	if status != "playing" and status != "town":
		return false
	if status == "town" and action not in ["store_item", "take_item", "cycle_partner", "enter_1", "enter_2", "enter_3", "save", "load"]:
		return false
	_pull_legacy()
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
		facing = direction
		var target = player + direction
		if is_wall(target):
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
		elif room_tags.get(player, "") == "house":
			_trigger_monster_house()
		elif traps.has(player):
			_spring_trap(player)
		else:
			note("You step; the hollow stirs.")
	elif action == "attack":
		var hit := enemy_at(player + facing)
		if hit >= 0 and claw_durability > 0:
			var dmg := PLAYER_DAMAGE
			enemies[hit]["hp"] = maxi(0, int(enemies[hit]["hp"]) - dmg)
			claw_durability = maxi(0, claw_durability - 1)
			if int(enemies[hit]["hp"]) <= 0:
				enemies[hit]["atb"] = 0.0
				enemies[hit]["state"] = "dead"
				money += 5 ## ESTIMATE
				xp += 8 ## ESTIMATE
				var leveled := false
				while xp >= level * 20:
					xp -= level * 20
					level += 1
					hp = mini(MAX_HP, hp + 2)
					leveled = true
				note(("Level up! Now Lv%d." % level) if leveled else "Foe falls. The path clears.")
			else:
				note("Lantern strike: %d damage." % dmg)
		elif claw_durability <= 0:
			note("Claws are broken. Visit a stove or find gear.")
			_push_legacy()
			return false
		else:
			note("Your strike meets empty air.")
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
		# S3.4 ESTIMATE stove recipe: claw_mat restores claw durability.
		if player != stove:
			note("Stand on the stove to forge.")
			_push_legacy()
			return false
		if inventory.has("???"):
			inventory.erase("???")
			inventory.append("claw_mat")
			note("Identified: claw material!")
		elif inventory.has("claw_mat"):
			inventory.erase("claw_mat")
			claw_durability = CLAW_MAX
			note("Forged claws restored to full. ESTIMATE recipe.")
		else:
			# Allow forging a dew into temporary repair ESTIMATE.
			if bottles <= 0 and not inventory.has("dew"):
				note("Need a claw material, ???, or dew to forge.")
				_push_legacy()
				return false
			if inventory.has("dew"):
				inventory.erase("dew")
			elif bottles > 0:
				bottles -= 1
			claw_durability = mini(CLAW_MAX, claw_durability + 8)
			note("Stove repairs claws (+8). ESTIMATE recipe.")
	elif action == "stairs":
		if player != stairs:
			note("Stand on the glowing stairs to descend.")
			_push_legacy()
			return false
		if floor_number >= max_floors:
			if enemy_alive():
				note("Defeat the boss before the exit opens.")
				_push_legacy()
				return false
			var cleared_name := str(dungeon_meta().name)
			var cleared_id := dungeon_id
			boss_cleared[cleared_id] = true
			money += 25 ## ESTIMATE clear reward
			go_town()
			if _all_bosses_cleared():
				status = "won"
				note("All three dungeons cleared — V1 loop complete.")
			else:
				note("%s cleared! Back in Pip's Rest." % cleared_name)
		else:
			floor_number += 1
			generate_floor()
			note("Floor %d/%d. Gear and hunger carry onward." % [floor_number, max_floors])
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
	elif action == "feather_escape":
		if not inventory.has("feather_escape"):
			note("No escape feather.")
			_push_legacy()
			return false
		inventory.erase("feather_escape")
		go_town()
		note("Escape feather whisks you to Pip's Rest.")
		_push_legacy()
		return true
	elif action == "cycle_partner":
		# V1: one partner role. Debug cycle kept but always returns to mog unless forced.
		note("V1 uses one partner (Mog). Roster expands in v2.")
		partner_id = "mog"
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
	turns += 1
	energy = maxi(0, energy - 1)
	if energy == 0:
		hp = maxi(0, hp - 1)
	partner_follow_step(previous)
	# Occasional claw material drop ESTIMATE when defeating via attack already handled.
	if turns == 5 and inventory.size() < INV_CAP and not inventory.has("claw_mat"):
		inventory.append("claw_mat")
	advance_enemies(float(COSTS.get(action, 25)))
	if saddle_durability > 0 and hp < MAX_HP:
		pass # placeholder for damage reduction hook
	if hp <= 0:
		_on_defeat()
	_push_legacy()
	return true

func _on_defeat() -> void:
	# S3.5 ESTIMATE death penalty: lose inventory, half money, keep status lost for tests.
	status = "lost"
	inventory.clear()
	bottles = 0
	money = int(money / 2.0)
	claw_durability = 0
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
		var amount: float = base_amount * float(enemies[i]["speed"])
		if enemies[i]["charges"] and chebyshev(enemies[i]["pos"], player) > 2:
			enemies[i]["state"] = "charge"
			enemies[i]["charge"] = float(enemies[i]["charge"]) + amount
			if float(enemies[i]["charge"]) >= float(CHARGE_LIMIT) and hp > 0:
				enemies[i]["charge"] = 0.0
				enemies[i]["state"] = "attack"
				enemy_actions += 1
				var dmg := ENEMY_DAMAGE
				if saddle_durability > 0:
					saddle_durability = maxi(0, saddle_durability - 1)
				else:
					dmg += 1 ## ESTIMATE: broken saddle
				hp = maxi(0, hp - dmg)
				note("Charged blast hits for %d!" % dmg)
			continue
		enemies[i]["state"] = "chase"
		enemies[i]["atb"] = float(enemies[i]["atb"]) + amount
		while float(enemies[i]["atb"]) >= float(ATB_LIMIT) and hp > 0 and int(enemies[i]["hp"]) > 0:
			enemies[i]["atb"] = float(enemies[i]["atb"]) - float(ATB_LIMIT)
			enemy_actions += 1
			if chebyshev(enemies[i]["pos"], player) <= 1:
				enemies[i]["state"] = "attack"
				var dmg2 := ENEMY_DAMAGE
				if saddle_durability > 0:
					saddle_durability = maxi(0, saddle_durability - 1)
				hp = maxi(0, hp - dmg2)
				note("Foe lashes out: %d damage." % dmg2)
			else:
				enemies[i]["state"] = "chase"
				# Do not block the player cell — BFS must reach it to recover the first step.
				var blocked: Array = [follower]
				for j in range(enemies.size()):
					if j != i and int(enemies[j]["hp"]) > 0:
						blocked.append(enemies[j]["pos"])
				var nxt := next_enemy_step_from(enemies[i]["pos"], blocked)
				if nxt != enemies[i]["pos"]:
					enemies[i]["pos"] = nxt
	_push_legacy()

func advance_enemy(amount: int) -> void:
	# Legacy name used by older call sites.
	advance_enemies(float(amount))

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
		"enemies": enemy_list, "partner": partner_id,
		"claw": claw_durability, "saddle": saddle_durability,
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
