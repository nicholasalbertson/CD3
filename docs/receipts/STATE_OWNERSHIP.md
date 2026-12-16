# State ownership table (ticket 1.01)

Class: **settled** must persist in mid-run snapshots · **derived** may rebuild · **presentation** never in save.

| Field | Class | Notes |
| --- | --- | --- |
| save.profile (level/xp/stats/gold/bag/storage/lumi/best/story/seen/tut/cleared) | settled | Envelope `profile` |
| mode, depth, turn, hunger, runId | settled | Run snapshot |
| seed, rng.state, nextId | settled | Exact resume |
| map.tiles, roomAt, rooms, stairs, bossStairs, start, boss, beacon | settled | Full dungeon map |
| seen fog bitmask | settled | Exploration |
| hero / lumi / enemies / items | settled | Including strikeTile, aware, bossTurns |
| log (tail) | settled | Last 40 lines only |
| views, meshes, audio, menus, cut, timeline, CSS | presentation | Rebuild on load |
| InstancedMesh matrices, particle buffers | derived | From map/entities |
| Camera / HUD / pad | presentation | |

Write sites (sim meaning only): XP on kill, descend/enterFloor, escape/charm, faintReset, bossDown/recordWarden, bag shop/storage, story.resolve, tut steps, persist() after `act()` settle.
