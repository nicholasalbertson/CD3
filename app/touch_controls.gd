extends Control
## On-screen controls for phones/tablets: 8-way pad with hold-to-repeat, a wait
## button in the centre, and an action cluster. Emits the same actions the
## keyboard path uses; main.gd decides what they mean. Laid out in the scaled
## UI space supplied by main.gd (so sizes are in logical, not device, pixels).

signal action_requested(action: String, direction: Vector2i)

const BTN := 92.0
const GAP := 8.0
const REPEAT_DELAY := 0.28
const REPEAT_RATE := 0.13
const FONT = preload("res://assets/fonts/DejaVuSansMono.ttf")
const PAD := [
	["↖", Vector2i(-1, -1)], ["↑", Vector2i(0, -1)], ["↗", Vector2i(1, -1)],
	["←", Vector2i(-1, 0)], ["•", Vector2i.ZERO], ["→", Vector2i(1, 0)],
	["↙", Vector2i(-1, 1)], ["↓", Vector2i(0, 1)], ["↘", Vector2i(1, 1)],
]

var pad: Control
var cluster: Control
var utils: Control
var buttons: Dictionary = {}
var held_dir: Vector2i = Vector2i.ZERO
var hold_time: float = 0.0
var _style_normal: StyleBoxFlat
var _style_pressed: StyleBoxFlat

func _ready() -> void:
	name = "TouchControls"
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_style_normal = StyleBoxFlat.new()
	_style_normal.bg_color = Color(0.1, 0.1, 0.16, 0.5)
	_style_normal.border_color = Color(0.92, 0.9, 0.84, 0.6)
	_style_normal.set_border_width_all(2)
	_style_normal.set_corner_radius_all(16)
	_style_pressed = _style_normal.duplicate()
	_style_pressed.bg_color = Color(0.4, 0.36, 0.16, 0.8)
	pad = _group("Pad")
	for i in range(PAD.size()):
		var b := _button(str(PAD[i][0]), "pad%d" % i, 34)
		pad.add_child(b)
		b.position = Vector2(i % 3, i / 3) * (BTN + GAP)
		var dir: Vector2i = PAD[i][1]
		if dir == Vector2i.ZERO:
			b.pressed.connect(func(): action_requested.emit("wait", Vector2i.ZERO))
		else:
			b.button_down.connect(func(): _press_dir(dir))
			b.button_up.connect(func(): _release_dir(dir))
	pad.size = Vector2.ONE * (BTN * 3 + GAP * 2)
	cluster = _group("Actions")
	_action(cluster, "attack", "ATK", Vector2(BTN + GAP, 0), Vector2(BTN * 1.25, BTN * 1.25), 28)
	_action(cluster, "interact", "USE", Vector2(0, BTN * 0.8), Vector2(BTN, BTN), 22)
	_action(cluster, "bag", "BAG", Vector2(BTN * 1.1 + GAP, BTN * 1.25 + GAP * 2), Vector2(BTN, BTN), 22)
	cluster.size = Vector2(BTN * 2.25 + GAP, BTN * 2.25 + GAP * 2)
	utils = _group("Utils")
	_action(utils, "map", "MAP", Vector2(0, 0), Vector2(BTN, BTN * 0.6), 20)
	_action(utils, "pause", "MENU", Vector2(BTN + GAP, 0), Vector2(BTN, BTN * 0.6), 20)
	utils.size = Vector2(BTN * 2 + GAP, BTN * 0.6)

func _group(node_name: String) -> Control:
	var c := Control.new()
	c.name = node_name
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(c)
	return c

func _button(label: String, key: String, font_size: int) -> Button:
	var b := Button.new()
	b.name = key
	b.text = label
	b.size = Vector2(BTN, BTN)
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_override("font", FONT)
	b.add_theme_font_size_override("font_size", font_size)
	b.add_theme_color_override("font_color", Color(0.96, 0.95, 0.9))
	for state in ["normal", "hover", "focus"]:
		b.add_theme_stylebox_override(state, _style_normal)
	b.add_theme_stylebox_override("pressed", _style_pressed)
	buttons[key] = b
	return b

func _action(parent: Control, action: String, label: String, pos: Vector2, btn_size: Vector2, font_size: int) -> void:
	var b := _button(label, action, font_size)
	parent.add_child(b)
	b.position = pos
	b.size = btn_size
	b.pressed.connect(func(): action_requested.emit(action, Vector2i.ZERO))

func set_label(action: String, label: String) -> void:
	if buttons.has(action):
		buttons[action].text = label

func _press_dir(dir: Vector2i) -> void:
	held_dir = dir
	hold_time = -REPEAT_DELAY
	action_requested.emit("move", dir)

func _release_dir(dir: Vector2i) -> void:
	if held_dir == dir:
		held_dir = Vector2i.ZERO

func _process(delta: float) -> void:
	if held_dir == Vector2i.ZERO or not is_visible_in_tree():
		held_dir = Vector2i.ZERO
		return
	hold_time += delta
	if hold_time >= REPEAT_RATE:
		hold_time = 0.0
		action_requested.emit("move", held_dir)

## ui_size: logical UI area; insets: Vector4(left, top, right, bottom) safe margins.
func layout(ui_size: Vector2, insets: Vector4) -> void:
	size = ui_size
	var margin := 18.0
	# Landscape phones are short: shrink the pad so it leaves the playfield visible
	# (buttons stay above the 44pt touch minimum at the 560-unit layout).
	var s: float = 0.8 if ui_size.x > ui_size.y else 1.0
	pad.scale = Vector2.ONE * s
	cluster.scale = Vector2.ONE * s
	pad.position = Vector2(insets.x + margin, ui_size.y - insets.w - margin - pad.size.y * s)
	cluster.position = Vector2(ui_size.x - insets.z - margin - cluster.size.x * s, ui_size.y - insets.w - margin - cluster.size.y * s)
	utils.position = Vector2(ui_size.x - insets.z - margin - utils.size.x, insets.y + margin)

## Rect (in this control's space) that the minimap and log should stay clear of.
func bottom_reserved() -> float:
	return pad.size.y * pad.scale.y + 36.0

func pad_rect() -> Rect2:
	return Rect2(pad.position, pad.size * pad.scale)

func cluster_rect() -> Rect2:
	return Rect2(cluster.position, cluster.size * cluster.scale)


func set_gameplay_enabled(enabled: bool) -> void:
	visible = enabled
	set_process(enabled)
	if not enabled:
		held_dir = Vector2i.ZERO
		hold_time = 0.0
		for button in buttons.values():
			button.button_pressed = false
