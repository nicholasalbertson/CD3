extends RefCounted
## Scripted player used by the end-to-end acceptance run and soak tests.
## It reads simulation state but changes it ONLY through sim.act(), the same
## entry point the keyboard and touch controls use. It never looks at hidden
## traps and never edits state, so a completed run is evidence that the game
## can be finished with the real rules.

var log: Array[String] = []
var actions: int = 0
var visited_rooms: Dictionary = {}
var floor_key: String = ""
var stuck: int = 0
## "careful" plays well: dodges every warned attack, shops, forges, reads books.
## "naive" is the balance yardstick for a casual player: it ignores warnings,
## never forges, repairs, reads books or escapes, and only buys Dew Bottles.
var profile: String = "careful"
var used: Dictionary = {} ## item id -> times used
var low_hp_pct: int = 100 ## lowest HP percentage seen in a dungeon

func _use(sim, i: int) -> bool:
	var id: String = str(sim.inventory[i].id)
	used[id] = int(used.get(id, 0)) + 1
	return sim.act("use", i)

func _say(text: String) -> void:
	log.append(text)

## Performs one decision. Returns false if the bot has nothing sensible to do.
func step(sim) -> bool:
	actions += 1
	if sim.status == "defeated" or sim.status == "won":
		return sim.act("continue")
	if sim.status == "town":
		return _town(sim)
	return _dungeon(sim)

# ---------------------------------------------------------------- helpers
func _bfs_dir(sim, is_goal: Callable, avoid_enemies: bool = false) -> Vector2i:
	var start: Vector2i = sim.player
	if is_goal.call(start):
		return Vector2i.ZERO
	var parent: Dictionary = {start: start}
	var queue: Array[Vector2i] = [start]
	var i := 0
	while i < queue.size():
		var cur: Vector2i = queue[i]
		i += 1
		for d in sim.STEP_DIRS:
			var nx: Vector2i = cur + d
			if parent.has(nx) or not sim.can_step(cur, d):
				continue
			if sim.traps.has(nx) and sim.traps[nx].seen:
				continue
			if avoid_enemies and sim.enemy_at(nx) >= 0:
				continue
			parent[nx] = cur
			if is_goal.call(nx):
				var s: Vector2i = nx
				while parent[s] != start:
					s = parent[s]
				return s - start
			queue.append(nx)
	return Vector2i(9, 9) ## unreachable

func _go(sim, is_goal: Callable) -> bool:
	var d := _bfs_dir(sim, is_goal)
	if d == Vector2i(9, 9) or d == Vector2i.ZERO:
		return false
	return sim.act("move", d)

func _count(sim, id: String) -> int:
	var n := 0
	for it in sim.inventory:
		if it.id == id:
			n += 1
	return n

func _find(sim, id: String) -> int:
	for i in range(sim.inventory.size()):
		if sim.inventory[i].id == id:
			return i
	return -1

func _gear_score(sim, it: Dictionary) -> int:
	if it.is_empty():
		return -1
	if int(it.dur) <= 0:
		return 0
	return int(sim.ITEM_DEFS[it.id].power) * 10 + int(it.plus) * 10 + 1

func _equip_upgrades(sim) -> bool:
	for i in range(sim.inventory.size()):
		var it: Dictionary = sim.inventory[i]
		var cat: String = sim.item_cat(it)
		if cat == "claw" and _gear_score(sim, it) > _gear_score(sim, sim.claw):
			return sim.act("equip", i)
		if cat == "saddle" and _gear_score(sim, it) > _gear_score(sim, sim.saddle):
			return sim.act("equip", i)
	return false

func _near(sim, kind: String) -> Callable:
	return func(c: Vector2i) -> bool:
		for d in sim.STEP_DIRS:
			if str(sim.objects.get(c + d, "")) == kind:
				return true
		return false

# ---------------------------------------------------------------- town
func _town(sim) -> bool:
	if _equip_upgrades(sim):
		return true
	var target: int = 0
	for d in sim.DUNGEONS:
		if not sim.boss_cleared.has(int(d.id)):
			target = int(d.id)
			break
	if target == 0:
		return false ## everything cleared
	# 1. Rest when hurt or hungry.
	if sim.hp < sim.max_hp or sim.energy < 90 or sim.mog_hp < sim.mog_max_hp:
		if sim.adjacent_object("bed"):
			return sim.act("rest")
		return _go(sim, _near(sim, "bed"))
	# 2. Forge spare gear into what is equipped.
	for i in range(sim.inventory.size() if profile == "careful" else 0):
		var cat: String = sim.item_cat(sim.inventory[i])
		if cat == "claw" or cat == "saddle":
			if sim.adjacent_object("stove"):
				return sim.act("forge", [cat, i])
			return _go(sim, _near(sim, "stove"))
	# 3. Shop.
	var want := _shopping_list(sim, target)
	if not want.is_empty():
		if sim.adjacent_object("shop"):
			var w: String = want[0]
			if w == "repair_claw":
				return sim.act("repair", "claw")
			if w == "repair_saddle":
				return sim.act("repair", "saddle")
			return sim.act("buy", w)
		return _go(sim, _near(sim, "shop"))
	# 4. Enter the next dungeon.
	var gate := "gate_%d" % target
	if sim.adjacent_object(gate):
		_say("enter dungeon %d at Lv%d with %d gil" % [target, sim.level, sim.money])
		visited_rooms.clear()
		return sim.act("enter", target)
	return _go(sim, _near(sim, gate))

func _shopping_list(sim, target: int) -> Array:
	var out: Array = []
	var budget: int = sim.money
	var stock: Array = sim.shop_stock()
	if sim.inventory.size() >= sim.INV_CAP - 2:
		return out
	if profile == "naive":
		for n in range(maxi(0, 3 - _count(sim, "dew"))):
			if budget >= int(sim.ITEM_DEFS["dew"].price):
				out.append("dew")
				budget -= int(sim.ITEM_DEFS["dew"].price)
		return out
	for slot in ["claw", "saddle"]:
		var cost: int = sim.repair_cost(slot)
		var it: Dictionary = sim.claw if slot == "claw" else sim.saddle
		if cost > 0 and cost <= budget and not it.is_empty() and int(it.dur) * 2 < int(sim.ITEM_DEFS[it.id].dur):
			out.append("repair_" + slot)
			budget -= cost
	for id in ["claw_mythril", "claw_iron"]:
		if stock.has(id) and budget >= int(sim.ITEM_DEFS[id].price) and int(sim.ITEM_DEFS[id].power) > int(sim.ITEM_DEFS[sim.claw.id].power):
			out.append(id)
			budget -= int(sim.ITEM_DEFS[id].price)
			break
	for id in ["saddle_mythril", "saddle_iron"]:
		if stock.has(id) and budget >= int(sim.ITEM_DEFS[id].price) and int(sim.ITEM_DEFS[id].power) > int(sim.ITEM_DEFS[sim.saddle.id].power):
			out.append(id)
			budget -= int(sim.ITEM_DEFS[id].price)
			break
	var wants := {"dew": 3 + target, "nut": 2, "feather_escape": 1, "book_spark": 1}
	for id in ["dew", "nut", "dew", "feather_escape", "dew", "book_spark", "dew", "dew", "dew"]:
		var have: int = _count(sim, id) + out.count(id)
		if have < int(wants[id]) and budget >= int(sim.ITEM_DEFS[id].price):
			out.append(id)
			budget -= int(sim.ITEM_DEFS[id].price)
	return out

# ---------------------------------------------------------------- dungeon
func _danger_cells(sim) -> Dictionary:
	var out: Dictionary = {}
	for t in sim.telegraphs:
		for c in t.cells:
			out[c] = true
	return out

func _dungeon(sim) -> bool:
	var key := "%d:%d:%d" % [sim.dungeon_id, sim.floor_number, sim.deaths]
	if key != floor_key:
		floor_key = key
		visited_rooms.clear()
		stuck = 0
	var room: int = sim.room_of(sim.player)
	if room >= 0:
		visited_rooms[room] = true
	# 1. Step out of telegraphed attacks.
	low_hp_pct = mini(low_hp_pct, sim.hp * 100 / maxi(1, sim.max_hp))
	var naive: bool = profile == "naive"
	var danger := {} if naive else _danger_cells(sim)
	if danger.has(sim.player):
		var best := Vector2i.ZERO
		var best_score := -999
		for d in sim.STEP_DIRS:
			var nx: Vector2i = sim.player + d
			if not sim.can_step(sim.player, d) or danger.has(nx) or sim.enemy_at(nx) >= 0:
				continue
			var score := 0
			for e in sim.enemies:
				if int(e.hp) > 0 and e.boss:
					score -= sim.chebyshev(nx, e.pos) ## stay close to the boss
			if score > best_score:
				best_score = score
				best = d
		if best != Vector2i.ZERO:
			return sim.act("move", best)
	# 2. Survival.
	var dew := _find(sim, "dew")
	if dew >= 0 and (sim.hp * 100 <= sim.max_hp * 45 or (sim.poison > 0 and sim.hp * 2 <= sim.max_hp)):
		return _use(sim, dew)
	var feather := -1 if naive else _find(sim, "feather_escape")
	if dew < 0 and feather >= 0 and sim.hp * 100 <= sim.max_hp * 30 and not _boss_nearly_dead(sim):
		_say("escape D%d F%d at HP %d" % [sim.dungeon_id, sim.floor_number, sim.hp])
		return _use(sim, feather)
	var nut := _find(sim, "nut")
	if nut >= 0 and sim.energy <= 25:
		return _use(sim, nut)
	if _equip_upgrades(sim):
		return true
	# 3. Fight.
	var adjacent := -1
	var near := 0
	for i in range(sim.enemies.size()):
		var e: Dictionary = sim.enemies[i]
		if int(e.hp) <= 0:
			continue
		var dist: int = sim.chebyshev(e.pos, sim.player)
		if dist <= 3 and str(e.state) != "asleep":
			near += 1
		if dist == 1 and sim.can_reach(sim.player, e.pos):
			if adjacent < 0 or e.boss or int(e.hp) < int(sim.enemies[adjacent].hp):
				adjacent = i
	var spark := -1 if naive else _find(sim, "book_spark")
	if spark >= 0 and (near >= 3 or (sim.is_boss_floor() and near >= 1 and sim.boss_alive())):
		return _use(sim, spark)
	var chill := -1 if naive else _find(sim, "book_chill")
	if chill >= 0 and sim.identified.has("book_chill") and (near >= 3 or (sim.is_boss_floor() and near >= 1 and sim.boss_alive())):
		var already := true
		for e in sim.enemies:
			if int(e.hp) > 0 and e.boss and int(e.slow) <= 0:
				already = false
		if not already or near >= 3:
			return _use(sim, chill)
	if adjacent >= 0:
		var target: Vector2i = sim.enemies[adjacent].pos
		if danger.has(sim.player):
			return sim.act("attack")
		return sim.act("move", target - sim.player)
	# Unidentified books are worth reading when something is close.
	if near >= 1 and not naive:
		for i in range(sim.inventory.size()):
			if sim.item_cat(sim.inventory[i]) == "book" and not sim.identified.has(sim.inventory[i].id):
				return _use(sim, i)
	# Let chasers come to us rather than walking into a telegraph.
	if near >= 1 and sim.is_boss_floor():
		for e in sim.enemies:
			if int(e.hp) > 0 and e.boss:
				var bd := _bfs_dir(sim, func(c: Vector2i) -> bool: return sim.chebyshev(c, e.pos) == 1 and not danger.has(c), true)
				if bd != Vector2i(9, 9) and bd != Vector2i.ZERO and not danger.has(sim.player + bd):
					return sim.act("move", bd)
				return sim.act("wait")
	# 4. Loot that is visible.
	if sim.inventory.size() < sim.INV_CAP:
		var loot := func(c: Vector2i) -> bool: return sim.ground.has(c) and sim.seen.has(c)
		if _go(sim, loot):
			return true
	# 5. Boss floor.
	if sim.is_boss_floor():
		if sim.boss_alive():
			for e in sim.enemies:
				if int(e.hp) > 0:
					return _go(sim, func(c: Vector2i) -> bool: return sim.chebyshev(c, e.pos) <= 1) or sim.act("wait")
		if sim.player == sim.stairs:
			_say("cleared D%d at Lv%d, %d total actions" % [sim.dungeon_id, sim.level, sim.total_turns])
			return sim.act("stairs")
		return _go(sim, func(c: Vector2i) -> bool: return c == sim.stairs)
	# 6. Explore rooms for experience while healthy, then descend.
	if sim.hp * 100 >= sim.max_hp * 55 and sim.energy > 30:
		for i in range(sim.rooms.size()):
			if not visited_rooms.has(i):
				var center: Vector2i = sim.rooms[i].get_center()
				if _go(sim, func(c: Vector2i) -> bool: return sim.room_of(c) == i):
					return true
				visited_rooms[i] = true ## unreachable or already there
				return sim.act("wait") if center == sim.player else true
	if sim.player == sim.stairs:
		return sim.act("stairs")
	if _go(sim, func(c: Vector2i) -> bool: return c == sim.stairs):
		return true
	stuck += 1
	return sim.act("wait")

func _boss_nearly_dead(sim) -> bool:
	for e in sim.enemies:
		if int(e.hp) > 0 and e.boss and int(e.hp) * 5 <= int(e.max_hp):
			return true
	return false
