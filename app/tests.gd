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
	check("floor_transition", s.floor_number == 2 and s.hp == 11 and s.energy == 63 and s.bottles == 2 and s.enemy_hp == 12 and s.enemy_atb == 0 and s.player == Vector2i(2, 3), s.snapshot())
	s.player = s.stairs
	s.act("stairs")
	s.player = s.stairs
	s.act("stairs")
	check("victory", s.status == "won" and s.floor_number == 3, s.snapshot())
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
				for d in [Vector2i.UP, Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT]:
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
	s = fresh()
	var text: String = s.hud_text()
	var hud_ok = text.contains("HP 20 / 20") and text.contains("ATB 0 / 100") and text.contains("FLOOR 1 / 3")
	if host != null:
		host.sim.start(42)
		host.refresh()
		host.do_action("move", Vector2i.RIGHT)
		hud_ok = hud_ok and host.hud.is_inside_tree() and host.hud.visible and host.hud.text == "1F           Lv1            HP  20/20            99%"
		text = host.hud.text
	check("hud", hud_ok and host != null, {"visible_label_text": text, "checked_scene": host != null})
	if host != null:
		check("hybrid_ui_is_outside_low_resolution_viewport", host.hud.get_viewport() == host.get_viewport() and host.hud.get_viewport() != host.render_surface.world_viewport and host.ui_layer.layer == 2, {"ui_layer": host.ui_layer.layer})
		host.sim.hp = 11
		host.sim.floor_number = 2
		host.refresh()
		check("classic_hud_tracks_damage_and_floor", host.hud.text == "2F           Lv1            HP  11/20            99%", {"visible_label_text": host.hud.text})
		var before_dialogue = host.sim.snapshot()
		host.toggle_dialogue()
		check("dialogue_keeps_sharp_parent_viewport", host.dialogue_root.visible and host.dialogue_root.get_viewport() == host.hud.get_viewport(), {"visible": host.dialogue_root.visible})
		host.toggle_dialogue()
		check("dialogue_does_not_spend_game_actions", before_dialogue == host.sim.snapshot(), host.sim.snapshot())
	s = fresh()
	for f in range(3):
		var safety = 0
		while s.player.x < 10 and s.status == "playing" and safety < 30:
			s.act("move", Vector2i.RIGHT)
			safety += 1
		while s.player.y < 8 and s.status == "playing" and safety < 50:
			s.act("move", Vector2i.DOWN)
			safety += 1
		s.act("stairs")
	check("complete_playable_loop", s.status == "won" and s.hp > 0 and s.turns > 30 and s.floor_number == 3, s.snapshot())
	var all_ok = true
	for result in results:
		all_ok = all_ok and result.passed
	var steps: Array[Dictionary] = []
	for result in results:
		steps.append({"step": result.name, "passed": result.passed, "detail": JSON.stringify(result.details)})
	var report = {"version": 1, "steps": steps, "passed": all_ok, "tests": results, "engine": Engine.get_version_info().string,
		"note": "State assertions on production transition functions. No original-game fidelity claim."}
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
