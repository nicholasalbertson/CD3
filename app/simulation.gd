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
const INV_CAP = 8 ## ESTIMATE

var run_seed: int = 42
var floor_number: int = 1
var max_floors: int = 5 ## ESTIMATE S5 depth (was 3)
var player = Vector2i(2, 3)
var follower = Vector2i(1, 3)
var facing = Vector2i.RIGHT
var stairs = Vector2i(10, 8)
var item = Vector2i(4, 3)
var stove = Vector2i(5, 5)
var nut = Vector2i(-1, -1) ## S6 floor nut pickup
var enemy = Vector2i(7, 3) ## legacy mirror of primary enemy
var walls: Dictionary = {}
var room_tags: Dictionary = {} ## cell -> corridor|junction|terminator|secret
var secrets_known: Dictionary = {} ## revealed secret cells
var hp: int = MAX_HP
var energy: int = 100 ## hunger/energy ESTIMATE economy
var bottles: int = 1
var enemy_hp: int = 12
var enemy_atb: int = 0
var enemy_actions: int = 0
var turns: int = 0
var status: String = "playing"
var message: String = "Find the stair lantern. Your actions wake the hollow."
var history: Array[String] = []
var rng = RandomNumberGenerator.new()
var xp: int = 0 ## S6 ESTIMATE progression stub
var level: int = 1

## S2: multi-enemy records {pos, hp, atb, speed, state, kind, charge}
var enemies: Array = []
## S3: gear / inventory / money (ESTIMATE)
var claw_durability: int = CLAW_MAX
var saddle_durability: int = SADDLE_MAX
var inventory: Array = [] ## strings: "dew", "nut", "claw_mat", "???""
var money: int = 50 ## ESTIMATE
## S5: partner identity
var partner_id: String = "mog" ## mog|cid|shiroma

func start(seed_value: int = 42) -> void:
	run_seed = seed_value
	floor_number = 1
	hp = MAX_HP
	energy = 100
	bottles = 1
	turns = 0
	enemy_actions = 0
	claw_durability = CLAW_MAX
	saddle_durability = SADDLE_MAX
	inventory = []
	money = 50
	xp = 0
	level = 1
	secrets_known.clear()
	status = "playing"
	history.clear()
	generate_floor()
	note("Find the stair lantern. Your actions wake the hollow.")

func theme_id() -> String:
	# ESTIMATE presentation bands (S5.4)
	if floor_number >= 4:
		return "ember_sanctuary"
	if floor_number >= 2:
		return "crystal_depths"
	return "mysterious_dungeon"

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
	# Hidden/secret stub (S4.3): mark one carved cell off-spine if available.
	var secret := Vector2i(8, 7)
	if not is_wall(secret):
		room_tags[secret] = "secret"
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
	enemies.clear()
	enemies.append(_make_enemy(Vector2i(7, 3), "goblin", 1.0, false))
	walls.erase(enemies[0].pos)
	# S2/S6 ESTIMATE spawn table — wires unused authentic enemy primaries by depth.
	if floor_number >= 2:
		var second := Vector2i(9, 3)
		if second != player and second != follower and not is_wall(second):
			enemies.append(_make_enemy(second, "skeleton", 1.5, true))
	if floor_number >= 3:
		var bomb_pos := Vector2i(6, 5)
		walls.erase(bomb_pos)
		if enemy_at(bomb_pos) < 0:
			enemies.append(_make_enemy(bomb_pos, "bomb", 0.8, false))
	if floor_number >= 4:
		var ton_pos := Vector2i(8, 5)
		walls.erase(ton_pos)
		if enemy_at(ton_pos) < 0:
			enemies.append(_make_enemy(ton_pos, "tonberry", 1.2, true))
	if floor_number >= 5:
		var boss_pos := Vector2i(10, 5)
		walls.erase(boss_pos)
		if enemy_at(boss_pos) < 0:
			var boss_kind := "behemoth" if rng.randf() > 0.5 else "malboro"
			var boss := _make_enemy(boss_pos, boss_kind, 1.1, true)
			boss.hp = 24 ## ESTIMATE mini-boss HP
			enemies.append(boss)
	nut = Vector2i(3, 5)
	walls.erase(nut)
	if nut == item or nut == stove or nut == stairs:
		nut = Vector2i(4, 5)
		walls.erase(nut)
	# Occasional unidentified junk ESTIMATE.
	if floor_number >= 2 and rng.randf() < 0.55 and inventory.size() < INV_CAP:
		pass # granted on first step into secret instead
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

func act(action: String, direction: Vector2i = Vector2i.ZERO) -> bool:
	if status != "playing":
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
			status = "won"
			note("Daylight! You and your partner escaped the dungeon.")
		else:
			floor_number += 1
			generate_floor()
			note("Floor %d. Gear and hunger carry onward." % floor_number)
		_push_legacy()
		return true
	elif action == "wait":
		note("You wait deliberately. The enemy gains progress.")
	elif action == "cycle_partner":
		# Free UI-ish action for S5 select.
		var order := ["mog", "cid", "shiroma"]
		var idx := order.find(partner_id)
		partner_id = order[(idx + 1) % order.size()]
		note("Partner is now %s." % partner_id)
		_push_legacy()
		return false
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
