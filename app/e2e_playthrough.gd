extends SceneTree
## End-to-end acceptance run (D02): new game -> town -> all three dungeons and
## bosses -> ending, driven only through Simulation.act().
## Usage: godot --headless --path app --script res://e2e_playthrough.gd -- [--seeds N] [--out path] [--verbose]
const Simulation = preload("res://simulation.gd")
const Autoplay = preload("res://autoplay.gd")
const ACTION_CAP := 60000

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var seeds := 5
	var out_path := "res://artifacts/e2e-playthrough.json"
	var verbose := false
	for i in range(args.size()):
		if args[i] == "--seeds" and i + 1 < args.size(): seeds = int(args[i + 1])
		if args[i] == "--out" and i + 1 < args.size(): out_path = args[i + 1]
		if args[i] == "--verbose": verbose = true
	var runs: Array = []
	var wins := 0
	for seed_value in range(1, seeds + 1):
		var r := play(seed_value, verbose)
		runs.append(r)
		if r.won:
			wins += 1
		print("E2E seed=%d won=%s actions=%d level=%d deaths=%d kills=%d gil=%d" % [seed_value, r.won, r.actions, r.level, r.deaths, r.kills, r.money])
	var report := {
		"engine": Engine.get_version_info().string, "seeds": seeds, "wins": wins, "runs": runs,
		"note": "Scripted player using only Simulation.act(). Proves the rules allow completion; it is not a human playtest.",
	}
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(out_path).get_base_dir())
	var f := FileAccess.open(out_path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(report, "  "))
		f.close()
	print("E2E_PLAYTHROUGH wins=%d/%d" % [wins, seeds])
	quit(0 if wins == seeds else 1)

func play(seed_value: int, verbose: bool) -> Dictionary:
	var sim = Simulation.new()
	sim.start(seed_value)
	var bot = Autoplay.new()
	var idle := 0
	var cleared_at: Dictionary = {}
	while bot.actions < ACTION_CAP:
		if sim.status == "won":
			break
		var before: int = sim.cleared_count()
		var ok: bool = bot.step(sim)
		if sim.cleared_count() > before:
			cleared_at[str(sim.cleared_count())] = {"actions": bot.actions, "level": sim.level, "deaths": sim.deaths}
		idle = 0 if ok else idle + 1
		if idle > 200:
			bot.log.append("STALLED status=%s D%d F%d msg=%s" % [sim.status, sim.dungeon_id, sim.floor_number, sim.message])
			break
	if verbose:
		for line in bot.log:
			print("  ", line)
	return {
		"seed": seed_value, "won": sim.status == "won", "actions": bot.actions, "level": sim.level,
		"deaths": sim.deaths, "kills": sim.kills, "money": sim.money, "cleared": cleared_at, "log": bot.log,
	}
