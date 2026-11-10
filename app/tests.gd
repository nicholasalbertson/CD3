extends RefCounted
const Simulation = preload("res://simulation.gd")
var results: Array[Dictionary] = []

func check(name: String, passed: bool, details: Variant) -> void:
	results.append({"name": name, "passed": passed, "details": details})
	print("PASS " if passed else "FAIL ", name, " ", details)

func fresh(seed_value: int = 42):
	var s = Simulation.new()
	s.start(seed_value)
	return s

func _toward(s, goal: Vector2i) -> Vector2i:
	var origin: Vector2i = s.player
	if origin == goal:
		return Vector2i.ZERO
	var queue: Array[Vector2i] = [origin]
	var parent := {origin: origin}
	var index := 0
	while index < queue.size():
		var current: Vector2i = queue[index]
		index += 1
		var arrived: bool = current == goal or (current != origin and s.chebyshev(current, goal) <= 1 and s.enemy_at(goal) >= 0)
		if arrived and current != origin:
			var step: Vector2i = current
			while parent[step] != origin:
				step = parent[step]
			return step - origin
		for d in Simulation.STEP_DIRS:
			var nxt: Vector2i = current + d
			if parent.has(nxt) or s.is_wall(nxt) or s.enemy_at(nxt) >= 0 or nxt == s.follower:
				continue
			parent[nxt] = current
			queue.append(nxt)
	return Vector2i.ZERO

func _clear_dungeon(s, dungeon: int) -> bool:
	var entered: bool = s.act("enter_%d" % dungeon)
	if not entered:
		return false
	if dungeon == 1:
		s.hook_durability = 4
	var guard := 0
	while s.status == "playing" and guard < 900:
		guard += 1
		if int(s.hp) <= 10 and (int(s.bottles) > 0 or s.inventory.has("dew") or s.inventory.has("nut")):
			s.act("heal")
			continue
		if s.floor_number < s.max_floors and int(s.hook_durability) < 6 and int(s.bottles) > 1 and s.player != s.stove:
			var to_stove: Vector2i = _toward(s, s.stove)
			if to_stove == Vector2i.ZERO:
				var dx := clampi(s.stove.x - s.player.x, -1, 1)
				var dy := clampi(s.stove.y - s.player.y, -1, 1)
				if dx != 0 and not s.is_wall(s.player + Vector2i(dx, 0)):
					dy = 0
				elif dy != 0 and not s.is_wall(s.player + Vector2i(0, dy)):
					dx = 0
				s.act("move", Vector2i(dx, dy))
			else:
				s.act("move", to_stove)
			continue
		if s.floor_number < s.max_floors and s.player == s.stove and int(s.hook_durability) < Simulation.HOOK_MAX and int(s.bottles) > 1:
			s.act("forge")
			continue
		if s.item.x >= 0 and int(s.bottles) < 2:
			var to_item: Vector2i = _toward(s, s.item)
			if to_item != Vector2i.ZERO:
				s.act("move", to_item)
				continue
		if s.nut.x >= 0 and int(s.energy) < 70:
			var to_nut: Vector2i = _toward(s, s.nut)
			if to_nut != Vector2i.ZERO:
				s.act("move", to_nut)
				continue
		if s.floor_number >= s.max_floors and s.enemy_alive():
			var boss: Dictionary = s.primary_enemy()
			var boss_pos: Vector2i = boss.pos
			if s.chebyshev(s.player, boss_pos) <= 2 and s.inventory.has("book_spark"):
				s.act("book_spark")
			elif s.chebyshev(s.player, boss_pos) <= 1:
				s.facing = boss_pos - s.player
				s.act("attack")
			else:
				var to_boss: Vector2i = _toward(s, boss_pos)
				if to_boss == Vector2i.ZERO:
					s.act("wait")
				else:
					s.act("move", to_boss)
			continue
		if s.player == s.stairs:
			s.act("stairs")
			continue
		var to_stairs: Vector2i = _toward(s, s.stairs)
		if to_stairs == Vector2i.ZERO:
			s.act("wait")
		else:
			s.act("move", to_stairs)
	return s.status != "playing" and bool(s.boss_cleared.get(dungeon, false)) and int(s.hp) > 0

func run(output: String, host: Node = null) -> bool:
	results.clear()
	var s = fresh()
	var before = s.snapshot()
	for i in range(600):
		s.idle(1.0 / 60.0)
	check("idle", s.snapshot() == before, {"seconds": 10, "before": before, "after": s.snapshot()})
	var previous = s.player
	s.act("move", Vector2i.RIGHT)
	check("move", s.player == previous + Vector2i.RIGHT and s.turns == 1 and s.enemy_atb == 25, s.snapshot())
	check("follower", s.follower == previous and s.follower != s.player, s.snapshot())
	s = fresh()
	for i in range(3):
		s.act("wait")
	check("scheduler_before_threshold", s.enemy_actions == 0 and s.enemy_atb == 75, s.snapshot())
	s.act("wait")
	check("scheduler_threshold", s.enemy_actions == 1 and s.enemy_atb == 0 and s.enemy == Vector2i(6, 3), s.snapshot())
	s = fresh()
	s.act("attack")
	s.act("attack")
	s.act("attack")
	check("scheduler_remainder", s.enemy_actions == 1 and s.enemy_atb == 20, s.snapshot())
	s = fresh()
	s.hp = 5
	s.act("heal")
	check("action_weights", s.hp == 15 and s.enemy_atb == 50 and s.turns == 1, s.snapshot())
	check("item_effect", s.bottles == 0 and s.hp == 15, s.snapshot())
	before = s.snapshot()
	s.act("heal")
	check("empty_item_rejected", before == s.snapshot(), s.snapshot())
	s = fresh()
	before = s.snapshot()
	s.act("heal")
	s.act("stairs")
	check("invalid_actions_free", before == s.snapshot(), s.snapshot())
	s = fresh()
	s.player = Vector2i(1, 1)
	before = s.snapshot()
	s.act("move", Vector2i.UP)
	check("wall_collision", s.snapshot() == before and s.player == Vector2i(1, 1), s.snapshot())
	s = fresh()
	s.act("move", Vector2i.LEFT)
	check("companion_swap", s.player == Vector2i(1, 3) and s.follower == Vector2i(2, 3), s.snapshot())
	s = fresh()
	s.enemy = Vector2i(3, 3)
	var target = s.enemy
	s.act("move", Vector2i.RIGHT)
	check("act", s.player == Vector2i(2, 3) and s.enemy == target and s.enemy_hp == 6 and s.enemy_atb == 40, s.snapshot())
	s.act("attack")
	check("enemy_defeat", s.enemy_hp == 0 and s.enemy_atb == 0, s.snapshot())
	s = fresh()
	s.act("move", Vector2i.RIGHT)
	s.act("move", Vector2i.RIGHT)
	check("item_pickup", s.bottles == 2 and s.item == Vector2i(-1, -1), s.snapshot())
	s = fresh()
	s.enemy = Vector2i(3, 3)
	s.enemy_atb = 75
	s.act("wait")
	check("enemy_damage", s.hp == 17 and s.enemy_actions == 1 and s.enemy_atb == 0, s.snapshot())
	s.hp = 2
	s.enemy_atb = 75
	s.act("wait")
	before = s.snapshot()
	s.act("move", Vector2i.DOWN)
	check("defeat_terminal", s.status == "lost" and s.hp == 0 and s.snapshot() == before, s.snapshot())
	check("defeat_clears_inventory", s.inventory.is_empty() and s.bottles == 0, {"money": s.money})
	var kept_money: int = int(s.money)
	s.act("return_town")
	check("defeat_returns_to_town", s.status == "town" and int(s.money) == kept_money and s.inventory.is_empty() and s.hp == Simulation.MAX_HP and s.player == Vector2i(2, 3), {"money": s.money, "status": s.status})
	s.start(42)
	check("restart", s.hp == 20 and s.energy == 100 and s.turns == 0 and s.status == "playing" and s.floor_number == 1, s.snapshot())
	s = fresh()
	s.energy = 1
	s.act("wait")
	check("energy_starvation", s.energy == 0 and s.hp == 19, s.snapshot())
	s = fresh()
	s.hp = 11
	s.energy = 63
	s.bottles = 2
	s.player = s.stairs
	s.act("stairs")
	check("floor_transition", s.floor_number == 2 and s.hp == 10 and s.energy == 63 and s.bottles == 2 and s.enemy_hp == 12 and s.enemy_atb == 0 and s.player == Vector2i(2, 3) and s.floor_curse == "dim", s.snapshot())
	check("multi_enemy_on_floor2", s.enemies.size() >= 2 and float(s.enemies[1].speed) > 1.0, {"enemies": s.enemies.size(), "speed": s.enemies[1].speed})
	while s.status == "playing":
		if s.floor_number >= s.max_floors:
			for i in range(s.enemies.size()):
				s.enemies[i]["hp"] = 0
			s._push_legacy()
		s.player = s.stairs
		s.act("stairs")
	check("victory_returns_town", s.status == "town" and s.boss_cleared.get(1, false), s.snapshot())
	s = fresh(71)
	var other = fresh(71)
	for action in ["move", "attack", "wait", "wait", "wait"]:
		s.act(action, Vector2i.RIGHT)
		other.act(action, Vector2i.RIGHT)
	check("deterministic_replay", s.snapshot() == other.snapshot() and s.walls == other.walls, s.snapshot())
	other = fresh(72)
	check("seed_changes_layout", s.walls != other.walls, {"seed_a": 71, "seed_b": 72})
	var reachable = true
	for seed_value in range(50):
		for floor_value in range(1, 4):
			s = fresh(seed_value)
			s.floor_number = floor_value
			s.generate_floor()
			var visited: Dictionary = {s.player: true}
			var queue: Array[Vector2i] = [s.player]
			var index = 0
			while index < queue.size():
				var current = queue[index]
				index += 1
				for d in Simulation.STEP_DIRS:
					var next: Vector2i = current + d
					if not s.is_wall(next) and not visited.has(next):
						visited[next] = true
						queue.append(next)
			reachable = reachable and visited.has(s.stairs) and visited.has(s.item) and visited.has(s.enemy)
	check("generated_floor_connectivity", reachable, {"seeds": 50, "floors_per_seed": 3})
	s = fresh()
	var no_overlap = true
	for i in range(40):
		s.act("wait")
		no_overlap = no_overlap and s.enemy != s.follower and s.enemy != s.player
		if s.status != "playing":
			break
	check("enemy_collision", no_overlap, s.snapshot())
	# S2.1 diagonal move + bump-attack
	s = fresh()
	s.walls.erase(Vector2i(3, 2))
	s.enemy = Vector2i(3, 2)
	s.player = Vector2i(2, 3)
	s.facing = Vector2i.RIGHT
	s.act("move", Vector2i(1, -1))
	check("diagonal_bump_attack", s.player == Vector2i(2, 3) and s.enemy_hp == 6 and s.hook_durability == Simulation.HOOK_MAX - 1, s.snapshot())
	s = fresh()
	s.walls.erase(Vector2i(3, 2))
	s.player = Vector2i(2, 3)
	s.act("move", Vector2i(1, -1))
	check("diagonal_step_supported", s.player == Vector2i(3, 2), s.snapshot())
	# S2.3 speed divergence (disable charge so ATB accumulates)
	s = fresh()
	s.floor_number = 2
	s.generate_floor()
	s.enemies[0]["atb"] = 0.0
	s.enemies[1]["atb"] = 0.0
	s.enemies[1]["charges"] = false
	s.act("wait")
	check("enemy_speed_divergence", float(s.enemies[1]["atb"]) > float(s.enemies[0]["atb"]), {"slow": s.enemies[0]["atb"], "fast": s.enemies[1]["atb"]})
	# S3 forge + gear
	s = fresh()
	s.player = s.stove
	s.bottles = 1
	s.hook_durability = 2
	s.act("forge")
	check("stove_forge_repairs_hook", s.hook_durability > 2, {"hook": s.hook_durability})
	# V1: one production partner (Wren). Hale's loose follow still works if forced.
	s = fresh()
	s.act("cycle_partner")
	check("partner_v1_locks_wren", s.partner_id == "wren", {"partner": s.partner_id})
	s = fresh()
	s.partner_id = "hale"
	s.follower = Vector2i(1, 3)
	s.player = Vector2i(2, 3)
	s.act("move", Vector2i.RIGHT)
	check("hale_loose_follow", s.follower == Vector2i(1, 3), s.snapshot())
	check("theme_bands", fresh().theme_id() == "lantern_hollow" and fresh().theme_id() != "", {"t1": fresh().theme_id()})
	# S6 nut pickup + identify ???
	s = fresh()
	s.walls.erase(Vector2i(2, 5))
	s.walls.erase(Vector2i(3, 5))
	s.nut = Vector2i(3, 5)
	s.player = Vector2i(2, 5)
	s.act("move", Vector2i.RIGHT)
	check("nut_pickup", s.nut == Vector2i(-1, -1) and s.inventory.has("nut"), {"inv": s.inventory, "en": s.energy})
	s = fresh()
	s.player = s.stove
	s.inventory.append("???")
	s.act("forge")
	check("identify_at_stove", s.inventory.has("hook_mat") and not s.inventory.has("???"), s.snapshot())
	# V1: dungeon 1 final floor is boss-gated; deeper packs live in dungeon 2+.
	s = fresh()
	s.floor_number = s.max_floors
	s.generate_floor()
	check("boss_on_final_floor", s.enemies.size() == 1 and str(s.enemies[0].state) == "boss", {"kinds": [s.enemies[0].kind], "state": s.enemies[0].state})
	s = fresh()
	s.dungeon_id = 2
	s.max_floors = int(s.dungeon_meta().floors)
	s.floor_number = 3
	s.generate_floor()
	var kinds: Array = []
	for e in s.enemies:
		kinds.append(e.kind)
	check("deeper_spawn_table", kinds.has("bramble") or kinds.has("shardling"), {"kinds": kinds})
	s = fresh()
	var text: String = s.hud_text()
	var hud_ok = text.contains("HP 20 / 20") and text.contains("ATB 0 / 100") and text.contains("FLOOR 1 / %d" % s.max_floors)
	if host != null:
		host.sim.start(42)
		host.refresh()
		host.do_action("move", Vector2i.RIGHT)
		var expect := "Lantern 1F/%d Lv1  HP 20/20  EN 99  DEW 1  ATB 25  HK20 $50" % host.sim.max_floors
		hud_ok = hud_ok and host.hud.is_inside_tree() and host.hud.visible and host.hud.text == expect
		text = host.hud.text
	check("hud", hud_ok and host != null, {"visible_label_text": text, "checked_scene": host != null})
	if host != null:
		check("hybrid_ui_is_outside_low_resolution_viewport", host.hud.get_viewport() == host.get_viewport() and host.hud.get_viewport() != host.render_surface.world_viewport and host.ui_layer.layer == 2, {"ui_layer": host.ui_layer.layer})
		host.sim.hp = 11
		host.sim.floor_number = 2
		host.refresh()
		var expect2 := "Lantern 2F/%d Lv1  HP 11/20  EN 99  DEW 1  ATB 25  HK20 $50" % host.sim.max_floors
		check("classic_hud_tracks_damage_and_floor", host.hud.text == expect2, {"visible_label_text": host.hud.text})
		var before_dialogue = host.sim.snapshot()
		host.toggle_dialogue()
		check("dialogue_keeps_sharp_parent_viewport", host.dialogue_root.visible and host.dialogue_root.get_viewport() == host.hud.get_viewport(), {"visible": host.dialogue_root.visible})
		host.toggle_dialogue()
		check("dialogue_does_not_spend_game_actions", before_dialogue == host.sim.snapshot(), host.sim.snapshot())
		var before_ui: Dictionary = host.sim.snapshot()
		host.map_open = true
		host.refresh()
		host.toggle_pause()
		host.toggle_dialogue()
		host.toggle_pause()
		host.map_open = false
		host.refresh()
		check("pause_help_map_are_free", before_ui == host.sim.snapshot() and not host.paused, {"paused": host.paused})
		var before_panels: Dictionary = host.sim.snapshot()
		host.inventory_open = true
		host.menu_open = true
		host.text_scale = 1.3
		host.refresh()
		host.inventory_open = false
		host.menu_open = false
		host.text_scale = 1.0
		host.refresh()
		check("inventory_and_settings_are_free", before_panels == host.sim.snapshot(), {"paused": host.paused})
		var before_hint: Dictionary = host.sim.snapshot()
		var hint_text: String = host.tutorial_hint()
		check("tutorial_hint_is_free", hint_text != "" and before_hint == host.sim.snapshot(), {"hint": hint_text})
	s = fresh()
	# Playable loop: stair-warp dungeon 1 with boss force-clear → town.
	s.act("move", Vector2i.RIGHT)
	s.act("wait")
	while s.status == "playing":
		if s.floor_number >= s.max_floors:
			for i in range(s.enemies.size()):
				s.enemies[i]["hp"] = 0
			s._push_legacy()
		s.player = s.stairs
		s.act("stairs")
	check("complete_playable_loop", s.status == "town" and s.boss_cleared.get(1, false) and s.hp > 0, s.snapshot())
	# V1 town + save + traps + books
	s = fresh()
	s.go_town()
	check("town_hub", s.status == "town", s.snapshot())
	s.act("enter_2")
	check("enter_crystal", s.status == "playing" and s.dungeon_id == 2 and s.theme_id() == "crystal_depths", {"d": s.dungeon_id, "t": s.theme_id()})
	s = fresh()
	s.traps[Vector2i(3, 3)] = "spike"
	s.player = Vector2i(2, 3)
	s.walls.erase(Vector2i(3, 3))
	var hp0: int = int(s.hp)
	s.act("move", Vector2i.RIGHT)
	check("trap_spike", s.hp < hp0 and not s.traps.has(Vector2i(3, 3)), {"hp": s.hp})
	s = fresh()
	s.act("book_spark")
	check("book_spark_consumes", not s.inventory.has("book_spark"), s.snapshot())
	s = fresh()
	s.go_town()
	s.save_game("user://v1_test_save.json")
	s.money = 0
	s.load_game("user://v1_test_save.json")
	check("local_save_roundtrip", s.money == 50 and s.status == "town", s.snapshot())
	s = fresh()
	var legacy := {
		"version": 1, "seed": 42, "status": "town", "dungeon_id": 0, "floor": 1,
		"hp": 18, "energy": 40, "bottles": 2, "money": 77,
		"inventory": ["claw_mat", "feather_escape"], "storage": ["feather_escape"],
		"claw": 7, "saddle": 9, "xp": 0, "level": 1, "boss_cleared": {}, "partner": "cid",
	}
	var legacy_file := FileAccess.open("user://v1_legacy_save.json", FileAccess.WRITE)
	legacy_file.store_string(JSON.stringify(legacy))
	legacy_file.close()
	var migrated: bool = s.load_game("user://v1_legacy_save.json")
	check("save_v1_migrates_names", migrated and s.partner_id == "hale" and s.hook_durability == 7 and s.coat_durability == 9 and s.inventory.has("hook_mat") and s.inventory.has("hearth_token") and s.storage.has("hearth_token") and s.money == 77 and s.hp == 18, {"partner": s.partner_id, "inv": s.inventory, "hook": s.hook_durability})
	s = fresh()
	var before_corrupt: Dictionary = s.snapshot()
	var bad := FileAccess.open("user://v1_corrupt_save.json", FileAccess.WRITE)
	bad.store_string("{not json")
	bad.close()
	var rejected: bool = s.load_game("user://v1_corrupt_save.json")
	check("corrupt_save_rejected", rejected == false and s.snapshot() == before_corrupt, {"status": s.status})
	var future := FileAccess.open("user://v1_future_save.json", FileAccess.WRITE)
	future.store_string(JSON.stringify({"version": 99, "status": "town"}))
	future.close()
	check("future_save_rejected", s.load_game("user://v1_future_save.json") == false and s.snapshot() == before_corrupt, s.message)
	s = fresh()
	s.floor_number = 2
	s.act("wait")
	check("deeper_floor_hunger", s.energy == 98 and s.hp == 20, {"energy": s.energy})
	s = fresh()
	s.traps[Vector2i(4, 3)] = "spike"
	s.walls.erase(Vector2i(3, 3))
	s.act("move", Vector2i.RIGHT)
	check("trap_revealed_before_step", s.player == Vector2i(3, 3) and s.known_traps.has(Vector2i(4, 3)) and s.traps.has(Vector2i(4, 3)) and s.hp == 20, {"known": s.known_traps.keys()})
	s = fresh()
	var house := Vector2i(7, 6)
	for step in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		s.walls.erase(house + step)
	s.walls.erase(house)
	s.room_tags[house] = "house"
	s.player = Vector2i(6, 6)
	s.follower = Vector2i(5, 6)
	if s.enemies.size() > 0:
		s.enemies[0]["pos"] = Vector2i(10, 3)
		s._push_legacy()
	s.act("move", Vector2i.RIGHT)
	var open_exit := 0
	for exit_step in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		var cell: Vector2i = s.player + exit_step
		if not s.is_wall(cell) and s.enemy_at(cell) < 0 and cell != s.follower:
			open_exit += 1
	check("monster_house_leaves_exit", s.player == house and open_exit >= 1 and s.alive_enemy_count() >= 2 and s.alive_enemy_count() <= 4, {"open": open_exit, "foes": s.alive_enemy_count(), "msg": s.message})
	s = fresh()
	s.floor_number = s.max_floors
	s.generate_floor()
	var boss_hp: int = int(s.hp)
	s.act("wait")
	s.act("wait")
	s.act("wait")
	check("boss_telegraph_before_blast", s.hp == boss_hp and s.message.contains("Hollow Warden") and s.message.contains("gathers a blast"), {"hp": s.hp, "msg": s.message, "charge": s.enemies[0]["charge"]})
	var lantern_connected := true
	for lantern_seed in range(150):
		for lantern_floor in range(1, 4):
			s = fresh(lantern_seed)
			s.floor_number = lantern_floor
			s.generate_floor()
			var stair_visited: Dictionary = {s.player: true}
			var stair_queue: Array[Vector2i] = [s.player]
			var stair_index := 0
			while stair_index < stair_queue.size():
				var stair_cell: Vector2i = stair_queue[stair_index]
				stair_index += 1
				for stair_dir in Simulation.STEP_DIRS:
					var stair_next: Vector2i = stair_cell + stair_dir
					if not s.is_wall(stair_next) and not stair_visited.has(stair_next):
						stair_visited[stair_next] = true
						stair_queue.append(stair_next)
			lantern_connected = lantern_connected and stair_visited.has(s.stairs)
	check("lantern_150_seeds_reach_stairs", lantern_connected, {"seeds": 150, "floors": 3})
	var soft_ok := true
	var soft_fail := {}
	for dungeon_id in [1, 2, 3]:
		for seed_id in range(150):
			var probe = fresh(seed_id)
			probe.dungeon_id = dungeon_id
			probe.max_floors = int(probe.dungeon_meta().floors)
			for floor_id in range(1, probe.max_floors + 1):
				probe.floor_number = floor_id
				probe.generate_floor()
				var open_start: bool = not probe.is_wall(probe.player) and not probe.is_wall(probe.stairs)
				var reach: Dictionary = {probe.player: true}
				var rq: Array[Vector2i] = [probe.player]
				var ri := 0
				while ri < rq.size():
					var rc: Vector2i = rq[ri]
					ri += 1
					for rd in Simulation.STEP_DIRS:
						var rn: Vector2i = rc + rd
						if not probe.is_wall(rn) and not reach.has(rn):
							reach[rn] = true
							rq.append(rn)
				var boss_ok: bool = true
				if floor_id == probe.max_floors:
					boss_ok = probe.enemies.size() == 1 and str(probe.enemies[0].state) == "boss" and int(probe.enemies[0].hp) > 0
				if not (open_start and reach.has(probe.stairs) and reach.has(probe.stove) and boss_ok):
					soft_ok = false
					soft_fail = {"dungeon": dungeon_id, "seed": seed_id, "floor": floor_id}
					break
			if not soft_ok:
				break
		if not soft_ok:
			break
	check("softlock_150_seeds_each_dungeon", soft_ok, soft_fail if not soft_ok else {"seeds": 150, "dungeons": 3})
	s = fresh()
	s.go_town()
	s.act("store_item")
	var stored: bool = s.storage.size() == 1 and s.inventory.size() == 2
	s.act("take_item")
	check("town_storage_roundtrip", stored and s.storage.is_empty() and s.inventory.size() == 3, {"storage": s.storage, "inv": s.inventory})
	s.act("enter_1")
	s.act("hearth_token")
	check("hearth_token_returns_to_town", s.status == "town" and not s.boss_cleared.get(1, false), {"status": s.status})
	s = fresh()
	s.go_town()
	var cleared_all := true
	for dungeon_id in [1, 2, 3]:
		if s.status == "won":
			s.status = "town"
		s.act("rest")
		var bought := 0
		while int(s.bottles) < 4 and int(s.money) >= 12 and bought < 4:
			s.act("buy_dew")
			bought += 1
		cleared_all = cleared_all and _clear_dungeon(s, dungeon_id)
		if dungeon_id == 1 and cleared_all:
			s.act("save")
			var saved_money: int = int(s.money)
			s.money = 1
			s.boss_cleared = {}
			s.act("load")
			cleared_all = cleared_all and int(s.money) == saved_money and bool(s.boss_cleared.get(1, false))
	check("v1_three_dungeon_clear", cleared_all and s.status == "won" and bool(s.boss_cleared.get(1, false)) and bool(s.boss_cleared.get(2, false)) and bool(s.boss_cleared.get(3, false)), {"status": s.status, "bosses": s.boss_cleared, "hp": s.hp, "turns": s.turns})
	s = fresh()
	s.enemies[0]["role"] = "ranged"
	s.enemies[0]["pos"] = Vector2i(6, 3)
	s.enemies[0]["atb"] = 80
	s._push_legacy()
	var ranged_pos: Vector2i = s.enemies[0].pos
	s.act("wait")
	check("ranged_enemy_shoots_without_closing", int(s.hp) < 20 and s.enemies[0].pos == ranged_pos, {"hp": s.hp, "pos": s.enemies[0].pos})
	s = fresh()
	s.enemies[0]["role"] = "flee"
	s.enemies[0]["hp"] = 4
	s.enemies[0]["pos"] = Vector2i(4, 3)
	s.enemies[0]["atb"] = 90
	s._push_legacy()
	s.act("wait")
	check("wounded_enemy_flees", int(s.enemies[0].pos.x) > 4, {"pos": s.enemies[0].pos})
	s = fresh()
	s.enemies[0]["pos"] = Vector2i(8, 3)
	s.enemies.append(s._make_enemy(Vector2i(5, 3), "mite", 1.0))
	s.enemies[1]["role"] = "caller"
	s.enemies[1]["atb"] = 90
	s.enemies[0]["atb"] = 0
	s.act("wait")
	check("caller_boosts_allies", float(s.enemies[0].atb) >= 40.0 and bool(s.enemies[1].get("called", false)), {"ally": s.enemies[0].atb})
	s = fresh()
	s.act("order_guard")
	var guard_turns: int = int(s.turns)
	s.act("move", Vector2i.RIGHT)
	check("wren_guard_holds_distance", s.wren_order == "guard" and guard_turns == 0 and s.follower == Vector2i(1, 3), {"follower": s.follower, "turns": guard_turns})
	s = fresh()
	s.energy = 20
	s.nut = Vector2i(2, 4)
	s.walls.erase(Vector2i(2, 4))
	s.act("wait")
	check("wren_fetches_nut_when_hungry", s.follower == Vector2i(2, 4), {"follower": s.follower, "msg": s.message})
	s = fresh()
	s.go_town()
	s.inventory.erase("book_spark")
	s.act("buy_nut")
	s.act("buy_spark")
	check("town_shop_nut_and_spark", s.inventory.has("nut") and s.inventory.has("book_spark") and int(s.money) == 12, {"money": s.money, "inv": s.inventory})
	s = fresh()
	s.inventory.append("book_mend")
	s.hook_durability = 2
	s.act("book_mend")
	check("book_mend_repairs", int(s.hook_durability) == 10, {"hook": s.hook_durability})
	s = fresh()
	s.inventory.append("book_ward")
	s.act("book_ward")
	s.enemies[0]["pos"] = Vector2i(3, 3)
	s.enemies[0]["atb"] = 90
	s._push_legacy()
	s.act("wait")
	check("book_ward_absorbs", int(s.hp) == 20 and int(s.coat_guard) == 0, {"hp": s.hp, "guard": s.coat_guard})
	s = fresh()
	s.player = s.stove
	s.inventory.append("hook_mat")
	s.money = 20
	s.act("forge")
	check("forge_upgrade_hook", int(s.hook_bonus) == 1 and int(s.money) == 10, {"bonus": s.hook_bonus, "money": s.money})
	var legacy_v2 := {"version": 2, "seed": 7, "status": "town", "dungeon_id": 0, "hp": 12, "energy": 40, "bottles": 1, "money": 15, "inventory": [], "storage": [], "hook": 9, "coat": 8, "partner": "wren", "boss_cleared": {}}
	var v2f := FileAccess.open("user://ash_v2_save.json", FileAccess.WRITE)
	v2f.store_string(JSON.stringify(legacy_v2))
	v2f.close()
	s = fresh()
	var v2_ok: bool = s.load_game("user://ash_v2_save.json")
	check("save_v2_migrates_to_v3", v2_ok and s.wren_order == "follow" and int(s.hook_bonus) == 0 and int(s.hook_durability) == 9 and int(s.hp) == 12, {"order": s.wren_order, "bonus": s.hook_bonus})
	s = fresh()
	var auto_dir: Vector2i = s.auto_step()
	check("auto_step_is_legal", auto_dir != Vector2i.ZERO and not s.is_wall(s.player + auto_dir) and int(s.turns) == 0, {"step": [auto_dir.x, auto_dir.y]})
	s = fresh()
	s.play_campaign_slice()
	var camp_fp: String = s.campaign_fingerprint()
	var camp_player: Vector2i = s.player
	s.save_game("user://campaign_roundtrip.json")
	s.money = 0
	s.inventory.clear()
	s.storage.clear()
	s.hook_bonus = 0
	s.hook_affix = ""
	s.coat_guard = 0
	s.player = Vector2i(2, 3)
	var camp_ok: bool = s.load_game("user://campaign_roundtrip.json")
	check("campaign_save_restores_progress", camp_ok and s.campaign_fingerprint() == camp_fp and s.player == camp_player and s.storage.size() > 0 and s.hook_bonus == 1 and s.hook_affix == "bright" and s.coat_guard == 1 and s.status == "playing", {"fp": s.campaign_fingerprint()})
	s = fresh()
	s.tutorial_step = 1
	var skip_turns: int = int(s.turns)
	s.act("tutorial_skip")
	s.save_game("user://tutorial_save.json")
	s.tutorial_done = false
	s.tutorial_step = 3
	s.load_game("user://tutorial_save.json")
	check("tutorial_skip_is_remembered", s.tutorial_done and s.tutorial_step == -1 and int(s.turns) == skip_turns, {"step": s.tutorial_step, "turns": s.turns})
	s = fresh()
	s.tutorial_step = 1
	s.act("move", Vector2i.RIGHT)
	check("tutorial_move_step", s.tutorial_step == 2, {"step": s.tutorial_step})
	s = fresh()
	s.inventory.append("book_sleep")
	s.enemies[0]["pos"] = Vector2i(3, 3)
	s._push_legacy()
	s.act("book_sleep")
	check("sleep_book_skips_a_turn", int(s.enemies[0].get("sleep", 0)) >= 1 and s.enemies[0].pos == Vector2i(3, 3), {"sleep": s.enemies[0].get("sleep", 0), "pos": s.enemies[0].pos})
	s = fresh()
	s.poison = 2
	s.sleep_turns = 1
	s.confusion = 1
	s.inventory.append("book_purge")
	s.act("book_purge")
	check("purge_clears_status", s.poison == 0 and s.sleep_turns == 0 and s.confusion == 0 and not s.inventory.has("book_purge"), {"psn": s.poison})
	s = fresh()
	s.enemies[0]["kind"] = "warden"
	s.enemies[0]["state"] = "boss"
	s.enemies[0]["max_hp"] = 30
	s.enemies[0]["hp"] = 16
	s.enemies[0]["pos"] = Vector2i(3, 3)
	s.facing = Vector2i.RIGHT
	s._push_legacy()
	s.act("attack")
	check("boss_second_phase_telegraphs", int(s.enemies[0].get("phase", 1)) == 2 and s.message.contains("telegraphs"), {"hp": s.enemies[0].hp, "msg": s.message})
	s = fresh()
	s.act("set_hard")
	s.act("wait")
	check("hard_mode_hunger_is_heavier", s.hard_mode and int(s.energy) == 98, {"en": s.energy})
	s = fresh()
	s.status = "won"
	s.boss_cleared[1] = true
	s.boss_cleared[2] = true
	s.boss_cleared[3] = true
	var bonus_ok: bool = s.act("enter_bonus")
	check("bonus_gallery_reuses_a_dungeon", bonus_ok and s.dungeon_id == 4 and s.status == "playing" and s.theme_id() in ["lantern_hollow", "crystal_depths", "ember_sanctuary"], {"theme": s.theme_id(), "floors": s.max_floors})
	var fuzz_ok := true
	for fuzz_seed in range(20):
		var fuzz = fresh(fuzz_seed)
		fuzz_ok = fuzz_ok and fuzz.fuzz_steps(fuzz_seed, 40)
	check("fuzz_inputs_stay_in_bounds", fuzz_ok, {"seeds": 20, "steps": 40})
	var sweeps := {"clears": 0, "deaths": 0, "stalls": 0, "hunger": 0, "runs": 0, "by_dungeon": {}}
	for sweep_dungeon in [1, 2, 3]:
		var row := {"clears": 0, "deaths": 0, "stalls": 0, "hunger": 0}
		for sweep_seed in range(12):
			var sweep = fresh(sweep_seed)
			sweep.go_town()
			sweep.act("rest")
			var bought := 0
			while int(sweep.money) >= 12 and int(sweep.bottles) < 4 and bought < 3:
				sweep.act("buy_dew")
				bought += 1
			var sweep_cleared: bool = _clear_dungeon(sweep, sweep_dungeon)
			sweeps.runs = int(sweeps.runs) + 1
			if sweep_cleared:
				sweeps.clears = int(sweeps.clears) + 1
				sweeps.hunger = int(sweeps.hunger) + int(sweep.energy)
				row.clears = int(row.clears) + 1
				row.hunger = int(row.hunger) + int(sweep.energy)
			elif sweep.status == "lost":
				sweeps.deaths = int(sweeps.deaths) + 1
				row.deaths = int(row.deaths) + 1
			else:
				sweeps.stalls = int(sweeps.stalls) + 1
				row.stalls = int(row.stalls) + 1
		sweeps.by_dungeon[str(sweep_dungeon)] = row
	var sweep_runs: int = int(sweeps.runs)
	var sweep_clears: int = int(sweeps.clears)
	check("balance_sweep_clears_a_majority", sweep_clears * 2 >= sweep_runs, sweeps)
	var ember_row: Dictionary = sweeps.by_dungeon["3"]
	var ember_clears: int = int(ember_row.clears)
	var ember_mean: int = 0 if ember_clears == 0 else int(ember_row.hunger) / ember_clears
	check("ember_clear_rate_and_energy_margin", ember_clears >= 12 and ember_mean >= 12, {"clears": ember_clears, "mean_en": ember_mean, "row": ember_row})
	print("BALANCE_SWEEP ", sweeps)
	if host != null:
		host.binds["attack"] = KEY_J
		host.reduced_motion = true
		host.colorblind = true
		host._save_settings()
		host.binds.clear()
		host.reduced_motion = false
		host.colorblind = false
		host._load_settings()
		check("settings_remap_and_access_roundtrip", host._bound("attack") == KEY_J and host.reduced_motion and host.colorblind, {"attack": host._bound("attack")})
	s = fresh()
	s.go_town()
	var before_talk: Dictionary = s.snapshot()
	s.act("talk_smith")
	check("town_talk_is_free", s.snapshot() == before_talk and "Hale" in s.message, {"msg": s.message})
	s.act("buy_special")
	check("shop_rotation_sells_a_seeded_good", s.inventory.has(s.shop_special()) and int(s.money) == 50 - 22, {"good": s.shop_special(), "money": s.money})
	s = fresh()
	s.act("order_stay")
	var stayed: Vector2i = s.follower
	s.act("move", Vector2i.RIGHT)
	check("wren_stay_holds_her_cell", s.wren_order == "stay" and s.follower == stayed, {"follower": s.follower})
	s = fresh()
	s.walls.erase(Vector2i(3, 6))
	s.walls.erase(Vector2i(3, 7))
	s.room_tags[Vector2i(3, 7)] = "shrine"
	s.player = Vector2i(3, 6)
	s.follower = Vector2i(2, 6)
	s.hp = 10
	s.energy = 40
	s.act("move", Vector2i.DOWN)
	check("shrine_room_restores_a_little", s.player == Vector2i(3, 7) and int(s.hp) == 14 and int(s.energy) >= 47, {"hp": s.hp, "en": s.energy, "msg": s.message})
	s = fresh()
	s.wren_level = 3
	s.save_game("user://wren_level.json")
	s.wren_level = 1
	s.load_game("user://wren_level.json")
	check("wren_level_roundtrips", int(s.wren_level) == 3, {"level": s.wren_level})
	s = fresh()
	s.act("order_cover")
	check("wren_cover_needs_a_level", s.wren_cover == 0 and "not ready" in s.message, {"msg": s.message})
	s.wren_level = 2
	s.act("order_cover")
	var hp_before: int = s.hp
	s._hurt_player(4, "test %d")
	check("wren_shoulders_a_blow", s.wren_cover == 1 and s.hp == hp_before - 2, {"hp": s.hp, "cover": s.wren_cover})
	s = fresh()
	s.wren_level = 3
	s.traps[Vector2i(4, 4)] = "spike"
	s.act("order_mark")
	check("wren_marks_the_floor", s.known_traps.has(Vector2i(4, 4)), {"traps": s.known_traps.keys()})
	s = fresh()
	s.walls.erase(Vector2i(4, 4))
	s.room_tags[Vector2i(4, 4)] = "lore"
	s.player = Vector2i(4, 3)
	s.follower = Vector2i(3, 3)
	s.act("move", Vector2i.DOWN)
	check("lore_note_is_original", s.inventory.has("lore_lantern_hollow") and "Pip's Rest" in s.message, {"msg": s.message, "inv": s.inventory})
	s = fresh()
	s.walls.erase(Vector2i(5, 4))
	s.room_tags[Vector2i(5, 4)] = "echo"
	s.player = Vector2i(5, 3)
	s.follower = Vector2i(4, 3)
	s.hook_durability = 4
	s.act("move", Vector2i.DOWN)
	check("echo_room_steadies_the_hook", s.hook_durability == 10 and "echo" in s.message.to_lower(), {"hook": s.hook_durability})
	s = fresh()
	s.go_town()
	s.boss_cleared[1] = true
	s.act("talk_smith")
	check("smith_line_changes_after_a_clear", "One depth" in s.message, {"msg": s.message})
	s = fresh()
	s.wren_level = 2
	s.act("order_sync")
	s.enemy = Vector2i(3, 3)
	s.enemies[0]["pos"] = Vector2i(3, 3)
	s._push_legacy()
	s.act("attack")
	check("wren_sync_adds_damage", s.wren_order == "sync" and s.enemy_hp == 12 - (6 + 2) and s.last_callout == "COMBO", {"hp": s.enemy_hp, "call": s.last_callout})
	s = fresh()
	s.inventory.append("sealed_bundle")
	s.player = s.stove
	s.act("forge")
	var identified: bool = s.inventory.has("lamp_oil") or s.inventory.has("wren_charm")
	check("sealed_bundle_identifies_at_the_stove", identified and not s.inventory.has("sealed_bundle"), {"inv": s.inventory, "msg": s.message})
	s = fresh()
	s.inventory.append("lamp_oil")
	s.energy = 40
	s.act("use_oil")
	check("lamp_oil_steadies_hunger", not s.inventory.has("lamp_oil") and int(s.energy) >= 54, {"en": s.energy})
	s = fresh()
	s.forge_stock["cinder_chip"] = 2
	s.money = 20
	var look_turns: int = int(s.turns)
	s.act("forge_look")
	check("forge_preview_is_free", s.turns == look_turns and "8 coins" in s.message and int(s.hook_bonus) == 0, {"msg": s.message})
	s.player = s.stove
	s.act("forge_fuse")
	check("forge_fusion_spends_two_metals", int(s.hook_bonus) == 1 and int(s.money) == 12 and int(s.forge_stock["cinder_chip"]) == 0, {"bonus": s.hook_bonus, "money": s.money})
	s = fresh()
	s.forge_stock["prism_shard"] = 8
	s.money = 40
	s.player = s.stove
	s.act("forge_fuse_guard")
	check("forge_guard_raises_coat", int(s.coat_guard) == 1 and int(s.money) == 32, {"coat": s.coat_guard})
	s.act("forge_fuse_element")
	check("forge_element_sets_affix", s.hook_affix == "prism" and int(s.money) == 24, {"affix": s.hook_affix})
	s.act("forge_fuse_hunger")
	check("forge_hunger_ward_lasts_eight_steps", int(s.hunger_ward) == 8 and int(s.money) == 16, {"ward": s.hunger_ward})
	s = fresh()
	s.walls[Vector2i(2, 2)] = true
	s.secret_walls[Vector2i(2, 2)] = true
	s.player = Vector2i(2, 3)
	s.follower = Vector2i(1, 3)
	s.act("move", Vector2i.UP)
	check("secret_wall_opens_when_bumped", not s.is_wall(Vector2i(2, 2)) and s.player == Vector2i(2, 2), {"player": s.player})
	s = fresh()
	s.walls.erase(Vector2i(4, 4))
	s.room_tags[Vector2i(4, 4)] = "vault"
	s.player = Vector2i(4, 3)
	s.follower = Vector2i(3, 3)
	s.money = 10
	s.act("move", Vector2i.DOWN)
	check("vault_pays_coins_and_oil", s.money == 25 and s.inventory.has("lamp_oil"), {"money": s.money, "inv": s.inventory})
	s = fresh()
	s.floor_number = 2
	s.dungeon_id = 1
	s.hp = 12
	s._apply_floor_curse()
	check("lantern_curse_is_dim", s.floor_curse == "dim" and s.hp == 11, {"curse": s.floor_curse, "hp": s.hp})
	var shard = s._make_enemy(Vector2i(6, 6), "Shardling", 8, 1)
	check("shardling_role_is_flee", str(shard.get("role", "")) == "flee", {"role": shard.get("role", "")})
	s = fresh()
	s.wren_level = 2
	s.team_meter = 100
	s.follower = Vector2i(1, 3)
	s.enemy = Vector2i(3, 3)
	s.enemies[0]["pos"] = Vector2i(3, 3)
	s.facing = Vector2i.RIGHT
	s.act("team_strike")
	check("team_strike_spends_the_meter", s.enemy_hp == 12 - 10 and s.team_meter == 0 and s.last_callout == "LINK", {"hp": s.enemy_hp, "meter": s.team_meter, "call": s.last_callout})
	s = fresh()
	s.wren_level = 2
	s.team_meter = 40
	s.hp = 6
	s.follower = Vector2i(1, 3)
	s.act("wait")
	check("wren_heals_from_the_link_when_low", s.hp == 10 and s.team_meter == 0, {"hp": s.hp, "meter": s.team_meter})
	s = fresh()
	s.wren_level = 2
	s.player = Vector2i(5, 6)
	s.follower = Vector2i(5, 7)
	s.walls.erase(s.follower)
	for dir in Simulation.STEP_DIRS:
		var around: Vector2i = s.player + dir
		if around != s.follower:
			s.walls[around] = true
	s.act("wait")
	check("wren_guards_a_corner", s.wren_cover == 1, {"cover": s.wren_cover, "msg": s.message})
	s = fresh()
	s.walls.erase(Vector2i(3, 3))
	s.walls.erase(Vector2i(4, 3))
	s.ice_tiles[Vector2i(3, 3)] = true
	s.player = Vector2i(2, 3)
	s.follower = Vector2i(2, 4)
	s.act("move", Vector2i.RIGHT)
	check("ice_slides_one_open_tile", s.player == Vector2i(4, 3), {"player": s.player, "msg": s.message})
	s = fresh()
	s.floor_curse = "scorch"
	s.fire_tiles[Vector2i(2, 3)] = true
	s.energy = 40
	s.act("wait")
	check("fire_tile_costs_one_energy", s.energy == 38, {"en": s.energy})
	s = fresh()
	s.floor_number = 2
	s.floor_curse = "dim"
	s.seen_cells.clear()
	s._mark_sight()
	s.enemy = Vector2i(10, 3)
	s.enemies[0]["pos"] = Vector2i(10, 3)
	s.enemy_atb = 80
	s._pull_legacy()
	s.act("wait")
	check("dim_foe_waits_outside_the_lantern", s.enemy == Vector2i(10, 3) and not s.in_sight(Vector2i(10, 3)), {"enemy": s.enemy})
	s = fresh()
	s.boss_cleared[1] = true
	s.boss_cleared[2] = true
	s.boss_cleared[3] = true
	s.status = "won"
	var endless: bool = s.act("enter_bonus")
	check("gallery_is_endless", endless and s.dungeon_id == 4 and s.max_floors >= 20 and s.status == "playing", {"floors": s.max_floors})
	s.floor_number = 6
	s._record_board()
	var again = fresh()
	check("board_keeps_the_best_floor", again.best_floor >= 6, {"best": again.best_floor})
	var edge := {"version": 4, "status": "playing", "dungeon_id": 1, "floor": 1, "seed": 42, "hp": 9, "player": [-4, 99], "inventory": [], "storage": []}
	var edge_file := FileAccess.open("user://edge_save.json", FileAccess.WRITE)
	edge_file.store_string(JSON.stringify(edge))
	edge_file.close()
	s = fresh()
	var edge_ok: bool = s.load_game("user://edge_save.json")
	check("out_of_bounds_save_cell_is_not_used", edge_ok and s.player.x >= 0 and s.player.y >= 0 and s.player.x < s.SIZE.x and s.player.y < s.SIZE.y, {"player": s.player})
	var all_ok = true
	for result in results:
		all_ok = all_ok and result.passed
	var steps: Array[Dictionary] = []
	for result in results:
		steps.append({"step": result.name, "passed": result.passed, "detail": JSON.stringify(result.details)})
	var report = {"version": 1, "steps": steps, "passed": all_ok, "tests": results, "engine": Engine.get_version_info().string,
		"note": "State assertions on production transition functions. No original-game fidelity claim. Roadmap S2–S5 ESTIMATE."}
	var path = ProjectSettings.globalize_path(output)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var file = FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		push_error("Cannot write self-test report: " + path)
		return false
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print("SELF_TEST ", results.size(), " checks, passed=", all_ok, " output=", path)
	return all_ok
