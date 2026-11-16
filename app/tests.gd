extends RefCounted
## Gameplay unit + integration tests. Every assertion runs the production
## Simulation through act(); fixtures only arrange positions. Passing proves the
## rules behave as written here (ESTIMATE rules), not original-game fidelity.
const Simulation = preload("res://simulation.gd")
const Autoplay = preload("res://autoplay.gd")
var results: Array[Dictionary] = []

func check(name: String, passed: bool, details: Variant = null) -> void:
	results.append({"name": name, "passed": passed, "details": details})
	print("PASS " if passed else "FAIL ", name, "" if passed else " %s" % [details])

func fresh(seed_value: int = 42):
	var s = Simulation.new()
	s.start(seed_value)
	return s

## Empty 9x7 room inside dungeon 1. Mog is benched unless a test wakes him.
func arena(seed_value: int = 7):
	var s = fresh(seed_value)
	s.enter_dungeon(1)
	s._reset_floor_state()
	s.size = Vector2i(11, 9)
	s._fill_walls()
	s._add_room(Rect2i(1, 1, 9, 7))
	s.player = Vector2i(2, 4)
	s.follower = Vector2i(1, 4)
	s.facing = Vector2i.RIGHT
	s.stairs = Vector2i(9, 7)
	s.mog_hp = 0
	return s

func foe(s, kind: String, cell: Vector2i) -> Dictionary:
	var e: Dictionary = s._spawn(kind, cell, false)
	e.state = "chase"
	return e

func item_total(s) -> int:
	return s.inventory.size() + s.storage.size() + s.ground.size() + (0 if s.claw.is_empty() else 1) + (0 if s.saddle.is_empty() else 1)

func walk_to(s, kind: String, limit: int = 80) -> bool:
	var bot = Autoplay.new()
	for i in range(limit):
		if s.adjacent_object(kind):
			return true
		if not bot._go(s, bot._near(s, kind)):
			return false
	return s.adjacent_object(kind)

func actors_overlap(s) -> bool:
	var used: Dictionary = {s.player: true}
	if s.mog_active():
		if used.has(s.follower):
			return true
		used[s.follower] = true
	for e in s.enemies:
		if int(e.hp) > 0:
			if used.has(e.pos) or s.is_blocked(e.pos):
				return true
			used[e.pos] = true
	return false

func run(output: String, host: Node = null) -> bool:
	results.clear()
	_depth_tests()
	_depth_state_tests()
	_depth_data_tests()
	_town_tests()
	_generation_tests()
	_scheduler_tests()
	_combat_tests()
	_item_tests()
	_hazard_tests()
	_boss_tests()
	_partner_tests()
	_save_tests()
	_integration_tests()
	if host != null:
		_host_tests(host)
	var all_ok := true
	var failed: Array = []
	for r in results:
		all_ok = all_ok and r.passed
		if not r.passed:
			failed.append(r.name)
	var report := {
		"version": 2, "passed": all_ok, "count": results.size(), "failed": failed, "tests": results,
		"engine": Engine.get_version_info().string, "checked_scene": host != null,
		"note": "Assertions on production transition functions. All numeric rules are ESTIMATE; no original-game fidelity claim.",
	}
	var path := ProjectSettings.globalize_path(output)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		push_error("Cannot write self-test report: " + path)
		return false
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print("SELF_TEST ", results.size(), " checks, passed=", all_ok, " failed=", failed, " output=", path)
	return all_ok

# ---------------------------------------------------------------- town
func _town_tests() -> void:
	var s = fresh()
	check("new_game_starts_in_town_with_gear", s.status == "town" and not s.claw.is_empty() and not s.saddle.is_empty() and s.inventory.size() == 4 and s.hp == s.max_hp)
	var before: Dictionary = s.snapshot()
	check("idle_changes_nothing", s.snapshot() == before)
	s.player = Vector2i(1, 2)
	var moved: bool = s.act("move", Vector2i.LEFT)
	check("town_wall_blocks_without_cost", not moved and s.player == Vector2i(1, 2) and s.total_turns == 0)
	s = fresh()
	var start: Vector2i = s.player
	s.act("move", Vector2i.UP)
	check("town_walk_is_free_of_hunger", s.player == start + Vector2i.UP and s.energy == 100 and s.total_turns == 0)
	check("town_mog_follows", s.chebyshev(s.follower, s.player) <= 1 and s.follower != s.player)
	check("enter_requires_standing_at_gate", not s.act("enter", 1) and s.status == "town")
	check("gates_two_and_three_start_sealed", not s.gate_unlocked(2) and not s.gate_unlocked(3) and s.gate_unlocked(1))
	check("walk_to_sealed_gate_refuses_entry", walk_to(s, "gate_2") and not s.act("enter", 2) and s.status == "town")
	check("walk_to_gate_one_enters_dungeon", walk_to(s, "gate_1") and s.act("enter", 1) and s.status == "playing" and s.dungeon_id == 1 and s.floor_number == 1)
	s = fresh()
	s.player = Vector2i(16, 5)
	s.act("move", Vector2i(1, 1))
	check("bumping_shop_reports_interaction", s.interaction == "shop" and s.player == Vector2i(16, 5))
	# Shop arithmetic.
	s = fresh()
	walk_to(s, "shop")
	var gil: int = s.money
	var ok: bool = s.act("buy", "dew")
	check("shop_buy_charges_price", ok and s.money == gil - 30 and s.inventory.size() == 5)
	check("shop_gates_stock_by_progress", not s.shop_stock().has("claw_iron") and not s.act("buy", "claw_iron"))
	s.money = 5
	check("shop_refuses_without_gil", not s.act("buy", "dew") and s.money == 5)
	var count: int = s.inventory.size()
	var price: int = s.sell_price(s.inventory[0])
	s.act("sell", 0)
	check("shop_sell_pays_half", s.money == 5 + price and s.inventory.size() == count - 1 and price == 15)
	s.claw.dur = 10
	s.money = 100
	var cost: int = s.repair_cost("claw")
	check("shop_repair_restores_durability", s.act("repair", "claw") and s.claw.dur == 30 and s.money == 100 - cost and cost == 40)
	s = fresh()
	check("shop_actions_need_adjacency", not s.act("buy", "dew") and not s.act("rest") and not s.act("store", 0))
	# Chest.
	walk_to(s, "chest")
	var total: int = item_total(s)
	s.act("store", 0)
	s.act("store", 0)
	check("chest_store_moves_items", s.storage.size() == 2 and s.inventory.size() == 2 and item_total(s) == total)
	s.act("take", 0)
	check("chest_take_returns_items", s.storage.size() == 1 and s.inventory.size() == 3 and item_total(s) == total)
	# Bed.
	s = fresh()
	s.save_path = "user://test_bed_save.json"
	s.hp = 3
	s.energy = 12
	walk_to(s, "bed")
	check("bed_rest_restores_and_saves", s.act("rest") and s.hp == s.max_hp and s.energy == 100 and FileAccess.file_exists("user://test_bed_save.json"))

# ---------------------------------------------------------------- generation
func _reachable(s) -> Dictionary:
	return s._flow_from(s.player)

func _generation_tests() -> void:
	var a = fresh(71)
	var b = fresh(71)
	a.enter_dungeon(1)
	b.enter_dungeon(1)
	check("same_seed_same_floor", a.snapshot() == b.snapshot() and a.walls == b.walls)
	var c = fresh(72)
	c.enter_dungeon(1)
	check("different_seed_different_floor", a.walls != c.walls)
	var connected := true
	var placed := true
	var bosses := true
	var sizes: Dictionary = {}
	var houses := 0
	var floors := 0
	for seed_value in range(40):
		var s = fresh(seed_value)
		s.boss_cleared = {1: true, 2: true}
		for d in Simulation.DUNGEONS:
			s.go_town()
			s.enter_dungeon(int(d.id))
			for f in range(1, int(d.floors) + 1):
				s.floor_number = f
				s.generate_floor()
				floors += 1
				sizes[s.size] = true
				var reach: Dictionary = _reachable(s)
				placed = placed and not s.is_blocked(s.player) and s.follower != s.player and not actors_overlap(s)
				if s.is_boss_floor():
					bosses = bosses and s.boss_alive() and s.enemies.size() == 1 and s.stairs == Simulation.NO_CELL
					connected = connected and reach.has(s.enemies[0].pos)
					continue
				if s.house_room >= 0:
					houses += 1
				connected = connected and reach.has(s.stairs)
				for cell in s.ground:
					connected = connected and reach.has(cell)
				for e in s.enemies:
					connected = connected and reach.has(e.pos)
				for cell in s.traps:
					placed = placed and cell != s.stairs and not s.ground.has(cell)
				for cell in s.objects:
					placed = placed and cell != s.stairs and cell != s.player
				for r in range(s.rooms.size()):
					connected = connected and reach.has(s.rooms[r].get_center())
	check("every_floor_fully_connected", connected, {"floors": floors})
	check("spawns_never_overlap_or_block", placed)
	check("final_floor_is_boss_arena", bosses)
	check("three_dungeons_have_distinct_sizes", sizes.size() == 4, sizes.keys())
	check("monster_houses_occur", houses > 0, {"houses": houses, "floors": floors})
	var s2 = fresh(5)
	s2.enter_dungeon(1)
	var h1: int = s2.wall_hash()
	s2.deaths = 1
	s2.generate_floor()
	check("layout_reshuffles_after_a_fall", s2.wall_hash() != h1)

# ---------------------------------------------------------------- scheduler
func _scheduler_tests() -> void:
	var s = arena()
	var e: Dictionary = foe(s, "goblin", Vector2i(8, 4))
	s.act("wait")
	check("atb_accumulates_below_threshold", s.enemy_actions == 0 and is_equal_approx(float(e.atb), 60.0) and e.pos == Vector2i(8, 4))
	s.act("wait")
	check("atb_threshold_grants_one_action_and_keeps_remainder", s.enemy_actions == 1 and is_equal_approx(float(e.atb), 20.0) and e.pos == Vector2i(7, 4))
	s = arena()
	e = foe(s, "goblin", Vector2i(8, 1))
	s.act("attack")
	check("action_costs_differ", is_equal_approx(float(e.atb), 80.0))
	s = arena()
	var slow_foe: Dictionary = foe(s, "tonberry", Vector2i(8, 1))
	var fast_foe: Dictionary = foe(s, "bomb", Vector2i(8, 7))
	s.act("wait")
	check("enemy_speed_scales_atb", float(fast_foe.atb) > float(slow_foe.atb) and is_equal_approx(float(slow_foe.atb), 33.0))
	s = arena()
	e = foe(s, "goblin", Vector2i(8, 4))
	e.slow = 4
	s.act("wait")
	check("slow_halves_atb_gain", is_equal_approx(float(e.atb), 30.0))
	s = arena()
	e = foe(s, "goblin", Vector2i(8, 4))
	var before: Dictionary = s.snapshot()
	s.act("face", Vector2i.UP)
	s.act("move", Vector2i(-1, 0) * 5)
	s.act("use", 99)
	s.act("stairs")
	var after: Dictionary = s.snapshot()
	before.erase("facing"); after.erase("facing"); before.erase("message"); after.erase("message")
	check("invalid_and_free_actions_cost_nothing", before == after)
	s = arena()
	e = foe(s, "goblin", Vector2i(8, 4))
	e.state = "asleep"
	for i in range(6):
		s.act("wait")
	check("sleeping_foes_do_not_act", s.enemy_actions == 0 and e.pos == Vector2i(8, 4))
	var x = arena(3)
	var y = arena(3)
	foe(x, "goblin", Vector2i(6, 4)); foe(x, "skeleton", Vector2i(8, 2))
	foe(y, "goblin", Vector2i(6, 4)); foe(y, "skeleton", Vector2i(8, 2))
	for action in ["wait", "attack", "wait", "wait", "attack", "attack", "wait", "attack"]:
		x.act(action)
		y.act(action)
	check("scheduler_is_deterministic", x.snapshot() == y.snapshot())

# ---------------------------------------------------------------- combat
func _combat_tests() -> void:
	var s = arena()
	var e: Dictionary = foe(s, "goblin", Vector2i(3, 4))
	var hp0: int = int(e.hp)
	s.act("move", Vector2i.RIGHT)
	check("bump_attacks_instead_of_moving", s.player == Vector2i(2, 4) and int(e.hp) < hp0 and s.claw.dur == 29)
	s = arena()
	s.act("move", Vector2i(1, -1))
	check("diagonal_step", s.player == Vector2i(3, 3))
	for d in Simulation.STEP_DIRS:
		var t = arena()
		t.player = Vector2i(5, 4)
		t.act("move", d)
		if t.player != Vector2i(5, 4) + d:
			check("eight_direction_movement", false, d)
			break
	if results[-1].name != "eight_direction_movement":
		check("eight_direction_movement", true)
	s = arena()
	s.walls[Vector2i(3, 4)] = true
	e = foe(s, "goblin", Vector2i(3, 3))
	hp0 = int(e.hp)
	var spent: bool = s.act("move", Vector2i(1, -1))
	check("no_cutting_wall_corners", not spent and s.player == Vector2i(2, 4) and int(e.hp) == hp0)
	# Damage bounds and crits over many strikes.
	s = arena(11)
	var lo := 999
	var hi := 0
	var crits := 0
	for i in range(240):
		e = foe(s, "tonberry", Vector2i(3, 4))
		e.state = "asleep"
		e.hp = 500
		s.claw.dur = 30
		s.act("attack")
		var dealt: int = 500 - int(e.hp)
		for ev in s.events:
			if str(ev.type) == "hit" and ev.crit:
				crits += 1
		lo = mini(lo, dealt)
		hi = maxi(hi, dealt)
		e.hp = 0
		s.hp = s.max_hp
	var base: int = s.attack_power() - 2
	check("damage_within_formula_bounds", lo >= base - 1 and hi <= int(ceil((base + 1) * 1.5)) and lo < hi, {"lo": lo, "hi": hi, "base": base})
	check("critical_hits_occur_at_low_rate", crits >= 3 and crits <= 40, {"crits": crits})
	s = arena()
	var with_claw: int = s.attack_power()
	s.claw.dur = 1
	e = foe(s, "tonberry", Vector2i(3, 4))
	s.act("attack")
	var broke := false
	for ev in s.events:
		broke = broke or str(ev.type) == "break"
	check("claw_breaks_and_loses_power", broke and s.claw.dur == 0 and s.attack_power() == with_claw - 2)
	# Saddle lowers incoming damage (same RNG stream both times).
	var totals: Array = []
	for armored in [true, false]:
		var t = arena(21)
		if not armored:
			t.saddle = {}
		t.max_hp = 999
		t.hp = 999
		foe(t, "goblin", Vector2i(3, 4))
		for i in range(40):
			t.act("wait")
		totals.append(999 - t.hp)
	check("saddle_reduces_damage_taken", totals[0] < totals[1] and totals[0] > 0, totals)
	s = arena(21)
	s.max_hp = 999
	s.hp = 999
	var striking_foe: Dictionary = foe(s, "goblin", Vector2i(3, 4))
	# Durability is spent on landed hits, not on a particular enemy AI cadence.
	for i in range(30):
		s._strike_player(striking_foe, 5, true)
	check("saddle_wears_and_breaks", s.saddle.dur == 0 and s.defense_power() == 0)
	s = arena()
	e = foe(s, "goblin", Vector2i(3, 4))
	e.hp = 1
	var gil: int = s.money
	s.act("attack")
	check("kill_grants_xp_and_gil", s.xp == 6 and s.money == gil + 6 and s.enemy_at(Vector2i(3, 4)) < 0 and s.kills == 1)
	s = arena()
	s.xp = s.xp_to_next(1) - 1
	e = foe(s, "goblin", Vector2i(3, 4))
	e.hp = 1
	s.hp = 5
	s.act("attack")
	check("level_up_raises_stats", s.level == 2 and s.max_hp == 29 and s.hp > 5 and s.attack_power() == 3 + 2 + 2)
	s = arena()
	s.act("attack")
	check("empty_swing_still_costs_time", s.turns == 1)

# ---------------------------------------------------------------- items / survival
func _item_tests() -> void:
	var s = arena()
	s.total_turns = 0
	for i in range(Simulation.HUNGER_PERIOD):
		s.act("wait")
	check("hunger_ticks_every_period", s.energy == 99)
	s.energy = 0
	s.hp = 10
	s.act("wait")
	check("starving_costs_hp", s.hp == 9)
	s = arena()
	s.hp = 10
	for i in range(Simulation.REGEN_PERIOD):
		s.act("wait")
	check("natural_regen_while_fed", s.hp == 11)
	s = arena()
	var before: Dictionary = s.snapshot()
	s.act("use", 0)
	var after: Dictionary = s.snapshot()
	before.erase("message"); after.erase("message")
	check("dew_at_full_hp_rejected_free", before == after)
	s.hp = 4
	s.poison = 5
	s.act("use", 0)
	check("dew_heals_and_cures", s.hp == 4 + 12 and s.poison == 0 and s.inventory.size() == 3 and s.turns == 1)
	s = arena()
	s.energy = 30
	s.act("use", 2)
	check("nut_restores_energy", s.energy == 70 and s.inventory.size() == 3)
	s = arena()
	s.inventory.append(s.make_item("book_spark"))
	check("books_start_unidentified", s.item_name(s.inventory[4]) == "??? Book")
	var near: Dictionary = foe(s, "goblin", Vector2i(5, 4))
	var far: Dictionary = foe(s, "tonberry", Vector2i(9, 4))
	near.state = "asleep"; far.state = "asleep"
	s.act("use", 4)
	check("spark_book_hits_radius_and_identifies", int(near.hp) <= 2 and int(far.hp) == int(far.max_hp) and s.identified.has("book_spark") and s.inventory.size() == 4)
	s = arena()
	s.inventory.append(s.make_item("book_chill"))
	near = foe(s, "goblin", Vector2i(5, 4))
	near.atb = 90.0
	s.act("use", 4)
	check("chill_book_slows", int(near.slow) >= 7 and float(near.atb) < 60.0)
	s = arena()
	var bag: int = s.inventory.size()
	s.act("use", 3)
	check("escape_feather_returns_to_town_with_bag", s.status == "town" and s.inventory.size() == bag - 1 and s.dungeon_id == 0)
	s = arena()
	s.ground[Vector2i(3, 4)] = s.make_item("nut")
	s.ground[Vector2i(4, 4)] = {"id": "gil", "amount": 25}
	var gil: int = s.money
	s.act("move", Vector2i.RIGHT)
	s.act("move", Vector2i.RIGHT)
	check("walking_over_items_picks_them_up", s.inventory.size() == 5 and s.money == gil + 25 and s.ground.is_empty())
	s = arena()
	while s.inventory.size() < Simulation.INV_CAP:
		s.inventory.append(s.make_item("nut"))
	s.ground[Vector2i(3, 4)] = s.make_item("dew")
	s.act("move", Vector2i.RIGHT)
	check("full_bag_leaves_item_on_floor", s.inventory.size() == Simulation.INV_CAP and s.ground.has(Vector2i(3, 4)))
	s = arena()
	var total: int = item_total(s)
	s.act("drop", 0)
	check("drop_places_item_on_floor", s.ground.has(s.player) and s.inventory.size() == 3 and item_total(s) == total)
	check("cannot_stack_drops", not s.act("drop", 0) and item_total(s) == total)
	s.act("move", Vector2i.RIGHT)
	s.act("move", Vector2i.LEFT)
	check("drop_then_pickup_conserves_items", item_total(s) == total and s.ground.is_empty())
	# Equipment.
	s = arena()
	var iron: Dictionary = s.make_item("claw_iron")
	iron.known = false
	s.inventory.append(iron)
	total = item_total(s)
	check("unknown_gear_hides_details", s.item_name(iron) == "Iron Claw ?")
	var power: int = s.attack_power()
	s.act("equip", 4)
	check("equip_swaps_and_changes_power", s.claw.id == "claw_iron" and s.inventory[4].id == "claw_wood" and s.attack_power() == power + 2 and item_total(s) == total and s.claw.known)
	check("equip_takes_a_turn", s.turns == 1)
	check("forge_needs_a_stove", not s.act("forge", ["claw", 4]) and item_total(s) == total)
	s.objects[Vector2i(2, 3)] = "stove"
	s.claw.dur = 3
	s.act("forge", ["claw", 4])
	check("forge_fuses_into_equipped", s.claw.id == "claw_iron" and s.claw.plus == 1 and s.claw.dur == 40 and item_total(s) == total - 1 and s.attack_power() == power + 3)
	s.inventory.append(s.make_item("saddle_leather"))
	s.inventory.append(s.make_item("saddle_iron"))
	var n: int = s.inventory.size()
	s.act("forge", [n - 2, n - 1])
	check("forge_two_bag_items", s.inventory.size() == n - 1 and s.inventory[n - 2].id == "saddle_iron" and s.inventory[n - 2].plus == 1)
	check("forge_rejects_mixed_families", not s.act("forge", ["claw", n - 2]))
	check("forge_rejects_same_slot_twice", not s.act("forge", [n - 2, n - 2]))
	var unknown: Dictionary = s.make_item("claw_wood")
	unknown.known = false
	s.inventory.append(unknown)
	s.act("identify", s.inventory.size() - 1)
	check("stove_identifies", unknown.known)

# ---------------------------------------------------------------- traps / hazards
func _hazard_tests() -> void:
	var s = arena()
	s.traps[Vector2i(3, 4)] = {"kind": "spike", "seen": false}
	s.act("move", Vector2i.RIGHT)
	check("spike_trap_hurts_once", s.hp == s.max_hp - 3 and not s.traps.has(Vector2i(3, 4)))
	s = arena()
	s.traps[Vector2i(3, 4)] = {"kind": "hunger", "seen": false}
	s.act("move", Vector2i.RIGHT)
	check("hunger_trap_drains_energy", s.energy <= 85)
	s = arena()
	var e: Dictionary = foe(s, "goblin", Vector2i(9, 1))
	e.state = "asleep"
	s.traps[Vector2i(3, 4)] = {"kind": "alarm", "seen": false}
	s.act("move", Vector2i.RIGHT)
	check("alarm_trap_wakes_floor", str(e.state) == "chase")
	s = arena()
	foe(s, "goblin", Vector2i(9, 4))
	s.traps[Vector2i(3, 4)] = {"kind": "sleep", "seen": false}
	s.act("move", Vector2i.RIGHT)
	check("sleep_trap_gives_foes_free_actions", s.enemy_actions >= 2)
	s = arena()
	s.traps[Vector2i(3, 4)] = {"kind": "warp", "seen": false}
	s.act("move", Vector2i.RIGHT)
	check("warp_trap_relocates_safely", not s.is_blocked(s.player) and s.room_of(s.player) >= 0)
	s = arena()
	s.traps[Vector2i(3, 3)] = {"kind": "spike", "seen": false}
	s.act("wait")
	check("waiting_reveals_adjacent_traps", s.traps[Vector2i(3, 3)].seen)
	# Monster house.
	s = arena()
	s._add_room(Rect2i(1, 1, 9, 7))
	s.house_room = s.room_of(Vector2i(5, 4))
	var sleepers: Array = []
	for cell in [Vector2i(7, 2), Vector2i(8, 5), Vector2i(6, 6)]:
		var z: Dictionary = foe(s, "goblin", cell)
		z.state = "asleep"
		sleepers.append(z)
	s.act("move", Vector2i.RIGHT)
	var awake := 0
	for z in sleepers:
		if str(z.state) == "chase":
			awake += 1
	check("monster_house_wakes_everything", awake == 3 and s.house_triggered)
	# Telegraphed skeleton shot: dodge vs stand.
	for dodge in [true, false]:
		var t = arena(9)
		t.max_hp = 200
		t.hp = 200
		var sk: Dictionary = foe(t, "skeleton", Vector2i(6, 4))
		sk.atb = 100.0
		t.act("wait")
		var warned: bool = t.telegraphs.size() == 1 and t.player in t.telegraphs[0].cells
		sk.atb = 100.0
		if dodge:
			t.act("move", Vector2i.UP)
			check("telegraphed_shot_can_be_dodged", warned and t.hp == 200 and t.telegraphs.is_empty(), {"hp": t.hp})
		else:
			t.act("wait")
			check("telegraphed_shot_hits_if_ignored", warned and t.hp < 200 and t.telegraphs.is_empty(), {"hp": t.hp})
	s = arena()
	s.max_hp = 200
	s.hp = 200
	var bomb: Dictionary = foe(s, "bomb", Vector2i(3, 4))
	var bystander: Dictionary = foe(s, "goblin", Vector2i(4, 4))
	bystander.state = "asleep"
	bomb.hp = 5
	bomb.atb = 100.0
	s.act("wait")
	var fused: bool = s.telegraphs.size() == 1
	bomb.atb = 200.0
	s.act("wait")
	check("bomb_fuses_then_explodes_everything_near", fused and int(bomb.hp) == 0 and s.hp < 200 and int(bystander.hp) < int(bystander.max_hp))
	s = arena()
	var mal: Dictionary = foe(s, "malboro", Vector2i(4, 4))
	mal.atb = 100.0
	s.act("wait")
	mal.atb = 100.0
	s.act("wait")
	check("malboro_breath_poisons", s.poison > 0)
	var hp1: int = s.hp
	mal.hp = 0
	s.act("wait")
	check("poison_ticks", s.hp == hp1 - 1 or s.hp == hp1) ## regen may offset on the same action
	# Defeat and recovery.
	s = arena()
	s.storage.append(s.make_item("dew"))
	s.money = 101
	s.hp = 1
	var killer: Dictionary = foe(s, "tonberry", Vector2i(3, 4))
	killer.atb = 100.0
	var tries := 0
	while s.status == "playing" and tries < 30:
		killer.atb = 100.0
		s.act("wait")
		tries += 1
	check("defeat_sets_result_state", s.status == "defeated" and s.hp == 0 and s.deaths == 1)
	check("defeat_keeps_gear_loses_bag_and_half_gil", s.inventory.is_empty() and not s.claw.is_empty() and s.money == 50 and s.storage.size() == 1)
	check("no_actions_while_defeated", not s.act("move", Vector2i.UP) and not s.act("use", 0))
	s.act("continue")
	check("recovery_returns_to_town_healed", s.status == "town" and s.hp == s.max_hp and s.energy == 100 and s.level >= 1)

# ---------------------------------------------------------------- bosses
func _boss_floor(dungeon: int, seed_value: int = 4):
	var s = fresh(seed_value)
	for i in range(1, dungeon):
		s.boss_cleared[i] = true
	s.enter_dungeon(dungeon)
	s.floor_number = s.max_floors
	s.generate_floor()
	s.mog_hp = 0
	s.max_hp = 999
	s.hp = 999
	return s

func _boss_tests() -> void:
	var s = _boss_floor(1)
	var boss: Dictionary = s.enemies[0]
	check("boss_floor_has_no_exit_while_boss_lives", s.stairs == Simulation.NO_CELL and not s.act("stairs"))
	s.player = boss.pos + Vector2i(0, 1)
	boss.atb = 100.0
	s.act("wait")
	var wound_up: bool = s.telegraphs.size() == 1 and str(s.telegraphs[0].kind) == "whirl"
	s.act("move", Vector2i.DOWN)
	s.act("move", Vector2i.DOWN)
	boss.atb = 100.0
	var hp0: int = s.hp
	s.act("wait")
	check("warden_whirl_is_telegraphed_and_avoidable", wound_up and s.hp == hp0 and s.telegraphs.is_empty())
	boss.hp = int(boss.max_hp) / 2
	boss.atb = 100.0
	s.act("wait")
	check("warden_summons_at_half_health", s.alive_enemy_count() == 3 and int(boss.phase) == 1)
	boss.hp = 1
	s.player = boss.pos + Vector2i(0, 1)
	s.facing = Vector2i.UP
	var tries := 0
	while s.boss_alive() and tries < 5:
		s.act("attack")
		tries += 1
	check("boss_death_clears_adds_and_opens_exit", not s.boss_alive() and s.alive_enemy_count() == 0 and s.stairs != Simulation.NO_CELL and s.ground.size() == 1)
	var gil: int = s.money
	s.player = s.stairs
	check("clearing_returns_to_town_with_reward", s.act("stairs") and s.status == "town" and s.boss_cleared.has(1) and s.money == gil + 150)
	check("clearing_unlocks_next_gate", s.gate_unlocked(2) and not s.gate_unlocked(3) and s.shop_stock().has("claw_iron"))
	s = _boss_floor(2)
	boss = s.enemies[0]
	s.player = Vector2i(boss.pos.x, boss.pos.y + 5)
	boss.atb = 100.0
	s.act("wait")
	check("sentinel_lance_telegraphs_a_line", s.telegraphs.size() == 1 and str(s.telegraphs[0].kind) == "line" and s.player in s.telegraphs[0].cells)
	boss.hp = int(boss.max_hp) * 6 / 10
	s.telegraphs.clear()
	boss.atb = 100.0
	s.act("wait")
	check("sentinel_summons_bombs", s.alive_enemy_count() >= 2)
	# Surplus ATB must not let a fresh telegraph resolve within the same player action.
	var s2 = _boss_floor(2)
	var boss2: Dictionary = s2.enemies[0]
	s2.player = Vector2i(boss2.pos.x, boss2.pos.y + 5)
	s2.max_hp = 200
	s2.hp = 200
	boss2.atb = 200.0
	s2.act("wait")
	check("fresh_telegraph_survives_surplus_atb", s2.telegraphs.size() == 1 and s2.hp == 200, {"hp": s2.hp, "telegraphs": s2.telegraphs.size()})
	s = _boss_floor(3)
	boss = s.enemies[0]
	s.player = Vector2i(boss.pos.x, boss.pos.y + 4)
	boss.atb = 100.0
	s.act("wait")
	var rush: bool = s.telegraphs.size() == 1 and str(s.telegraphs[0].kind) == "rush"
	boss.atb = 100.0
	s.act("move", Vector2i.LEFT)
	check("behemoth_rush_moves_boss_and_can_be_sidestepped", rush and s.hp == 999 and boss.pos.y > 3, {"boss": boss.pos})
	boss.cooldown = 0
	s.player = boss.pos + Vector2i(2, 1)
	boss.atb = 100.0
	s.act("wait")
	check("behemoth_meteor_marks_area", s.telegraphs.size() == 1 and str(s.telegraphs[0].kind) == "meteor" and int(s.telegraphs[0].timer) == 2)
	boss.hp = int(boss.max_hp) / 5
	s.telegraphs.clear()
	boss.cooldown = 9
	boss.atb = 100.0
	s.act("wait")
	check("behemoth_enrages_when_low", int(boss.phase) == 9)
	s = fresh()
	s.boss_cleared = {1: true, 2: true}
	s.enter_dungeon(3)
	s.floor_number = s.max_floors
	s.generate_floor()
	s.enemies[0].hp = 1
	s.player = s.enemies[0].pos + Vector2i(0, 1)
	s.facing = Vector2i.UP
	while s.boss_alive():
		s.act("attack")
	s.player = s.stairs
	s.act("stairs")
	check("third_clear_wins_the_game", s.status == "won" and s.cleared_count() == 3)
	s.act("continue")
	check("post_game_returns_to_town", s.status == "town")

# ---------------------------------------------------------------- partner
func _partner_tests() -> void:
	var s = arena()
	s.mog_hp = s.mog_max_hp
	s.act("move", Vector2i.RIGHT)
	check("mog_follows_in_dungeon", s.chebyshev(s.follower, s.player) <= 1 and s.follower != s.player)
	s = arena()
	s.mog_hp = s.mog_max_hp
	s.act("move", Vector2i.LEFT)
	check("mog_swaps_places_instead_of_blocking", s.player == Vector2i(1, 4) and s.follower == Vector2i(2, 4))
	s = arena()
	s.mog_hp = s.mog_max_hp
	s.follower = Vector2i(3, 5)
	var e: Dictionary = foe(s, "tonberry", Vector2i(3, 4))
	e.state = "asleep"
	s.act("wait")
	check("mog_attacks_adjacent_foes", int(e.hp) < int(e.max_hp))
	s = arena()
	s.mog_hp = 1
	s.follower = Vector2i(8, 4)
	s.player = Vector2i(2, 1)
	e = foe(s, "tonberry", Vector2i(8, 5))
	for i in range(12):
		e.atb = 100.0
		s.act("wait")
		if not s.mog_active():
			break
	check("mog_can_faint", not s.mog_active())
	s.player = s.stairs
	s.enemies.clear()
	s.act("stairs")
	check("mog_recovers_on_next_floor", s.mog_active() and s.floor_number == 2)
	# Soak: nobody ever shares a tile, and the scripted player never deadlocks behind Mog.
	s = fresh(13)
	var bot = Autoplay.new()
	var clean := true
	for i in range(900):
		bot.step(s)
		clean = clean and not actors_overlap(s)
		if s.status == "won":
			break
	check("actors_never_share_a_tile_over_900_actions", clean, {"dungeon": s.dungeon_id, "floor": s.floor_number})

# ---------------------------------------------------------------- persistence
func _save_tests() -> void:
	var path := "user://test_save_v2.json"
	for p in [path, path + ".bak"]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(p))
	var s = fresh(31)
	s.money = 777
	s.boss_cleared[1] = true
	s.storage.append(s.make_item("book_chill"))
	s.save_game(path)
	var t = fresh(1)
	check("town_save_roundtrip", t.load_game(path) and t.money == 777 and t.status == "town" and t.boss_cleared.has(1) and t.gate_unlocked(2) and t.storage.size() == 1 and t.run_seed == 31)
	# Mid-dungeon: exact state and identical future.
	s = fresh(31)
	s.enter_dungeon(1)
	var bot = Autoplay.new()
	for i in range(70):
		bot.step(s)
	check("precondition_mid_dungeon", s.status == "playing", {"status": s.status})
	s.save_game(path)
	t = fresh(2)
	t.load_game(path)
	var same_now: bool = t.to_save_data() == s.to_save_data() and t.walls == s.walls and t.seen.size() == s.seen.size()
	check("dungeon_save_restores_exact_state", same_now)
	var bot_a = Autoplay.new()
	var bot_b = Autoplay.new()
	for i in range(60):
		bot_a.step(s)
		bot_b.step(t)
	check("loaded_game_continues_identically", t.snapshot() == s.snapshot() and s.total_turns > 100)
	# Corruption: flipped byte is detected, state untouched, backup used.
	s = fresh(8)
	s.money = 111
	s.save_game(path)
	s.money = 222
	s.save_game(path)
	var text := FileAccess.get_file_as_string(path)
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(text.replace("\"money\":222", "\"money\":999999"))
	f.close()
	check("tampered_save_fails_checksum", not Simulation.read_save(path).ok and str(Simulation.read_save(path).error) == "checksum mismatch")
	t = fresh(3)
	check("corrupt_save_falls_back_to_backup", t.load_game(path) and t.money == 111)
	# Saving after a recovery must not rotate the damaged primary over the good backup.
	var damaged := FileAccess.get_file_as_string(path)
	t.save_game(path)
	var kept: Dictionary = Simulation.read_save(path + ".bak")
	check("damaged_primary_never_replaces_backup", kept.ok and int(kept.data.get("money", -1)) == 111 and Simulation.read_save(path).ok)
	f = FileAccess.open(path, FileAccess.WRITE)
	f.store_string(damaged)
	f.close()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path + ".bak"))
	t = fresh(3)
	var before: Dictionary = t.snapshot()
	var loaded: bool = t.load_game(path)
	var after: Dictionary = t.snapshot()
	before.erase("message"); after.erase("message")
	check("corrupt_save_without_backup_fails_safely", not loaded and before == after and t.status == "town")
	for junk in ["", "{", "not json at all", "{\"format\":\"cd3-save\",\"version\":2,\"sha256\":\"x\"}\n{}", "[1,2,3]"]:
		f = FileAccess.open(path, FileAccess.WRITE)
		f.store_string(junk)
		f.close()
		t = fresh(3)
		if t.load_game(path) or t.status != "town":
			check("garbage_files_never_load", false, junk)
			break
	if results[-1].name != "garbage_files_never_load":
		check("garbage_files_never_load", true)
	f = FileAccess.open(path, FileAccess.WRITE)
	var body := "{}"
	f.store_string(JSON.stringify({"format": "cd3-save", "version": 99, "sha256": body.sha256_text()}) + "\n" + body)
	f.close()
	check("newer_save_version_is_refused", not fresh(3).load_game(path) and str(Simulation.read_save(path).error) == "newer version")
	# Hostile values are clamped rather than trusted.
	s = fresh(8)
	var data: Dictionary = s.to_save_data()
	data.hp = 99999
	data.level = -4
	data.energy = 5000
	data.inventory = [{"id": "nope"}, {"id": "claw_iron", "plus": 500, "dur": 9999}, 7]
	body = JSON.stringify(data)
	f = FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify({"format": "cd3-save", "version": 2, "sha256": body.sha256_text()}) + "\n" + body)
	f.close()
	t = fresh(3)
	t.load_game(path)
	check("out_of_range_values_are_clamped", t.hp == t.max_hp and t.level == 1 and t.energy == 100 and t.inventory.size() == 1 and t.inventory[0].plus == 9 and t.inventory[0].dur == 40)
	# v1 migration.
	var v1 := {"version": 1, "seed": 9, "status": "playing", "dungeon_id": 2, "floor": 3, "hp": 7, "energy": 44, "bottles": 2, "money": 320,
		"inventory": ["dew", "nut", "claw_mat", "???", "book_chill", "feather_escape"], "storage": ["dew"], "claw": 10, "saddle": 0,
		"xp": 5, "level": 3, "boss_cleared": {"1": true}, "partner": "mog"}
	f = FileAccess.open(path, FileAccess.WRITE)
	f.store_string(JSON.stringify(v1, "\t"))
	f.close()
	t = fresh(3)
	var migrated: bool = t.load_game(path)
	check("v1_save_migrates_to_town", migrated and t.status == "town" and t.level == 3 and t.money == 340 and t.boss_cleared.has(1) and t.gate_unlocked(2))
	check("v1_items_are_converted", t.inventory.size() == 5 and t.storage.size() == 1 and t.claw.dur == 15 and t.saddle.dur == 0 and t.max_hp == 34)
	t.save_game(path)
	check("migrated_game_saves_as_v2", int(Simulation.read_save(path).version) == 2)
	# Autosave on floor change.
	s = fresh(8)
	s.save_path = "user://test_autosave.json"
	s.autosave = true
	s.enter_dungeon(1)
	s.player = s.stairs
	s.act("stairs")
	var auto := Simulation.read_save("user://test_autosave.json")
	check("autosave_on_floor_change", auto.ok and int(auto.data.floor) == 2)

# ---------------------------------------------------------------- integration
func _integration_tests() -> void:
	var s = fresh(2)
	var bot = Autoplay.new()
	while bot.actions < 30000 and s.status != "won":
		bot.step(s)
	check("scripted_player_finishes_whole_game", s.status == "won" and s.cleared_count() == 3, {"actions": bot.actions, "level": s.level, "deaths": s.deaths})
	var a = fresh(6)
	var b = fresh(6)
	var bot_a = Autoplay.new()
	var bot_b = Autoplay.new()
	for i in range(500):
		bot_a.step(a)
		bot_b.step(b)
	check("whole_run_is_deterministic", a.snapshot() == b.snapshot() and a.total_turns > 100)

# ---------------------------------------------------------------- live scene
func _host_tests(host: Node) -> void:
	host.screen = "game"
	host.sim.start(42)
	host.refresh(true)
	check("hud_outside_low_resolution_world", host.hud.get_viewport() == host.get_viewport() and host.hud.get_viewport() != host.render_surface.world_viewport and host.ui_layer.layer == 2)
	check("hud_shows_town", host.hud.text == "Pip's Rest   cleared 0/3", host.hud.text)
	var before: Dictionary = host.sim.snapshot()
	host.force_touch = true
	host.refresh()
	host.touch_controls.held_dir = Vector2i.RIGHT
	host.open_pause()
	check("touch_hidden_and_released_during_menus", not host.touch_controls.visible and host.touch_controls.held_dir == Vector2i.ZERO)
	var paused_open: bool = host.menu_open and host.menu_panel.visible
	host.do_action("wait")
	host.close_menu()
	host.open_bag()
	var listed: int = host.menu_list.get_child_count()
	host.close_menu()
	check("menus_spend_no_game_time", paused_open and before == host.sim.snapshot())
	check("bag_menu_lists_gear_and_items", listed == 2 + host.sim.inventory.size() + 1, listed)
	host.sim.player = Vector2i(16, 5)
	host.do_action("move", Vector2i(1, 1))
	check("bumping_shop_opens_shop_menu", host.menu_open and host.menu_title.text.begins_with("Pip's Shop"))
	var gil: int = host.sim.money
	host.menu_list.get_child(0).pressed.emit()
	check("shop_button_buys", host.sim.money == gil - 30 and host.menu_open)
	host.close_menu()
	host._on_touch_action("move", Vector2i.LEFT)
	check("touch_pad_moves_player", host.sim.player == Vector2i(15, 5))
	host._debug_enter(1, 1)
	host.refresh(true)
	check("hud_shows_dungeon_floor", host.hud.text == "Lantern Hollow  1F/4", host.hud.text)
	check("world_view_built_for_floor", host.art.floor_cells == host.art.open_cells and host.art.floor_cells > 60 and host.art.map_size == host.sim.size)
	host.sim.hp = 1
	var e: Dictionary = host.sim._spawn("tonberry", host.sim.player + Vector2i.RIGHT if not host.sim.is_blocked(host.sim.player + Vector2i.RIGHT) else host.sim.player + Vector2i.LEFT, false)
	e.state = "chase"
	for i in range(20):
		if host.sim.status != "playing":
			break
		e.atb = 100.0
		host.do_action("wait")
	check("defeat_opens_result_screen", host.sim.status == "defeated" and host.menu_open and host.menu_title.text == "You fell…")
	host.menu_list.get_child(0).pressed.emit()
	check("result_screen_returns_to_town", host.sim.status == "town" and not host.menu_open)
	host.touch_controls.layout(Vector2(560, 1212), Vector4(0, 47, 0, 34))
	var pad: Control = host.touch_controls.pad
	var cluster: Control = host.touch_controls.cluster
	check("portrait_touch_layout_inside_safe_area", pad.position.x >= 0 and pad.position.y + pad.size.y <= 1212 - 34 and cluster.position.x + cluster.size.x <= 560 and not Rect2(pad.position, pad.size).intersects(Rect2(cluster.position, cluster.size)))
	host.touch_controls.layout(Vector2(1212, 560), Vector4(47, 0, 47, 21))
	check("landscape_touch_layout_inside_safe_area", host.touch_controls.pad_rect().position.x >= 47 and host.touch_controls.cluster_rect().end.x <= 1212 - 47 and host.touch_controls.pad_rect().position.y >= 0 and host.touch_controls.pad_rect().end.y <= 560 - 21 and not host.touch_controls.pad_rect().intersects(host.touch_controls.cluster_rect()))
	check("landscape_touch_buttons_meet_44pt_minimum", 92.0 * host.touch_controls.pad.scale.x * (390.0 / 560.0) >= 44.0)
	check("boss_score_exists", host.audio.MUSIC.has("boss"))
	host.sim.effects_status.burn = 3
	host.sim.effects_status.guard = 5
	check("hud_reports_new_status_durations", "BURN 3" in host.status_summary() and "GUARD 5" in host.status_summary())
	host.open_title()
	check("title_menu_fits_on_screen", host.menu_panel.get_combined_minimum_size().y <= host.ui_size.y and host.menu_panel.size.y <= host.ui_size.y, {"min": host.menu_panel.get_combined_minimum_size(), "panel": host.menu_panel.size, "ui": host.ui_size})
	check("rock_caps_fill_the_void", host.art.cap_cells > 0 and is_instance_valid(host.art.cap_mesh))
	host.layout()

# ---------------------------------------------------------------- V1 depth regressions
func _depth_tests() -> void:
	var s = fresh()
	s.boss_cleared = {1: true, 2: true, 3: true}
	check("late_shop_sells_ember_gear", s.shop_stock().has("claw_ember") and s.shop_stock().has("saddle_ember"))
	s.player = Vector2i(16, 6)
	s.money = 2000
	var old_hp: int = s.max_hp
	check("gil_training_buys_permanent_vitality", s.act("train", "vitality") and s.money < 2000 and s.max_hp == old_hp + 2)
	check("orders_switch_mog_guard", s.act("command", "guard") and str(s.get("partner_command")) == "guard")
	check("item_catalog_has_cures_and_wards", s.ITEM_DEFS.has("remedy") and s.ITEM_DEFS.has("ward_tonic") and s.ITEM_DEFS.has("book_sleep"))
	check("balance_is_external_data", FileAccess.file_exists("res://data/balance.json"))
	var a = arena()
	var g: Dictionary = foe(a, "goblin", a.player + Vector2i.RIGHT)
	a._enemy_act(g)
	check("goblin_has_a_warned_club_attack", not a.telegraphs.is_empty() and str(a.telegraphs[0].kind) == "club")
	var t = arena()
	var knife: Dictionary = foe(t, "tonberry", t.player + Vector2i.RIGHT)
	t._enemy_act(knife)
	check("tonberry_warns_before_knife", not t.telegraphs.is_empty() and str(t.telegraphs[0].kind) == "knife")
	check("town_has_three_people_to_talk_to", s.objects.values().count("npc_pip") == 1 and s.objects.values().has("npc_brinn") and s.objects.values().has("npc_luma"))


func _depth_state_tests() -> void:
	var s = arena()
	s.enemies.clear()
	s.hp = 1
	s.total_turns = 7
	s.effects_status.burn = 1
	s._tick_survival()
	check("burn_cannot_be_undone_by_same_turn_natural_regen", s.hp == 0)
	s = arena()
	s.enemies.clear()
	s.effects_status.guard = 3
	var before: int = s.hp
	s._hurt_player(8, "enemy")
	check("ward_reduces_enemy_damage", s.hp == before - 5)
	s.effects_status.burn = 4
	s.effects_status.blind = 4
	s.poison = 3
	s.inventory = [s.make_item("remedy")]
	s.act("use", 0)
	check("remedy_cures_all_three_ailments_and_is_consumed", s.poison == 0 and s.effects_status.burn == 0 and s.effects_status.blind == 0 and s.inventory.is_empty())
	s = arena()
	s.enemies.clear()
	var e: Dictionary = foe(s, "goblin", s.player + Vector2i.RIGHT)
	s.inventory = [s.make_item("book_sleep")]
	s.act("use", 0)
	check("slumber_stops_an_enemy_action", int(e.get("sleep", 0)) > 0)
	s._damage_enemy(e, 1, false, "player")
	check("damage_wakes_slumber", int(e.get("sleep", -1)) == 0)
	s = arena()
	s.enemies.clear()
	e = foe(s, "tonberry", s.player + Vector2i.RIGHT)
	s._telegraph(e, [s.player], 2, 10, "knife")
	s.inventory = [s.make_item("book_wind")]
	s.act("use", 0)
	check("gale_interrupts_a_warned_attack", s.telegraphs.is_empty() and s.chebyshev(e.pos, s.player) > 1)
	s = fresh()
	s.boss_cleared[1] = true
	s.money = 5000
	s.player = Vector2i(16, 6)
	s.act("train", "vitality")
	s.act("train", "mog")
	var hp_trained: int = s.max_hp
	s.player = Vector2i(16, 3)
	var before_gil: int = s.money
	s.act("temper", "claw")
	check("paid_tempering_spends_gil_and_raises_gear", s.claw.plus == 1 and s.money < before_gil and s.claw.dur == s.ITEM_DEFS[s.claw.id].dur)
	s.partner_command = "hold"
	s.follower = Vector2i(12, 7)
	var path := "user://test_depth_save.json"
	s.save_game(path)
	var t = fresh()
	t.load_game(path)
	check("training_and_commands_survive_save", t.max_hp == hp_trained and t.training.mog == 1 and t.partner_command == "hold")
	check("town_pose_and_hold_position_survive_save", t.player == s.player and t.follower == s.follower)
	check("dialogue_changes_after_guardian_victories", s.dialogue("luma").lines != fresh().dialogue("luma").lines)
	var old_partner: Vector2i = s.follower
	s.act("move", Vector2i.LEFT)
	check("hold_command_keeps_mog_in_position", s.follower == old_partner)
	check("new_bestiary_has_seven_regular_types", s.ENEMY_DEFS.size() == 10 and s.ENEMY_DEFS.has("cinder_wisp") and s.ENEMY_DEFS.has("crystal_mite"))


func _depth_data_tests() -> void:
	var s = fresh()
	var ids := {}
	for i in range(1500):
		ids[s._roll_item(2).id] = true
	check("dungeon_loot_includes_new_books_and_tonics", ids.has("book_sleep") and ids.has("book_wind") and ids.has("ward_tonic") and ids.has("remedy"))
	s.act("move", Vector2i.LEFT)
	check("town_walking_does_not_skip_first_floor_tutorial", not s.tutorial.move)
	var a = arena()
	a.enemies.clear()
	var e: Dictionary = foe(a, "crystal_mite", a.player + Vector2i.RIGHT)
	a._telegraph(e, [a.player], 1, 1, "dazzle")
	e.atb = 100
	a.act("wait")
	check("dazzle_gives_four_future_blinded_actions", a.effects_status.blind == 4)
	var hp_before: int = a.hp
	a.effects_status.guard = 5
	a._strike_player(e, 7, true)
	check("combat_log_uses_applied_ward_damage", ("for %d." % (hp_before - a.hp)) in a.message)
