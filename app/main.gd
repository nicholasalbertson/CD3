extends Node2D
## Presentation shell: title, HUD, menus, input (keyboard / touch / gamepad),
## audio and capture flags. All rules live in simulation.gd; this file only
## calls sim.act() and draws what the simulation reports.
const Simulation = preload("res://simulation.gd")
const Tests = preload("res://tests.gd")
const WorldView = preload("res://world_view.gd")
const HybridViewport = preload("res://hybrid_viewport.gd")
const TouchControls = preload("res://touch_controls.gd")
const GameAudio = preload("res://audio.gd")
const HUD_FONT = preload("res://assets/fonts/DejaVuSerif-Bold.ttf")
const UI_FONT = preload("res://assets/fonts/DejaVuSansMono.ttf")
const VERSION := "0.3.0-depth"
const MOVE_REPEAT := 0.11

const PORTRAIT_UI_WIDTH := 560.0
var sim = Simulation.new()
var art
var render_surface
var audio
var ui_layer: CanvasLayer
var ui: Control ## scaled logical UI root
var hud_canvas: Control
var hud: Label
var log_label: Label
var fps_label: Label
var banner: Label
var touch_controls: Control
var menu_panel: PanelContainer
var menu_title: Label
var menu_list: VBoxContainer
var menu_desc: Label
var menu_scroll: ScrollContainer
var menu_open: bool = false
var menu_back: Callable = Callable()
var screen: String = "title" ## title | game
var map_big: bool = false
var ui_size: Vector2 = Vector2(1280, 720)
var ui_zoom: float = 1.0
var insets: Vector4 = Vector4.ZERO
var move_cooldown: float = 0.0
var render_height: int = 240 ## ESTIMATE low-res world target height
var psx_jitter: float = 0.35
var psx_affine: float = 0.65
var force_touch: bool = false
var force_hide_touch: bool = false
var screenshot_path: String = ""
var test_path: String = ""
var shot_state: String = ""
var capture_frames: int = 14
var render_frames: int = 0
var capture_start_ms: int = 0
var benchmark_left: float = -1.0
var benchmark_secs: float = 0.0
var benchmark_count: int = 0
var benchmark_warmup: float = 0.0
var benchmark_path: String = "user://fps_benchmark.json"
var shutting_down := false
var fps_accum: float = 0.0
var fps_frames: int = 0
var show_fps: bool = false

class Canvas:
	extends Control
	var presenter: Node
	func _draw() -> void:
		presenter.draw_hud(self)

# ---------------------------------------------------------------- startup
func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	var seed_value: int = int(Time.get_unix_time_from_system()) % 100000
	var dungeon_arg := 0
	var floor_arg := 1
	var direct := false
	for i in range(args.size()):
		var nxt: String = args[i + 1] if i + 1 < args.size() else ""
		match args[i]:
			"--seed": seed_value = int(nxt); direct = true
			"--screenshot": screenshot_path = nxt; direct = true
			"--self-test": test_path = nxt; direct = true
			"--shot-state": shot_state = nxt; direct = true
			"--dungeon": dungeon_arg = clampi(int(nxt), 1, 3); direct = true
			"--visual-floor": floor_arg = maxi(1, int(nxt)); direct = true
			"--render-height": render_height = clampi(int(nxt), 120, 480)
			"--psx-jitter": psx_jitter = clampf(float(nxt), 0, 1)
			"--psx-affine": psx_affine = clampf(float(nxt), 0, 1)
			"--benchmark-frames": capture_frames = maxi(12, int(nxt))
			"--benchmark":
				benchmark_left = float(nxt) if nxt.is_valid_float() else 3.0
				if i + 2 < args.size() and not args[i + 2].begins_with("--"):
					benchmark_path = args[i + 2]
				direct = true
			"--touch": force_touch = true
			"--fps": show_fps = true
			"--town": direct = true
	Engine.max_fps = 0 if benchmark_left > 0.0 else 60
	if not test_path.is_empty() or not screenshot_path.is_empty():
		seed_value = seed_value if "--seed" in args else 42
	sim.start(seed_value)
	render_surface = HybridViewport.new()
	render_surface.target_height = render_height
	render_surface.z_index = -100
	add_child(render_surface)
	render_surface.configure(get_viewport_rect().size)
	art = WorldView.new()
	render_surface.world_viewport.add_child(art)
	art.setup(sim)
	art.preview_mode = not screenshot_path.is_empty()
	audio = GameAudio.new()
	add_child(audio)
	ui_layer = CanvasLayer.new()
	ui_layer.name = "HighResolutionUI"
	ui_layer.layer = 2
	add_child(ui_layer)
	_build_ui()
	get_viewport().size_changed.connect(layout)
	render_surface.world_viewport.size_changed.connect(sync_render_resolution)
	get_tree().set_auto_accept_quit(false)
	if direct:
		screen = "game"
		sim.autosave = false
		sim.save_path = "user://cd3_capture_save.json"
		if dungeon_arg > 0 or shot_state in ["dungeon", "combat", "boss", "bag"]:
			_debug_enter(maxi(1, dungeon_arg), floor_arg)
		_apply_shot_state()
	else:
		sim.autosave = true
		open_title()
	layout()
	refresh(true)
	capture_start_ms = Time.get_ticks_msec()
	if not test_path.is_empty():
		var ok: bool = Tests.new().run(test_path, self)
		await finish_application(0 if ok else 1)

## Capture/test helper only (never bound to player input).
func _debug_enter(dungeon: int, floor_value: int) -> void:
	for i in range(1, dungeon):
		sim.boss_cleared[i] = true
	sim.go_town()
	sim.enter_dungeon(dungeon)
	if floor_value > 1:
		sim.floor_number = mini(floor_value, sim.max_floors)
		sim.generate_floor()

func _apply_shot_state() -> void:
	match shot_state:
		"combat":
			if not sim.enemies.is_empty():
				var e: Dictionary = sim.enemies[0]
				for d in sim.STEP_DIRS:
					if sim.can_step(sim.player, d) and sim.enemy_at(sim.player + d) < 0:
						e.pos = sim.player + d
						e.state = "chase"
						sim.facing = d
						break
				sim.hp = sim.max_hp - 9
		"boss":
			sim.floor_number = sim.max_floors
			sim.generate_floor()
			sim.max_hp = 400
			sim.hp = 400
			for i in range(5):
				sim.act("move", Vector2i.UP)
			sim.act("move", Vector2i.LEFT)
			sim.act("wait")
			sim.max_hp = 60
			sim.hp = 41
		"bag":
			open_bag()
		"shop":
			sim.player = Vector2i(16, 6)
			sim.follower = Vector2i(15, 7)
			open_shop()
		"title":
			screen = "title"
			open_title()

func _notification(what: int) -> void:
	# Interrupted sessions: persist whenever the app is closed or backgrounded.
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		_save_on_interrupt()
		finish_application()
	elif what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_save_on_interrupt()

func _save_on_interrupt() -> void:
	if screen == "game" and sim.autosave and sim.status in ["town", "playing"]:
		sim.save_game()

# ---------------------------------------------------------------- UI construction
func _label(parent: Node, font_size: int, typeface: Font = UI_FONT) -> Label:
	var label := Label.new()
	label.add_theme_font_override("font", typeface)
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color("f4f0ee"))
	label.add_theme_color_override("font_outline_color", Color("17100e"))
	label.add_theme_constant_override("outline_size", 6)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(label)
	return label

func _build_ui() -> void:
	ui = Control.new()
	ui.name = "UI"
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_layer.add_child(ui)
	var canvas := Canvas.new()
	canvas.presenter = self
	canvas.name = "ClassicHUD"
	canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(canvas)
	hud_canvas = canvas
	hud = _label(ui, 26, HUD_FONT)
	log_label = _label(ui, 20)
	log_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	log_label.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	fps_label = _label(ui, 16)
	fps_label.visible = show_fps
	banner = _label(ui, 54, HUD_FONT)
	banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	touch_controls = TouchControls.new()
	touch_controls.action_requested.connect(_on_touch_action)
	ui.add_child(touch_controls)
	# Menu: cream-bordered blue panel in the style of the reference dialogue box.
	menu_panel = PanelContainer.new()
	menu_panel.name = "Menu"
	var box := StyleBoxFlat.new()
	box.bg_color = Color(0.055, 0.05, 0.36, 0.95)
	box.border_color = Color("d8d1b1")
	box.set_border_width_all(5)
	box.set_corner_radius_all(10)
	box.set_content_margin_all(18)
	menu_panel.add_theme_stylebox_override("panel", box)
	ui.add_child(menu_panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 10)
	menu_panel.add_child(column)
	menu_title = _label(column, 28, HUD_FONT)
	menu_scroll = ScrollContainer.new()
	menu_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	menu_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	column.add_child(menu_scroll)
	menu_list = VBoxContainer.new()
	menu_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	menu_list.add_theme_constant_override("separation", 6)
	menu_scroll.add_child(menu_list)
	menu_desc = _label(column, 18)
	menu_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	menu_desc.custom_minimum_size = Vector2(0, 48)
	menu_panel.visible = false

func touch_ui_wanted() -> bool:
	if not test_path.is_empty() or force_hide_touch:
		return false
	if force_touch:
		return true
	if not screenshot_path.is_empty():
		return false
	if DisplayServer.is_touchscreen_available():
		return true
	var win: Vector2 = get_window().size
	return win.y > win.x * 1.05

func layout() -> void:
	var view: Vector2 = get_viewport_rect().size
	render_surface.resize_surface(view)
	var portrait: bool = view.y > view.x * 1.05
	# Portrait uses a 560-unit-wide layout: the touch pad and action cluster just
	# fit, and text is ~30% larger on a phone than the old 720-unit layout.
	if portrait:
		ui_zoom = view.x / PORTRAIT_UI_WIDTH
	elif touch_ui_wanted():
		ui_zoom = view.y / PORTRAIT_UI_WIDTH ## phone landscape: same text size as portrait
	else:
		ui_zoom = maxf(1.0, view.y / 720.0)
	ui_size = view / ui_zoom
	ui.scale = Vector2.ONE * ui_zoom
	ui.size = ui_size
	# Safe area arrives in window pixels; convert to logical UI units.
	var win: Vector2 = get_window().size
	var px: float = maxf(0.001, win.x / view.x) * ui_zoom
	var safe := DisplayServer.get_display_safe_area()
	insets = Vector4.ZERO
	if safe.size.x > 0 and safe.size.y > 0 and DisplayServer.get_name() != "headless":
		var screen_size: Vector2 = DisplayServer.screen_get_size()
		insets = Vector4(maxf(0.0, safe.position.x), maxf(0.0, safe.position.y),
			maxf(0.0, screen_size.x - safe.end.x), maxf(0.0, screen_size.y - safe.end.y)) / px
		if insets.x > ui_size.x * 0.2 or insets.y > ui_size.y * 0.2:
			insets = Vector4.ZERO ## desktop window managers report screen-space areas
	hud_canvas.size = ui_size
	hud.position = Vector2(insets.x + 20, insets.y + 10)
	hud.add_theme_font_size_override("font_size", 22 if ui_size.x < 640.0 else 26) ## clear of MAP/MENU
	fps_label.position = Vector2(insets.x + 20, insets.y + 132)
	banner.position = Vector2(0, ui_size.y * 0.24)
	banner.size = Vector2(ui_size.x, 80)
	var touch: bool = touch_ui_wanted()
	touch_controls.set_gameplay_enabled(touch and screen == "game" and not menu_open)
	touch_controls.layout(ui_size, insets)
	var log_bottom: float = ui_size.y - insets.w - 16 - (touch_controls.bottom_reserved() if touch else 0.0)
	log_label.size = Vector2(minf(ui_size.x - 40 - insets.x - insets.z, 760), 96)
	log_label.position = Vector2(insets.x + 20, log_bottom - 96)
	if touch and not portrait:
		# Landscape phone: the log sits along the bottom edge between pad and buttons.
		var left: float = touch_controls.pad_rect().end.x + 16
		var right: float = touch_controls.cluster_rect().position.x - 16
		log_label.size = Vector2(maxf(120.0, right - left), 96)
		log_label.position = Vector2(left, ui_size.y - insets.w - 12 - 96)
	var menu_w: float = minf(ui_size.x - 40, 640)
	var menu_h: float = minf(ui_size.y - insets.y - insets.w - 60, 620)
	# A wrapping label with no minimum width reports a huge minimum height and
	# stretches the panel off-screen; pin its width to the panel's inner width.
	menu_desc.custom_minimum_size = Vector2(menu_w - 46, 48)
	menu_panel.reset_size()
	menu_panel.size = Vector2(menu_w, menu_h)
	menu_panel.position = Vector2((ui_size.x - menu_w) * 0.5, insets.y + (ui_size.y - insets.y - insets.w - menu_h) * 0.5)
	if is_instance_valid(art):
		art.set_retro_options(Vector2(render_surface.internal_resolution), psx_jitter, psx_affine)
	hud_canvas.queue_redraw()

func sync_render_resolution() -> void:
	if not is_instance_valid(art):
		return
	var resolution := Vector2(render_surface.world_viewport.size)
	art.set_retro_options(resolution, psx_jitter, psx_affine)
	render_surface.post_process.size = resolution
	render_surface.post_process.material.set_shader_parameter("render_resolution", resolution)

# ---------------------------------------------------------------- menus
func open_menu(title: String, entries: Array, back: Callable = Callable(), desc: String = "") -> void:
	menu_open = true
	touch_controls.set_gameplay_enabled(false)
	move_cooldown = 0.0
	menu_back = back
	menu_title.text = title
	menu_desc.text = desc
	for child in menu_list.get_children():
		menu_list.remove_child(child)
		child.queue_free()
	var first: Button = null
	for entry in entries:
		var b := Button.new()
		b.text = str(entry.text)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(0, 56)
		b.add_theme_font_override("font", UI_FONT)
		b.add_theme_font_size_override("font_size", 22)
		b.disabled = bool(entry.get("disabled", false))
		b.clip_text = true
		var cb: Callable = entry.cb
		b.pressed.connect(func():
			audio.play("menu")
			cb.call())
		var d: String = str(entry.get("desc", ""))
		b.focus_entered.connect(func(): menu_desc.text = d if d != "" else desc)
		b.mouse_entered.connect(func(): menu_desc.text = d if d != "" else desc)
		menu_list.add_child(b)
		if first == null and not b.disabled:
			first = b
	menu_panel.visible = true
	if first != null and not DisplayServer.is_touchscreen_available():
		first.grab_focus.call_deferred()
	layout()
	_settle_menu()

## Container minimum sizes settle a frame after the entries are swapped; lay the
## panel out again then so it can never stay stretched past the screen.
func _settle_menu() -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if menu_open and is_instance_valid(menu_panel):
		layout()

func close_menu() -> void:
	menu_open = false
	menu_back = Callable()
	menu_panel.visible = false
	refresh()

func _back() -> void:
	if screen == "title":
		return
	if menu_back.is_valid():
		var cb := menu_back
		cb.call()
	else:
		close_menu()

func _entry(text: String, cb: Callable, desc: String = "", disabled: bool = false) -> Dictionary:
	return {"text": text, "cb": cb, "desc": desc, "disabled": disabled}

func open_title() -> void:
	screen = "title"
	var entries: Array = []
	if Simulation.has_save():
		entries.append(_entry("Continue", continue_game, "Resume from your last save."))
	entries.append(_entry("New Game", new_game, "Start a fresh journey from Pip's Rest."))
	entries.append(_entry("Sound: %s" % ("on" if audio.sfx_on else "off"), func():
		audio.sfx_on = not audio.sfx_on
		audio.music_on = audio.sfx_on
		audio.apply_volume()
		audio.save_settings()
		open_title()))
	open_menu("CD3  —  v%s" % VERSION, entries, Callable(), "Private development build. Not for distribution.")

func new_game() -> void:
	sim.autosave = false
	sim.save_path = Simulation.SAVE_PATH
	sim.start(int(Time.get_unix_time_from_system()) % 100000)
	sim.autosave = true
	sim.save_game()
	screen = "game"
	close_menu()
	refresh(true)

func continue_game() -> void:
	sim.autosave = false
	sim.save_path = Simulation.SAVE_PATH
	if sim.load_game():
		sim.autosave = true
		screen = "game"
		close_menu()
		refresh(true)
	else:
		open_menu("Save problem", [
			_entry("Start a new game", new_game),
			_entry("Back", open_title),
		], open_title, "The save could not be read (%s). Your old file was left untouched." % sim.last_save_error)

func open_pause() -> void:
	var entries: Array = [
		_entry("Resume", close_menu),
		_entry("Bag", open_bag),
		_entry("Mog orders: " + sim.partner_command, open_partner_orders),
		_entry("Guided first floor: %s" % ("off" if sim.tutorial.get("dismissed", false) else "on"), func():
			sim.tutorial.dismissed = not sim.tutorial.get("dismissed", false)
			open_pause()),
		_entry("Save now", func():
			var ok: bool = sim.save_game()
			sim.note("Game saved." if ok else "Save failed: %s" % sim.last_save_error)
			close_menu(), "Progress is also saved on every floor and when the app closes."),
		_entry("Sound effects: %s" % ("on" if audio.sfx_on else "off"), func():
			audio.sfx_on = not audio.sfx_on
			audio.save_settings()
			open_pause()),
		_entry("Music: %s" % ("on" if audio.music_on else "off"), func():
			audio.music_on = not audio.music_on
			audio.apply_volume()
			audio.save_settings()
			open_pause()),
		_entry("Volume: %d%%" % int(round(audio.volume * 100)), func():
			audio.volume = 0.2 if audio.volume > 0.95 else audio.volume + 0.2
			audio.apply_volume()
			audio.save_settings()
			open_pause()),
		_entry("Detail: %s" % ("high" if render_height > 240 else "classic"), func():
			render_height = 240 if render_height > 240 else 360
			render_surface.target_height = render_height
			layout()
			open_pause(), "Classic renders the world at a low PS1-like resolution; high is sharper and slower."),
		_entry("Touch controls: %s" % ("on" if touch_ui_wanted() else "off"), func():
			var on: bool = touch_ui_wanted()
			force_touch = not on
			force_hide_touch = on
			open_pause()),
		_entry("How to play", open_help),
		_entry("Quit to title", func():
			_save_on_interrupt()
			open_title()),
	]
	open_menu("Paused", entries, close_menu)

func open_help() -> void:
	var text := "Move in 8 directions; walking into a foe attacks it. Foes only act when you do.\n" \
		+ "Red tiles are attacks about to land — step off them.\n" \
		+ "Waiting searches for hidden traps. Eat nuts before energy runs out.\n" \
		+ "Keys: arrows/WASD + QEZC move · Space attack · . wait · Enter use/stairs · I bag · M map · Esc menu"
	open_menu("How to play", [_entry("Back", open_pause)], open_pause, text)

func _item_line(it: Dictionary) -> String:
	return sim.item_name(it)

func open_bag() -> void:
	var entries: Array = []
	entries.append(_entry("Claw:   %s" % sim.item_name(sim.claw), func(): pass, "Attack power %d." % sim.attack_power(), true))
	entries.append(_entry("Saddle: %s" % sim.item_name(sim.saddle), func(): pass, "Defense %d." % sim.defense_power(), true))
	for i in range(sim.inventory.size()):
		var idx := i
		var it: Dictionary = sim.inventory[i]
		entries.append(_entry(_item_line(it), func(): open_item(idx), sim.item_desc(it)))
	entries.append(_entry("Close", close_menu))
	open_menu("Bag  %d/%d   %d gil" % [sim.inventory.size(), sim.INV_CAP, sim.money], entries, close_menu,
		"Choose an item." if not sim.inventory.is_empty() else "Your bag is empty.")

func open_item(i: int) -> void:
	if i < 0 or i >= sim.inventory.size():
		open_bag()
		return
	var it: Dictionary = sim.inventory[i]
	var cat: String = sim.item_cat(it)
	var entries: Array = []
	if cat == "claw" or cat == "saddle":
		entries.append(_entry("Equip", func(): _menu_act("equip", i)))
	else:
		entries.append(_entry("Use", func(): _menu_act("use", i)))
	if sim.status == "playing":
		entries.append(_entry("Drop", func(): _menu_act("drop", i)))
	entries.append(_entry("Back", open_bag))
	open_menu(sim.item_name(it), entries, open_bag, sim.item_desc(it))

func _menu_act(action: String, arg: Variant) -> void:
	close_menu()
	do_action(action, arg)

func open_shop() -> void:
	var entries: Array = []
	for id in sim.shop_stock():
		var item_id: String = id
		var def: Dictionary = sim.ITEM_DEFS[item_id]
		entries.append(_entry("Buy %-16s %4d gil" % [def.name, int(def.price)], func():
			_town_act("buy", item_id)
			open_shop(), str(def.desc), sim.money < int(def.price)))
	for slot in ["claw", "saddle"]:
		var s: String = slot
		var cost: int = sim.repair_cost(s)
		if cost > 0:
			entries.append(_entry("Repair %s  %d gil" % [s, cost], func():
				_town_act("repair", s)
				open_shop(), "Restore durability to full.", sim.money < cost))
	for kind in sim.DATA.training:
		var training_kind: String = str(kind)
		var cost: int = sim.training_cost(training_kind)
		if cost > 0:
			entries.append(_entry("%s  %d gil" % [sim.DATA.training[training_kind].name, cost], func():
				_town_act("train", training_kind)
				open_shop(), "Permanent improvement, kept after a fall. Requires the first guardian seal.", sim.money < cost or sim.cleared_count() < 1))
	entries.append(_entry("Sell…", open_sell))
	entries.append(_entry("Leave", close_menu))
	open_menu("Pip's Shop   %d gil" % sim.money, entries, close_menu, sim.message)

func open_sell() -> void:
	var entries: Array = []
	for i in range(sim.inventory.size()):
		var idx := i
		entries.append(_entry("%-22s %4d gil" % [sim.item_name(sim.inventory[i]), sim.sell_price(sim.inventory[i])], func():
			_town_act("sell", idx)
			open_sell()))
	entries.append(_entry("Back", open_shop))
	open_menu("Sell   %d gil" % sim.money, entries, open_shop)

func _town_act(action: String, arg: Variant) -> void:
	var ok: bool = sim.act(action, arg)
	audio.play("pickup" if ok else "deny")
	_consume_events()

func open_chest() -> void:
	var entries: Array = []
	for i in range(sim.inventory.size()):
		var idx := i
		entries.append(_entry("Store  " + sim.item_name(sim.inventory[i]), func():
			_town_act("store", idx)
			open_chest()))
	for i in range(sim.storage.size()):
		var idx2 := i
		entries.append(_entry("Take   " + sim.item_name(sim.storage[i]), func():
			_town_act("take", idx2)
			open_chest()))
	entries.append(_entry("Close", close_menu))
	open_menu("Chest  %d/%d" % [sim.storage.size(), sim.STORAGE_CAP], entries, close_menu,
		"Stored items are safe if you fall in a dungeon.")

func open_stove() -> void:
	var entries: Array = []
	for slot in ["claw", "saddle"]:
		var target_slot: String = slot
		var cost: int = sim.temper_cost(slot)
		if cost > 0:
			entries.append(_entry("Temper %s  %d gil" % [slot, cost], func():
				_town_act("temper", target_slot)
				open_stove(), "Add +1 and restore durability. Maximum +9.", sim.money < cost))
	for i in range(sim.inventory.size()):
		var idx := i
		var it: Dictionary = sim.inventory[i]
		var cat: String = sim.item_cat(it)
		if cat == "claw" or cat == "saddle":
			entries.append(_entry("Fuse %s into equipped %s" % [sim.item_name(it), cat], func():
				close_menu()
				do_action("forge", [cat, idx]), "Keeps the stronger base, adds the plus values +1, and restores durability."))
		var unknown: bool = (cat == "book" and not sim.identified.has(it.id)) or not it.get("known", true)
		if unknown:
			entries.append(_entry("Identify %s" % sim.item_name(it), func():
				_town_act("identify", idx)
				open_stove()))
	entries.append(_entry("Leave", close_menu))
	open_menu("Stove", entries, close_menu, "Bring a spare claw or saddle to forge." if entries.size() == 1 else "")

func open_bed() -> void:
	open_menu("Nest", [
		_entry("Rest and save", func():
			_town_act("rest", null)
			close_menu(), "Restores HP, energy and Mog, then saves."),
		_entry("Not now", close_menu),
	], close_menu)

func open_gate(id: int) -> void:
	var meta: Dictionary = sim.dungeon_meta(id)
	if not sim.gate_unlocked(id):
		open_menu(str(meta.name), [_entry("Back", close_menu)], close_menu, sim.message)
		return
	open_menu(str(meta.name), [
		_entry("Enter", func(): _menu_act("enter", id), "%d floors. The guardian waits on the last." % int(meta.floors)),
		_entry("Not yet", close_menu),
	], close_menu, "Hunger only ticks inside. Stock up first.")

func open_result() -> void:
	if sim.status == "defeated":
		open_menu("You fell…", [_entry("Wake up in Pip's Rest", func(): _menu_act("continue", null))], Callable(),
			"The bag and half your gil are gone. Gear, level and cleared dungeons remain.")
	elif sim.status == "won":
		open_menu("Pip's Rest is safe!", [_entry("Continue", func(): _menu_act("continue", null))], Callable(),
			"All three guardians defeated in %d actions with %d falls. The dungeons stay open." % [sim.total_turns, sim.deaths])

func _open_interaction(kind: String) -> void:
	if kind.begins_with("npc_"):
		open_dialogue(kind.trim_prefix("npc_"))
		return
	match kind:
		"shop": open_shop()
		"chest": open_chest()
		"stove": open_stove()
		"bed": open_bed()
		"gate_1", "gate_2", "gate_3": open_gate(int(kind.substr(5)))

func interact() -> void:
	if sim.status == "playing" and sim.player == sim.stairs:
		do_action("stairs")
		return
	var front: String = str(sim.objects.get(sim.player + sim.facing, ""))
	if front == "":
		for d in sim.STEP_DIRS:
			if sim.objects.has(sim.player + d) and str(sim.objects[sim.player + d]) != "fountain":
				front = str(sim.objects[sim.player + d])
				break
	if front != "":
		_open_interaction(front)
	else:
		do_action("stairs")

# ---------------------------------------------------------------- input
func _on_touch_action(action: String, direction: Vector2i) -> void:
	if menu_open or screen != "game":
		return
	match action:
		"map": toggle_map()
		"pause": open_pause()
		"bag": open_bag()
		"interact": interact()
		_: do_action(action, direction)

func toggle_map() -> void:
	map_big = not map_big
	hud_canvas.queue_redraw()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventJoypadButton and event.pressed:
		if menu_open:
			if event.button_index == JOY_BUTTON_B:
				_back()
			return
		match event.button_index:
			JOY_BUTTON_A: do_action("attack")
			JOY_BUTTON_B: do_action("wait")
			JOY_BUTTON_X: open_bag()
			JOY_BUTTON_Y: interact()
			JOY_BUTTON_START: open_pause()
			JOY_BUTTON_BACK: toggle_map()
			JOY_BUTTON_DPAD_UP: do_action("move", Vector2i.UP)
			JOY_BUTTON_DPAD_DOWN: do_action("move", Vector2i.DOWN)
			JOY_BUTTON_DPAD_LEFT: do_action("move", Vector2i.LEFT)
			JOY_BUTTON_DPAD_RIGHT: do_action("move", Vector2i.RIGHT)

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed:
		return
	if menu_open:
		if event.keycode == KEY_ESCAPE and not event.echo:
			_back()
			get_viewport().set_input_as_handled()
		return
	if screen != "game":
		return
	var direction := Vector2i.ZERO
	match event.keycode:
		KEY_W, KEY_UP, KEY_KP_8: direction = Vector2i.UP
		KEY_S, KEY_DOWN, KEY_KP_2: direction = Vector2i.DOWN
		KEY_A, KEY_LEFT, KEY_KP_4: direction = Vector2i.LEFT
		KEY_D, KEY_RIGHT, KEY_KP_6: direction = Vector2i.RIGHT
		KEY_Q, KEY_KP_7: direction = Vector2i(-1, -1)
		KEY_E, KEY_KP_9: direction = Vector2i(1, -1)
		KEY_Z, KEY_KP_1: direction = Vector2i(-1, 1)
		KEY_C, KEY_KP_3: direction = Vector2i(1, 1)
	if direction != Vector2i.ZERO:
		if event.echo and move_cooldown > 0.0:
			return
		move_cooldown = MOVE_REPEAT
		do_action("face" if event.shift_pressed else "move", direction)
		get_viewport().set_input_as_handled()
		return
	if event.echo:
		return
	match event.keycode:
		KEY_SPACE: do_action("attack")
		KEY_PERIOD, KEY_KP_5: do_action("wait")
		KEY_ENTER, KEY_G, KEY_KP_ENTER: interact()
		KEY_I, KEY_B: open_bag()
		KEY_M: toggle_map()
		KEY_ESCAPE, KEY_TAB: open_pause()
		KEY_F1:
			render_height = 240 if render_height > 240 else 360
			render_surface.target_height = render_height
			layout()
		KEY_F3:
			show_fps = not show_fps
			fps_label.visible = show_fps
	get_viewport().set_input_as_handled()

func do_action(action: String, arg: Variant = null) -> void:
	if screen != "game" or menu_open:
		return
	var changed: bool = sim.act(action, arg)
	if not changed and action in ["use", "equip", "drop", "forge", "enter", "stairs"]:
		audio.play("deny")
	var pending: String = sim.interaction
	refresh()
	if pending != "" and pending != "fountain" and not menu_open:
		_open_interaction(pending)
	if sim.status in ["defeated", "won"] and not menu_open:
		open_result()

func _consume_events() -> void:
	audio.handle_events(sim.events)
	art.sync(sim)
	sim.events.clear()
	hud_canvas.queue_redraw()
	hud.text = presentation_hud_text()

func presentation_hud_text() -> String:
	if sim.status == "playing":
		return "%s  %dF/%d" % [sim.dungeon_meta().name, sim.floor_number, sim.max_floors]
	return "Pip's Rest   cleared %d/3" % sim.cleared_count()

func refresh(instant: bool = false) -> void:
	hud.text = presentation_hud_text()
	audio.handle_events(sim.events)
	art.sync(sim, instant)
	sim.events.clear()
	audio.set_theme(("boss" if sim.boss_alive() else sim.theme_id()) if screen == "game" else "town")
	var lines: Array = []
	for i in range(mini(3, sim.history.size()) - 1, -1, -1):
		lines.append(sim.history[i])
	var guide: String = sim.tutorial_hint()
	if guide != "": lines.push_front(guide)
	log_label.text = "\n".join(lines)
	log_label.visible = screen == "game" and not menu_open
	hud.visible = screen == "game"
	banner.text = "C D 3" if screen == "title" else ""
	touch_controls.set_gameplay_enabled(touch_ui_wanted() and screen == "game" and not menu_open)
	if touch_controls.visible:
		touch_controls.set_label("interact", "STAIRS" if sim.status == "playing" and sim.player == sim.stairs else "USE")
	hud_canvas.queue_redraw()

# ---------------------------------------------------------------- drawing
func _bar(canvas: Control, rect: Rect2, ratio: float, fill: Color, text: String) -> void:
	canvas.draw_rect(rect.grow(3), Color(0.05, 0.04, 0.04, 0.85))
	canvas.draw_rect(Rect2(rect.position, Vector2(rect.size.x * clampf(ratio, 0.0, 1.0), rect.size.y)), fill)
	canvas.draw_rect(rect.grow(3), Color("d8d1b1"), false, 2.0)
	canvas.draw_string_outline(UI_FONT, rect.position + Vector2(8, rect.size.y - 5), text, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, 5, Color("17100e"))
	canvas.draw_string(UI_FONT, rect.position + Vector2(8, rect.size.y - 5), text, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color("f4f0ee"))

func draw_hud(canvas: Control) -> void:
	if screen != "game":
		canvas.draw_rect(Rect2(Vector2.ZERO, ui_size), Color(0.02, 0.02, 0.08, 0.55))
		return
	var x: float = insets.x + 20
	var narrow: bool = ui_size.x < 640.0
	# Narrow (portrait phone): everything stacks in the left column, clear of the
	# MAP/MENU buttons and minimap on the right.
	var y: float = insets.y + (84 if narrow and touch_controls.visible else 48)
	var hp_ratio: float = float(sim.hp) / maxf(1.0, sim.max_hp)
	_bar(canvas, Rect2(x, y, 250, 24), hp_ratio, Color("d94a3a") if hp_ratio < 0.3 else Color("3fae5a"), "HP %d/%d" % [sim.hp, sim.max_hp])
	_bar(canvas, Rect2(x, y + 34, 250, 24), sim.energy / 100.0, Color("c9952a") if sim.energy > 20 else Color("d94a3a"), "Energy %d" % sim.energy)
	var info := "Lv%d  %d gil" % [sim.level, sim.money]
	var info_at := Vector2(x, y + 84) if narrow else Vector2(x + 266, y + 19)
	var gear_at := Vector2(x, y + 110) if narrow else Vector2(x + 266, y + 53)
	canvas.draw_string_outline(UI_FONT, info_at, info, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, 6, Color("17100e"))
	canvas.draw_string(UI_FONT, info_at, info, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color("f4f0ee"))
	var gear := "Mog %d/%d" % [sim.mog_hp, sim.mog_max_hp] if sim.mog_active() else "Mog resting"
	canvas.draw_string_outline(UI_FONT, gear_at, gear, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, 6, Color("17100e"))
	canvas.draw_string(UI_FONT, gear_at, gear, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color("cfe8ff"))
	var condition_line: String = status_summary()
	if not condition_line.is_empty():
		var condition_at: Vector2 = Vector2(x, y + 138) if narrow else Vector2(x + 266, y + 82)
		canvas.draw_string_outline(UI_FONT, condition_at, condition_line, HORIZONTAL_ALIGNMENT_LEFT, -1, 13 if narrow else 16, 5, Color("17100e"))
		canvas.draw_string(UI_FONT, condition_at, condition_line, HORIZONTAL_ALIGNMENT_LEFT, -1, 13 if narrow else 16, Color("ffe3aa"))
	# Boss bar, or the foe you are facing.
	var focus_enemy: Dictionary = {}
	for e in sim.enemies:
		if int(e.hp) > 0 and e.boss:
			focus_enemy = e
	if focus_enemy.is_empty():
		var fi: int = sim.enemy_at(sim.player + sim.facing)
		if fi >= 0:
			focus_enemy = sim.enemies[fi]
	if not focus_enemy.is_empty():
		var w: float = 310.0 if narrow else minf(520.0, ui_size.x - 60.0)
		var by: float = y + 160 if narrow else (insets.y + 132 if ui_size.x < 1000 else insets.y + 14)
		var rect := Rect2(x if narrow else maxf((ui_size.x - w) * 0.5, x + 380.0), by, w, 24)
		var tag: String = str(focus_enemy.name)
		if int(focus_enemy.slow) > 0:
			tag += "  (slowed)"
		_bar(canvas, rect, float(focus_enemy.hp) / maxf(1.0, float(focus_enemy.max_hp)), Color("a83a6a"), "%s  %d/%d" % [tag, int(focus_enemy.hp), int(focus_enemy.max_hp)])
	_draw_map(canvas)

func _draw_map(canvas: Control) -> void:
	var cell: float = 9.0 if map_big else 5.0
	if map_big and cell * sim.size.x > ui_size.x - 40:
		cell = floorf((ui_size.x - 40) / sim.size.x)
	var map_px := Vector2(sim.size) * cell
	var origin := Vector2(ui_size.x - insets.z - 20 - map_px.x, insets.y + 20 + (64.0 if touch_controls.visible else 0.0))
	if map_big:
		origin = (ui_size - map_px) * 0.5
	canvas.draw_rect(Rect2(origin - Vector2(6, 6), map_px + Vector2(12, 12)), Color(0, 0, 0, 0.72 if map_big else 0.45))
	for c in sim.seen:
		if sim.is_wall(c):
			continue
		var color := Color(0.62, 0.6, 0.52, 0.9)
		if sim.objects.has(c):
			color = Color("c47a3a")
		elif sim.traps.has(c) and sim.traps[c].seen:
			color = Color("b03030")
		elif sim.ground.has(c):
			color = Color("8ff0ba")
		canvas.draw_rect(Rect2(origin + Vector2(c) * cell, Vector2.ONE * cell), color)
	if sim.stairs != sim.NO_CELL and sim.seen.has(sim.stairs):
		canvas.draw_rect(Rect2(origin + Vector2(sim.stairs) * cell, Vector2.ONE * cell), Color("6aa8ff"))
	for e in sim.enemies:
		if int(e.hp) > 0 and sim.is_visible(e.pos):
			canvas.draw_rect(Rect2(origin + Vector2(e.pos) * cell, Vector2.ONE * cell), Color("ff5a48"))
	if sim.mog_active():
		canvas.draw_rect(Rect2(origin + Vector2(sim.follower) * cell, Vector2.ONE * cell), Color.WHITE)
	canvas.draw_rect(Rect2(origin + Vector2(sim.player) * cell, Vector2.ONE * cell), Color("ffe03c"))

# ---------------------------------------------------------------- frame loop / capture
func _process(delta: float) -> void:
	move_cooldown = maxf(0.0, move_cooldown - delta)
	fps_accum += delta
	fps_frames += 1
	if fps_accum >= 0.5:
		if show_fps:
			fps_label.text = "FPS %.1f  draw %d  rh=%d" % [fps_frames / fps_accum, int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)), render_height]
		fps_accum = 0.0
		fps_frames = 0
	if benchmark_left > 0.0:
		if benchmark_warmup < 0.75:
			benchmark_warmup += delta
		else:
			benchmark_secs += delta
			benchmark_count += 1
			benchmark_left -= delta
			if benchmark_left <= 0.0:
				_finish_benchmark()
	if not screenshot_path.is_empty():
		render_frames += 1
		if render_frames == capture_frames:
			capture.call_deferred()

func _finish_benchmark() -> void:
	var avg: float = 0.0 if benchmark_secs <= 0.0 else float(benchmark_count) / benchmark_secs
	var payload := {
		"avg_fps": avg, "frames": benchmark_count, "seconds": benchmark_secs, "render_height": render_height,
		"draw_calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		"static_memory_mb": Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0,
		"renderer": RenderingServer.get_video_adapter_name(), "map": [sim.size.x, sim.size.y],
		"note": "Uncapped. Software rasteriser unless a GPU adapter is named; not a device measurement.",
	}
	var f := FileAccess.open(benchmark_path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(payload, "\t"))
		f.close()
	print("BENCHMARK_RESULTS: ", JSON.stringify(payload))
	await finish_application()

func capture() -> void:
	await RenderingServer.frame_post_draw
	var picture: Image = get_viewport().get_texture().get_image()
	var path: String = ProjectSettings.globalize_path(screenshot_path)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var result: int = picture.save_png(path)
	var report := {
		"engine": Engine.get_version_info().string, "image": path.get_file(), "state": shot_state,
		"internal_resolution": [render_surface.world_viewport.size.x, render_surface.world_viewport.size.y],
		"output_resolution": [picture.get_width(), picture.get_height()],
		"draw_calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		"seed": sim.run_seed, "dungeon": sim.dungeon_id, "floor": sim.floor_number, "touch": touch_controls.visible,
	}
	var file := FileAccess.open(path.get_basename() + ".json", FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(report, "  "))
		file.close()
	print("SCREENSHOT ", path, " result=", result)
	await finish_application(0 if result == OK else 1)


func open_partner_orders() -> void:
	var entries: Array = []
	for order in ["assist", "guard", "hold"]:
		var command: String = order
		var description: String = {"assist": "Follow and attack nearby foes.", "guard": "Follow without attacking; reduce enemy damage by 2 when adjacent.", "hold": "Stay here and defend the current position. Swap with Mog to get past."}[order]
		entries.append(_entry(order.capitalize() + (" · selected" if sim.partner_command == order else ""), func():
			_town_act("command", command)
			open_partner_orders(), description))
	entries.append(_entry("Back", open_pause))
	open_menu("Mog orders", entries, open_pause, "Orders do not spend a turn. Mog recovers on the next floor if knocked out.")

func open_dialogue(id: String, page: int = 0) -> void:
	var conversation: Dictionary = sim.dialogue(id)
	if conversation.is_empty(): return
	if page == 0: _town_act("talk", id)
	var lines: Array = conversation.lines
	var entries: Array = []
	if page + 1 < lines.size(): entries.append(_entry("Continue", func(): open_dialogue(id, page + 1)))
	entries.append(_entry("Goodbye", close_menu))
	open_menu(str(conversation.name), entries, close_menu, str(lines[clampi(page, 0, lines.size() - 1)]))


func status_summary() -> String:
	var names: Array[String] = []
	if sim.poison > 0: names.append("POISON %d" % sim.poison)
	for key in ["burn", "blind", "guard", "haste", "regen"]:
		if int(sim.effects_status[key]) > 0: names.append("%s %d" % [key.to_upper(), int(sim.effects_status[key])])
	return " · ".join(names)


func finish_application(code: int = 0) -> void:
	if shutting_down: return
	shutting_down = true
	set_process(false)
	audio.shutdown()
	# Flush AudioServer's queued playback references before destroying the tree.
	await get_tree().create_timer(maxf(0.3, AudioServer.get_output_latency() * 3.0)).timeout
	get_tree().quit(code)
