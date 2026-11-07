extends Node2D
const Simulation = preload("res://simulation.gd")
const Tests = preload("res://tests.gd")
const WorldArt = preload("res://visual_world.gd")
const HybridViewport = preload("res://hybrid_viewport.gd")
const GOLD = Color("e9ca86")
const INK = Color("eee8da")
const MUTED = Color("a6b6b7")
const FLOOR_NAMES = ["The Mossbound Ruins", "The Crystal Depths", "The Ember Sanctuary"]
var sim = Simulation.new()
var art
var render_surface
var ui_layer: CanvasLayer
var ui_root: Node2D
var psx_jitter: float = 0.65
var psx_affine: float = 1.0
var capture_frames: int = 12
var capture_start_ms: int = 0
var render_height: int = 400
var font = ThemeDB.fallback_font
var hud: Label
var log_label: Label
var atb: ProgressBar
var health: ProgressBar
var energy_bar: ProgressBar
var info: Label
var floor_label: Label
var hp_label: Label
var energy_label: Label
var enemy_name: Label
var enemy_health: ProgressBar
var action_buttons: Array[Button] = []
var screenshot_path: String = ""
var test_path: String = ""
var render_frames: int = 0
var preview_floor: int = 1
var preview_combat: bool = false
var victory_label: Label

class HudSurface:
	extends Node2D
	var presenter: Node
	func _draw() -> void:
		if is_instance_valid(presenter):
			presenter.draw_hud(self)

func _ready() -> void:
	var args = OS.get_cmdline_user_args()
	var seed_value: int = 42
	for i in range(args.size()):
		if args[i] == "--seed" and i + 1 < args.size():
			seed_value = int(args[i + 1])
		if args[i] in ["--screenshot", "--screenshot-output", "--render-screenshot"] and i + 1 < args.size():
			screenshot_path = args[i + 1]
		if args[i] == "--self-test" and i + 1 < args.size():
			test_path = args[i + 1]
		if args[i] == "--visual-floor" and i + 1 < args.size():
			preview_floor = clampi(int(args[i + 1]), 1, 3)
		if args[i] == "--visual-combat":
			preview_combat = true
		if args[i] == "--psx-jitter" and i + 1 < args.size():
			psx_jitter = clampf(float(args[i + 1]), 0.0, 1.0)
		if args[i] == "--psx-affine" and i + 1 < args.size():
			psx_affine = clampf(float(args[i + 1]), 0.0, 1.0)
		if args[i] == "--benchmark-frames" and i + 1 < args.size():
			capture_frames = maxi(12, int(args[i + 1]))
		if args[i] == "--render-height" and i + 1 < args.size():
			render_height = clampi(int(args[i + 1]), 120, 480)
	sim.start(seed_value)
	if preview_floor > 1:
		sim.floor_number = preview_floor
		sim.generate_floor()
	if preview_combat:
		sim.player = Vector2i(5, 3)
		sim.follower = Vector2i(4, 3)
		sim.enemy = Vector2i(6, 3)
		sim.hp = 14
		sim.enemy_hp = 6
		sim.enemy_atb = 65
	render_surface = HybridViewport.new()
	render_surface.target_height = render_height
	render_surface.z_index = -100
	add_child(render_surface)
	render_surface.configure(get_viewport_rect().size)
	art = WorldArt.new()
	render_surface.world_viewport.add_child(art)
	art.setup(sim)
	art.preview_mode = not screenshot_path.is_empty()
	art.set_retro_options(Vector2(render_surface.internal_resolution), psx_jitter, psx_affine)
	ui_layer = CanvasLayer.new()
	ui_layer.name = "HighResolutionUI"
	ui_layer.layer = 2
	add_child(ui_layer)
	ui_root = HudSurface.new()
	ui_root.name = "SharpHUD"
	ui_root.presenter = self
	ui_layer.add_child(ui_root)
	make_ui()
	get_viewport().size_changed.connect(layout_surface)
	render_surface.world_viewport.size_changed.connect(sync_render_resolution)
	layout_surface()
	refresh()
	capture_start_ms = Time.get_ticks_msec()
	if not test_path.is_empty():
		var suite = Tests.new()
		var ok: bool = suite.run(test_path, self)
		get_tree().quit(0 if ok else 1)

func label_at(text: String, pos: Vector2, size_value: int, color: Color = INK) -> Label:
	var label = Label.new()
	label.text = text
	label.position = pos
	label.add_theme_font_size_override("font_size", size_value)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.65))
	label.add_theme_constant_override("shadow_offset_y", 2)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_root.add_child(label)
	return label

func panel(color: Color = Color(0.035, 0.065, 0.09, 0.88), border: Color = Color(0.65, 0.55, 0.34, 0.55)) -> StyleBoxFlat:
	var box = StyleBoxFlat.new()
	box.bg_color = color
	box.border_color = border
	box.set_border_width_all(1)
	box.set_corner_radius_all(7)
	box.shadow_color = Color(0, 0, 0, 0.30)
	box.shadow_size = 6
	return box

func button_at(text: String, pos: Vector2, width: float, callback: Callable) -> void:
	var button = Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.position = pos
	button.custom_minimum_size = Vector2(width, 43)
	button.add_theme_font_size_override("font_size", 14)
	button.add_theme_color_override("font_color", INK)
	button.add_theme_color_override("font_hover_color", Color("ffe3a3"))
	button.add_theme_stylebox_override("normal", panel(Color(0.08, 0.12, 0.15, 0.93)))
	button.add_theme_stylebox_override("hover", panel(Color("263e46"), GOLD))
	button.add_theme_stylebox_override("pressed", panel(Color("344950"), GOLD))
	button.pressed.connect(callback)
	ui_root.add_child(button)
	action_buttons.append(button)

func bar_at(pos: Vector2, size_value: Vector2, maximum: int, tint: Color) -> ProgressBar:
	var bar = ProgressBar.new()
	bar.position = pos
	bar.size = size_value
	bar.max_value = maximum
	bar.show_percentage = false
	bar.add_theme_font_size_override("font_size", 1)
	var fill = StyleBoxFlat.new()
	fill.bg_color = tint
	fill.set_corner_radius_all(3)
	fill.content_margin_top = 0
	fill.content_margin_bottom = 0
	var background = StyleBoxFlat.new()
	background.bg_color = Color("101f2a")
	background.set_corner_radius_all(3)
	background.border_color = Color("65716b")
	background.set_border_width_all(1)
	background.content_margin_top = 0
	background.content_margin_bottom = 0
	bar.add_theme_stylebox_override("fill", fill)
	bar.add_theme_stylebox_override("background", background)
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_root.add_child(bar)
	bar.custom_minimum_size = size_value
	bar.size = size_value
	return bar

func make_ui() -> void:
	var vignette = ColorRect.new()
	vignette.size = Vector2(1280, 800)
	vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vignette.z_index = -2
	var shader = Shader.new()
	shader.code = "shader_type canvas_item; void fragment(){vec2 p=UV*2.0-1.0; float edge=smoothstep(0.35,1.35,length(p*vec2(0.8,1.0))); COLOR=vec4(0.015,0.025,0.045,edge*0.55);}"
	var shader_material = ShaderMaterial.new()
	shader_material.shader = shader
	vignette.material = shader_material
	ui_root.add_child(vignette)
	floor_label = label_at("", Vector2(39, 25), 13, GOLD)
	label_at("CHOCOBO", Vector2(90, 52), 22)
	hp_label = label_at("", Vector2(278, 60), 15)
	health = bar_at(Vector2(91, 88), Vector2(306, 10), Simulation.MAX_HP, Color("87c6a2"))
	energy_bar = bar_at(Vector2(91, 106), Vector2(230, 5), 100, Color("d9b568"))
	energy_label = label_at("", Vector2(332, 98), 12, GOLD)
	label_at("CHOCOBO’S", Vector2(1044, 29), 16, GOLD)
	label_at("DUNGEON 2", Vector2(1028, 48), 24)
	label_at("A NEW EXPEDITION", Vector2(1064, 80), 10, MUTED)
	label_at("FLOOR MAP", Vector2(1092, 137), 10, GOLD)
	info = label_at("", Vector2(1062, 282), 12, MUTED)
	enemy_name = label_at("GOBLIN", Vector2.ZERO, 11, Color("f4d5b0"))
	enemy_health = bar_at(Vector2.ZERO, Vector2(84, 4), 12, Color("d99a7b"))
	atb = bar_at(Vector2.ZERO, Vector2(84, 4), 100, Color("b5b0dc"))
	log_label = label_at("", Vector2(39, 618), 15)
	log_label.size = Vector2(670, 58)
	log_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud = label_at("", Vector2(40, 669), 10, MUTED)
	label_at("WASD / ARROWS  Move     SHIFT + DIRECTION  Face     SCROLL  Zoom     F1  Retro detail", Vector2(197, 771), 10, MUTED)
	button_at("↑", Vector2(84, 704), 40, func(): do_action("move", Vector2i.UP))
	button_at("←", Vector2(38, 727), 40, func(): do_action("move", Vector2i.LEFT))
	button_at("↓", Vector2(84, 749), 40, func(): do_action("move", Vector2i.DOWN))
	button_at("→", Vector2(130, 727), 40, func(): do_action("move", Vector2i.RIGHT))
	button_at("SPACE   Strike", Vector2(197, 716), 160, func(): do_action("attack"))
	button_at("H   Healing dew", Vector2(368, 716), 167, func(): do_action("heal"))
	button_at("·   Wait", Vector2(546, 716), 120, func(): do_action("wait"))
	button_at("E   Descend", Vector2(677, 716), 149, func(): do_action("stairs"))
	button_at("R   Retry", Vector2(837, 716), 120, func(): restart(false))
	button_at("N   New seed", Vector2(968, 716), 147, func(): restart(true))
	label_at("MOG", Vector2(1164, 714), 11, GOLD)
	label_at("Follows\nyour steps", Vector2(1164, 732), 10, MUTED)
	victory_label = label_at("", Vector2(390, 320), 30, GOLD)
	victory_label.size = Vector2(500, 120)
	victory_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

func layout_surface() -> void:
	var display_size: Vector2 = get_viewport_rect().size
	render_surface.resize_surface(display_size)
	var ui_scale: float = minf(display_size.x / 1280.0, display_size.y / 800.0)
	ui_root.scale = Vector2.ONE * ui_scale
	ui_root.position = (display_size - Vector2(1280, 800) * ui_scale) * 0.5
	art.set_retro_options(Vector2(render_surface.internal_resolution), psx_jitter, psx_affine)

func sync_render_resolution() -> void:
	if is_instance_valid(art):
		var resolution = Vector2(render_surface.world_viewport.size)
		art.set_retro_options(resolution, psx_jitter, psx_affine)
		render_surface.post_process.size = resolution
		render_surface.post_process.material.set_shader_parameter("render_resolution", resolution)

func restart(new_seed: bool) -> void:
	sim.start(sim.run_seed + (1 if new_seed else 0))
	art.sync(sim, true)
	refresh()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_F1:
		render_surface.target_height = 200 if render_surface.target_height > 200 else 400
		layout_surface()
		return
	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP:
			art.camera.fov = maxf(22.0, art.camera.fov - 2.0)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			art.camera.fov = minf(48.0, art.camera.fov + 2.0)

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	var d = Vector2i.ZERO
	match event.keycode:
		KEY_W, KEY_UP: d = Vector2i.UP
		KEY_S, KEY_DOWN: d = Vector2i.DOWN
		KEY_A, KEY_LEFT: d = Vector2i.LEFT
		KEY_D, KEY_RIGHT: d = Vector2i.RIGHT
		KEY_SPACE: do_action("attack")
		KEY_H: do_action("heal")
		KEY_PERIOD: do_action("wait")
		KEY_E, KEY_ENTER: do_action("stairs")
		KEY_R: restart(false)
		KEY_N: restart(true)
	if d != Vector2i.ZERO:
		do_action("face" if event.shift_pressed else "move", d)
	get_viewport().set_input_as_handled()

func do_action(action: String, direction: Vector2i = Vector2i.ZERO) -> void:
	sim.act(action, direction)
	refresh()

func refresh() -> void:
	hud.text = sim.hud_text()
	health.value = sim.hp
	atb.value = sim.enemy_atb
	energy_bar.value = sim.energy
	floor_label.text = "%02dF  /  %s" % [sim.floor_number, FLOOR_NAMES[clampi(sim.floor_number - 1, 0, 2)].to_upper()]
	hp_label.text = "HP   %d / %d" % [sim.hp, Simulation.MAX_HP]
	energy_label.text = "%d%%" % sim.energy
	info.text = "Dew × %d      Floor %d / 3" % [sim.bottles, sim.floor_number]
	log_label.text = sim.message.replace("shardling", "goblin").replace("Shardling", "Goblin").replace("Pip", "Mog").replace("stair lantern", "stairway").replace("Lantern Hollow", "the dungeon")
	if sim.status == "playing":
		log_label.text += "\n" + ("The stairway waits. Press E to descend." if sim.player == sim.stairs else "Explore the ruins and find the illuminated stairway.")
	art.sync(sim)
	victory_label.text = "DAYLIGHT FOUND\nR to return · N for a new seed" if sim.status == "won" else "THE LIGHT FADES\nR to try again" if sim.status == "lost" else ""
	ui_root.queue_redraw()

func _process(_delta: float) -> void:
	if not is_instance_valid(art):
		return
	var viewport_position: Vector2 = art.enemy_screen_position()
	var display_position: Vector2 = viewport_position * get_viewport_rect().size / Vector2(render_surface.world_viewport.size)
	var screen: Vector2 = (display_position - ui_root.position) / ui_root.scale
	enemy_name.position = screen + Vector2(-30, -22)
	enemy_health.position = screen + Vector2(-42, -4)
	atb.position = screen + Vector2(-42, 4)
	enemy_health.value = sim.enemy_hp
	for control in [enemy_name, enemy_health, atb]:
		control.visible = sim.enemy_alive() and screen.x > 20 and screen.x < 1260 and screen.y > 130 and screen.y < 600
	if not screenshot_path.is_empty():
		render_frames += 1
		if render_frames == capture_frames:
			capture.call_deferred()

func capture() -> void:
	await RenderingServer.frame_post_draw
	var picture = get_viewport().get_texture().get_image()
	var path = ProjectSettings.globalize_path(screenshot_path)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var result = picture.save_png(path)
	print("SCREENSHOT ", path, " result=", result, " size=", picture.get_size())
	print("RENDER_DRAW_CALLS ", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	print("RENDER_FPS ", Engine.get_frames_per_second())
	print("INTERNAL_RESOLUTION ", render_surface.world_viewport.size, " UI_RESOLUTION ", picture.get_size())
	var elapsed_ms: int = Time.get_ticks_msec() - capture_start_ms
	print("CAPTURE_ELAPSED_MS ", elapsed_ms, " FRAMES ", render_frames)
	var report = FileAccess.open(path.get_basename() + ".json", FileAccess.WRITE)
	if report != null:
		report.store_string(JSON.stringify({"engine": Engine.get_version_info().string, "image": path.get_file(), "internal_resolution": [render_surface.world_viewport.size.x, render_surface.world_viewport.size.y], "output_resolution": [picture.get_width(), picture.get_height()], "draw_calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), "last_fps_sample": Engine.get_frames_per_second(), "capture_frames": render_frames, "elapsed_ms": elapsed_ms, "average_fps_including_capture": float(render_frames) * 1000.0 / maxi(1, elapsed_ms), "seed": sim.run_seed, "floor": sim.floor_number, "jitter": psx_jitter, "affine": psx_affine}, "  "))
		report.close()
	get_tree().quit(0 if result == OK else 1)

func draw_hud(canvas: Node2D) -> void:
	if hud == null:
		return
	canvas.draw_style_box(panel(), Rect2(24, 16, 397, 108))
	canvas.draw_circle(Vector2(57, 80), 22, Color("82734b"))
	canvas.draw_arc(Vector2(57, 80), 23, 0, TAU, 48, GOLD, 1.3, true)
	for i in range(3):
		var p = Vector2(48 + i * 8, 88)
		canvas.draw_colored_polygon(PackedVector2Array([p, p + Vector2(-2, -19 - i * 2), p + Vector2(5, -28 + i * 3), p + Vector2(7, -8)]), Color("f2d88d"))
	canvas.draw_style_box(panel(Color(0.03, 0.05, 0.08, 0.83)), Rect2(1014, 16, 242, 91))
	canvas.draw_style_box(panel(Color(0.03, 0.06, 0.08, 0.76)), Rect2(1054, 124, 202, 185))
	for y in range(11):
		for x in range(13):
			var cell = Vector2i(x, y)
			var color = Color("526968") if sim.is_wall(cell) else Color("a1aaa0")
			var rect = Rect2(1081 + x * 11, 164 + y * 9, 9, 7)
			canvas.draw_rect(rect, color.darkened(0.25))
			if cell == sim.stairs:
				canvas.draw_rect(rect.grow(-1), GOLD)
			if cell == sim.enemy and sim.enemy_alive():
				canvas.draw_circle(rect.get_center(), 3, Color("df8a75"))
			if cell == sim.follower:
				canvas.draw_circle(rect.get_center(), 3, Color("f1d6cf"))
			if cell == sim.player:
				canvas.draw_circle(rect.get_center(), 4, Color("ffe1a1"))
	canvas.draw_style_box(panel(Color(0.025, 0.05, 0.07, 0.83)), Rect2(24, 603, 715, 85))
	canvas.draw_line(Vector2(39, 659), Vector2(719, 659), Color(0.65, 0.55, 0.34, 0.3))
	canvas.draw_style_box(panel(Color(0.025, 0.05, 0.07, 0.92)), Rect2(24, 696, 1232, 96))
	if sim.status != "playing":
		canvas.draw_style_box(panel(Color(0.035, 0.06, 0.10, 0.94), GOLD), Rect2(370, 300, 540, 130))
