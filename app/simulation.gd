extends RefCounted
# Every numerical gameplay value is an ESTIMATED prototype design choice.
const SIZE = Vector2i(13, 11)
const MAX_HP = 20
const HEAL = 10
const ATB_LIMIT = 100
const COSTS = {"move": 25, "attack": 40, "heal": 50, "wait": 25}
var run_seed: int = 42
var floor_number: int = 1
var player = Vector2i(2, 3)
var follower = Vector2i(1, 3)
var facing = Vector2i.RIGHT
var stairs = Vector2i(10, 8)
var item = Vector2i(4, 3)
var enemy = Vector2i(7, 3)
var walls: Dictionary = {}
var hp: int = MAX_HP
var energy: int = 100
var bottles: int = 1
var enemy_hp: int = 12
var enemy_atb: int = 0
var enemy_actions: int = 0
var turns: int = 0
var status: String = "playing"
var message: String = "Find the stair lantern. Your actions wake the hollow."
var history: Array[String] = []
var rng = RandomNumberGenerator.new()

func start(seed_value: int = 42) -> void:
	run_seed = seed_value
	floor_number = 1
	hp = MAX_HP
	energy = 100
	bottles = 1
	turns = 0
	enemy_actions = 0
	status = "playing"
	history.clear()
	generate_floor()
	note("Find the stair lantern. Your actions wake the hollow.")

func generate_floor() -> void:
	rng.seed = run_seed + floor_number * 7919
	walls.clear()
	for y in range(SIZE.y):
		for x in range(SIZE.x):
			var p = Vector2i(x, y)
			# A connected horizontal/vertical route is always kept open.
			if x == 0 or y == 0 or x == SIZE.x - 1 or y == SIZE.y - 1:
				walls[p] = true
			elif y > 4 and x > 2 and x < 10 and rng.randf() < 0.18:
				walls[p] = true
	player = Vector2i(2, 3)
	follower = Vector2i(1, 3)
	facing = Vector2i.RIGHT
	enemy = Vector2i(7, 3)
	item = Vector2i(4, 3)
	stairs = Vector2i(10, 8)
	enemy_hp = 12
	enemy_atb = 0

func note(value: String) -> void:
	message = value
	history.push_front(value)
	if history.size() > 4:
		history.pop_back()

func idle(_seconds: float) -> void:
	# Deliberately no simulation change. Animation never owns a game clock.
	pass

func is_wall(p: Vector2i) -> bool:
	return p.x < 0 or p.y < 0 or p.x >= SIZE.x or p.y >= SIZE.y or walls.has(p)

func enemy_alive() -> bool:
	return enemy_hp > 0

func distance(a: Vector2i, b: Vector2i) -> int:
	return absi(a.x - b.x) + absi(a.y - b.y)

func act(action: String, direction: Vector2i = Vector2i.ZERO) -> bool:
	if status != "playing":
		return false
	if action == "face":
		if distance(direction, Vector2i.ZERO) == 1:
			facing = direction
		return false
	var previous = player
	if action == "move":
		if distance(direction, Vector2i.ZERO) != 1:
			return false
		facing = direction
		var target = player + direction
		if is_wall(target):
			note("Stone blocks the way. No action spent.")
			return false
		if enemy_alive() and target == enemy:
			return act("attack")
		if target == follower:
			follower = previous
		player = target
		if item == player:
			bottles += 1
			item = Vector2i(-1, -1)
			note("Dew bottle collected. Press H to heal.")
		else:
			note("You step; the hollow stirs.")
	elif action == "attack":
		if enemy_alive() and player + facing == enemy:
			enemy_hp = maxi(0, enemy_hp - 6)
			note("Lantern strike: 6 damage." if enemy_hp > 0 else "The shardling fades. The stairs are clear.")
		else:
			note("Your strike meets empty air.")
	elif action == "heal":
		if bottles <= 0 or hp == MAX_HP:
			note("No healing needed." if hp == MAX_HP else "No dew bottles left.")
			return false
		bottles -= 1
		var restored = mini(HEAL, MAX_HP - hp)
		hp += restored
		note("Dew restores %d HP." % restored)
	elif action == "stairs":
		if player != stairs:
			note("Stand on the glowing stairs to descend.")
			return false
		if floor_number == 3:
			status = "won"
			note("Daylight! You and Pip escaped Lantern Hollow.")
		else:
			floor_number += 1
			generate_floor()
			note("Floor %d. Your HP, energy and bottles carry onward." % floor_number)
		return true
	elif action == "wait":
		note("You wait deliberately. The enemy gains progress.")
	else:
		return false
	turns += 1
	energy = maxi(0, energy - 1)
	if energy == 0:
		hp = maxi(0, hp - 1)
	if player != previous and not is_wall(previous) and (not enemy_alive() or enemy != previous):
		follower = previous
	advance_enemy(COSTS[action])
	if hp <= 0:
		status = "lost"
		note("The lantern goes dark. Press R to retry this seed.")
	return true

func advance_enemy(amount: int) -> void:
	if not enemy_alive():
		enemy_atb = 0
		return
	enemy_atb += amount
	while enemy_atb >= ATB_LIMIT and hp > 0:
		enemy_atb -= ATB_LIMIT
		enemy_actions += 1
		if distance(enemy, player) == 1:
			hp = maxi(0, hp - 3)
			note("Shardling lashes out: 3 damage.")
		else:
			var next = next_enemy_step()
			if next != enemy:
				enemy = next

func next_enemy_step() -> Vector2i:
	# Breadth-first pursuit respects walls and the companion's occupied tile.
	var queue: Array[Vector2i] = [enemy]
	var parents: Dictionary = {enemy: enemy}
	var i = 0
	while i < queue.size():
		var current = queue[i]
		i += 1
		if current == player:
			var step = current
			while parents[step] != enemy:
				step = parents[step]
			return step
		for d in [Vector2i.LEFT, Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN]:
			var next: Vector2i = current + d
			if is_wall(next) or next == follower or parents.has(next):
				continue
			parents[next] = current
			queue.append(next)
	return enemy

func snapshot() -> Dictionary:
	return {"seed": run_seed, "floor": floor_number, "hp": hp, "energy": energy,
		"bottles": bottles, "player": [player.x, player.y], "follower": [follower.x, follower.y],
		"enemy": [enemy.x, enemy.y], "enemy_hp": enemy_hp, "atb": enemy_atb,
		"enemy_actions": enemy_actions, "turns": turns, "status": status}

func hud_text() -> String:
	return "FLOOR %d / 3   HP %d / %d   ENERGY %d   DEW %d   ATB %d / %d" % [
		floor_number, hp, MAX_HP, energy, bottles, enemy_atb, ATB_LIMIT]
