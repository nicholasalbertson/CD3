extends Node
class_name SimState

## Legacy simulation state kept beside the active app/simulation.gd loop.
## Presentation reads from this; tests assert against it.
## All ATB increments are ESTIMATES. See MECHANICS.md / mechanics.json.

signal state_changed

const GRID_W := 12
const GRID_H := 10

var rng := RandomNumberGenerator.new()
var seed_value: int = 0

var floor_num: int = 1
var player_pos := Vector2i(1, 1)
var player_hp: int = 100
var player_max_hp: int = 100
var facing := Vector2i(0, -1)

var enemy_pos := Vector2i(8, 6)
var enemy_hp: int = 40
var enemy_atb: float = 0.0
var enemy_alive: bool = true

var companion_pos := Vector2i(1, 2)
var companion_alive: bool = true

var inventory: Array[String] = ["Potion"]
var stairs_pos := Vector2i(10, 8)

var occupied: Dictionary = {}

func _ready() -> void:
	pass

func set_seed(s: int) -> void:
	seed_value = s
	rng.seed = s
	generate_floor()

func generate_floor() -> void:
	occupied.clear()
	player_pos = Vector2i(1, 1)
	companion_pos = Vector2i(1, 2)
	enemy_pos = Vector2i(rng.randi_range(4, 9), rng.randi_range(3, 7))
	enemy_hp = 40
	enemy_atb = 0.0
	enemy_alive = true
	stairs_pos = Vector2i(rng.randi_range(6, 10), rng.randi_range(6, 8))
	# simple walls
	for x in range(GRID_W):
		occupied[Vector2i(x, 0)] = "wall"
		occupied[Vector2i(x, GRID_H - 1)] = "wall"
	for y in range(GRID_H):
		occupied[Vector2i(0, y)] = "wall"
		occupied[Vector2i(GRID_W - 1, y)] = "wall"
	emit_state()

func is_blocked(pos: Vector2i) -> bool:
	if pos.x < 0 or pos.x >= GRID_W or pos.y < 0 or pos.y >= GRID_H:
		return true
	if occupied.has(pos):
		return true
	if enemy_alive and pos == enemy_pos:
		return true
	if companion_alive and pos == companion_pos and pos != player_pos:
		return true
	return false

func player_move(dir: Vector2i) -> bool:
	var next := player_pos + dir
	if is_blocked(next):
		return false
	facing = dir
	player_pos = next
	advance_atb(15.0)  # ESTIMATE
	after_player_action()
	return true

func player_attack() -> bool:
	var target := player_pos + facing
	if enemy_alive and target == enemy_pos:
		enemy_hp -= 15
		if enemy_hp <= 0:
			enemy_alive = false
			enemy_atb = 0.0
	advance_atb(25.0)  # ESTIMATE
	after_player_action()
	return true

func use_item(index: int = 0) -> bool:
	if index < 0 or index >= inventory.size():
		return false
	var item := inventory[index]
	if item == "Potion":
		player_hp = min(player_max_hp, player_hp + 30)  # ESTIMATE
		inventory.remove_at(index)
	advance_atb(20.0)  # ESTIMATE
	after_player_action()
	return true

func advance_atb(amount: float) -> void:
	if not enemy_alive:
		return
	enemy_atb = min(100.0, enemy_atb + amount)

func after_player_action() -> void:
	if enemy_alive and enemy_atb >= 100.0:
		enemy_act()
		enemy_atb = 0.0
	# companion simple follow
	if companion_alive:
		var delta := player_pos - companion_pos
		if delta.length() > 1.5:
			var step := Vector2i(sign(delta.x), sign(delta.y))
			var next := companion_pos + step
			if not is_blocked(next) or next == player_pos:
				companion_pos = next
	# stairs
	if player_pos == stairs_pos:
		floor_num += 1
		generate_floor()
	emit_state()

func enemy_act() -> void:
	if not enemy_alive:
		return
	# simple: move toward player or attack if adjacent
	var delta := player_pos - enemy_pos
	if abs(delta.x) + abs(delta.y) == 1:
		player_hp = max(0, player_hp - 10)
	else:
		var step := Vector2i(sign(delta.x), sign(delta.y))
		var next := enemy_pos + step
		if not is_blocked(next):
			enemy_pos = next

func emit_state() -> void:
	state_changed.emit()

func to_dict() -> Dictionary:
	return {
		"floor": floor_num,
		"player_pos": player_pos,
		"player_hp": player_hp,
		"facing": facing,
		"enemy_pos": enemy_pos,
		"enemy_hp": enemy_hp,
		"enemy_atb": enemy_atb,
		"enemy_alive": enemy_alive,
		"companion_pos": companion_pos,
		"inventory": inventory.duplicate(),
		"stairs_pos": stairs_pos
	}
