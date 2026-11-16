extends RefCounted
## All tables are authored balance estimates. JSON is shipped in every export.
static func load_balance() -> Dictionary:
	var raw: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/balance.json"))
	assert(raw is Dictionary and int(raw.get("schema", 0)) == 1, "Invalid balance data")
	for key in ["rules", "progression", "costs", "enemies", "items", "training", "npcs"]:
		assert(raw.get(key) is Dictionary, "Missing balance table: " + key)
	for dungeon in raw.dungeons:
		var dimensions: Array = dungeon.size
		dungeon.size = Vector2i(int(dimensions[0]), int(dimensions[1]))
	for row in raw.shop:
		assert(raw.items.has(str(row[0])), "Unknown shop item")
	for dungeon in raw.dungeons:
		for kind in dungeon.pool:
			assert(raw.enemies.has(str(kind)), "Unknown dungeon enemy")
	return raw
