extends Node
## Procedurally synthesised sound: every effect and music loop is generated in
## code at runtime. No recorded or ripped audio is shipped (D07 provenance).
const RATE := 11025
const SETTINGS_PATH := "user://cd3_settings.json"
const SFX := {
	"step": [[220.0], 0.035, 0.18, "noise"], "hit": [[330.0, 180.0], 0.09, 0.5, "square"],
	"crit": [[520.0, 260.0, 130.0], 0.16, 0.6, "square"], "hurt": [[160.0, 90.0], 0.14, 0.55, "saw"],
	"swing": [[400.0, 300.0], 0.06, 0.25, "noise"], "death": [[240.0, 120.0, 60.0], 0.28, 0.5, "saw"],
	"pickup": [[660.0, 990.0], 0.09, 0.4, "sine"], "heal": [[440.0, 554.0, 659.0], 0.24, 0.4, "sine"],
	"levelup": [[523.0, 659.0, 784.0, 1047.0], 0.5, 0.45, "square"], "stairs": [[392.0, 330.0, 262.0], 0.3, 0.4, "sine"],
	"menu": [[700.0], 0.04, 0.3, "square"], "deny": [[150.0, 120.0], 0.12, 0.4, "square"],
	"telegraph": [[880.0, 880.0, 0.0, 880.0], 0.24, 0.45, "square"], "blast": [[90.0, 60.0, 40.0], 0.34, 0.7, "noise"],
	"book": [[300.0, 600.0, 1200.0], 0.3, 0.45, "saw"], "trap": [[200.0, 400.0, 200.0], 0.2, 0.5, "square"],
	"victory": [[523.0, 523.0, 659.0, 784.0, 1047.0, 1047.0], 0.9, 0.45, "square"],
	"defeat": [[330.0, 262.0, 220.0, 165.0], 0.9, 0.45, "saw"], "forge": [[900.0, 450.0, 900.0], 0.25, 0.45, "square"],
}
## Original looping motifs: [root Hz, scale steps, tempo bpm, waveform].
const MUSIC := {
	"town": [261.63, [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 5, 4, 2], 104.0, "sine"],
	"mysterious_dungeon": [146.83, [0, 3, 7, 3, 10, 7, 3, 2, 0, 3, 8, 3, 7, 5, 3, 2], 80.0, "square"],
	"crystal_depths": [196.0, [0, 7, 12, 14, 12, 7, 5, 7, 3, 7, 10, 15, 14, 10, 7, 5], 72.0, "sine"],
	"ember_sanctuary": [110.0, [0, 1, 5, 7, 8, 7, 5, 1, 0, 5, 8, 12, 11, 8, 5, 1], 96.0, "saw"],
}
var sfx_on: bool = true
var music_on: bool = true
var volume: float = 0.8
var streams: Dictionary = {}
var music_streams: Dictionary = {}
var voices: Array[AudioStreamPlayer] = []
var music_player: AudioStreamPlayer
var current_theme: String = ""
var next_voice: int = 0
var last_played: Dictionary = {}

func _ready() -> void:
	load_settings()
	for i in range(6):
		var p := AudioStreamPlayer.new()
		add_child(p)
		voices.append(p)
	music_player = AudioStreamPlayer.new()
	add_child(music_player)
	for name in SFX:
		var d: Array = SFX[name]
		streams[name] = _render(d[0], float(d[1]), float(d[2]), str(d[3]), false)
	apply_volume()

func _wave(kind: String, phase: float) -> float:
	match kind:
		"square": return 0.6 if fmod(phase, 1.0) < 0.5 else -0.6
		"saw": return (fmod(phase, 1.0) * 2.0 - 1.0) * 0.7
		"noise": return randf_range(-1.0, 1.0)
	return sin(phase * TAU)

func _render(freqs: Array, seconds: float, gain: float, kind: String, loop: bool) -> AudioStreamWAV:
	var count := int(seconds * RATE)
	var data := PackedByteArray()
	data.resize(count * 2)
	var phase := 0.0
	var seg: float = float(count) / float(freqs.size())
	for i in range(count):
		var idx: int = mini(freqs.size() - 1, int(i / seg))
		var freq: float = float(freqs[idx])
		phase += freq / RATE
		var local: float = fmod(float(i), seg) / seg
		var env: float = minf(1.0, local * 12.0) * (1.0 - local * (0.55 if loop else 1.0))
		if not loop:
			env *= 1.0 - float(i) / count * 0.4
		var v: float = (0.0 if freq <= 0.0 else _wave(kind, phase)) * env * gain
		data.encode_s16(i * 2, int(clampf(v, -1.0, 1.0) * 32000.0))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.stereo = false
	wav.data = data
	if loop:
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_end = count
	return wav

func play(name: String) -> void:
	if not sfx_on or not streams.has(name):
		return
	var now := Time.get_ticks_msec()
	if now - int(last_played.get(name, -1000)) < 45:
		return ## the same cue never stacks within one frame burst
	last_played[name] = now
	var p := voices[next_voice]
	next_voice = (next_voice + 1) % voices.size()
	p.stream = streams[name]
	p.play()

func set_theme(theme: String) -> void:
	if theme == current_theme:
		return
	current_theme = theme
	music_player.stop()
	if not music_on or not MUSIC.has(theme):
		return
	if not music_streams.has(theme):
		var m: Array = MUSIC[theme]
		var freqs: Array = []
		for step in m[1]:
			freqs.append(float(m[0]) * pow(2.0, float(step) / 12.0))
		music_streams[theme] = _render(freqs, float(m[1].size()) * 60.0 / float(m[2]), 0.22, str(m[3]), true)
	music_player.stream = music_streams[theme]
	music_player.play()

func apply_volume() -> void:
	var db: float = linear_to_db(maxf(0.0001, volume))
	for p in voices:
		p.volume_db = db
	music_player.volume_db = db - 9.0
	if not music_on:
		music_player.stop()
	elif not music_player.playing and current_theme != "":
		var keep := current_theme
		current_theme = ""
		set_theme(keep)

func handle_events(events: Array) -> void:
	for ev in events:
		match str(ev.type):
			"hit": play("crit" if ev.get("crit", false) else "hit")
			"hurt": play("hurt")
			"swing", "miss": play("swing")
			"death": play("death")
			"pickup", "equip", "eat": play("pickup")
			"heal", "rest": play("heal")
			"levelup": play("levelup")
			"stairs", "escape": play("stairs")
			"telegraph": play("telegraph")
			"blast": play("blast")
			"book": play("book")
			"trap", "house", "break": play("trap")
			"forge": play("forge")
			"victory": play("victory")
			"defeat": play("defeat")
			"step": play("step")

func load_settings() -> void:
	if not FileAccess.file_exists(SETTINGS_PATH):
		return
	var data = JSON.parse_string(FileAccess.get_file_as_string(SETTINGS_PATH))
	if typeof(data) == TYPE_DICTIONARY:
		sfx_on = bool(data.get("sfx", true))
		music_on = bool(data.get("music", true))
		volume = clampf(float(data.get("volume", 0.8)), 0.0, 1.0)

func save_settings() -> void:
	var f := FileAccess.open(SETTINGS_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"sfx": sfx_on, "music": music_on, "volume": volume}))
		f.close()
