extends Node2D
const Simulation = preload("res://simulation.gd")
const Tests = preload("res://tests.gd")
const WorldArt = preload("res://reference_world.gd")
const HybridViewport = preload("res://hybrid_viewport.gd")
const TouchControls = preload("res://touch_controls.gd")
const HUD_FONT = preload("res://assets/fonts/DejaVuSerif-Bold.ttf")
const DIALOGUE_FONT = preload("res://assets/fonts/DejaVuSansMono.ttf")
var sim = Simulation.new()
var art
var render_surface
var ui_layer: CanvasLayer
var ui_root: Node2D
var touch_controls: Control
var hud: Label
var log_label: Label
var hint_button: Button
var dialogue_root: Node2D
var dialogue_text: Label
var victory_label: Label
var dialogue_open: bool = false
var map_open: bool = false
var inventory_open: bool = false
var status_open: bool = false
var smith_open: bool = false
var pack_index: int = 0
var menu_open: bool = false
var title_open: bool = false
var title_index: int = 0
var title_buttons: Array[Button] = []
var card_text: String = ""
var card_time: float = 0.0
var card_label: Label
var announced_floor: int = -1
var announced_dungeon: int = -99
var auto_run: bool = false
var auto_wait: float = 0.0
var text_scale: float = 1.0
var music_volume: float = -10.0
var sfx_volume: float = -6.0
var play_speed: float = 1.0
var quality: String = "full"
var quality_from_cli: bool = false
var reduced_motion: bool = false
var colorblind: bool = false
var binds: Dictionary = {}
var remap_action: String = ""
const SETTINGS_PATH := "user://ashlantern_settings.json"
var fade: float = 0.0
var seen_floor: int = -1
var fade_rect: ColorRect
var message_time: float = 0.0
var psx_jitter: float = 0.35
var psx_affine: float = 0.65
var render_height: int = 240 ## ESTIMATE soft-GL target height for ~60 FPS
var capture_frames: int = 12
var capture_start_ms: int = 0
var screenshot_path: String = ""
var test_path: String = ""
var render_frames: int = 0
var fps_label: Label
var fps_accum: float = 0.0
var fps_frames: int = 0
var benchmark_secs: float = -1.0
var benchmark_left: float = -1.0
var benchmark_count: int = 0
var benchmark_warmup: float = 0.0
var benchmark_path: String = ""
var force_touch: bool = false
var paused: bool = false
var force_hide_touch: bool = false
var music: AudioStreamPlayer
var ambience: AudioStreamPlayer
var sfx_pool: Array[AudioStreamPlayer] = []
var sfx_cursor: int = 0
var music_id: String = ""
var ambience_id: String = ""
var cue_label: Label
var prev_hp_seen: int = -1
var prev_message: String = ""
var prev_status: String = ""
var show_fps: bool = false
var web_fps: bool = false
var web_fps_time: float = 0.0
var web_fps_frames: int = 0
var web_tuned: bool = false
var web_tune_time: float = 0.0
var web_tune_frames: int = 0
var intro_queue: PackedStringArray = PackedStringArray()
var step_lock: float = 0.0
var buffered_dir: Vector2i = Vector2i.ZERO
var turn_dir: Vector2i = Vector2i.ZERO
var turn_wait: float = 0.0

class HudSurface:
	extends Node2D
	var presenter: Node
	func _draw() -> void:
		presenter.draw_hud(self)

func _ready() -> void:
	var args = OS.get_cmdline_user_args()
	var seed_value: int = 42
	var preview_floor: int = 1
	var preview_combat: bool = false
	var ui_preview: String = ""
	var want_uncapped: bool = "--benchmark" in args
	Engine.max_fps = 0 if want_uncapped else 60
	for i in range(args.size()):
		if i + 1 < args.size():
			match args[i]:
				"--seed": seed_value = int(args[i + 1])
				"--screenshot", "--screenshot-output", "--render-screenshot": screenshot_path = args[i + 1]
				"--self-test": test_path = args[i + 1]
				"--visual-floor": preview_floor = clampi(int(args[i + 1]), 1, 5)
				"--psx-jitter": psx_jitter = clampf(float(args[i + 1]), 0, 1)
				"--psx-affine": psx_affine = clampf(float(args[i + 1]), 0, 1)
				"--render-height": render_height = clampi(int(args[i + 1]), 120, 480)
				"--benchmark-frames": capture_frames = maxi(12, int(args[i + 1]))
				"--benchmark":
					benchmark_left = float(args[i + 1]) if args[i + 1].is_valid_float() else 3.0
					if i + 2 < args.size() and not args[i + 2].begins_with("--"):
						benchmark_path = args[i + 2]
				"--quality":
					quality = "low" if str(args[i + 1]) == "low" else "full"
					quality_from_cli = true
		if args[i] == "--visual-combat": preview_combat = true
		if args[i] == "--ui" and i + 1 < args.size():
			ui_preview = args[i + 1]
		if args[i] == "--visual-dialogue": dialogue_open = true
		if args[i] == "--touch": force_touch = true
		if args[i] == "--debug-fps":
			show_fps = true
		if args[i] == "--benchmark" and benchmark_left < 0.0:
			benchmark_left = 3.0
	if benchmark_path.is_empty():
		benchmark_path = "user://fps_benchmark.json"
	title_open = screenshot_path.is_empty() and test_path.is_empty() and not args.has("--town") and not args.has("--dungeon")
	var begin_town: bool = args.has("--town")
	var dungeon_arg: int = 0
	for i in range(args.size()):
		if args[i] == "--dungeon" and i + 1 < args.size():
			dungeon_arg = clampi(int(args[i + 1]), 1, 3)
	# Default play opens Pip's Rest (V1). Captures/tests/visual flags keep direct dungeon entry.
	if begin_town or (screenshot_path.is_empty() and test_path.is_empty() and not args.has("--visual-floor") and not args.has("--visual-combat") and dungeon_arg == 0 and benchmark_left < 0.0):
		sim.start(seed_value, true)
	else:
		sim.start(seed_value, false)
		if dungeon_arg >= 1:
			sim.enter_dungeon(dungeon_arg)
	if preview_floor > 1 and sim.status == "playing":
		sim.floor_number = preview_floor
		sim.max_floors = int(sim.dungeon_meta().floors)
		sim.generate_floor()
		sim._apply_floor_curse()
	if preview_combat:
		sim.player = Vector2i(5, 3)
		sim.follower = Vector2i(4, 3)
		sim.enemy = Vector2i(6, 3)
		sim.hp = 14
		sim.enemy_hp = 6
		sim.enemy_atb = 65
		sim.item = Vector2i(-1, -1)
		sim.bottles = 2
		if sim.enemies.size() > 0:
			sim.enemies[0]["state"] = "charge"
			sim.enemies[0]["charge"] = 120.0
			sim.enemies[0]["role"] = "chase"
	if ui_preview == "pack":
		title_open = false
		inventory_open = true
		sim.inventory = ["dew", "book_spark", "lamp_oil", "lore_lantern_hollow", "hearth_token"]
	elif ui_preview == "status":
		title_open = false
		status_open = true
		sim.hook_bonus = 1
		sim.hook_affix = "cinder"
		sim.hunger_ward = 8
		sim.wren_level = 2
		sim.team_meter = 80
		sim.best_floor = 6
		sim.floor_curse = "dim"
	elif ui_preview == "smith":
		title_open = false
		smith_open = true
		sim.go_town()
		sim.money = 30
		sim.forge_stock["cinder_chip"] = 4
		sim.forge_stock["prism_shard"] = 2
		sim.message = "Two matching metals. 8 coins. Pick a result."
	render_surface = HybridViewport.new()
	render_surface.target_height = render_height
	render_surface.z_index = -100
	add_child(render_surface)
	render_surface.configure(get_viewport_rect().size)
	art = WorldArt.new()
	render_surface.world_viewport.add_child(art)
	art.setup(sim)
	art.preview_mode = not screenshot_path.is_empty()
	_load_settings()
	if OS.has_feature("web") and not args.has("--quality"):
		var query := ""
		if ClassDB.class_exists("JavaScriptBridge"):
			var raw = JavaScriptBridge.eval("window.location.search", true)
			query = str(raw)
		if "quality=full" in query:
			quality = "full"
		else:
			quality = "web"
		web_fps = "fps=1" in query
	_apply_saved_quality()
	if OS.has_feature("web") and is_instance_valid(render_surface) and render_surface.post_process:
		render_surface.post_process.visible = false
	ui_layer = CanvasLayer.new()
	ui_layer.name = "HighResolutionUI"
	ui_layer.layer = 2
	add_child(ui_layer)
	ui_root = HudSurface.new()
	ui_root.presenter = self
	ui_root.name = "ClassicHUD"
	ui_layer.add_child(ui_root)
	make_ui()
	make_touch_controls()
	_setup_audio()
	get_viewport().size_changed.connect(layout_surface)
	render_surface.world_viewport.size_changed.connect(sync_render_resolution)
	layout_surface()
	refresh()
	_web_campaign_probe()
	capture_start_ms = Time.get_ticks_msec()
	if not test_path.is_empty():
		var ok: bool = Tests.new().run(test_path, self)
		get_tree().quit(0 if ok else 1)

func make_label(parent: Node, pos: Vector2, text: String, font_size: int, typeface: Font = DIALOGUE_FONT) -> Label:
	var label = Label.new()
	label.position = pos
	label.text = text
	label.add_theme_font_override("font", typeface)
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color("f4f0ee"))
	label.add_theme_color_override("font_outline_color", Color("17100e"))
	label.add_theme_constant_override("outline_size", 3)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	label.add_theme_constant_override("shadow_offset_y", 2)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(label)
	return label

func make_ui() -> void:
	hud = make_label(ui_root, Vector2(30, 5), "", 48, HUD_FONT)
	hud.size = Vector2(1220, 65)
	hud.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud.clip_text = false
	fps_label = make_label(ui_root, Vector2(24, 70), "", 20)
	fps_label.visible = show_fps
	log_label = make_label(ui_root, Vector2(54, 670), "", 17)
	log_label.visible = false
	var hint = Button.new()
	hint_button = hint
	hint.text = "Wren / Help [Tab]"
	hint.position = Vector2(1030, 680)
	hint.add_theme_font_size_override("font_size", 12)
	hint.add_theme_font_override("font", DIALOGUE_FONT)
	var empty = StyleBoxEmpty.new()
	for state in ["normal", "hover", "pressed", "focus"]:
		hint.add_theme_stylebox_override(state, empty)
	hint.modulate = Color(0.8, 0.8, 0.8, 0.7)
	hint.focus_mode = Control.FOCUS_NONE
	hint.pressed.connect(toggle_dialogue)
	hint.visible = screenshot_path.is_empty()
	ui_root.add_child(hint)
	dialogue_root = HudSurface.new()
	dialogue_root.name = "WrenDialogue"
	dialogue_root.presenter = self
	ui_root.add_child(dialogue_root)
	make_label(dialogue_root, Vector2(137, 527), "Wren", 25)
	dialogue_text = make_label(dialogue_root, Vector2(137, 563), "", 23)
	dialogue_text.size = Vector2(1000, 105)
	dialogue_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	cue_label = make_label(ui_root, Vector2(40, 78), "", 22, HUD_FONT)
	cue_label.modulate = Color("ffb15a")
	victory_label = make_label(ui_root, Vector2(320, 260), "", 32)
	victory_label.size = Vector2(640, 140)
	victory_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	card_label = make_label(ui_root, Vector2(160, 70), "", 18, HUD_FONT)
	card_label.size = Vector2(640, 48)
	card_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	card_label.visible = false
	for i in range(3):
		var choice := Button.new()
		var label := "New game" if i == 0 else ("Continue" if i == 1 else "Options")
		choice.text = label
		choice.position = Vector2(470, 340 + i * 48)
		choice.size = Vector2(340, 40)
		choice.focus_mode = Control.FOCUS_NONE
		choice.add_theme_font_override("font", HUD_FONT)
		choice.add_theme_font_size_override("font_size", 22)
		var idx := i
		choice.pressed.connect(func() -> void:
			title_index = idx
			_confirm_title()
		)
		choice.visible = false
		ui_root.add_child(choice)
		title_buttons.append(choice)

func make_touch_controls() -> void:
	touch_controls = TouchControls.new()
	touch_controls.name = "TouchControls"
	touch_controls.action_requested.connect(_on_touch_action)
	ui_layer.add_child(touch_controls)
	fade_rect = ColorRect.new()
	fade_rect.color = Color(0.05, 0.03, 0.02, 0)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fade_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui_layer.add_child(fade_rect)
	_update_touch_visibility()

func touch_ui_wanted() -> bool:
	if not test_path.is_empty() or force_hide_touch:
		return false
	if force_touch:
		return true
	# Clean reference captures hide the overlay unless --touch was requested.
	if not screenshot_path.is_empty():
		return false
	if DisplayServer.is_touchscreen_available():
		return true
	var view := get_viewport_rect().size
	# Narrow / phone-like windows get on-screen controls for mobile preview.
	return view.x < 980.0 or view.y > view.x * 1.05

func _update_touch_visibility() -> void:
	if touch_controls == null:
		return
	var show_touch: bool = touch_ui_wanted()
	touch_controls.visible = show_touch
	if hint_button != null:
		# Touch overlay already exposes HELP; keep Tab hint on desktop only.
		hint_button.visible = screenshot_path.is_empty() and not show_touch

func _on_touch_action(action: String, direction: Vector2i) -> void:
	if paused and action not in ["help", "retry"]:
		return
	match action:
		"map":
			map_open = not map_open
			inventory_open = false
			ui_root.queue_redraw()
		"help":
			toggle_dialogue()
		"menu":
			menu_open = not menu_open
			ui_root.queue_redraw()
		"inventory":
			inventory_open = not inventory_open
			map_open = false
			ui_root.queue_redraw()
		"auto":
			auto_run = not auto_run
		"retry":
			restart(false)
		"pause":
			toggle_pause()
		"partner":
			do_action("cycle_partner")
		"stairs_or_enter":
			if sim.status == "town":
				do_action("enter_1")
			else:
				do_action("stairs")
		_:
			do_action(action, direction)

func toggle_pause() -> void:
	paused = not paused
	if paused:
		dialogue_open = true
		dialogue_text.text = "PAUSED\nEsc resume · F1 quality · T touch on/off\nP partner · F forge · current rh=%d" % render_height
	refresh()

func presentation_hud_text() -> String:
	# Honest prototype HUD (S1.1 + S2.4/S3 gear). Numeric rules remain ESTIMATE.
	sim._push_legacy()
	var charge := ""
	var pe: Dictionary = sim.primary_enemy()
	if not pe.is_empty() and str(pe.get("state", "")) == "charge":
		charge = "*"
	var narrow_hud: bool = get_viewport_rect().size.x < 760.0
	if sim.status == "town":
		if narrow_hud:
			return ("Pip's Rest  HP %d/%d  EN %d  $%d\nLv%d  cleared %d/3" % [
				sim.hp, Simulation.MAX_HP, sim.energy, sim.money, sim.level, sim.boss_cleared.size()
			]) + _status_marks()
		return ("TOWN  Pip's Rest   HP %d/%d  EN %d  $%d  Lv%d  cleared %d/3" % [
			sim.hp, Simulation.MAX_HP, sim.energy, sim.money, sim.level, sim.boss_cleared.size()
		]) + _status_marks()
	var place := "Lantern"
	if sim.theme_id() == "crystal_depths":
		place = "Crystal"
	elif sim.theme_id() == "ember_sanctuary":
		place = "Ember"
	if narrow_hud:
		return ("%s %dF/%d  HP %d/%d  EN %d\nDEW %d  ATB %d%s  HK%d  $%d" % [
			place, sim.floor_number, sim.max_floors,
			sim.hp, Simulation.MAX_HP, sim.energy, sim.bottles, sim.enemy_atb, charge,
			sim.hook_durability, sim.money
		]) + _link_mark() + _status_marks()
	return "%s %dF/%d Lv%d  HP %d/%d  EN %d  DEW %d  ATB %d%s  HK%d $%d" % [
		place, sim.floor_number, sim.max_floors, sim.level,
		sim.hp, Simulation.MAX_HP, sim.energy, sim.bottles, sim.enemy_atb, charge,
		sim.hook_durability, sim.money
	] + _link_mark() + _status_marks()

func _apply_area_grade() -> void:
	if not is_instance_valid(render_surface) or render_surface.post_process == null or render_surface.post_process.material == null:
		return
	var lo := Color("3a2a22")
	var mid := Color("c4a070")
	var hi := Color("f4e2c4")
	var mix := 0.4
	var theme := sim.theme_id()
	if sim.status == "town":
		lo = Color("2e3424")
		mid = Color("8f9a78")
		hi = Color("e6e2c4")
	elif theme == "crystal_depths":
		lo = Color("1a2836")
		mid = Color("7e98ae")
		hi = Color("e4f2ff")
	elif theme == "ember_sanctuary":
		lo = Color("341410")
		mid = Color("a85a3c")
		hi = Color("f0c2a0")
		mix = 0.48
	var mat: ShaderMaterial = render_surface.post_process.material as ShaderMaterial
	if mat == null:
		return
	mat.set_shader_parameter("grade_mix", mix)
	mat.set_shader_parameter("grade_lo", Vector3(lo.r, lo.g, lo.b))
	mat.set_shader_parameter("grade_mid", Vector3(mid.r, mid.g, mid.b))
	mat.set_shader_parameter("grade_hi", Vector3(hi.r, hi.g, hi.b))
	var radius := 0.0
	if sim.status == "playing" and sim.floor_curse == "dim":
		radius = 0.26
	mat.set_shader_parameter("light_radius", radius)
	if art != null and art.has_method("hero_viewport_uv"):
		mat.set_shader_parameter("light_uv", art.hero_viewport_uv())

func _link_mark() -> String:
	if sim.wren_level < 2:
		return ""
	return " L%d" % sim.team_meter

func _status_marks() -> String:
	var marks := ""
	if sim.poison > 0:
		marks += " PSN%d" % sim.poison
	if sim.sleep_turns > 0:
		marks += " SLP%d" % sim.sleep_turns
	if sim.confusion > 0:
		marks += " CNF%d" % sim.confusion
	return marks

func toggle_dialogue() -> void:
	dialogue_open = not dialogue_open
	refresh()

func layout_surface() -> void:
	var display_size = get_viewport_rect().size
	render_surface.resize_surface(display_size)
	var safe := DisplayServer.get_display_safe_area()
	var view := get_viewport_rect()
	var top_inset: float = maxf(0.0, float(safe.position.y) - view.position.y)
	var bottom_inset: float = maxf(0.0, (view.position.y + view.size.y) - float(safe.position.y + safe.size.y))
	var left_inset: float = maxf(0.0, float(safe.position.x) - view.position.x)
	var right_inset: float = maxf(0.0, (view.position.x + view.size.x) - float(safe.position.x + safe.size.x))
	# Prefer readable HUD on phones: never shrink classic UI below ~55% unless the window is tiny.
	var narrow: bool = display_size.x < 760.0
	var design_w: float = 1280.0
	var scale_value: float = minf(display_size.x / design_w, display_size.y / 720.0)
	if narrow:
		scale_value = 1.0
	elif scale_value < 0.55 and display_size.x >= 320.0:
		design_w = minf(1280.0, display_size.x / 0.55)
		scale_value = display_size.x / design_w
	ui_root.scale = Vector2.ONE * scale_value
	ui_root.position = Vector2((display_size.x - (display_size.x if narrow else 1280.0) * scale_value) * 0.5, top_inset)
	var usable_h: float = maxf(1.0, display_size.y - top_inset - bottom_inset)
	var logical_height: float = usable_h / scale_value
	var side_pad: float = maxf(left_inset, right_inset) / scale_value
	var hud_font: int = int(clampf(16.0 * text_scale, 14.0, 20.0)) if narrow else int(32.0 * text_scale)
	hud.add_theme_font_size_override("font_size", hud_font)
	hud.autowrap_mode = TextServer.AUTOWRAP_OFF
	var hud_x: float = (14.0 if narrow else 8.0) + side_pad
	hud.position = Vector2(hud_x, 4.0)
	hud.size = Vector2(maxf(120.0, (display_size.x if narrow else 1220.0) - hud_x - (18.0 if narrow else 8.0)), 78.0 if narrow else 52.0)
	fps_label.position = Vector2(8.0 + side_pad, hud.position.y + hud.size.y + 6.0)
	if cue_label:
		cue_label.position = Vector2(8.0 + side_pad, fps_label.position.y + 22.0)
	log_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if narrow or touch_ui_wanted():
		# Below the phone minimap, above Pell, so the hint does not cover the map.
		log_label.position = Vector2(72.0 + side_pad, hud.position.y + hud.size.y + 96.0)
		log_label.size = Vector2(maxf(80.0, hud.size.x - 150.0), 44.0)
	else:
		log_label.position = Vector2(8.0 + side_pad, logical_height - 50.0)
		log_label.size = Vector2(900.0, 48.0)
	dialogue_root.position.y = logical_height - 720.0
	hint_button.position.y = logical_height - 38.0
	# Area names and results sit under the HUD, not across the playfield.
	victory_label.position = Vector2(hud.position.x, hud.position.y + hud.size.y + 4.0)
	victory_label.size = Vector2(hud.size.x, 44.0 if narrow else 36.0)
	victory_label.add_theme_font_size_override("font_size", 16 if narrow else 22)
	if card_label:
		card_label.position = Vector2(hud.position.x + 148.0, hud.position.y + hud.size.y + 28.0)
		card_label.size = Vector2(minf(hud.size.x - 148.0, 640.0), 48.0)
	_update_touch_visibility()
	for i in range(title_buttons.size()):
		title_buttons[i].position = Vector2((1280.0 if not narrow else display_size.x) * 0.5 - 160.0, logical_height * 0.42 + float(i) * 48.0)
		title_buttons[i].size = Vector2(320.0, 42.0)
	if touch_controls != null and touch_controls.has_method("relayout"):
		touch_controls.relayout()
	art.set_retro_options(Vector2(render_surface.internal_resolution), psx_jitter, psx_affine)

func sync_render_resolution() -> void:
	if not is_instance_valid(art): return
	var resolution = Vector2(render_surface.world_viewport.size)
	art.set_retro_options(resolution, psx_jitter, psx_affine)
	render_surface.post_process.size = resolution
	render_surface.post_process.material.set_shader_parameter("render_resolution", resolution)

func restart(new_seed: bool) -> void:
	sim.start(sim.run_seed + (1 if new_seed else 0), true)
	announced_dungeon = -99
	art.sync(sim, true)
	refresh()

func _advance_intro() -> void:
	if intro_queue.is_empty():
		return
	var line := intro_queue[0]
	intro_queue.remove_at(0)
	_show_card("Ashlantern", line)

func _show_card(heading: String, body: String) -> void:
	card_text = "%s\n%s" % [heading, body]
	card_time = 3.4

func _confirm_title() -> void:
	match title_index:
		0:
			sim.start((randi() % 90000) + 100, true)
			announced_dungeon = -99
			art.sync(sim, true)
			title_open = false
			intro_queue = PackedStringArray([
				"Pell strikes a spark into the lantern. The street is the last warm place she trusts.",
				"Wren shakes soot from her coat and waits at Pell's heel.",
				"Three depths took the roads out of Pip's Rest. Bring the light back, one floor at a time.",
			])
			_advance_intro()
		1:
			if FileAccess.file_exists(Simulation.SAVE_PATH) and sim.load_game():
				announced_dungeon = -99
				art.sync(sim, true)
				title_open = false
			else:
				_show_card("No save yet", "Choose New game. Press K in town to keep a journey.")
		2:
			menu_open = true
	refresh()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventJoypadButton and event.pressed:
		_joy_button(event.button_index)
		return
	if event is InputEventJoypadMotion and absf(event.axis_value) > 0.55 and event.axis < 2:
		_joy_stick(event.axis, event.axis_value)
		return
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP: art.camera.fov = maxf(30, art.camera.fov - 2)
		if event.button_index == MOUSE_BUTTON_WHEEL_DOWN: art.camera.fov = minf(52, art.camera.fov + 2)

func _hud_icon(canvas: Node2D, at: Vector2, color: Color) -> void:
	canvas.draw_circle(at, 5.0, color)
	canvas.draw_arc(at, 7.0, 0.0, TAU, 12, Color("f4e2c4"), 1.2)

func _draw_screen(canvas: Node2D, heading: String, lines: PackedStringArray) -> void:
	var view := get_viewport_rect().size / ui_root.scale
	var box := Rect2(view.x * 0.08, view.y * 0.16, view.x * 0.84, view.y * 0.62)
	var panel := StyleBoxFlat.new()
	panel.bg_color = Color(0.14, 0.09, 0.06, 0.94)
	panel.border_color = Color("e2b56a")
	panel.set_border_width_all(3)
	panel.set_corner_radius_all(16)
	canvas.draw_style_box(panel, box)
	canvas.draw_string(HUD_FONT, box.position + Vector2(16, 36), heading, HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 32, 28, Color("f4e2c4"))
	for i in range(lines.size()):
		canvas.draw_string(DIALOGUE_FONT, box.position + Vector2(16, 72 + i * 26), lines[i], HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 32, 20, Color("f4f0ee"))

func _item_short(item_name: String) -> String:
	match item_name:
		"book_spark":
			return "spark"
		"lamp_oil":
			return "oil"
		"hearth_token":
			return "token"
		"wren_charm":
			return "charm"
		_:
			if str(item_name).begins_with("lore_"):
				return "note"
			return str(item_name).substr(0, 6)

func _item_blurb(item_name: String) -> String:
	match item_name:
		"dew":
			return "A cool bottle. Restores a little health."
		"book_spark":
			return "A thin spark primer. Stronger beside a boss."
		"hearth_token":
			return "A warm chip from the kiln. Proof of a clear."
		"wren_charm":
			return "A small bell. Wren learns a new trick."
		"lamp_oil":
			return "Lamp oil. Feeds the lantern when hunger bites."
		"hook_mat":
			return "Hook stock. The smith already knows this metal."
		_:
			if str(item_name).begins_with("lore_"):
				return "A folded note from this floor."
			if str(item_name).begins_with("???"):
				return "Unmarked. The stove can name it."
			return "A packed thing. Use it with U."

func _panel_box() -> Rect2:
	var view := get_viewport_rect().size / ui_root.scale
	return Rect2(view.x * 0.08, view.y * 0.24, view.x * 0.84, view.y * 0.62)

func _draw_pack(canvas: Node2D) -> void:
	var box := _panel_box()
	var panel := StyleBoxFlat.new()
	panel.bg_color = Color(0.12, 0.09, 0.07, 0.94)
	panel.border_color = Color("e2b56a")
	panel.set_border_width_all(3)
	panel.set_corner_radius_all(16)
	canvas.draw_style_box(panel, box)
	canvas.draw_string(HUD_FONT, box.position + Vector2(16, 34), "PACK", HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 32, 26, Color("f4e2c4"))
	var cell_w := minf(88.0, (box.size.x - 48.0) / 4.0)
	for slot in range(8):
		var col := slot % 4
		var row := int(slot / 4)
		var cell := Rect2(box.position + Vector2(16 + col * (cell_w + 8), 56 + row * 78), Vector2(cell_w, 70))
		var picked := slot == pack_index
		canvas.draw_rect(cell, Color("3a2a16") if picked else Color("141820"))
		canvas.draw_rect(cell, Color("f0c14a") if picked else Color("8d929c"), false, 2.0)
		if slot < sim.inventory.size():
			var item_name := str(sim.inventory[slot])
			canvas.draw_circle(cell.position + Vector2(cell.size.x * 0.5, 22), 12, Color("7ec8e3") if item_name == "dew" else Color("e07a3a"))
			canvas.draw_string(DIALOGUE_FONT, cell.position + Vector2(4, 52), _item_short(item_name), HORIZONTAL_ALIGNMENT_LEFT, cell.size.x - 8, 14, Color("efe6c9"))
	var shown := "Empty slot."
	if pack_index >= 0 and pack_index < sim.inventory.size():
		shown = _item_blurb(str(sim.inventory[pack_index]))
	canvas.draw_string(DIALOGUE_FONT, box.position + Vector2(16, box.size.y - 48), shown, HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 32, 18, Color("efe6c9"))
	canvas.draw_string(DIALOGUE_FONT, box.position + Vector2(16, box.size.y - 22), "Left and right pick a slot. I closes.", HORIZONTAL_ALIGNMENT_LEFT, box.size.x - 32, 16, Color("c5bfae"))

func _draw_status(canvas: Node2D) -> void:
	var affix: String = sim.hook_affix if sim.hook_affix != "" else "none"
	var curse: String = sim.floor_curse if sim.floor_curse != "" else "none"
	var lines := PackedStringArray([
		"HP %d / %d    Energy %d" % [sim.hp, Simulation.MAX_HP, sim.energy],
		"Hook +%d  affix %s  coat +%d" % [sim.hook_bonus, affix, sim.coat_guard],
		"Hunger ward %d steps    curse %s" % [sim.hunger_ward, curse],
		"Wren level %d  order %s  link %d" % [sim.wren_level, sim.wren_order, sim.team_meter],
		"Best gallery floor %d" % sim.best_floor,
		"Metals cinder %d  prism %d  kiln %d" % [int(sim.forge_stock.get("cinder_chip", 0)), int(sim.forge_stock.get("prism_shard", 0)), int(sim.forge_stock.get("kiln_scale", 0))],
		"Floor %d  %s" % [sim.floor_number, sim.theme_id()],
		"Press the O key to close.",
	])
	_draw_screen(canvas, "STATUS", lines)

func _draw_smith(canvas: Node2D) -> void:
	var lines := PackedStringArray([
		"1 sharpness   hook +1",
		"2 guard       coat +1",
		"3 element     affix from the metal",
		"4 hunger ward  8 softer steps",
		"Stock  cinder %d   prism %d   kiln %d" % [int(sim.forge_stock.get("cinder_chip", 0)), int(sim.forge_stock.get("prism_shard", 0)), int(sim.forge_stock.get("kiln_scale", 0))],
		"Each fusion spends 2 metals and 8 coins. ESTIMATE.",
		sim.message,
		"F closes the smith.",
	])
	_draw_screen(canvas, "SMITH", lines)

func _inventory_lines() -> PackedStringArray:
	var lines: PackedStringArray = PackedStringArray()
	lines.append("Dew bottles %d   hook +%d %s" % [sim.bottles, sim.hook_bonus, sim.hook_affix])
	if sim.inventory.is_empty():
		lines.append("(empty pack)")
	else:
		for item_name in sim.inventory:
			lines.append(str(item_name))
	lines.append("Chest %d" % sim.storage.size())
	lines.append("I or the pack button closes this. No turn spent.")
	return lines

func _settings_lines() -> PackedStringArray:
	return PackedStringArray([
		"Text size %.1f   (- / =)" % text_scale,
		"Music %.0f dB   (9 / 0)" % music_volume,
		"Effects %.0f dB   (7 / 8)" % sfx_volume,
		"Speed %.1f   (, / . while this is open)" % play_speed,
		"Quality %s   ([ low / ] full)" % quality,
		"Motion %s   (F3)   colorblind %s   (F4)" % ["reduced" if reduced_motion else "full", "on" if colorblind else "off"],
		"Hard mode %s   (H here)" % ("on" if sim.hard_mode else "off"),
		"Remap %s   (F6, then a key)" % (remap_action if remap_action != "" else "off"),
		"F2 closes settings. Nothing here spends a turn.",
	])

func _draw_minimap(canvas: Node2D, origin: Vector2, cell: float) -> void:
	canvas.draw_rect(Rect2(origin, Vector2(sim.SIZE.x * cell + 8, sim.SIZE.y * cell + 8)), Color(0, 0, 0, 0.55))
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			var grid := Vector2i(x, y)
			var color := Color("554637") if sim.is_wall(grid) else Color("a29a7f")
			if colorblind:
				color = Color(0.08, 0.08, 0.08) if sim.is_wall(grid) else Color(0.82, 0.82, 0.82)
			if grid == sim.player:
				color = Color("f7d93c")
			elif grid == sim.follower:
				color = Color("d8c4a0")
			elif grid == sim.stairs:
				color = Color("b5c8f5")
			if sim.ice_tiles.has(grid) and grid != sim.player:
				color = Color("b7e0f2")
			elif sim.fire_tiles.has(grid) and grid != sim.player:
				color = Color("e25822")
			if sim.floor_curse == "dim" and grid != sim.player and not sim.in_sight(grid):
				color = Color(0.04, 0.03, 0.02)
			var cell_rect := Rect2(origin + Vector2(4 + x * cell, 4 + y * cell), Vector2(cell - 1, cell - 1))
			canvas.draw_rect(cell_rect, color)
			# Shape as well as color, so the marks stay readable without hue.
			if grid == sim.player and cell >= 4.0:
				canvas.draw_rect(cell_rect.grow(-maxi(1.0, cell * 0.28)), Color(0.05, 0.04, 0.03))
			elif grid == sim.stairs and cell >= 4.0:
				var mid := cell_rect.position + cell_rect.size * 0.5
				canvas.draw_line(mid + Vector2(-cell * 0.3, 0), mid + Vector2(cell * 0.3, 0), Color.WHITE, 1.0)
				canvas.draw_line(mid + Vector2(0, -cell * 0.3), mid + Vector2(0, cell * 0.3), Color.WHITE, 1.0)

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed:
		return
	var run_key: bool = event.keycode in [KEY_W, KEY_A, KEY_S, KEY_D, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT]
	if event.echo and not run_key:
		return
	if title_open and not menu_open:
		if event.keycode in [KEY_UP, KEY_W]:
			title_index = posmod(title_index - 1, 3)
		elif event.keycode in [KEY_DOWN, KEY_S]:
			title_index = posmod(title_index + 1, 3)
		elif event.keycode == KEY_1:
			title_index = 0
			_confirm_title()
		elif event.keycode == KEY_2:
			title_index = 1
			_confirm_title()
		elif event.keycode == KEY_3:
			title_index = 2
			_confirm_title()
		elif event.keycode in [KEY_ENTER, KEY_SPACE, KEY_KP_ENTER]:
			_confirm_title()
		refresh()
		get_viewport().set_input_as_handled()
		return
	if (sim.status == "lost" or sim.status == "won") and event.keycode in [KEY_ENTER, KEY_SPACE, KEY_KP_ENTER, KEY_R]:
		do_action("return_town")
		get_viewport().set_input_as_handled()
		return
	if event.keycode == KEY_F2:
		menu_open = not menu_open
		_play_sfx("sfx_ui")
		refresh()
		get_viewport().set_input_as_handled()
		return
	if menu_open:
		if remap_action != "" and event.keycode != KEY_F6 and event.keycode != KEY_F2:
			binds[remap_action] = event.keycode
			var nxt := _next_remap(remap_action)
			remap_action = "" if nxt == "up" else nxt
			_save_settings()
			refresh()
			get_viewport().set_input_as_handled()
			return
		match event.keycode:
			KEY_MINUS:
				text_scale = clampf(text_scale - 0.1, 0.8, 1.6)
			KEY_EQUAL:
				text_scale = clampf(text_scale + 0.1, 0.8, 1.6)
			KEY_7:
				sfx_volume = clampf(sfx_volume - 2.0, -30.0, 0.0)
				_play_sfx("sfx_ui")
			KEY_8:
				sfx_volume = clampf(sfx_volume + 2.0, -30.0, 0.0)
				_play_sfx("sfx_ui")
			KEY_9:
				music_volume = clampf(music_volume - 2.0, -30.0, 0.0)
				if music:
					music.volume_db = music_volume
				if ambience:
					ambience.volume_db = music_volume - 8.0
			KEY_0:
				music_volume = clampf(music_volume + 2.0, -30.0, 0.0)
				if music:
					music.volume_db = music_volume
				if ambience:
					ambience.volume_db = music_volume - 8.0
			KEY_COMMA:
				play_speed = clampf(play_speed - 0.25, 0.5, 2.0)
				Engine.time_scale = play_speed
			KEY_PERIOD:
				play_speed = clampf(play_speed + 0.25, 0.5, 2.0)
				Engine.time_scale = play_speed
			KEY_BRACKETLEFT:
				_apply_saved_quality("low")
			KEY_BRACKETRIGHT:
				_apply_saved_quality("full")
			KEY_F3:
				reduced_motion = not reduced_motion
				if art:
					art.reduced_motion = reduced_motion
			KEY_F4:
				colorblind = not colorblind
			KEY_H:
				sim.act("set_hard")
			KEY_F6:
				remap_action = "up"
		_save_settings()
		layout_surface()
		refresh()
		get_viewport().set_input_as_handled()
		return
	if event.keycode == KEY_ESCAPE:
		toggle_pause()
		get_viewport().set_input_as_handled()
		return
	if event.keycode == KEY_T and paused:
		force_touch = not force_touch
		force_hide_touch = not force_touch
		_update_touch_visibility()
		toggle_pause()
		get_viewport().set_input_as_handled()
		return
	if paused and event.keycode != KEY_F1:
		get_viewport().set_input_as_handled()
		return
	if event.keycode == KEY_O:
		status_open = not status_open
		inventory_open = false
		_play_sfx("sfx_ui")
		ui_root.queue_redraw()
		get_viewport().set_input_as_handled()
		return
	if inventory_open and event.keycode in [KEY_LEFT, KEY_RIGHT, KEY_A, KEY_D]:
		if event.keycode == KEY_LEFT or event.keycode == KEY_A:
			pack_index = maxi(0, pack_index - 1)
		else:
			pack_index = mini(maxi(0, sim.inventory.size() - 1), pack_index + 1)
		ui_root.queue_redraw()
		get_viewport().set_input_as_handled()
		return
	if smith_open and event.keycode in [KEY_1, KEY_2, KEY_3, KEY_4]:
		var fusion: String = ["forge_fuse", "forge_fuse_guard", "forge_fuse_element", "forge_fuse_hunger"][event.keycode - KEY_1]
		do_action(fusion)
		ui_root.queue_redraw()
		get_viewport().set_input_as_handled()
		return
	var direction = Vector2i.ZERO
	if event.keycode == _bound("up") or event.keycode == KEY_UP:
		direction = Vector2i.UP
	elif event.keycode == _bound("down") or event.keycode == KEY_DOWN:
		direction = Vector2i.DOWN
	elif event.keycode == _bound("left") or event.keycode == KEY_LEFT:
		direction = Vector2i.LEFT
	elif event.keycode == _bound("right") or event.keycode == KEY_RIGHT:
		direction = Vector2i.RIGHT
	elif event.keycode == _bound("attack"):
		do_action("attack")
	elif event.keycode == _bound("heal"):
		do_action("heal")
	elif event.keycode == _bound("wait"):
		do_action("wait")
	elif event.keycode == _bound("stairs") or event.keycode == KEY_ENTER:
		do_action("stairs")
	match event.keycode:
		KEY_Q: direction = Vector2i(-1, -1) ## NW diagonal (S2.1)
		KEY_E: direction = Vector2i(1, -1) ## NE
		KEY_Z: direction = Vector2i(-1, 1) ## SW
		KEY_C: direction = Vector2i(1, 1) ## SE
		KEY_F:
			if sim.status == "town":
				smith_open = not smith_open
				do_action("forge_look")
			else:
				do_action("forge")
			ui_root.queue_redraw()
		KEY_B: do_action("book_spark")
		KEY_V: do_action("book_chill")
		KEY_U: do_action("hearth_token")
		KEY_J: do_action("team_strike")
		KEY_1: do_action("enter_1")
		KEY_2: do_action("enter_2")
		KEY_3: do_action("enter_3")
		KEY_Y: do_action("rest")
		KEY_K: do_action("save")
		KEY_L: do_action("load")
		KEY_BRACKETLEFT: do_action("store_item")
		KEY_BRACKETRIGHT: do_action("take_item")
		KEY_P: do_action("cycle_partner")
		KEY_R:
			if sim.status == "lost" or sim.status == "won":
				do_action("return_town")
			else:
				restart(false)
		KEY_N: restart(true)
		KEY_TAB: toggle_dialogue()
		KEY_I:
			inventory_open = not inventory_open
			status_open = false
			ui_root.queue_redraw()
		KEY_X:
			auto_run = not auto_run
		KEY_BACKSPACE:
			do_action("tutorial_skip")
		KEY_4:
			do_action("enter_bonus")
		KEY_M:
			map_open = not map_open
			ui_root.queue_redraw()
		KEY_F1:
			render_height = 180 if render_height > 180 else 360
			render_surface.target_height = render_height
			layout_surface()
			if paused:
				dialogue_text.text = "PAUSED\nEsc resume · F1 quality · T touch on/off\nP partner · F forge · current rh=%d" % render_height
	if direction != Vector2i.ZERO:
		if event.shift_pressed:
			do_action("face", direction)
		else:
			_queue_step(direction, event.echo)
	get_viewport().set_input_as_handled()

func _queue_step(direction: Vector2i, held: bool) -> void:
	if sim.status != "playing":
		do_action("move", direction)
		return
	if sim.facing != direction:
		do_action("face", direction)
		if held:
			turn_dir = direction
			turn_wait = 0.05
		return
	if step_lock > 0.0:
		buffered_dir = direction
		return
	do_action("move", direction)
	step_lock = 0.12

func do_action(action: String, direction: Vector2i = Vector2i.ZERO) -> void:
	if paused:
		return
	var accepted: bool = sim.act(action, direction)
	if accepted and action != "move":
		message_time = 2.5
	refresh()

func _bound(action: String) -> Key:
	if binds.has(action):
		return binds[action] as Key
	match action:
		"up": return KEY_W
		"down": return KEY_S
		"left": return KEY_A
		"right": return KEY_D
		"attack": return KEY_SPACE
		"heal": return KEY_H
		"wait": return KEY_PERIOD
		"stairs": return KEY_G
		_: return KEY_NONE

func _next_remap(current: String) -> String:
	var order: Array[String] = ["up", "down", "left", "right", "attack", "heal", "stairs", "wait"]
	var index := order.find(current)
	if index < 0 or index + 1 >= order.size():
		return "up"
	return order[index + 1]

func _load_settings() -> void:
	if not FileAccess.file_exists(SETTINGS_PATH):
		return
	var handle := FileAccess.open(SETTINGS_PATH, FileAccess.READ)
	if handle == null:
		return
	var data = JSON.parse_string(handle.get_as_text())
	handle.close()
	if typeof(data) != TYPE_DICTIONARY:
		return
	if data.has("quality") and not quality_from_cli and not OS.has_feature("web"):
		quality = "low" if str(data["quality"]) == "low" else "full"
	sfx_volume = clampf(float(data.get("sfx_volume", sfx_volume)), -30.0, 0.0)
	music_volume = clampf(float(data.get("music_volume", music_volume)), -30.0, 0.0)
	reduced_motion = bool(data.get("reduced_motion", reduced_motion))
	colorblind = bool(data.get("colorblind", colorblind))
	text_scale = clampf(float(data.get("text_scale", text_scale)), 0.8, 1.6)
	if typeof(data.get("binds", {})) == TYPE_DICTIONARY:
		for key in data["binds"].keys():
			binds[str(key)] = int(data["binds"][key]) as Key

func _save_settings() -> void:
	var payload := {
		"quality": quality,
		"music_volume": music_volume,
		"sfx_volume": sfx_volume,
		"reduced_motion": reduced_motion,
		"colorblind": colorblind,
		"text_scale": text_scale,
		"binds": binds,
	}
	var handle := FileAccess.open(SETTINGS_PATH, FileAccess.WRITE)
	if handle == null:
		return
	handle.store_string(JSON.stringify(payload))
	handle.close()

func _apply_saved_quality(mode: String = "") -> void:
	if mode != "":
		quality = mode
	var low := quality == "low" or quality == "web"
	render_height = 96 if quality == "web" else (140 if low else 360)
	if is_instance_valid(render_surface):
		render_surface.target_height = render_height
	if is_instance_valid(art):
		art.low_spec = low
		art.reduced_motion = reduced_motion
		if low or mode != "":
			art.current_floor = -999
			art.sync(sim, true)
	if mode != "":
		layout_surface()
		_save_settings()

func _web_campaign_probe() -> void:
	if not OS.has_feature("web"):
		return
	var phase_path := "user://web_campaign_phase.txt"
	var phase := ""
	if FileAccess.file_exists(phase_path):
		phase = FileAccess.get_file_as_string(phase_path).strip_edges()
	if phase == "" or phase == "new":
		sim.play_campaign_slice()
		var fp := sim.campaign_fingerprint()
		var expect := FileAccess.open("user://web_campaign_expect.txt", FileAccess.WRITE)
		if expect:
			expect.store_string(fp)
			expect.close()
		var saved := sim.save_game()
		var mark := FileAccess.open(phase_path, FileAccess.WRITE)
		if mark:
			mark.store_string("saved")
			mark.close()
		print("WEB_CAMPAIGN_SAVED ", "ok" if saved else "fail", " ", fp)
		refresh()
		return
	if phase != "saved":
		return
	var expected := FileAccess.get_file_as_string("user://web_campaign_expect.txt").strip_edges()
	var loaded := sim.load_game()
	var fp := sim.campaign_fingerprint()
	if loaded and fp == expected and sim.storage.size() > 0 and sim.hook_bonus == 1 and sim.hook_affix == "bright":
		print("WEB_CAMPAIGN_MATCH ", fp)
	else:
		print("WEB_CAMPAIGN_MISMATCH ", fp)
	var kept := sim.snapshot()
	var bad := FileAccess.open(Simulation.SAVE_PATH, FileAccess.WRITE)
	if bad:
		bad.store_string("{not json")
		bad.close()
	var rejected := sim.load_game()
	if not rejected and sim.snapshot() == kept:
		print("WEB_CORRUPT_REJECTED")
	else:
		print("WEB_CORRUPT_FAILED")
	var legacy := {
		"version": 1, "seed": 42, "status": "town", "dungeon_id": 0, "floor": 1,
		"hp": 18, "energy": 40, "bottles": 2, "money": 77,
		"inventory": ["claw_mat", "feather_escape"], "storage": ["feather_escape"],
		"claw": 7, "saddle": 9, "xp": 0, "level": 1, "boss_cleared": {}, "partner": "cid",
	}
	var old := FileAccess.open(Simulation.SAVE_PATH, FileAccess.WRITE)
	if old:
		old.store_string(JSON.stringify(legacy))
		old.close()
	var migrated := sim.load_game()
	if migrated and sim.partner_id == "hale" and sim.hook_durability == 7 and sim.coat_durability == 9 and sim.inventory.has("hook_mat") and sim.inventory.has("hearth_token"):
		print("WEB_V1_MIGRATED")
	else:
		print("WEB_V1_FAILED")
	var done := FileAccess.open(phase_path, FileAccess.WRITE)
	if done:
		done.store_string("done")
		done.close()
	refresh()

func _setup_audio() -> void:
	# Self-test quits immediately; skip the live players so shutdown stays clean.
	if not test_path.is_empty():
		return
	music = AudioStreamPlayer.new()
	music.name = "Music"
	music.volume_db = music_volume
	add_child(music)
	ambience = AudioStreamPlayer.new()
	ambience.name = "Ambience"
	ambience.volume_db = music_volume - 8.0
	add_child(ambience)
	for i in range(4):
		var voice := AudioStreamPlayer.new()
		voice.name = "SFX%d" % i
		voice.volume_db = sfx_volume
		add_child(voice)
		sfx_pool.append(voice)

func _play_sfx(stream_name: String) -> void:
	var path := "res://assets/audio/%s.wav" % stream_name
	if sfx_pool.is_empty() or not ResourceLoader.exists(path):
		return
	var voice := sfx_pool[sfx_cursor % sfx_pool.size()]
	sfx_cursor += 1
	voice.stream = load(path)
	voice.volume_db = sfx_volume
	voice.play()

func tutorial_hint() -> String:
	var guided := sim.tutorial_line()
	if guided != "":
		return guided
	if sim.status == "town" and sim.boss_cleared.is_empty():
		return "Stairs enter a dungeon. Y rests. I opens the pack."
	if sim.status == "playing" and int(sim.turns) < 4:
		return "Bump a foe to strike. H drinks dew. Hunger ticks each step."
	if sim.status == "playing" and sim.energy < 40 and sim.inventory.has("nut"):
		return "Eat a nut before the hunger bar empties."
	if sim.status == "playing" and sim.player == sim.stairs:
		return "Stair key leaves this floor."
	return ""

func _sync_music() -> void:
	var id := "music_town"
	if sim.status == "playing" or sim.status == "lost":
		id = "music_" + sim.theme_id()
		if sim.floor_number >= sim.max_floors:
			var boss_theme := "music_boss_" + sim.theme_id()
			if ResourceLoader.exists("res://assets/audio/%s.wav" % boss_theme):
				id = boss_theme
		elif sim.floor_number >= 3:
			var deep := id + "_deep"
			if ResourceLoader.exists("res://assets/audio/%s.wav" % deep):
				id = deep
	if id == music_id or music == null:
		return
	var path := "res://assets/audio/%s.wav" % id
	if not ResourceLoader.exists(path):
		return
	music_id = id
	var stream: AudioStream = load(path)
	if stream is AudioStreamWAV:
		(stream as AudioStreamWAV).loop_mode = AudioStreamWAV.LOOP_FORWARD
	music.stream = stream
	music.volume_db = music_volume
	music.play()
	_sync_ambience()

func _sync_ambience() -> void:
	if ambience == null:
		return
	var id := "ambience_town"
	if sim.status == "playing" or sim.status == "lost":
		id = "ambience_" + sim.theme_id()
	if id == ambience_id:
		return
	var path := "res://assets/audio/%s.wav" % id
	if not ResourceLoader.exists(path):
		return
	ambience_id = id
	var stream: AudioStream = load(path)
	if stream is AudioStreamWAV:
		(stream as AudioStreamWAV).loop_mode = AudioStreamWAV.LOOP_FORWARD
	ambience.stream = stream
	ambience.volume_db = music_volume - 8.0
	ambience.play()

func _sync_stings() -> void:
	if sim.status == prev_status:
		return
	if prev_status != "" and sim.status == "won":
		_play_sfx("sting_victory")
	elif prev_status != "" and sim.status == "lost":
		_play_sfx("sting_defeat")
	elif sim.status == "playing" and sim.floor_number >= sim.max_floors and "Boss floor" in sim.message:
		_play_sfx("sting_boss")
	prev_status = sim.status

func _sync_cues() -> void:
	var cue := ""
	if sim.status == "playing" and sim.player == sim.stairs:
		cue = "STAIRS"
	elif sim.status == "playing" and sim.energy < 25:
		cue = "HUNGER"
	var near_trap := false
	for cell in sim.known_traps.keys():
		if sim.chebyshev(cell, sim.player) <= 1 and sim.traps.has(cell):
			near_trap = true
	if near_trap:
		cue = (cue + "  TRAP") if cue != "" else "TRAP"
	if "gathers a blast" in sim.message:
		cue = (cue + "  BLAST") if cue != "" else "BLAST"
	if cue_label:
		cue_label.text = cue
	var action := str(sim.presented_action)
	if sim.hp < prev_hp_seen and prev_hp_seen >= 0:
		_play_sfx("sfx_hurt")
	elif action == "attack":
		_play_sfx("sfx_hit")
		_play_sfx("sfx_hit_spark")
	elif action == "move":
		_play_sfx("sfx_step")
	if sim.message != prev_message:
		if "trap" in sim.message.to_lower():
			_play_sfx("sfx_trap")
		elif "gathers a blast" in sim.message:
			_play_sfx("sfx_telegraph")
		elif sim.energy <= 20 and "ears flatten" in sim.message:
			_play_sfx("sfx_hunger")
		elif sim.status == "lost" and prev_message != "":
			_play_sfx("sfx_faint")
	prev_hp_seen = sim.hp
	prev_message = sim.message

func refresh() -> void:
	hud.text = presentation_hud_text()
	_sync_cues()
	_sync_music()
	_sync_stings()
	dialogue_root.visible = dialogue_open
	if sim.status == "town":
		dialogue_text.text = "PIP'S REST — shop, chest, Hale's rest.\n1/2/3 dungeons · Y rest · I pack · F2 settings · X auto\n[/] chest · K save · M map · Tab close"
	elif touch_ui_wanted():
		dialogue_text.text = "Wren walks in your footprints.\nD-pad / swipe: move   FACE + pad: turn\nATK · HEAL · DOWN · WAIT · FORGE · B spark book\nMAP · HELP · RETRY · ALLY · II pause"
	else:
		dialogue_text.text = "Wren walks in your footprints. Eat before the lantern gutters.\nWASD/QE/ZC move · Space atk · H heal · G stairs\nF forge · B/V books · U hearth token · 1–3 dungeons\nK/L save/load · Esc pause · M map · Tab help"
	var log_lines: PackedStringArray = PackedStringArray()
	var hint := tutorial_hint()
	if hint != "":
		log_lines.append(hint)
	for i in range(mini(2, sim.history.size())):
		log_lines.append(str(sim.history[i]))
	log_label.text = "\n".join(log_lines)
	log_label.visible = sim.history.size() > 0 and not dialogue_open and not title_open
	if sim.status == "won":
		victory_label.text = "THE LANTERN HOLDS — Enter walks back into Pip's Rest"
	elif sim.status == "lost":
		victory_label.text = "EJECTED — Enter returns to Pip's Rest. The pack is empty."
	else:
		victory_label.text = ""
	victory_label.visible = not title_open and victory_label.text != ""
	if sim.status == "playing" and (sim.floor_number != announced_floor or sim.dungeon_id != announced_dungeon):
		announced_floor = sim.floor_number
		announced_dungeon = sim.dungeon_id
		var goal := "Defeat the guardian, then take the stairs." if sim.floor_number >= sim.max_floors else "Find the glowing stairs. Hunger falls each step."
		_show_card("%s   %d / %d" % [sim.dungeon_meta().name, sim.floor_number, sim.max_floors], goal)
	elif sim.status == "town" and announced_dungeon != 0:
		announced_dungeon = 0
		announced_floor = 0
		_show_card("Pip's Rest", "1 Lantern · 2 Crystal · 3 Ember. Tab lists the controls.")
	for i in range(title_buttons.size()):
		title_buttons[i].visible = title_open and not menu_open
		title_buttons[i].modulate = Color("f4e2c4") if i == title_index else Color(0.75, 0.7, 0.62)
	art.sync(sim)
	ui_root.queue_redraw()
	dialogue_root.queue_redraw()

func _joy_button(button: JoyButton) -> void:
	if title_open and not menu_open:
		if button == JOY_BUTTON_DPAD_UP:
			title_index = posmod(title_index - 1, 3)
		elif button == JOY_BUTTON_DPAD_DOWN:
			title_index = posmod(title_index + 1, 3)
		elif button in [JOY_BUTTON_A, JOY_BUTTON_START]:
			_confirm_title()
		refresh()
		return
	if button == JOY_BUTTON_START:
		toggle_pause()
		return
	if paused:
		return
	if (sim.status == "lost" or sim.status == "won") and button in [JOY_BUTTON_A, JOY_BUTTON_B]:
		do_action("return_town")
		return
	match button:
		JOY_BUTTON_DPAD_UP:
			do_action("move", Vector2i.UP)
		JOY_BUTTON_DPAD_DOWN:
			do_action("move", Vector2i.DOWN)
		JOY_BUTTON_DPAD_LEFT:
			do_action("move", Vector2i.LEFT)
		JOY_BUTTON_DPAD_RIGHT:
			do_action("move", Vector2i.RIGHT)
		JOY_BUTTON_A:
			do_action("attack")
		JOY_BUTTON_B:
			do_action("heal")
		JOY_BUTTON_X:
			do_action("stairs")
		JOY_BUTTON_Y:
			do_action("wait")
		JOY_BUTTON_BACK:
			menu_open = not menu_open
			ui_root.queue_redraw()

var _stick_gate := Vector2.ZERO

func _joy_stick(axis: JoyAxis, value: float) -> void:
	if title_open or paused or menu_open:
		return
	var horizontal: bool = axis == JOY_AXIS_LEFT_X
	var sign_value := 1 if value > 0.0 else -1
	var gate := _stick_gate.x if horizontal else _stick_gate.y
	if sign_value == int(gate):
		return
	if horizontal:
		_stick_gate.x = sign_value
		do_action("move", Vector2i(sign_value, 0))
	else:
		_stick_gate.y = sign_value
		do_action("move", Vector2i(0, sign_value))

func _process(delta: float) -> void:
	message_time = maxf(0, message_time - delta)
	if turn_wait > 0.0:
		turn_wait = maxf(0.0, turn_wait - delta)
		if turn_wait <= 0.0 and turn_dir != Vector2i.ZERO:
			var queued := turn_dir
			turn_dir = Vector2i.ZERO
			_queue_step(queued, false)
	if step_lock > 0.0:
		step_lock = maxf(0.0, step_lock - delta)
		if step_lock <= 0.0 and buffered_dir != Vector2i.ZERO:
			var queued_step := buffered_dir
			buffered_dir = Vector2i.ZERO
			_queue_step(queued_step, false)
	if card_time > 0.0:
		card_time = maxf(0.0, card_time - delta)
		if card_label:
			card_label.visible = true
			card_label.text = card_text
			var fade_alpha := 1.0 if card_time >= 0.8 else clampf(card_time / 0.8, 0.0, 1.0)
			card_label.modulate = Color(1, 1, 1, fade_alpha)
	elif card_label and card_label.visible:
		card_label.visible = false
		if not intro_queue.is_empty():
			_advance_intro()
	if OS.has_feature("web") and not web_tuned and not web_fps:
		web_tune_time += delta
		web_tune_frames += 1
		if web_tune_time >= 2.2:
			var measured := float(web_tune_frames) / web_tune_time
			web_tuned = true
			if measured < 14.0:
				render_height = 64
			elif measured > 28.0:
				render_height = 140
			if is_instance_valid(render_surface):
				render_surface.target_height = render_height
			print("WEB_AUTOTUNE ", snapped(measured, 0.1), " height=", render_height)
	if web_fps:
		web_fps_time += delta
		if web_fps_time < 1.5:
			return
		web_fps_frames += 1
		if web_fps_time >= 3.5:
			var measured := web_fps_time - 1.5
			print("WEB_FPS ", snapped(float(web_fps_frames) / measured, 0.1), " quality=", quality, " height=", render_height)
			web_fps = false
	if absf(Input.get_joy_axis(0, JOY_AXIS_LEFT_X)) < 0.4:
		_stick_gate.x = 0
	if absf(Input.get_joy_axis(0, JOY_AXIS_LEFT_Y)) < 0.4:
		_stick_gate.y = 0
	if log_label != null: log_label.visible = sim.history.size() > 0 and not dialogue_open and not title_open
	fps_accum += delta
	fps_frames += 1
	if show_fps and fps_accum >= 0.5 and fps_label != null:
		fps_label.text = "FPS %.1f  rh=%d" % [fps_frames / fps_accum, render_height]
		fps_accum = 0.0
		fps_frames = 0
	if auto_run and not paused and not menu_open and not title_open and sim.status == "playing":
		auto_wait += delta
		if auto_wait >= 0.16:
			auto_wait = 0.0
			if sim.player == sim.stairs:
				do_action("stairs")
			else:
				var step: Vector2i = sim.auto_step()
				if step == Vector2i.ZERO:
					auto_run = false
				else:
					do_action("move", step)
	if sim.floor_number != seen_floor and seen_floor >= 0:
		fade = 1.0
	seen_floor = sim.floor_number
	fade = maxf(0.0, fade - delta * 1.8)
	if fade_rect:
		fade_rect.color = Color(0.05, 0.03, 0.02, fade * 0.85)
	if is_instance_valid(render_surface) and render_surface.post_process and render_surface.post_process.material:
		var vignette := 0.12
		if sim.status == "playing" and sim.energy < 25:
			vignette = 0.34
		render_surface.post_process.material.set_shader_parameter("vignette_strength", vignette)
		_apply_area_grade()
	if benchmark_left > 0.0:
		if benchmark_warmup < 0.75:
			benchmark_warmup += delta
		else:
			benchmark_secs = maxf(0.0, benchmark_secs) + delta
			benchmark_count += 1
			benchmark_left -= delta
			if benchmark_left <= 0.0:
				_finish_fps_benchmark()
	if not screenshot_path.is_empty():
		render_frames += 1
		if render_frames == capture_frames: capture.call_deferred()

func _finish_fps_benchmark() -> void:
	var avg: float = 0.0 if benchmark_secs <= 0.0 else float(benchmark_count) / benchmark_secs
	var payload := {
		"avg_fps": avg,
		"frames": benchmark_count,
		"seconds": benchmark_secs,
		"target_fps": 60,
		"render_height": render_height,
		"status": "VERIFIED" if avg >= 59.0 else "BELOW_TARGET",
		"renderer": RenderingServer.get_video_adapter_name(),
	}
	var path := benchmark_path
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null and not path.begins_with("user://"):
		f = FileAccess.open(ProjectSettings.globalize_path(path) if path.begins_with("res://") else path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(payload, "\t"))
		f.close()
	print("BENCHMARK_RESULTS: ", JSON.stringify(payload))
	get_tree().quit()

func capture() -> void:
	await RenderingServer.frame_post_draw
	var picture = get_viewport().get_texture().get_image()
	var path = ProjectSettings.globalize_path(screenshot_path)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var result = picture.save_png(path)
	var elapsed: int = Time.get_ticks_msec() - capture_start_ms
	var report = {"engine": Engine.get_version_info().string, "image": path.get_file(), "internal_resolution": [render_surface.world_viewport.size.x, render_surface.world_viewport.size.y], "output_resolution": [picture.get_width(), picture.get_height()], "draw_calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), "last_fps_sample": Engine.get_frames_per_second(), "capture_frames": render_frames, "elapsed_ms": elapsed, "average_fps_including_capture": float(render_frames) * 1000 / maxi(1, elapsed), "seed": sim.run_seed, "floor": sim.floor_number, "jitter": psx_jitter, "affine": psx_affine, "dialogue": dialogue_open}
	var file = FileAccess.open(path.get_basename() + ".json", FileAccess.WRITE)
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print("SCREENSHOT ", path, " result=", result, " ", JSON.stringify(report))
	get_tree().quit(0 if result == OK else 1)

func draw_hud(canvas: Node2D) -> void:
	if canvas != dialogue_root:
		var panel := Rect2(hud.position.x - 4.0, hud.position.y, hud.size.x + 8.0, hud.size.y + 18.0)
		var hud_box := StyleBoxFlat.new()
		hud_box.bg_color = Color(0.16, 0.09, 0.06, 0.82)
		hud_box.border_color = Color("e2b56a")
		hud_box.set_border_width_all(2)
		hud_box.set_corner_radius_all(12)
		canvas.draw_style_box(hud_box, panel)
		var hp_ratio := clampf(float(sim.hp) / float(Simulation.MAX_HP), 0.0, 1.0)
		var en_ratio := clampf(float(sim.energy) / 100.0, 0.0, 1.0)
		var bar_y: float = panel.position.y + panel.size.y - 12.0
		var bar_w: float = minf(180.0, panel.size.x * 0.28)
		canvas.draw_rect(Rect2(panel.position.x + 10.0, bar_y, bar_w, 8), Color(0.16, 0.05, 0.05, 0.95))
		canvas.draw_rect(Rect2(panel.position.x + 10.0, bar_y, bar_w * hp_ratio, 8), Color(0.86, 0.28, 0.22))
		canvas.draw_rect(Rect2(panel.position.x + 18.0 + bar_w, bar_y, bar_w * 0.72, 8), Color(0.08, 0.12, 0.06, 0.95))
		var en_color := Color(0.95, 0.55, 0.18) if sim.energy < 25 else Color(0.42, 0.74, 0.38)
		canvas.draw_rect(Rect2(panel.position.x + 18.0 + bar_w, bar_y, bar_w * 0.72 * en_ratio, 8), en_color)
		_hud_icon(canvas, Vector2(panel.position.x + 6.0, bar_y + 4.0), Color("e25b4a"))
		if not map_open and get_viewport_rect().size.x >= 900.0:
			_draw_minimap(canvas, Vector2(16.0, panel.position.y + panel.size.y + 28.0), 8.0)
		elif not map_open and get_viewport_rect().size.x < 760.0:
			_draw_minimap(canvas, Vector2(panel.position.x, panel.position.y + panel.size.y + 2.0), 4.0)
		if inventory_open:
			_draw_pack(canvas)
		if status_open:
			_draw_status(canvas)
		if smith_open:
			_draw_smith(canvas)
		if menu_open:
			_draw_screen(canvas, "Settings", _settings_lines())
		if map_open:
			_draw_minimap(canvas, Vector2(panel.position.x + 12.0, panel.position.y + panel.size.y + 70.0), 16.0)
		if paused and not title_open:
			var pause_box := Rect2(hud.position.x, hud.position.y + hud.size.y + 70.0, minf(420.0, hud.size.x), 92.0)
			var pause_style := StyleBoxFlat.new()
			pause_style.bg_color = Color(0.1, 0.06, 0.04, 0.92)
			pause_style.border_color = Color("e2b56a")
			pause_style.set_border_width_all(2)
			pause_style.set_corner_radius_all(12)
			canvas.draw_style_box(pause_style, pause_box)
			canvas.draw_string(HUD_FONT, pause_box.position + Vector2(16, 32), "Paused", HORIZONTAL_ALIGNMENT_LEFT, pause_box.size.x - 32, 22, Color("f4e2c4"))
			canvas.draw_string(DIALOGUE_FONT, pause_box.position + Vector2(16, 62), "Esc or Start resumes. F2 opens settings.", HORIZONTAL_ALIGNMENT_LEFT, pause_box.size.x - 32, 16, Color("f4f0ee"))
		if title_open:
			var view := get_viewport_rect().size / ui_root.scale
			canvas.draw_rect(Rect2(Vector2.ZERO, view), Color(0.11, 0.07, 0.05, 0.9))
			var card := Rect2(view.x * 0.5 - 240.0, view.y * 0.18, 480.0, 360.0)
			var title_box := StyleBoxFlat.new()
			title_box.bg_color = Color(0.22, 0.13, 0.08, 0.94)
			title_box.border_color = Color("e2b56a")
			title_box.set_border_width_all(3)
			title_box.set_corner_radius_all(18)
			canvas.draw_style_box(title_box, card)
			canvas.draw_string(HUD_FONT, Vector2(card.position.x + 36.0, card.position.y + 64.0), "ASHLANTERN", HORIZONTAL_ALIGNMENT_LEFT, 400.0, 40, Color("f4e2c4"))
			canvas.draw_string(DIALOGUE_FONT, Vector2(card.position.x + 36.0, card.position.y + 104.0), "Pell and Wren", HORIZONTAL_ALIGNMENT_LEFT, 400.0, 20, Color("f4f0ee"))
	if canvas == dialogue_root:
		if not dialogue_open: return
		var outer = StyleBoxFlat.new()
		outer.bg_color = Color("d8d1b1")
		outer.set_corner_radius_all(10)
		canvas.draw_style_box(outer, Rect2(112, 515, 1056, 190))
		var inner = StyleBoxFlat.new()
		inner.bg_color = Color(0.055, 0.045, 0.39, 0.94)
		inner.border_color = Color("a0a5dc")
		inner.set_border_width_all(2)
		inner.set_corner_radius_all(7)
		canvas.draw_style_box(inner, Rect2(117, 520, 1046, 180))
		canvas.draw_colored_polygon(PackedVector2Array([Vector2(628, 684), Vector2(650, 684), Vector2(639, 695)]), Color("eee4af"))
		return
	if not map_open: return
	var map_y: float = get_viewport_rect().size.y / ui_root.scale.y - 250.0
	canvas.draw_rect(Rect2(1025, map_y, 210, 195), Color(0, 0, 0, 0.7))
	for y in range(sim.SIZE.y):
		for x in range(sim.SIZE.x):
			var cell = Vector2i(x, y)
			var color = Color("554637") if sim.is_wall(cell) else Color("a29a7f")
			if sim.room_tags.get(cell, "") == "secret" and sim.secrets_known.has(cell):
				color = Color("7a5cff")
			if cell == sim.stove: color = Color("c47a3a")
			if cell == sim.nut: color = Color("6dba5c")
			if sim.known_traps.has(cell): color = Color("e07a32")
			if cell == sim.item: color = Color("8ff0ba")
			if cell == sim.player: color = Color("f7d93c")
			if cell == sim.follower: color = Color.WHITE
			if cell == sim.stairs: color = Color("b5c8f5")
			for e in sim.enemies:
				if int(e.hp) > 0 and e.pos == cell:
					color = Color("d66c58")
			canvas.draw_rect(Rect2(1041 + x * 13, map_y + 12 + y * 15, 11, 13), color)
