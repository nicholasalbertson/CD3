extends Node3D
## Authored 3D presentation. The simulation never advances from this renderer.
const TILE: float = 1.45
const PSX_SHADER = preload("res://shaders/psx_material.gdshader")
const FLOOR_COLORS = [Color("53616c"), Color("728a9e"), Color("8e776a")]
const WALL_COLORS = [Color("59646c"), Color("586c84"), Color("6d5c61")]
const TILE_THEMES = ["mysterious_dungeon", "crystal_depths", "ember_sanctuary"]
var camera: Camera3D
var environment: WorldEnvironment
var scenery: Node3D
var floor_batch: MultiMeshInstance3D
var static_meshes_batched: int = 0
var static_batches: int = 0
var actors: Node3D
var hero: Node3D
var companion: Node3D
var goblin: Node3D
var bottle: Node3D
var current_floor: int = -1
var current_seed: int = -1
var clock: float = 0.0
var hero_target: Vector3
var companion_target: Vector3
var goblin_target: Vector3
var facing_angle: float = 0.0
var focus: Vector3
var limbs: Dictionary = {}
var flames: Array[Node3D] = []
var lights: Array[OmniLight3D] = []
var motes: Array[Dictionary] = []
var effects: Array[Dictionary] = []
var material_cache: Dictionary = {}
var mesh_cache: Dictionary = {}
var stone_cache: Dictionary = {}
var psx_material_cache: Dictionary = {}
var shader_variants: Dictionary = {}
var internal_resolution = Vector2(320, 200)
var jitter_strength: float = 0.65
var affine_strength: float = 1.0
var preview_mode: bool = false
static var shadow_material: ShaderMaterial
var last_hp: int = 20
var last_enemy_hp: int = 12
var strike: float = 0.0
var squash: float = 0.0
var tile_material: StandardMaterial3D
var wall_material: StandardMaterial3D
var accent: Color = Color("70c8d0")

func setup(sim) -> void:
	var world_environment = Environment.new()
	world_environment.background_mode = Environment.BG_COLOR
	world_environment.background_color = Color.BLACK
	world_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world_environment.ambient_light_color = Color("8b9eb8")
	world_environment.ambient_light_energy = 0.32
	world_environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world_environment.fog_enabled = false
	world_environment.fog_light_color = Color("172d40")
	world_environment.fog_light_energy = 0.45
	world_environment.fog_density = 0.009
	world_environment.adjustment_enabled = false
	world_environment.adjustment_contrast = 1.08
	world_environment.adjustment_saturation = 1.08
	environment = WorldEnvironment.new()
	environment.environment = world_environment
	add_child(environment)
	var sun = DirectionalLight3D.new()
	sun.name = "Warm_key_light"
	sun.rotation_degrees = Vector3(-49, -32, -12)
	sun.light_color = Color("bdcce5")
	sun.light_energy = 0.85
	sun.shadow_enabled = false
	sun.visible = false
	sun.directional_shadow_max_distance = 45.0
	sun.shadow_bias = 0.035
	sun.shadow_normal_bias = 0.8
	add_child(sun)
	var rim = DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-28, 145, 0)
	rim.light_color = Color("7cbbeb")
	rim.light_energy = 0.25
	rim.visible = false
	add_child(rim)
	camera = Camera3D.new()
	camera.name = "Dungeon_camera"
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	camera.fov = 31.5
	camera.size = 11.4
	camera.near = 0.1
	camera.far = 80.0
	camera.current = true
	add_child(camera)
	actors = Node3D.new()
	actors.name = "Characters"
	add_child(actors)
	hero = make_chocobo()
	actors.add_child(hero)
	companion = make_moogle()
	actors.add_child(companion)
	goblin = make_goblin()
	actors.add_child(goblin)
	for actor in [hero, companion, goblin]:
		merge_colored_children(actor)
	build_floor(sim)
	sync(sim, true)
	set_process(true)

func material(color: Color, roughness: float = 0.75, metal: float = 0.0, glow: float = 0.0, two_sided: bool = false) -> StandardMaterial3D:
	var key = "%s|%s|%s|%s|%s" % [color, roughness, metal, glow, two_sided]
	if material_cache.has(key):
		return material_cache[key]
	var result = StandardMaterial3D.new()
	result.albedo_color = color
	result.roughness = roughness
	result.metallic = metal
	if two_sided:
		result.cull_mode = BaseMaterial3D.CULL_DISABLED
	if glow > 0.0:
		result.emission_enabled = true
		result.emission = color
		result.emission_energy_multiplier = glow
	material_cache[key] = result
	return result

func merge_colored_children(parent: Node3D) -> void:
	# Bake material colors into a single surface per articulated part. Wings, feet
	# and head retain their own transforms; the body no longer needs a draw per orb.
	for child in parent.get_children():
		if child is Node3D and not child is MeshInstance3D:
			merge_colored_children(child)
	var pieces: Array[MeshInstance3D] = []
	for child in parent.get_children():
		if child is MeshInstance3D and child.material_override is StandardMaterial3D:
			var source: StandardMaterial3D = child.material_override
			if source.albedo_texture == null and source.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED and not source.emission_enabled:
				pieces.append(child)
	if pieces.size() < 2:
		return
	var surface = SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for piece in pieces:
		var tint: Color = piece.material_override.albedo_color
		# Compatibility shaders output sRGB; Forward/Mobile uniforms are linear.
		# Godot 4.3 lacks RenderingServer.get_current_rendering_method(); use project setting.
		var render_method := str(ProjectSettings.get_setting("rendering/renderer/rendering_method", "gl_compatibility"))
		if render_method != "gl_compatibility":
			tint = tint.srgb_to_linear()
		var normal_basis = piece.transform.basis.inverse().transposed()
		for s in range(piece.mesh.get_surface_count()):
			var arrays = piece.mesh.surface_get_arrays(s)
			var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
			var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
			var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX] if arrays[Mesh.ARRAY_INDEX] != null else PackedInt32Array()
			var count: int = indices.size() if indices.size() > 0 else vertices.size()
			for i in range(count):
				var index: int = indices[i] if indices.size() > 0 else i
				surface.set_color(tint)
				surface.set_normal((normal_basis * normals[index]).normalized())
				surface.set_uv(Vector2.ZERO)
				surface.add_vertex(piece.transform * vertices[index])
	var mat = StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	instance(parent, surface.commit(), Vector3.ZERO, mat)
	for piece in pieces:
		parent.remove_child(piece)
		piece.queue_free()

func instance(parent: Node3D, mesh: Mesh, pos: Vector3, mat: Material, scale_value: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var node = MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = mat
	node.position = pos
	node.scale = scale_value
	parent.add_child(node)
	return node

func orb(parent: Node3D, pos: Vector3, scale_value: Vector3, color: Color, roughness: float = 0.64, glow: float = 0.0) -> MeshInstance3D:
	if not mesh_cache.has("sphere"):
		var sphere = SphereMesh.new()
		sphere.radius = 0.5
		sphere.height = 1.0
		sphere.radial_segments = 16
		sphere.rings = 8
		mesh_cache.sphere = sphere
	return instance(parent, mesh_cache.sphere, pos, material(color, roughness, 0.0, glow), scale_value)

func triangle(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, size_value: Vector3) -> void:
	var normal = (b - a).cross(c - a).normalized()
	# Godot front faces use clockwise winding. Keep the authored outward normal.
	for v in [a, c, b]:
		surface.set_normal(normal)
		if absf(normal.y) > 0.7:
			surface.set_uv(Vector2(v.x / size_value.x + 0.5, v.z / size_value.z + 0.5))
		elif absf(normal.x) > 0.7:
			surface.set_uv(Vector2(v.z / size_value.z + 0.5, v.y / size_value.y + 0.5))
		else:
			surface.set_uv(Vector2(v.x / size_value.x + 0.5, v.y / size_value.y + 0.5))
		surface.add_vertex(v)

func bevel_mesh(size_value: Vector3, bevel: float = 0.07) -> ArrayMesh:
	size_value = size_value.abs().max(Vector3.ONE * 0.001)
	bevel = maxf(0.0, bevel)
	var key = str(size_value) + str(bevel)
	if mesh_cache.has(key):
		return mesh_cache[key]
	var x = size_value.x * 0.5
	var y = size_value.y * 0.5
	var z = size_value.z * 0.5
	var b = minf(bevel, minf(x, minf(y, z)) * 0.7)
	var corners = [Vector2(-x + b, -z), Vector2(x - b, -z), Vector2(x, -z + b), Vector2(x, z - b), Vector2(x - b, z), Vector2(-x + b, z), Vector2(-x, z - b), Vector2(-x, -z + b)]
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(8):
		var j = (i + 1) % 8
		var a = Vector3(corners[i].x, y - b, corners[i].y)
		var c = Vector3(corners[j].x, y - b, corners[j].y)
		var inner_a = Vector3(corners[i].x * (x - b) / x, y, corners[i].y * (z - b) / z)
		var inner_c = Vector3(corners[j].x * (x - b) / x, y, corners[j].y * (z - b) / z)
		triangle(st, Vector3(0, y, 0), inner_c, inner_a, size_value)
		triangle(st, inner_a, inner_c, a, size_value)
		triangle(st, a, inner_c, c, size_value)
		var low_a = Vector3(a.x, -y, a.z)
		var low_c = Vector3(c.x, -y, c.z)
		triangle(st, a, c, low_a, size_value)
		triangle(st, low_a, c, low_c, size_value)
		triangle(st, Vector3(0, -y, 0), low_a, low_c, size_value)
	var mesh = st.commit()
	mesh_cache[key] = mesh
	return mesh

func block(parent: Node3D, pos: Vector3, size_value: Vector3, mat: Material, bevel: float = 0.07) -> MeshInstance3D:
	return instance(parent, bevel_mesh(size_value, bevel), pos, mat)

func cone(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color, top_radius: float = 0.0) -> MeshInstance3D:
	var mesh = CylinderMesh.new()
	mesh.top_radius = top_radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 16
	return instance(parent, mesh, pos, material(color))

func limb(parent: Node3D, from: Vector3, to: Vector3, radius: float, color: Color) -> MeshInstance3D:
	if from.distance_squared_to(to) < 0.00000001:
		return null
	var mesh = CylinderMesh.new()
	mesh.top_radius = radius * 0.85
	mesh.bottom_radius = radius
	mesh.height = from.distance_to(to)
	mesh.radial_segments = 12
	var node = instance(parent, mesh, (from + to) * 0.5, material(color))
	var direction = (to - from).normalized()
	if absf(direction.dot(Vector3.UP)) < 0.999:
		node.quaternion = Quaternion(Vector3.UP, direction)
	else:
		node.quaternion = Quaternion.IDENTITY if direction.y > 0.0 else Quaternion(Vector3.RIGHT, PI)
	return node

func feather(parent: Node3D, root: Vector3, tip: Vector3, width: float, color: Color) -> MeshInstance3D:
	# Curved, faceted vane, with a raised central quill and tapered tip.
	var direction = tip - root
	var across = direction.cross(Vector3.FORWARD).normalized()
	if across.length() < 0.1:
		across = Vector3.RIGHT
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(6):
		var t0: float = i / 6.0
		var t1: float = (i + 1) / 6.0
		var c0 = root.lerp(tip, t0) + Vector3(0, 0, -sin(t0 * PI) * 0.11)
		var c1 = root.lerp(tip, t1) + Vector3(0, 0, -sin(t1 * PI) * 0.11)
		var w0 = sin(pow(t0, 0.72) * PI) * width + 0.008
		var w1 = sin(pow(t1, 0.72) * PI) * width + 0.002
		for side in [-1.0, 1.0]:
			var edge0 = c0 + across * w0 * side
			var edge1 = c1 + across * w1 * side
			var ridge0 = c0 + Vector3(0, 0, -0.045)
			var ridge1 = c1 + Vector3(0, 0, -0.045)
			if side < 0:
				triangle(st, edge0, ridge1, ridge0, Vector3.ONE)
				triangle(st, edge0, edge1, ridge1, Vector3.ONE)
			else:
				triangle(st, edge0, ridge0, ridge1, Vector3.ONE)
				triangle(st, edge0, ridge1, edge1, Vector3.ONE)
	return instance(parent, st.commit(), Vector3.ZERO, material(color, 0.75, 0.0, 0.0, true))

func shadow(parent: Node3D, radius: float) -> void:
	var mesh = PlaneMesh.new()
	mesh.size = Vector2(radius, radius)
	if shadow_material == null:
		var shader = Shader.new()
		shader.code = "shader_type spatial; render_mode unshaded, cull_disabled, depth_draw_never; void fragment(){float r=length(UV-vec2(0.5))*2.0; ALBEDO=vec3(0.015,0.012,0.02); ALPHA=pow(max(0.0,1.0-r),1.6)*0.52;}"
		shadow_material = ShaderMaterial.new()
		shadow_material.shader = shader
	var node = instance(parent, mesh, Vector3(0, 0.018, 0), shadow_material)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func make_chocobo() -> Node3D:
	var root = Node3D.new()
	root.name = "Chocobo"
	shadow(root, 1.35)
	var body = Node3D.new()
	root.add_child(body)
	limbs.hero_body = body
	orb(body, Vector3(0, 0.88, 0.04), Vector3(0.88, 1.02, 0.93), Color("e6a832"))
	orb(body, Vector3(0, 0.99, -0.17), Vector3(0.73, 0.82, 0.76), Color("ffd969"))
	orb(body, Vector3(0, 1.27, -0.14), Vector3(0.45, 0.58, 0.48), Color("ffda61"))
	var head = Node3D.new()
	head.position = Vector3(0, 1.5, -0.16)
	body.add_child(head)
	limbs.hero_head = head
	orb(head, Vector3.ZERO, Vector3(0.79, 0.77, 0.72), Color("ffd35c"))
	orb(head, Vector3(0, -0.12, -0.14), Vector3(0.62, 0.48, 0.55), Color("ffe391"))
	for side in [-1.0, 1.0]:
		orb(head, Vector3(side * 0.225, 0.026, -0.288), Vector3(0.205, 0.28, 0.105), Color("fff4d4"))
		orb(head, Vector3(side * 0.224, 0.027, -0.337), Vector3(0.125, 0.205, 0.056), Color("163340"), 0.2)
		orb(head, Vector3(side * 0.212, 0.071, -0.362), Vector3(0.047, 0.064, 0.025), Color.WHITE, 0.12)
		orb(head, Vector3(side * 0.29, -0.12, -0.27), Vector3(0.14, 0.075, 0.055), Color("efae50"))
	var beak = orb(head, Vector3(0, -0.115, -0.43), Vector3(0.33, 0.19, 0.38), Color("e77c26"), 0.4)
	beak.rotation_degrees.x = -10
	orb(head, Vector3(0, -0.185, -0.435), Vector3(0.28, 0.07, 0.29), Color("a94d22"))
	for i in range(5):
		var f = float(i - 2)
		feather(head, Vector3(f * 0.075, 0.20, 0.07), Vector3(f * 0.13, 0.71 - absf(f) * 0.09, 0.19 + absf(f) * 0.06), 0.13, Color("ffcf48").lightened(i * 0.025))
	for side in [-1.0, 1.0]:
		var wing = Node3D.new()
		wing.position = Vector3(side * 0.36, 1.1, 0.04)
		body.add_child(wing)
		limbs["hero_wing_l" if side < 0 else "hero_wing_r"] = wing
		orb(wing, Vector3(side * 0.045, -0.12, 0), Vector3(0.23, 0.48, 0.56), Color("e9ac2d"))
		for i in range(5):
			var f = float(i)
			feather(wing, Vector3(side * 0.08, 0.02, -0.17 + f * 0.08), Vector3(side * (0.19 + f * 0.015), -0.47 + f * 0.018, -0.11 + f * 0.12), 0.092, Color("ffe17a").darkened(f * 0.035))
		var foot = Node3D.new()
		foot.position = Vector3(side * 0.2, 0.0, 0.02)
		root.add_child(foot)
		limbs["hero_foot_l" if side < 0 else "hero_foot_r"] = foot
		limb(foot, Vector3(0, 0.48, 0), Vector3(0, 0.14, -0.04), 0.066, Color("d8872c"))
		for toe in range(3):
			var spread = float(toe - 1) * 0.095
			limb(foot, Vector3(0, 0.10, -0.035), Vector3(spread, 0.075, -0.32 + absf(spread) * 0.4), 0.043, Color("d88b36"))
			orb(foot, Vector3(spread, 0.075, -0.32 + absf(spread) * 0.4), Vector3(0.063, 0.05, 0.12), Color("fff0bd"))
	for i in range(5):
		var f = float(i - 2)
		feather(body, Vector3(0, 0.77, 0.3), Vector3(f * 0.18, 1.33 - absf(f) * 0.10, 0.95), 0.15, Color("e9ad26").lightened(i * 0.035))
	return root

func make_moogle() -> Node3D:
	var root = Node3D.new()
	root.name = "Mog"
	shadow(root, 1.0)
	var body = Node3D.new()
	root.add_child(body)
	limbs.mog_body = body
	orb(body, Vector3(0, 0.49, 0), Vector3(0.53, 0.66, 0.45), Color("e7d9c1"))
	orb(body, Vector3(0, 0.88, -0.04), Vector3(0.66, 0.57, 0.56), Color("fff3dd"))
	for side in [-1.0, 1.0]:
		var ear = orb(body, Vector3(side * 0.24, 1.13, 0), Vector3(0.18, 0.24, 0.14), Color("eedac3"))
		ear.rotation_degrees.z = side * -21
		var inner = orb(body, Vector3(side * 0.24, 1.14, -0.05), Vector3(0.09, 0.14, 0.06), Color("d79c9e"))
		inner.rotation_degrees.z = side * -21
		orb(body, Vector3(side * 0.135, 0.91, -0.29), Vector3(0.05, 0.08, 0.03), Color("44323b"))
		orb(body, Vector3(side * 0.31, 0.48, -0.04), Vector3(0.17, 0.26, 0.18), Color("f6e7cd"))
		orb(body, Vector3(side * 0.15, 0.13, -0.12), Vector3(0.20, 0.16, 0.27), Color("c99785"))
		feather(body, Vector3(side * 0.20, 0.65, 0.13), Vector3(side * 0.67, 0.95, 0.25), 0.20, Color("aa3a46"))
	block(body, Vector3(0, 0.68, -0.02), Vector3(0.51, 0.09, 0.42), material(Color("b53946")), 0.03)
	feather(body, Vector3(0.08, 0.70, 0.22), Vector3(0.32, 0.55, 0.35), 0.10, Color("bc3c46"))
	orb(body, Vector3(0, 0.82, -0.33), Vector3(0.15, 0.12, 0.11), Color("d26b77"))
	limb(body, Vector3(0, 1.12, 0), Vector3(0.1, 1.54, 0.06), 0.025, Color("44313d"))
	orb(body, Vector3(0.1, 1.56, 0.06), Vector3(0.29, 0.29, 0.29), Color("e3bb3a"))
	return root

func make_goblin() -> Node3D:
	var root = Node3D.new()
	root.name = "Blue_goblin"
	shadow(root, 1.3)
	var body = Node3D.new()
	root.add_child(body)
	limbs.goblin_body = body
	var blue = Color("3e6fa2")
	orb(body, Vector3(0, 0.77, 0), Vector3(0.82, 0.96, 0.63), blue)
	orb(body, Vector3(0, 1.37, -0.05), Vector3(0.69, 0.65, 0.64), blue.lightened(0.06))
	orb(body, Vector3(0, 1.22, -0.3), Vector3(0.48, 0.28, 0.26), Color("5d87af"))
	for side in [-1.0, 1.0]:
		feather(body, Vector3(side * 0.27, 1.42, 0), Vector3(side * 0.76, 1.58, 0.06), 0.19, blue)
		orb(body, Vector3(side * 0.17, 1.46, -0.32), Vector3(0.20, 0.095, 0.07), Color("f07453"), 0.35)
		var brow = block(body, Vector3(side * 0.16, 1.53, -0.29), Vector3(0.26, 0.10, 0.10), material(blue.darkened(0.2)), 0.025)
		brow.rotation_degrees.z = side * 14
		orb(body, Vector3(side * 0.38, 1.00, 0), Vector3(0.29, 0.56, 0.33), blue)
		orb(body, Vector3(side * 0.44, 0.67, -0.10), Vector3(0.26, 0.30, 0.26), blue.lightened(0.04))
		orb(body, Vector3(side * 0.22, 0.30, 0), Vector3(0.26, 0.47, 0.29), blue.darkened(0.1))
		orb(body, Vector3(side * 0.22, 0.10, -0.13), Vector3(0.32, 0.16, 0.44), Color("353840"))
		cone(body, Vector3(side * 0.14, 1.16, -0.41), 0.045, 0.12, Color("f6e5bd"))
	block(body, Vector3(0, 0.57, 0), Vector3(0.84, 0.14, 0.66), material(Color("75694c")), 0.04)
	block(body, Vector3(0, 0.37, -0.21), Vector3(0.57, 0.38, 0.20), material(Color("5c7051")), 0.04)
	block(body, Vector3(0, 0.58, -0.36), Vector3(0.19, 0.16, 0.07), material(Color("cfad64"), 0.3, 0.65), 0.025)
	limb(body, Vector3(-0.53, 0.68, 0), Vector3(-0.7, 1.56, 0.10), 0.055, Color("674b33"))
	orb(body, Vector3(-0.71, 1.54, 0.10), Vector3(0.37, 0.43, 0.36), Color("795b3d"))
	return root

func make_texture(base: Color, wall: bool) -> Dictionary:
	var size_value: int = 256
	var image = Image.create(size_value, size_value, false, Image.FORMAT_RGB8)
	var normal_image = Image.create(size_value, size_value, false, Image.FORMAT_RGB8)
	var noise = FastNoiseLite.new()
	noise.seed = 171 if wall else 249
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.frequency = 0.065
	noise.fractal_octaves = 4
	var heights = PackedFloat32Array()
	heights.resize(size_value * size_value)
	for y in range(size_value):
		for x in range(size_value):
			var n: float = noise.get_noise_2d(x, y)
			var fine: float = noise.get_noise_2d(x * 4.1, y * 4.1)
			var shade: float = 0.80 + n * 0.38 + fine * 0.12
			var grout: float = 1.0
			if wall:
				var row: int = int(y / 64)
				var px: float = fposmod(float(x + (row % 2) * 64), 128.0)
				var py: float = fposmod(float(y), 64.0)
				grout = smoothstep(0.5, 4.5, minf(minf(px, 128.0 - px), minf(py, 64.0 - py)))
			else:
				var warp: float = noise.get_noise_2d(x * 0.6, y * 0.6) * 6.0
				var px: float = fposmod(x + warp, 128.0)
				var py: float = fposmod(y + warp, 128.0)
				grout = smoothstep(1.0, 5.5, minf(minf(px, 128.0 - px), minf(py, 128.0 - py)))
			var color = base * shade
			color = Color("202d34").lerp(color, 0.30 + grout * 0.70)
			if n > 0.20 and fine > 0.04:
				color = color.lerp(Color("73855e"), 0.20 if current_floor == 1 else 0.03)
			image.set_pixel(x, y, color)
			heights[y * size_value + x] = n * 0.18 + fine * 0.035 + grout * 0.22
	for y in range(size_value):
		for x in range(size_value):
			var dx: float = heights[y * size_value + posmod(x + 1, size_value)] - heights[y * size_value + posmod(x - 1, size_value)]
			var dy: float = heights[posmod(y + 1, size_value) * size_value + x] - heights[posmod(y - 1, size_value) * size_value + x]
			var n = Vector3(-dx * 2.5, -dy * 2.5, 1.0).normalized()
			normal_image.set_pixel(x, y, Color(n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5))
	return {"albedo": ImageTexture.create_from_image(image), "normal": ImageTexture.create_from_image(normal_image)}

func stone_material(base: Color, wall: bool) -> StandardMaterial3D:
	var key = "%d|%s|%s" % [current_floor, wall, base]
	if stone_cache.has(key):
		return stone_cache[key]
	var theme: String = TILE_THEMES[clampi(current_floor - 1, 0, 2)]
	var texture_path = "res://assets/tiles/%s/%s" % [theme, "wall" if wall else "floor"]
	var texture_data: Dictionary
	if ResourceLoader.exists(texture_path + ".png") and ResourceLoader.exists(texture_path + "_normal.png"):
		texture_data = {"albedo": load(texture_path + ".png"), "normal": load(texture_path + "_normal.png")}
	else:
		texture_data = make_texture(base, wall)
	var mat = StandardMaterial3D.new()
	mat.albedo_texture = texture_data.albedo
	mat.normal_enabled = true
	mat.normal_texture = texture_data.normal
	mat.normal_scale = 0.55
	mat.roughness = 0.90
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	stone_cache[key] = mat
	return mat

func build_floor(sim) -> void:
	clear_effects()
	current_floor = sim.floor_number
	current_seed = sim.run_seed
	if is_instance_valid(scenery):
		remove_child(scenery)
		scenery.queue_free()
	flames.clear()
	lights.clear()
	motes.clear()
	scenery = Node3D.new()
	scenery.name = "Dungeon_floor_" + str(current_floor)
	add_child(scenery)
	var colors = FLOOR_COLORS
	var wall_colors = WALL_COLORS
	accent = [Color("7ce1bb"), Color("7fceff"), Color("f0a56b")][clampi(current_floor - 1, 0, 2)]
	tile_material = stone_material(colors[clampi(current_floor - 1, 0, 2)], false)
	tile_material.vertex_color_use_as_albedo = true
	wall_material = stone_material(wall_colors[clampi(current_floor - 1, 0, 2)], true)
	var rng = RandomNumberGenerator.new()
	rng.seed = sim.run_seed + current_floor * 7919
	block(scenery, Vector3(6 * TILE, -0.58, 5 * TILE), Vector3(20.0, 0.95, 17.0), material(Color("253640")), 0.3)
	var floor_multimesh = MultiMesh.new()
	floor_multimesh.transform_format = MultiMesh.TRANSFORM_3D
	floor_multimesh.use_colors = true
	floor_multimesh.mesh = bevel_mesh(Vector3(1.415, 0.22, 1.415), 0.055)
	floor_multimesh.instance_count = 13 * 11
	floor_batch = MultiMeshInstance3D.new()
	floor_batch.name = "Batched_stone_tiles"
	floor_batch.multimesh = floor_multimesh
	floor_batch.material_override = tile_material
	scenery.add_child(floor_batch)
	for y in range(11):
		for x in range(13):
			var p = Vector3(x * TILE, -0.11, y * TILE)
			var cell = Vector2i(x, y)
			var tint = Color.WHITE * rng.randf_range(0.83, 1.12)
			var rotation_value: float = float(rng.randi_range(0, 3)) * PI * 0.5
			floor_multimesh.set_instance_transform(y * 13 + x, Transform3D(Basis(Vector3.UP, rotation_value), p))
			floor_multimesh.set_instance_color(y * 13 + x, tint)
			if sim.is_wall(cell):
				var foreground: bool = x == 12 or y == 10
				var rows: int = 1 if foreground else 3
				if x > 1 and x < 11 and y > 1 and y < 9:
					rows = 2
				for row in range(rows):
					var rock = block(scenery, p + Vector3(rng.randf_range(-0.04, 0.04), 0.35 + row * 0.46, rng.randf_range(-0.04, 0.04)), Vector3(1.42 - row * 0.035, 0.47, 1.42 - row * 0.025), wall_material, 0.10)
					rock.rotation.y = rng.randf_range(-0.035, 0.035)
				if rng.randf() < 0.5:
					var cap = block(scenery, p + Vector3(0.20, 0.19 + rows * 0.46, -0.10), Vector3(0.9, 0.12, 0.8), material(wall_colors[current_floor - 1].lightened(0.07)), 0.07)
					cap.rotation.y = rng.randf_range(-0.15, 0.15)
			else:
				if rng.randf() < 0.30:
					pebbles(p, rng)
				if rng.randf() < 0.15 and cell != sim.player and cell != sim.item and cell != sim.stairs:
					growth(p, rng)
	# Foreground details and wall torches establish depth without hiding the play area.
	var torch_cells: Dictionary = {}
	for preferred in [Vector2i(1, 2), Vector2i(5, 1), Vector2i(10, 2), Vector2i(1, 7), Vector2i(10, 8)]:
		var cell = torch_cell(sim, preferred, torch_cells)
		torch_cells[cell] = true
		make_torch(scenery, world_position(cell) + Vector3(-0.42, 0, -0.42))
	make_portal(world_position(sim.stairs))
	bottle = make_bottle()
	scenery.add_child(bottle)
	bottle.position = world_position(sim.item)
	batch_static_scenery()
	for i in range(32):
		var mote = orb(scenery, Vector3(rng.randf_range(1.0, 16.0), rng.randf_range(0.3, 3.0), rng.randf_range(1.0, 13.0)), Vector3.ONE * rng.randf_range(0.015, 0.035), accent, 0.6, 1.6)
		mote.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		motes.append({"node": mote, "origin": mote.position, "phase": rng.randf_range(0, TAU)})
	if current_floor == 2:
		for cell in [Vector2i(1, 5), Vector2i(6, 9), Vector2i(11, 5), Vector2i(5, 1)]:
			crystals(world_position(cell), rng)
	apply_psx_materials(self)
	update_retro_lighting()

func world_position(cell: Vector2i) -> Vector3:
	return Vector3(cell.x * TILE, 0, cell.y * TILE)

func batch_static_scenery() -> void:
	# Only direct, static children: animated flames, bottle, actors and motes stay separate.
	var groups: Dictionary = {}
	static_meshes_batched = 0
	static_batches = 0
	for child in scenery.get_children():
		if child is MeshInstance3D:
			var key = "%d|%d|%d" % [child.mesh.get_instance_id(), child.material_override.get_instance_id(), child.cast_shadow]
			if not groups.has(key):
				groups[key] = []
			groups[key].append(child)
	for group in groups.values():
		if group.size() < 3:
			continue
		var multimesh = MultiMesh.new()
		multimesh.transform_format = MultiMesh.TRANSFORM_3D
		multimesh.mesh = group[0].mesh
		multimesh.instance_count = group.size()
		var batch = MultiMeshInstance3D.new()
		batch.name = "Static_masonry_batch_" + str(static_batches)
		batch.multimesh = multimesh
		batch.material_override = group[0].material_override
		batch.cast_shadow = group[0].cast_shadow
		scenery.add_child(batch)
		for i in range(group.size()):
			var item: MeshInstance3D = group[i]
			multimesh.set_instance_transform(i, item.transform)
			scenery.remove_child(item)
			item.queue_free()
		static_batches += 1
		static_meshes_batched += group.size()

func retro_material(source: StandardMaterial3D) -> ShaderMaterial:
	var key: int = source.get_instance_id()
	if psx_material_cache.has(key):
		return psx_material_cache[key]
	var transparent: bool = source.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED
	var two_sided: bool = source.cull_mode == BaseMaterial3D.CULL_DISABLED
	var variant: String = "%s|%s" % [transparent, two_sided]
	if not shader_variants.has(variant):
		var shader: Shader = PSX_SHADER
		if transparent or two_sided:
			shader = Shader.new()
			shader.code = PSX_SHADER.code.replace("render_mode unshaded, cull_back;", "render_mode unshaded, cull_disabled;" if two_sided else "render_mode unshaded, cull_back;")
			if transparent:
				shader.code = shader.code.replace("// PSX_ALPHA_VARIANT: transparent effects insert ALPHA here; opaque assets do not.", "ALPHA = albedo_color.a;")
		shader_variants[variant] = shader
	var mat = ShaderMaterial.new()
	mat.shader = shader_variants[variant]
	mat.set_shader_parameter("albedo_color", source.albedo_color)
	mat.set_shader_parameter("use_texture", source.albedo_texture != null)
	if source.albedo_texture != null:
		mat.set_shader_parameter("albedo_texture", source.albedo_texture)
	mat.set_shader_parameter("use_vertex_color", source.vertex_color_use_as_albedo)
	mat.set_shader_parameter("snap_resolution", internal_resolution)
	mat.set_shader_parameter("jitter_strength", jitter_strength)
	mat.set_shader_parameter("affine_strength", affine_strength)
	if source.emission_enabled:
		mat.set_shader_parameter("emission_color", source.emission)
		mat.set_shader_parameter("emission_strength", source.emission_energy_multiplier)
	psx_material_cache[key] = mat
	set_material_lights(mat)
	return mat

func apply_psx_materials(node: Node) -> void:
	if (node is MeshInstance3D or node is MultiMeshInstance3D) and node.material_override is StandardMaterial3D:
		node.material_override = retro_material(node.material_override)
	for child in node.get_children():
		apply_psx_materials(child)

func set_material_lights(mat: ShaderMaterial) -> void:
	var positions = PackedVector3Array()
	for light in lights:
		positions.append(light.global_position)
	while positions.size() < 5:
		positions.append(Vector3.ZERO)
	mat.set_shader_parameter("point_light_positions", positions)
	mat.set_shader_parameter("point_light_count", mini(lights.size(), 5))

func update_retro_lighting() -> void:
	for mat in psx_material_cache.values():
		set_material_lights(mat)

func set_retro_options(resolution: Vector2, jitter: float = 0.65, affine: float = 1.0) -> void:
	internal_resolution = resolution
	jitter_strength = clampf(jitter, 0.0, 1.0)
	affine_strength = clampf(affine, 0.0, 1.0)
	for mat in psx_material_cache.values():
		mat.set_shader_parameter("snap_resolution", resolution)
		mat.set_shader_parameter("jitter_strength", jitter_strength)
		mat.set_shader_parameter("affine_strength", affine_strength)

func clear_effects() -> void:
	for effect in effects:
		if is_instance_valid(effect.node):
			effect.node.get_parent().remove_child(effect.node)
			effect.node.queue_free()
	effects.clear()

func torch_cell(sim, preferred: Vector2i, used: Dictionary) -> Vector2i:
	var best = Vector2i(-1, -1)
	var best_score: int = 1000000
	for y in range(1, 10):
		for x in range(1, 12):
			var cell = Vector2i(x, y)
			if sim.is_wall(cell) or used.has(cell) or cell in [sim.player, sim.follower, sim.enemy, sim.item, sim.stairs]:
				continue
			var near_wall: bool = false
			for d in [Vector2i.UP, Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT]:
				near_wall = near_wall or sim.is_wall(cell + d)
			var score: int = absi(x - preferred.x) + absi(y - preferred.y) + (0 if near_wall else 20)
			if score < best_score:
				best = cell
				best_score = score
	return best

func pebbles(pos: Vector3, rng: RandomNumberGenerator) -> void:
	for i in range(rng.randi_range(1, 3)):
		var rock = block(scenery, pos + Vector3(rng.randf_range(-0.55, 0.55), 0.035, rng.randf_range(-0.55, 0.55)), Vector3(snappedf(rng.randf_range(0.10, 0.24), 0.04), 0.08, snappedf(rng.randf_range(0.10, 0.20), 0.04)), material(Color("616e6d")), 0.025)
		rock.rotation.y = rng.randf_range(0, TAU)

func growth(pos: Vector3, rng: RandomNumberGenerator) -> void:
	var patch = pos + Vector3(rng.randf_range(-0.45, 0.45), 0, rng.randf_range(-0.45, 0.45))
	if current_floor == 2:
		crystals(patch, rng, 0.45)
		return
	for i in range(4):
		var delta = Vector3(rng.randf_range(-0.18, 0.18), 0, rng.randf_range(-0.18, 0.18))
		limb(scenery, patch + delta + Vector3(0, 0.03, 0), patch + delta + Vector3(0.06, rng.randf_range(0.15, 0.30), 0.01), 0.014, Color("7c9974"))
	if rng.randf() < 0.65:
		for i in range(2):
			var p = patch + Vector3(i * 0.14, 0, 0)
			limb(scenery, p, p + Vector3(0, 0.15 + i * 0.05, 0), 0.024, Color("b9bca2"))
			var cap = orb(scenery, p + Vector3(0, 0.17 + i * 0.05, 0), Vector3(0.20, 0.11, 0.20), accent)
			cap.material_override = material(accent, 0.55, 0, 0.35)

func crystals(pos: Vector3, rng: RandomNumberGenerator, factor: float = 1.0) -> void:
	for i in range(3):
		var height: float = rng.randf_range(0.45, 0.95) * factor
		var crystal = cone(scenery, pos + Vector3(i * 0.15 - 0.15, height * 0.5, i * 0.05), height * 0.18, height, accent)
		crystal.rotation_degrees.z = (i - 1) * 16
		crystal.material_override = material(accent, 0.26, 0.15, 0.5)

func make_torch(parent: Node3D, pos: Vector3) -> void:
	var root = Node3D.new()
	root.position = pos
	parent.add_child(root)
	block(root, Vector3(0, 0.16, 0), Vector3(0.38, 0.3, 0.38), wall_material, 0.06)
	limb(root, Vector3(0, 0.28, 0), Vector3(0, 1.18, 0), 0.065, Color("4d382c"))
	cone(root, Vector3(0, 1.17, 0), 0.19, 0.17, Color("79694d"), 0.22)
	var flame = Node3D.new()
	flame.position = Vector3(0, 1.43, 0)
	root.add_child(flame)
	var outer = orb(flame, Vector3.ZERO, Vector3(0.22, 0.46, 0.22), Color("f9a249"))
	outer.material_override = material(Color("ffae4a"), 0.7, 0, 2.0)
	var inner = orb(flame, Vector3(0, -0.06, 0), Vector3(0.14, 0.27, 0.14), Color("fff1a6"))
	inner.material_override = material(Color("fff0a6"), 0.6, 0, 2.5)
	flames.append(flame)
	var light = OmniLight3D.new()
	light.position = Vector3(0, 1.75, 0)
	light.light_color = Color("ffbd70")
	light.light_energy = 0.85
	light.visible = false
	light.omni_range = 4.6
	root.add_child(light)
	lights.append(light)

func make_portal(pos: Vector3) -> void:
	var root = Node3D.new()
	root.name = "Stairway"
	root.position = pos
	scenery.add_child(root)
	for i in range(4):
		block(root, Vector3(0, 0.06 + i * 0.08, 0.40 - i * 0.22), Vector3(1.05, 0.13, 0.32), wall_material, 0.035)
	for side in [-1.0, 1.0]:
		block(root, Vector3(side * 0.59, 0.78, -0.4), Vector3(0.24, 1.55, 0.30), wall_material)
		block(root, Vector3(side * 0.59, 1.48, -0.4), Vector3(0.36, 0.17, 0.40), material(Color("9aa7a2")))
		for i in range(3):
			block(root, Vector3(side * 0.59, 0.55 + i * 0.26, -0.565), Vector3(0.08, 0.12, 0.025), material(accent, 0.4, 0, 1.4), 0.01)
	block(root, Vector3(0, 1.63, -0.4), Vector3(1.52, 0.24, 0.42), wall_material, 0.10)
	var portal_mat = StandardMaterial3D.new()
	portal_mat.albedo_color = Color(accent, 0.37)
	portal_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	portal_mat.emission_enabled = true
	portal_mat.emission = accent
	portal_mat.emission_energy_multiplier = 0.8
	block(root, Vector3(0, 0.97, -0.46), Vector3(0.95, 1.35, 0.03), portal_mat, 0.0)
	var light = OmniLight3D.new()
	light.position = Vector3(0, 0.9, 0)
	light.light_color = accent
	light.light_energy = 1.2
	light.visible = false
	light.omni_range = 3.8
	root.add_child(light)

func make_bottle() -> Node3D:
	var root = Node3D.new()
	root.name = "Healing_dew"
	shadow(root, 0.65)
	var body = orb(root, Vector3(0, 0.26, 0), Vector3(0.26, 0.36, 0.26), Color("70c9b4"), 0.15)
	body.material_override = material(Color("64beac"), 0.17, 0.18, 0.15)
	cone(root, Vector3(0, 0.46, 0), 0.066, 0.15, Color("b8e6d6"), 0.066)
	cone(root, Vector3(0, 0.55, 0), 0.075, 0.08, Color("b58d55"), 0.075)
	var ring = TorusMesh.new()
	ring.inner_radius = 0.24
	ring.outer_radius = 0.26
	ring.rings = 16
	ring.ring_segments = 12
	instance(root, ring, Vector3(0, 0.035, 0), material(Color("d2c596"), 0.5, 0.3, 0.4))
	return root

func sync(sim, instant: bool = false) -> void:
	if current_floor != sim.floor_number or current_seed != sim.run_seed:
		build_floor(sim)
		instant = true
	hero_target = world_position(sim.player)
	companion_target = world_position(sim.follower)
	goblin_target = world_position(sim.enemy)
	facing_angle = atan2(-float(sim.facing.x), -float(sim.facing.y))
	if instant:
		clear_effects()
		last_hp = sim.hp
		last_enemy_hp = sim.enemy_hp
		strike = 0.0
		squash = 0.0
		hero.position = hero_target
		companion.position = companion_target
		goblin.position = goblin_target
		hero.rotation.y = facing_angle
		focus = hero_target + Vector3(1.7, 1.4, 0.7)
		camera.position = focus + Vector3(10, 13, 12)
		camera.look_at(focus)
	if sim.enemy_hp < last_enemy_hp:
		strike = 1.0
		burst(goblin.position + Vector3(0, 0.9, 0), Color("ffe1a1"), 11)
	if sim.hp < last_hp:
		squash = 1.0
		burst(hero.position + Vector3(0, 0.8, 0), Color("f59977"), 9)
	if sim.hp > last_hp:
		burst(hero.position + Vector3(0, 0.5, 0), Color("8ff0ba"), 16)
	last_hp = sim.hp
	last_enemy_hp = sim.enemy_hp
	goblin.visible = sim.enemy_hp > 0
	bottle.visible = sim.item.x >= 0
	if bottle.visible:
		bottle.position = world_position(sim.item)

func burst(pos: Vector3, color: Color, count: int) -> void:
	for i in range(count):
		var part = orb(self, pos, Vector3.ONE * 0.065, color, 0.4, 1.1)
		part.material_override = retro_material(part.material_override)
		part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var angle: float = float(i) * TAU / count
		effects.append({"node": part, "velocity": Vector3(cos(angle) * 1.4, 1.7 + float(i % 4) * 0.25, sin(angle) * 1.4), "life": 0.65})

func _process(delta: float) -> void:
	if not is_instance_valid(hero):
		return
	if preview_mode:
		delta = 1.0 / 60.0
	clock += delta
	var moving: float = clampf(hero.position.distance_to(hero_target) * 2.5, 0.0, 1.0)
	hero.position = hero.position.lerp(hero_target, 1.0 - exp(-delta * 13.0))
	companion.position = companion.position.lerp(companion_target, 1.0 - exp(-delta * 10.0))
	goblin.position = goblin.position.lerp(goblin_target, 1.0 - exp(-delta * 11.0))
	hero.rotation.y = lerp_angle(hero.rotation.y, facing_angle, 1.0 - exp(-delta * 14.0))
	var goblin_direction = hero.position - goblin.position
	if goblin_direction.length() > 0.1:
		goblin.rotation.y = lerp_angle(goblin.rotation.y, atan2(-goblin_direction.x, -goblin_direction.z), delta * 7.0)
	var follow_direction = hero.position - companion.position
	companion.rotation.y = lerp_angle(companion.rotation.y, atan2(-follow_direction.x, -follow_direction.z), delta * 5.0)
	strike = maxf(0.0, strike - delta * 4.0)
	squash = maxf(0.0, squash - delta * 5.0)
	limbs.hero_body.position.y = sin(clock * 2.7) * 0.015 + absf(sin(clock * 13.0)) * 0.09 * moving
	limbs.hero_head.rotation.x = sin(clock * 2.0) * 0.035 - strike * 0.25
	limbs.hero_body.rotation.x = -strike * 0.32
	hero.scale = Vector3(1.0 + squash * 0.10, 1.0 - squash * 0.12, 1.0 + squash * 0.10)
	var wing_swing: float = sin(clock * 2.7) * 0.045 + moving * sin(clock * 13.0) * 0.16 + strike * 0.6
	limbs.hero_wing_l.rotation.z = -wing_swing
	limbs.hero_wing_r.rotation.z = wing_swing
	limbs.hero_foot_l.rotation.x = sin(clock * 13.0 - PI * 0.5) * 0.62 * moving
	limbs.hero_foot_r.rotation.x = sin(clock * 13.0 + PI * 0.5) * 0.62 * moving
	limbs.mog_body.position.y = 0.06 + sin(clock * 3.1) * 0.045
	limbs.goblin_body.position.y = sin(clock * 2.3) * 0.025
	var wanted_focus = hero.position + Vector3(1.7, 1.4, 0.7)
	focus = focus.lerp(wanted_focus, 1.0 - exp(-delta * 4.0))
	camera.position = focus + Vector3(10, 13, 12)
	for i in range(flames.size()):
		var wave: float = 1.0 + sin(clock * 13.0 + i * 1.7) * 0.10 + sin(clock * 23.0) * 0.04
		flames[i].scale = Vector3(1.0 / wave, wave, 1.0 / wave)
		lights[i].light_energy = 0.85 + sin(clock * 11.0 + i) * 0.10
	for mote in motes:
		mote.node.position = mote.origin + Vector3(sin(clock * 0.4 + mote.phase) * 0.2, sin(clock * 0.7 + mote.phase) * 0.2, 0)
	for i in range(effects.size() - 1, -1, -1):
		var effect = effects[i]
		effect.life -= delta
		if effect.life <= 0:
			effect.node.queue_free()
			effects.remove_at(i)
		else:
			var velocity: Vector3 = effect.velocity
			velocity.y -= delta * 3.2
			effect.velocity = velocity
			effect.node.position += velocity * delta
			effect.node.scale = Vector3.ONE * maxf(0.05, effect.life / 0.65)

func enemy_screen_position() -> Vector2:
	return camera.unproject_position(goblin.position + Vector3(0, 2.05, 0))
