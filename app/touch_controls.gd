extends Control
## On-screen D-pad + action pad for phones/tablets/iOS.
## Emits actions consumed by main.gd. Keyboard input remains available.

signal action_requested(action: String, direction: Vector2i)

const BTN := 72.0
const GAP := 10.0

var dpad: Control
var actions: Control
var utils: Control
var face_toggle: Button
var face_mode: bool = false
var _style_normal: StyleBoxFlat
var _style_pressed: StyleBoxFlat
var _style_face: StyleBoxFlat

func _ready() -> void:
	name = "TouchControls"
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build_styles()
	_build_dpad()
	_build_actions()
	_build_utils()
	resized.connect(relayout)
	call_deferred("relayout")

func relayout() -> void:
	_layout()

## Pure layout so tests can check 390×844 without resizing the OS window.
## `safe` is the rectangle that must contain every control (notch and home bar already removed).
static func control_rects(view: Vector2, safe: Rect2) -> Dictionary:
	var portrait: bool = view.y > view.x * 1.05
	var short_side: float = minf(view.x, view.y)
	# Large thumb targets. Landscape stays shorter so the cross fits above the playfield.
	var btn: float = clampf(short_side * (0.18 if portrait else 0.13), 56.0 if portrait else 52.0, 84.0)
	var gap: float = clampf(btn * 0.14, 6.0, 12.0)
	var dpad_span: float = btn * 3.0 + gap * 2.0
	var cluster_w: float = btn * 2.35 + gap
	var cluster_h: float = btn * 3.55 + gap * 2.0
	var left_m: float = safe.position.x + 8.0
	var right_edge: float = safe.position.x + safe.size.x - 8.0
	var bottom_edge: float = safe.position.y + safe.size.y - 10.0
	var top_m: float = safe.position.y + (48.0 if portrait else 8.0)
	var dpad := Rect2(left_m, bottom_edge - dpad_span, dpad_span, dpad_span)
	var actions := Rect2(right_edge - cluster_w, bottom_edge - cluster_h, cluster_w, cluster_h)
	var util_w: float = btn * 1.05
	var util_h: float = btn * 0.62
	var utils := Rect2(right_edge - util_w, top_m, util_w, util_h * 5.0 + gap * 4.0)
	return {
		"portrait": portrait,
		"btn": btn,
		"gap": gap,
		"dpad": dpad,
		"actions": actions,
		"utils": utils,
		"safe": safe,
	}

func _build_styles() -> void:
	_style_normal = StyleBoxFlat.new()
	_style_normal.bg_color = Color(0.1, 0.09, 0.08, 0.42)
	_style_normal.border_color = Color(0.92, 0.90, 0.84, 0.55)
	_style_normal.set_border_width_all(2)
	_style_normal.set_corner_radius_all(14)
	_style_pressed = _style_normal.duplicate()
	_style_pressed.bg_color = Color(0.35, 0.32, 0.18, 0.75)
	_style_face = _style_normal.duplicate()
	_style_face.bg_color = Color(0.18, 0.22, 0.40, 0.65)

func _make_btn(label: String, size: Vector2 = Vector2(BTN, BTN)) -> Button:
	var b := Button.new()
	b.text = label
	b.custom_minimum_size = size
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_filter = Control.MOUSE_FILTER_STOP
	b.add_theme_font_size_override("font_size", 22)
	b.add_theme_color_override("font_color", Color(0.95, 0.94, 0.90))
	b.add_theme_color_override("font_pressed_color", Color(1, 1, 0.85))
	b.add_theme_stylebox_override("normal", _style_normal)
	b.add_theme_stylebox_override("hover", _style_normal)
	b.add_theme_stylebox_override("pressed", _style_pressed)
	b.add_theme_stylebox_override("focus", _style_normal)
	var icon := TouchIcon.new()
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	icon.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	b.add_child(icon)
	b.text = ""
	return b

func _build_dpad() -> void:
	dpad = Control.new()
	dpad.name = "DPad"
	dpad.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(dpad)
	var up := _make_btn("U")
	var down := _make_btn("D")
	var left := _make_btn("L")
	var right := _make_btn("R")
	up.name = "Up"; down.name = "Down"; left.name = "Left"; right.name = "Right"
	for b in [up, down, left, right]:
		dpad.add_child(b)
	up.pressed.connect(func(): _emit_move(Vector2i.UP))
	down.pressed.connect(func(): _emit_move(Vector2i.DOWN))
	left.pressed.connect(func(): _emit_move(Vector2i.LEFT))
	right.pressed.connect(func(): _emit_move(Vector2i.RIGHT))
	# Swipe pad in the center of the D-pad
	var swipe := Panel.new()
	swipe.name = "SwipePad"
	swipe.custom_minimum_size = Vector2(BTN, BTN)
	swipe.mouse_filter = Control.MOUSE_FILTER_STOP
	var swipe_style := StyleBoxFlat.new()
	swipe_style.bg_color = Color(0.08, 0.08, 0.1, 0.35)
	swipe_style.set_corner_radius_all(36)
	swipe.add_theme_stylebox_override("panel", swipe_style)
	swipe.gui_input.connect(_on_swipe_pad)
	dpad.add_child(swipe)

func _build_actions() -> void:
	actions = Control.new()
	actions.name = "ActionPad"
	actions.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(actions)
	var attack := _make_btn("ATK", Vector2(BTN + 8, BTN + 8))
	var heal := _make_btn("HEAL")
	var stairs := _make_btn("DOWN")
	var wait_btn := _make_btn("WAIT")
	var forge := _make_btn("FORGE", Vector2(BTN * 1.15, BTN * 0.65))
	face_toggle = _make_btn("FACE", Vector2(BTN * 1.35, BTN * 0.7))
	attack.add_theme_font_size_override("font_size", 18)
	heal.add_theme_font_size_override("font_size", 16)
	stairs.add_theme_font_size_override("font_size", 16)
	wait_btn.add_theme_font_size_override("font_size", 16)
	forge.add_theme_font_size_override("font_size", 14)
	face_toggle.add_theme_font_size_override("font_size", 16)
	attack.name = "Attack"
	heal.name = "Heal"
	stairs.name = "Stairs"
	wait_btn.name = "Wait"
	forge.name = "Forge"
	face_toggle.name = "Face"
	for b in [attack, heal, stairs, wait_btn, forge, face_toggle]:
		actions.add_child(b)
	attack.pressed.connect(func(): action_requested.emit("attack", Vector2i.ZERO))
	heal.pressed.connect(func(): action_requested.emit("heal", Vector2i.ZERO))
	stairs.pressed.connect(func(): action_requested.emit("stairs_or_enter", Vector2i.ZERO))
	wait_btn.pressed.connect(func(): action_requested.emit("wait", Vector2i.ZERO))
	forge.pressed.connect(func(): action_requested.emit("forge", Vector2i.ZERO))
	face_toggle.toggled.connect(_on_face_toggled)
	face_toggle.toggle_mode = true

func _build_utils() -> void:
	utils = Control.new()
	utils.name = "Utils"
	utils.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(utils)
	var map_btn := _make_btn("MAP", Vector2(BTN * 1.1, BTN * 0.7))
	var help := _make_btn("HELP", Vector2(BTN * 1.1, BTN * 0.7))
	var retry := _make_btn("RETRY", Vector2(BTN * 1.1, BTN * 0.7))
	var partner := _make_btn("ALLY", Vector2(BTN * 1.1, BTN * 0.7))
	var pause_btn := _make_btn("II", Vector2(BTN * 1.1, BTN * 0.7))
	map_btn.add_theme_font_size_override("font_size", 16)
	help.add_theme_font_size_override("font_size", 16)
	retry.add_theme_font_size_override("font_size", 16)
	partner.add_theme_font_size_override("font_size", 16)
	pause_btn.add_theme_font_size_override("font_size", 16)
	map_btn.name = "Map"
	help.name = "Help"
	retry.name = "Retry"
	partner.name = "Partner"
	pause_btn.name = "Pause"
	for b in [map_btn, help, retry, partner, pause_btn]:
		utils.add_child(b)
	map_btn.pressed.connect(func(): action_requested.emit("map", Vector2i.ZERO))
	help.pressed.connect(func(): action_requested.emit("help", Vector2i.ZERO))
	retry.pressed.connect(func(): action_requested.emit("retry", Vector2i.ZERO))
	partner.pressed.connect(func(): action_requested.emit("partner", Vector2i.ZERO))
	pause_btn.pressed.connect(func(): action_requested.emit("pause", Vector2i.ZERO))

func _on_face_toggled(pressed: bool) -> void:
	face_mode = pressed
	face_toggle.add_theme_stylebox_override("normal", _style_face if pressed else _style_normal)

func _emit_move(dir: Vector2i) -> void:
	action_requested.emit("face" if face_mode else "move", dir)

var _swipe_start := Vector2.ZERO
var _swiping := false

func _on_swipe_pad(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if st.pressed:
			_swipe_start = st.position
			_swiping = true
		elif _swiping:
			_finish_swipe(st.position)
	elif event is InputEventScreenDrag and _swiping:
		var drag := event as InputEventScreenDrag
		if drag.position.distance_to(_swipe_start) > 28.0:
			_finish_swipe(drag.position)
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index != MOUSE_BUTTON_LEFT:
			return
		if mb.pressed:
			_swipe_start = mb.position
			_swiping = true
		elif _swiping:
			_finish_swipe(mb.position)

func _finish_swipe(pos: Vector2) -> void:
	_swiping = false
	var delta := pos - _swipe_start
	if delta.length() < 24.0:
		return
	var dir := Vector2i.ZERO
	if absf(delta.x) > absf(delta.y):
		dir = Vector2i.RIGHT if delta.x > 0.0 else Vector2i.LEFT
	else:
		dir = Vector2i.DOWN if delta.y > 0.0 else Vector2i.UP
	_emit_move(dir)

func _layout() -> void:
	var view := get_viewport_rect()
	var display_safe := DisplayServer.get_display_safe_area()
	var safe := Rect2(view.position, view.size)
	if display_safe.size.x > 1.0 and display_safe.size.y > 1.0:
		var left: float = maxf(view.position.x, float(display_safe.position.x))
		var top: float = maxf(view.position.y, float(display_safe.position.y))
		var right: float = minf(view.position.x + view.size.x, float(display_safe.position.x + display_safe.size.x))
		var bottom: float = minf(view.position.y + view.size.y, float(display_safe.position.y + display_safe.size.y))
		safe = Rect2(left, top, maxf(1.0, right - left), maxf(1.0, bottom - top))
	var metrics: Dictionary = control_rects(view.size, Rect2(safe.position - view.position, safe.size))
	var btn: float = float(metrics.btn)
	var gap: float = float(metrics.gap)
	var dpad_rect: Rect2 = metrics.dpad
	var action_rect: Rect2 = metrics.actions
	var util_rect: Rect2 = metrics.utils
	dpad.position = dpad_rect.position
	dpad.size = dpad_rect.size
	_place(dpad.get_node("Up"), Vector2(btn + gap, 0), Vector2(btn, btn))
	_place(dpad.get_node("Left"), Vector2(0, btn + gap), Vector2(btn, btn))
	_place(dpad.get_node("SwipePad"), Vector2(btn + gap, btn + gap), Vector2(btn, btn))
	_place(dpad.get_node("Right"), Vector2((btn + gap) * 2.0, btn + gap), Vector2(btn, btn))
	_place(dpad.get_node("Down"), Vector2(btn + gap, (btn + gap) * 2.0), Vector2(btn, btn))
	actions.position = action_rect.position
	actions.size = action_rect.size
	_place(actions.get_node("Attack"), Vector2(btn * 0.85, 0), Vector2(btn, btn))
	_place(actions.get_node("Heal"), Vector2(0, btn + gap), Vector2(btn, btn))
	_place(actions.get_node("Stairs"), Vector2(btn + gap, btn + gap), Vector2(btn, btn))
	_place(actions.get_node("Wait"), Vector2(btn * 0.45, (btn + gap) * 2.0), Vector2(btn, btn))
	_place(actions.get_node("Forge"), Vector2(0, (btn + gap) * 2.0 + btn), Vector2(btn * 1.05, btn * 0.55))
	_place(actions.get_node("Face"), Vector2(btn + gap, (btn + gap) * 2.0 + btn), Vector2(btn * 1.05, btn * 0.55))
	utils.position = util_rect.position
	utils.size = util_rect.size
	var util_h: float = btn * 0.62
	_place(utils.get_node("Map"), Vector2(0, 0), Vector2(util_rect.size.x, util_h))
	_place(utils.get_node("Help"), Vector2(0, util_h + gap), Vector2(util_rect.size.x, util_h))
	_place(utils.get_node("Retry"), Vector2(0, (util_h + gap) * 2.0), Vector2(util_rect.size.x, util_h))
	_place(utils.get_node("Partner"), Vector2(0, (util_h + gap) * 3.0), Vector2(util_rect.size.x, util_h))
	_place(utils.get_node("Pause"), Vector2(0, (util_h + gap) * 4.0), Vector2(util_rect.size.x, util_h))

func _place(node: Control, pos: Vector2, size: Vector2) -> void:
	node.position = pos
	node.size = size
	node.custom_minimum_size = size

class TouchIcon:
	extends Control
	func _draw() -> void:
		var label := ""
		if get_parent():
			label = str(get_parent().name)
		var ink := Color(0.97, 0.94, 0.88, 0.95)
		var c := size * 0.5
		var s := minf(size.x, size.y) * 0.28
		match label:
			"Up":
				draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s * 0.85, s * 0.65), c + Vector2(-s * 0.85, s * 0.65)]), ink)
			"Down":
				draw_colored_polygon(PackedVector2Array([c + Vector2(0, s), c + Vector2(s * 0.85, -s * 0.65), c + Vector2(-s * 0.85, -s * 0.65)]), ink)
			"Left":
				draw_colored_polygon(PackedVector2Array([c + Vector2(-s, 0), c + Vector2(s * 0.65, s * 0.85), c + Vector2(s * 0.65, -s * 0.85)]), ink)
			"Right":
				draw_colored_polygon(PackedVector2Array([c + Vector2(s, 0), c + Vector2(-s * 0.65, s * 0.85), c + Vector2(-s * 0.65, -s * 0.85)]), ink)
			"Attack":
				draw_line(c + Vector2(-s, s), c + Vector2(s * 0.2, -s), ink, 4.0)
				draw_circle(c + Vector2(s * 0.35, -s * 0.15), s * 0.28, ink)
			"Heal":
				draw_rect(Rect2(c + Vector2(-s * 0.22, -s), Vector2(s * 0.44, s * 2.0)), ink)
				draw_rect(Rect2(c + Vector2(-s, -s * 0.22), Vector2(s * 2.0, s * 0.44)), ink)
			"Stairs":
				for i in range(3):
					draw_rect(Rect2(c + Vector2(-s + i * s * 0.45, s * 0.4 - i * s * 0.45), Vector2(s * 0.7, s * 0.22)), ink)
			"Wait":
				draw_arc(c, s, 0, TAU * 0.75, 16, ink, 3.0)
			"Forge":
				draw_rect(Rect2(c + Vector2(-s, -s * 0.2), Vector2(s * 1.4, s * 0.35)), ink)
				draw_rect(Rect2(c + Vector2(s * 0.2, -s), Vector2(s * 0.28, s * 1.3)), ink)
			"Face":
				draw_circle(c, s * 0.55, ink)
			"Map", "Help", "Retry", "Partner", "Pause":
				draw_rect(Rect2(c + Vector2(-s, -s * 0.7), Vector2(s * 2.0, s * 1.4)), ink, false, 3.0)
			_:
				draw_circle(c, s * 0.35, ink)
