// Ashlantern PSX: game rules with no rendering. Runs in the browser and in node tests.
// Turn-based dungeon crawl: every hero action is one turn, then the partner, then enemies.

export const WALL = 0, FLOOR = 1;
export const article = (n) => (/^[AEIOU]/i.test(n) ? 'an ' : 'a ') + n;

export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  return r;
}

export const DIRS8 = [
  [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1],
];

// ---------------------------------------------------------------- data

export const ITEMS = {
  bun: { name: 'Seed Bun', desc: 'Fills your belly by 40%.', kind: 'food', price: 20 },
  loaf: { name: 'Honey Loaf', desc: 'Fills your belly all the way.', kind: 'food', price: 60 },
  tonic: { name: 'Ember Tonic', desc: 'Restores 40 HP.', kind: 'heal', price: 40 },
  elixir: { name: 'Hearth Elixir', desc: 'Restores all HP.', kind: 'heal', price: 120 },
  spark: { name: 'Spark Stone', desc: 'Hits the nearest foe in sight for 25.', kind: 'throw', price: 30 },
  feather: { name: 'Warp Feather', desc: 'Blinks you to a random spot.', kind: 'warp', price: 30 },
  charm: { name: 'Hearth Charm', desc: 'Leaves the dungeon. You keep your bag.', kind: 'escape', price: 80 },
  oil: { name: 'Lamp Oil', desc: "Refills Lumi's SP by 30.", kind: 'sp', price: 35 },
};

export const SHOP_STOCK = ['bun', 'loaf', 'tonic', 'spark', 'oil', 'charm'];

export const ENEMIES = {
  cinderling: { name: 'Cinderling', hp: 9, atk: 4, def: 0, xp: 5, from: 1, to: 6 },
  bramble: { name: 'Bramblepod', hp: 13, atk: 5, def: 1, xp: 7, from: 2, to: 8 },
  mite: { name: 'Kiln Mite', hp: 11, atk: 6, def: 1, xp: 8, from: 3, to: 9 },
  glint: { name: 'Glint', hp: 15, atk: 7, def: 2, xp: 11, from: 5, to: 12 },
  shardling: { name: 'Shardling', hp: 22, atk: 8, def: 3, xp: 14, from: 6, to: 12 },
  ashhorn: { name: 'Ashhorn', hp: 34, atk: 11, def: 4, xp: 22, from: 9, to: 12 },
};

export const DUNGEON = [
  { name: 'Lantern Hollow', theme: 'stone', floors: [1, 4] },
  { name: 'Crystal Depths', theme: 'crystal', floors: [5, 8] },
  { name: 'Ember Sanctuary', theme: 'ember', floors: [9, 12] },
];
export const LAST_FLOOR = 12;

export function areaFor(depth) {
  return DUNGEON.find((d) => depth >= d.floors[0] && depth <= d.floors[1]) || DUNGEON[DUNGEON.length - 1];
}

export const SKILLS = [
  { id: 'glow', name: 'Glow', cost: 10, desc: 'Lumi heals you for 25 HP.' },
  { id: 'flare', name: 'Flare', cost: 15, desc: 'Burns every foe next to you or Lumi for 16.' },
  { id: 'beacon', name: 'Beacon', cost: 20, desc: 'Lights up the whole floor map.' },
];

// ---------------------------------------------------------------- maps

export function genFloor(depth, seed) {
  const r = makeRng(seed);
  const w = 52, h = 40;
  const tiles = new Uint8Array(w * h);
  const roomAt = new Int16Array(w * h).fill(-1);
  const gx = 4, gy = 3;
  const cw = Math.floor((w - 2) / gx), ch = Math.floor((h - 2) / gy);
  const cells = [];
  const rooms = [];
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const isRoom = r() < 0.8;
      const ox = 1 + i * cw, oy = 1 + j * ch;
      let room;
      if (isRoom) {
        const rw = r.int(5, cw - 3), rh = r.int(4, ch - 3);
        const rx = ox + r.int(1, cw - rw - 1), ry = oy + r.int(1, ch - rh - 1);
        room = { x: rx, y: ry, w: rw, h: rh, id: rooms.length };
        rooms.push(room);
        for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
          tiles[y * w + x] = FLOOR;
          roomAt[y * w + x] = room.id;
        }
      } else {
        const px = ox + r.int(2, cw - 3), py = oy + r.int(2, ch - 3);
        tiles[py * w + px] = FLOOR;
        room = { x: px, y: py, w: 1, h: 1, junction: true };
      }
      cells.push(room);
    }
  }
  if (rooms.length < 3) return genFloor(depth, seed + 101);
  const cellIdx = (i, j) => j * gx + i;
  const carve = (x, y) => { if (tiles[y * w + x] === WALL) tiles[y * w + x] = FLOOR; };
  const centerOf = (c) => [c.x + Math.floor(c.w / 2), c.y + Math.floor(c.h / 2)];
  const connect = (a, b) => {
    let [x0, y0] = centerOf(a);
    const [x1, y1] = centerOf(b);
    if (r() < 0.5) {
      while (x0 !== x1) { carve(x0, y0); x0 += Math.sign(x1 - x0); }
      while (y0 !== y1) { carve(x0, y0); y0 += Math.sign(y1 - y0); }
    } else {
      while (y0 !== y1) { carve(x0, y0); y0 += Math.sign(y1 - y0); }
      while (x0 !== x1) { carve(x0, y0); x0 += Math.sign(x1 - x0); }
    }
    carve(x1, y1);
  };
  // spanning tree over the cell grid, then a few loops
  const visited = new Set([0]);
  const edges = [];
  const frontier = [0];
  while (visited.size < cells.length) {
    const from = r.pick([...visited]);
    const i = from % gx, j = Math.floor(from / gx);
    const nbs = [];
    if (i > 0) nbs.push(cellIdx(i - 1, j));
    if (i < gx - 1) nbs.push(cellIdx(i + 1, j));
    if (j > 0) nbs.push(cellIdx(i, j - 1));
    if (j < gy - 1) nbs.push(cellIdx(i, j + 1));
    const open = nbs.filter((n) => !visited.has(n));
    if (!open.length) continue;
    const to = r.pick(open);
    visited.add(to);
    frontier.push(to);
    edges.push([from, to]);
  }
  for (let k = 0; k < 3; k++) {
    const a = r.int(0, cells.length - 1);
    const i = a % gx, j = Math.floor(a / gx);
    const b = i < gx - 1 ? cellIdx(i + 1, j) : j < gy - 1 ? cellIdx(i, j + 1) : -1;
    if (b >= 0) edges.push([a, b]);
  }
  for (const [a, b] of edges) connect(cells[a], cells[b]);

  const floorIn = (room) => [r.int(room.x, room.x + room.w - 1), r.int(room.y, room.y + room.h - 1)];
  const startRoom = r.pick(rooms);
  let stairRoom = r.pick(rooms);
  if (rooms.length > 1) while (stairRoom === startRoom) stairRoom = r.pick(rooms);
  const [sx, sy] = floorIn(startRoom);
  let [tx, ty] = floorIn(stairRoom);
  if (tx === sx && ty === sy) tx = stairRoom.x;
  const map = { w, h, tiles, roomAt, rooms, stairs: { x: tx, y: ty }, start: { x: sx, y: sy }, depth };
  return map;
}

export function genTown() {
  const w = 26, h = 20;
  const tiles = new Uint8Array(w * h).fill(FLOOR);
  const roomAt = new Int16Array(w * h).fill(0);
  const block = (x, y, bw, bh) => {
    for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) tiles[j * w + i] = WALL;
  };
  for (let i = 0; i < w; i++) { tiles[i] = WALL; tiles[(h - 1) * w + i] = WALL; }
  for (let j = 0; j < h; j++) { tiles[j * w] = WALL; tiles[j * w + w - 1] = WALL; }
  const props = [
    { type: 'house', id: 'shop', x: 3, y: 2, w: 5, h: 4, roof: 0x3d5fb0, label: 'Shop' },
    { type: 'house', id: 'store', x: 17, y: 2, w: 5, h: 4, roof: 0x5c8a3a, label: 'Storage' },
    { type: 'house', id: 'elder', x: 2, y: 12, w: 5, h: 4, roof: 0xb0402f, label: "Orrin's hut" },
    { type: 'tower', id: 'tower', x: 17, y: 11, w: 6, h: 6 },
    { type: 'rock', x: 11, y: 4, w: 1, h: 1 },
    { type: 'rock', x: 9, y: 13, w: 1, h: 1 },
    { type: 'tree', x: 1, y: 8, w: 1, h: 1 },
    { type: 'tree', x: 24, y: 8, w: 1, h: 1 },
    { type: 'well', x: 12, y: 9, w: 2, h: 2 },
  ];
  for (const p of props) block(p.x, p.y, p.w, p.h);
  // NPCs stand in front of their doors; the tower door is the dungeon entrance
  const npcs = [
    { id: 'shopkeep', kind: 'hedgehog', name: 'Bram', x: 5, y: 6 },
    { id: 'elder', kind: 'owl', name: 'Old Orrin', x: 7, y: 14 },
  ];
  const triggers = [
    { type: 'dungeon', x: 19, y: 16 },
    { type: 'dungeon', x: 20, y: 16 },
    { type: 'storage', x: 19, y: 5 },
  ];
  const paths = [];
  for (let i = 2; i < w - 2; i++) paths.push([i, 7], [i, 8]);
  for (let j = 6; j < 8; j++) paths.push([5, j], [19, j]);
  for (let j = 8; j < 18; j++) paths.push([15, j], [16, j]);
  for (let i = 15; i < 23; i++) paths.push([i, 17], [i, 18]);
  for (let j = 8; j < 15; j++) paths.push([8, j]);
  return {
    w, h, tiles, roomAt, rooms: [{ x: 1, y: 1, w: w - 2, h: h - 2, id: 0 }],
    props, npcs, triggers, paths, start: { x: 19, y: 18 }, town: true,
  };
}

export const isFloor = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === FLOOR;
export const roomOf = (map, x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? map.roomAt[y * map.w + x] : -1);

// ---------------------------------------------------------------- state

export function newSave() {
  return {
    level: 1, xp: 0, maxhp: 30, atk: 5, def: 2,
    gold: 100, bag: ['bun', 'tonic'], storage: [],
    lumi: { maxhp: 24, atk: 4, def: 2, sp: 30, maxsp: 55 },
    best: 0, seen: { intro: false },
  };
}

export function xpForLevel(lv) { return Math.floor(12 * lv * (lv + 1) / 2); }

let nextId = 1;
function makeEnemy(kind, x, y, depth) {
  const d = ENEMIES[kind];
  const scale = 1 + Math.max(0, depth - d.from) * 0.12;
  const hp = Math.round(d.hp * scale);
  return {
    id: nextId++, kind, team: 'foe', name: d.name, x, y, hp, maxhp: hp,
    atk: Math.round(d.atk * scale), def: d.def + Math.floor((depth - d.from) / 3),
    xp: Math.round(d.xp * scale), face: [0, 1], asleep: false,
  };
}

export function createGame(save, seed = Date.now()) {
  const g = {
    save, seed, rng: makeRng(seed), mode: 'town', depth: 0, turn: 0,
    map: genTown(), log: [], enemies: [], items: [], seen: null,
    hero: null, lumi: null, hunger: 100, runId: 0,
  };
  enterTown(g, null);
  return g;
}

function placeHeroAndLumi(g, x, y) {
  const s = g.save;
  const keepHp = g.hero && g.mode === 'dungeon' && g.depth > 1 ? g.hero.hp : s.maxhp;
  g.hero = { id: 0, kind: 'hero', team: 'ally', name: 'Ember', x, y, hp: Math.min(keepHp, s.maxhp), maxhp: s.maxhp, atk: s.atk, def: s.def, face: [0, 1] };
  const lhp = g.lumi && g.mode === 'dungeon' && g.depth > 1 ? Math.max(1, g.lumi.hp) : s.lumi.maxhp;
  const spot = freeNeighbour(g, x, y) || { x, y };
  g.lumi = { id: -1, kind: 'lumi', team: 'ally', name: 'Lumi', x: spot.x, y: spot.y, hp: lhp, maxhp: s.lumi.maxhp, atk: s.lumi.atk, def: s.lumi.def, face: [0, 1], down: false };
}

export function enterTown(g, reason) {
  g.mode = 'town';
  g.depth = 0;
  g.map = genTown();
  g.enemies = [];
  g.items = [];
  g.hunger = 100;
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.hero.hp = g.hero.maxhp;
  g.save.lumi.sp = Math.max(g.save.lumi.sp, 20);
  g.seen = new Uint8Array(g.map.w * g.map.h).fill(1);
  g.runId++;
  if (reason) g.log.push(reason);
}

export function enterFloor(g, depth) {
  const first = g.mode === 'town';
  g.mode = 'dungeon';
  g.depth = depth;
  g.map = genFloor(depth, (g.seed + depth * 7919 + g.runId * 104729) >>> 0);
  if (first) g.hunger = 100;
  const prevHp = first ? g.save.maxhp : g.hero.hp;
  const prevLumiHp = first ? g.save.lumi.maxhp : Math.max(1, g.lumi.hp);
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.hero.hp = Math.min(prevHp, g.hero.maxhp);
  g.lumi.hp = prevLumiHp;
  g.lumi.down = false;
  g.seen = new Uint8Array(g.map.w * g.map.h);
  g.enemies = [];
  g.items = [];
  const r = g.rng;
  const pool = Object.keys(ENEMIES).filter((k) => depth >= ENEMIES[k].from && depth <= ENEMIES[k].to);
  const nEnemies = 4 + Math.floor(depth / 2) + r.int(0, 2);
  for (let i = 0; i < nEnemies; i++) {
    const p = randomFloorSpot(g, true);
    if (p) g.enemies.push(makeEnemy(r.pick(pool), p.x, p.y, depth));
  }
  const nItems = 4 + r.int(0, 3);
  const loot = ['bun', 'bun', 'tonic', 'spark', 'feather', 'oil', 'loaf', 'tonic', 'charm', 'elixir'];
  for (let i = 0; i < nItems; i++) {
    const p = randomFloorSpot(g, true);
    if (!p) continue;
    if (r() < 0.3) g.items.push({ x: p.x, y: p.y, item: 'gold', amount: r.int(8, 20) * depth });
    else g.items.push({ x: p.x, y: p.y, item: loot[Math.min(loot.length - 1, Math.floor(r() * (6 + depth / 2)))] });
  }
  g.save.best = Math.max(g.save.best, depth);
  updateSeen(g);
}

function occupied(g, x, y) {
  if (g.hero && g.hero.x === x && g.hero.y === y) return g.hero;
  if (g.lumi && !g.lumi.down && g.lumi.x === x && g.lumi.y === y) return g.lumi;
  if (g.map.npcs) for (const n of g.map.npcs) if (n.x === x && n.y === y) return n;
  return g.enemies.find((e) => e.x === x && e.y === y) || null;
}

function freeNeighbour(g, x, y) {
  for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (isFloor(g.map, nx, ny) && !occupied(g, nx, ny)) return { x: nx, y: ny };
  }
  return null;
}

function randomFloorSpot(g, awayFromHero) {
  const { map, rng } = g;
  for (let t = 0; t < 200; t++) {
    const room = rng.pick(map.rooms);
    const x = rng.int(room.x, room.x + room.w - 1), y = rng.int(room.y, room.y + room.h - 1);
    if (!isFloor(map, x, y) || occupied(g, x, y)) continue;
    if (map.stairs && map.stairs.x === x && map.stairs.y === y) continue;
    if (g.items.some((i) => i.x === x && i.y === y)) continue;
    if (awayFromHero && g.hero && roomOf(map, x, y) === roomOf(map, g.hero.x, g.hero.y)) continue;
    if (awayFromHero && map.start && Math.abs(map.start.x - x) + Math.abs(map.start.y - y) < 6) continue;
    return { x, y };
  }
  return null;
}

// Moving diagonally may not cut a wall corner.
export function canStep(g, ent, dx, dy) {
  const nx = ent.x + dx, ny = ent.y + dy;
  if (!isFloor(g.map, nx, ny)) return false;
  if (dx && dy && (!isFloor(g.map, ent.x + dx, ent.y) || !isFloor(g.map, ent.x, ent.y + dy))) return false;
  return true;
}

// ---------------------------------------------------------------- sight

export function updateSeen(g) {
  const { map, hero } = g;
  const room = roomOf(map, hero.x, hero.y);
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < map.w && y < map.h) g.seen[y * map.w + x] = 1; };
  if (room >= 0 && !map.town) {
    const rm = map.rooms[room];
    for (let y = rm.y - 1; y <= rm.y + rm.h; y++) for (let x = rm.x - 1; x <= rm.x + rm.w; x++) mark(x, y);
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) mark(hero.x + x, hero.y + y);
}

export function inView(g, x, y) {
  const { map, hero } = g;
  if (map.town) return true;
  const rh = roomOf(map, hero.x, hero.y);
  if (rh >= 0) {
    const rm = map.rooms[rh];
    if (x >= rm.x - 1 && x <= rm.x + rm.w && y >= rm.y - 1 && y <= rm.y + rm.h) return true;
  }
  return Math.max(Math.abs(x - hero.x), Math.abs(y - hero.y)) <= 2;
}

export const visibleEnemies = (g) => g.enemies.filter((e) => inView(g, e.x, e.y));

// ---------------------------------------------------------------- combat

function hit(g, atk, def, ev, a, b, mult = 1) {
  if (g.rng() < 0.07) {
    ev.push({ t: 'miss', id: b.id });
    g.log.push(`${a.name} missed!`);
    return 0;
  }
  const dmg = Math.max(1, Math.round((atk * (0.85 + g.rng() * 0.3) - def * 0.5) * mult));
  b.hp -= dmg;
  ev.push({ t: 'damage', id: b.id, amount: dmg });
  return dmg;
}

function attackTile(g, att, x, y, ev) {
  const target = occupied(g, x, y);
  ev.push({ t: 'attack', id: att.id, dx: x - att.x, dy: y - att.y });
  if (!target || target.team === att.team || target.team === undefined) {
    if (att === g.hero) g.log.push('You swing at the air.');
    return;
  }
  const dmg = hit(g, att.atk, target.def, ev, att, target);
  if (dmg) g.log.push(`${att.name} hits ${target.name} for ${dmg}.`);
  if (target.hp <= 0) kill(g, target, ev, att);
}

function kill(g, target, ev, by) {
  if (target.team === 'foe') {
    g.enemies = g.enemies.filter((e) => e !== target);
    ev.push({ t: 'die', id: target.id });
    g.log.push(`${target.name} faded away.`);
    if (by && by.team === 'ally') gainXp(g, target.xp, ev);
  } else if (target === g.lumi) {
    g.lumi.down = true;
    g.lumi.hp = 0;
    ev.push({ t: 'down', id: g.lumi.id });
    g.log.push("Lumi's flame went out! She'll relight on the next floor.");
  } else if (target === g.hero) {
    ev.push({ t: 'faint', id: 0 });
  }
}

function gainXp(g, xp, ev) {
  const s = g.save;
  s.xp += xp;
  while (s.xp >= xpForLevel(s.level)) {
    s.xp -= xpForLevel(s.level);
    s.level++;
    s.maxhp += 6;
    if (s.level % 2) s.def++; else s.atk++;
    s.lumi.maxhp += 4;
    if (s.level % 3 === 0) s.lumi.atk++;
    g.hero.maxhp = s.maxhp; g.hero.atk = s.atk; g.hero.def = s.def;
    g.hero.hp = Math.min(g.hero.maxhp, g.hero.hp + 6);
    g.lumi.maxhp = s.lumi.maxhp; g.lumi.atk = s.lumi.atk;
    ev.push({ t: 'levelup', level: s.level });
    g.log.push(`Ember grew to level ${s.level}!`);
  }
}

// ---------------------------------------------------------------- actions
// Every action returns a list of events for the renderer to play.

export function heroMove(g, dx, dy) {
  const ev = [];
  g.hero.face = [dx, dy];
  if (g.mode === 'town') return townMove(g, dx, dy, ev);
  const nx = g.hero.x + dx, ny = g.hero.y + dy;
  const there = occupied(g, nx, ny);
  if (there && there.team === 'foe') { attackTile(g, g.hero, nx, ny, ev); return endTurn(g, ev); }
  if (!canStep(g, g.hero, dx, dy)) return ev; // bump: no turn
  if (there === g.lumi) { g.lumi.x = g.hero.x; g.lumi.y = g.hero.y; g.lumi.swapped = true; }
  g.hero.x = nx; g.hero.y = ny;
  ev.push({ t: 'step' });
  pickup(g, ev);
  if (g.map.stairs && nx === g.map.stairs.x && ny === g.map.stairs.y) ev.push({ t: 'onStairs' });
  return endTurn(g, ev);
}

function townMove(g, dx, dy, ev) {
  const nx = g.hero.x + dx, ny = g.hero.y + dy;
  const npc = g.map.npcs.find((n) => n.x === nx && n.y === ny);
  if (npc) { ev.push({ t: 'talk', npc: npc.id }); return ev; }
  if (!canStep(g, g.hero, dx, dy)) {
    const trig = g.map.triggers.find((t) => t.x === nx && t.y === ny);
    if (trig) ev.push({ t: 'trigger', trig: trig.type });
    return ev;
  }
  const ox = g.hero.x, oy = g.hero.y;
  g.hero.x = nx; g.hero.y = ny;
  if (g.lumi.x === nx && g.lumi.y === ny) { g.lumi.x = ox; g.lumi.y = oy; }
  else if (Math.max(Math.abs(g.lumi.x - nx), Math.abs(g.lumi.y - ny)) > 1) { g.lumi.x = ox; g.lumi.y = oy; }
  g.lumi.face = [Math.sign(nx - g.lumi.x), Math.sign(ny - g.lumi.y)];
  ev.push({ t: 'step' });
  const trig = g.map.triggers.find((t) => t.x === nx && t.y === ny);
  if (trig) ev.push({ t: 'trigger', trig: trig.type });
  return ev;
}

export function heroFace(g, dx, dy) { g.hero.face = [dx, dy]; return [{ t: 'face' }]; }

export function heroAttack(g) {
  const ev = [];
  if (g.mode === 'town') {
    const [dx, dy] = g.hero.face;
    const npc = g.map.npcs.find((n) => n.x === g.hero.x + dx && n.y === g.hero.y + dy);
    if (npc) ev.push({ t: 'talk', npc: npc.id });
    else ev.push({ t: 'attack', id: 0, dx, dy });
    return ev;
  }
  const [dx, dy] = g.hero.face;
  attackTile(g, g.hero, g.hero.x + dx, g.hero.y + dy, ev);
  return endTurn(g, ev);
}

export function heroWait(g) {
  if (g.mode === 'town') return [];
  const ev = [{ t: 'wait' }];
  return endTurn(g, ev);
}

function pickup(g, ev) {
  const it = g.items.find((i) => i.x === g.hero.x && i.y === g.hero.y);
  if (!it) return;
  if (it.item === 'gold') {
    g.save.gold += it.amount;
    g.items = g.items.filter((i) => i !== it);
    g.log.push(`Picked up ${it.amount} gold.`);
    ev.push({ t: 'pickup', item: 'gold' });
    return;
  }
  if (g.save.bag.length >= 20) { g.log.push(`Your bag is full. ${ITEMS[it.item].name} stays put.`); return; }
  g.save.bag.push(it.item);
  g.items = g.items.filter((i) => i !== it);
  g.log.push(`Picked up ${article(ITEMS[it.item].name)}.`);
  ev.push({ t: 'pickup', item: it.item });
}

export function useItem(g, idx) {
  const ev = [];
  const key = g.save.bag[idx];
  if (!key) return ev;
  const it = ITEMS[key];
  if (g.mode === 'town' && it.kind !== 'food' && it.kind !== 'heal') {
    g.log.push(`Save the ${it.name} for the dungeon.`);
    return ev;
  }
  g.save.bag.splice(idx, 1);
  const h = g.hero;
  switch (key) {
    case 'bun': g.hunger = Math.min(100, g.hunger + 40); g.log.push('Ember ate a Seed Bun. Much better.'); break;
    case 'loaf': g.hunger = 100; g.log.push('Ember ate a Honey Loaf. Belly full!'); break;
    case 'tonic': { const a = Math.min(40, h.maxhp - h.hp); h.hp += a; ev.push({ t: 'heal', id: 0, amount: a }); g.log.push(`Ember recovered ${a} HP.`); break; }
    case 'elixir': { const a = h.maxhp - h.hp; h.hp = h.maxhp; ev.push({ t: 'heal', id: 0, amount: a }); g.log.push('Ember is fully restored.'); break; }
    case 'oil': g.save.lumi.sp = Math.min(g.save.lumi.maxsp, g.save.lumi.sp + 30); g.log.push("Lumi's flame burns brighter."); break;
    case 'spark': {
      const vis = visibleEnemies(g).sort((a, b) => dist(a, h) - dist(b, h));
      const t = vis.find((e) => dist(e, h) <= 6);
      if (!t) { g.log.push('The Spark Stone fizzles. No foe in sight.'); break; }
      ev.push({ t: 'bolt', from: 0, to: t.id });
      t.hp -= 25; ev.push({ t: 'damage', id: t.id, amount: 25 });
      g.log.push(`The Spark Stone hits ${t.name} for 25.`);
      if (t.hp <= 0) kill(g, t, ev, h);
      break;
    }
    case 'feather': {
      const p = randomFloorSpot(g, false);
      if (p) { h.x = p.x; h.y = p.y; const n = freeNeighbour(g, p.x, p.y); if (n && !g.lumi.down) { g.lumi.x = n.x; g.lumi.y = n.y; } }
      ev.push({ t: 'warp' });
      g.log.push('Ember blinked across the floor.');
      break;
    }
    case 'charm': ev.push({ t: 'escape' }); g.log.push('The Hearth Charm carries you home.'); return ev;
  }
  if (g.mode === 'town') return ev;
  return endTurn(g, ev);
}

export function dropItem(g, idx) {
  const key = g.save.bag[idx];
  if (!key || g.mode === 'town') return [];
  if (g.items.some((i) => i.x === g.hero.x && i.y === g.hero.y)) { g.log.push("There's already something here."); return []; }
  g.save.bag.splice(idx, 1);
  g.items.push({ x: g.hero.x, y: g.hero.y, item: key });
  g.log.push(`Dropped the ${ITEMS[key].name}.`);
  return endTurn(g, [{ t: 'drop' }]);
}

export function lumiSkill(g, id) {
  const ev = [];
  const s = SKILLS.find((k) => k.id === id);
  if (g.mode === 'town') { g.log.push('Lumi saves her flame for the dungeon.'); return ev; }
  if (g.lumi.down) { g.log.push("Lumi's flame is out."); return ev; }
  if (g.save.lumi.sp < s.cost) { g.log.push('Lumi needs more SP.'); return ev; }
  g.save.lumi.sp -= s.cost;
  ev.push({ t: 'skill', id: s.id });
  if (id === 'glow') {
    const a = Math.min(25, g.hero.maxhp - g.hero.hp);
    g.hero.hp += a;
    ev.push({ t: 'heal', id: 0, amount: a });
    g.log.push(`Lumi's glow restores ${a} HP.`);
  } else if (id === 'flare') {
    const near = g.enemies.filter((e) => dist(e, g.hero) <= 1 || dist(e, g.lumi) <= 1);
    if (!near.length) g.log.push('Flare lights the room, but nothing is close.');
    for (const e of [...near]) {
      e.hp -= 16; ev.push({ t: 'damage', id: e.id, amount: 16 });
      if (e.hp <= 0) kill(g, e, ev, g.lumi);
    }
    if (near.length) g.log.push(`Flare scorches ${near.length} foe${near.length > 1 ? 's' : ''}.`);
  } else if (id === 'beacon') {
    for (let i = 0; i < g.seen.length; i++) if (g.map.tiles[i] === FLOOR) g.seen[i] = 1;
    g.map.beacon = true;
    g.log.push('The whole floor glows on your map.');
  }
  return endTurn(g, ev);
}

export function descend(g) {
  const ev = [];
  if (g.mode !== 'dungeon' || g.hero.x !== g.map.stairs.x || g.hero.y !== g.map.stairs.y) {
    g.log.push('There are no stairs here.');
    return ev;
  }
  if (g.depth >= LAST_FLOOR) { ev.push({ t: 'cleared' }); return ev; }
  ev.push({ t: 'descend' });
  return ev;
}

export function faintReset(g) {
  const lostItems = g.save.bag.length;
  const lostGold = Math.floor(g.save.gold / 2);
  g.save.bag = [];
  g.save.gold -= lostGold;
  enterTown(g, null);
  return { lostItems, lostGold };
}

// ---------------------------------------------------------------- turns

const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function stepToward(g, ent, tx, ty, avoid) {
  let best = null, bestD = Infinity;
  for (const [dx, dy] of DIRS8) {
    if (!canStep(g, ent, dx, dy)) continue;
    const nx = ent.x + dx, ny = ent.y + dy;
    const occ = occupied(g, nx, ny);
    if (occ && occ !== avoid) continue;
    const d = Math.max(Math.abs(nx - tx), Math.abs(ny - ty)) + 0.01 * (Math.abs(nx - tx) + Math.abs(ny - ty));
    if (d < bestD) { bestD = d; best = [dx, dy]; }
  }
  return best;
}

// BFS from (sx,sy) to the nearest cell matching goal(x,y); returns first step [dx,dy]
export function bfsStep(g, ent, goal, maxN = 4000, ignoreOcc = false) {
  const { map } = g;
  const W = map.w;
  const prev = new Int32Array(map.w * map.h).fill(-1);
  const start = ent.y * W + ent.x;
  prev[start] = start;
  const q = [start];
  let n = 0;
  while (q.length && n++ < maxN) {
    const cur = q.shift();
    const cx = cur % W, cy = (cur - cx) / W;
    if (cur !== start && goal(cx, cy)) {
      let c = cur;
      while (prev[c] !== start) c = prev[c];
      const fx = c % W, fy = (c - fx) / W;
      return [fx - ent.x, fy - ent.y];
    }
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (!isFloor(map, nx, ny)) continue;
      if (dx && dy && (!isFloor(map, cx + dx, cy) || !isFloor(map, cx, cy + dy))) continue;
      const ni = ny * W + nx;
      if (prev[ni] !== -1) continue;
      if (!ignoreOcc && cur === start) {
        const o = occupied(g, nx, ny);
        if (o && o.team === 'foe') continue;
      }
      prev[ni] = cur;
      q.push(ni);
    }
  }
  return null;
}

function lumiTurn(g, ev) {
  const L = g.lumi;
  if (L.down) return;
  L.swapped = false;
  const adj = g.enemies.filter((e) => dist(e, L) === 1 && canStep(g, L, e.x - L.x, e.y - L.y) !== false);
  if (adj.length) {
    const t = adj.sort((a, b) => a.hp - b.hp)[0];
    L.face = [t.x - L.x, t.y - L.y];
    attackTile(g, L, t.x, t.y, ev);
    return;
  }
  if (dist(L, g.hero) > 1) {
    const s = bfsStep(g, L, (x, y) => Math.max(Math.abs(x - g.hero.x), Math.abs(y - g.hero.y)) <= 1 && !(x === g.hero.x && y === g.hero.y), 1500);
    if (s && !occupied(g, L.x + s[0], L.y + s[1])) {
      L.x += s[0]; L.y += s[1]; L.face = s;
    }
  }
}

function enemyTurn(g, e, ev) {
  if (!g.enemies.includes(e)) return;
  const targets = [g.hero, g.lumi].filter((t) => t && !t.down);
  const seesHero = sees(g, e, g.hero);
  if (seesHero) e.aware = true;
  const adj = targets.filter((t) => dist(t, e) === 1 && canStep(g, e, t.x - e.x, t.y - e.y));
  if (adj.length && e.aware) {
    const t = adj.includes(g.hero) && g.rng() < 0.7 ? g.hero : adj[0];
    e.face = [t.x - e.x, t.y - e.y];
    attackTile(g, e, t.x, t.y, ev);
    if (t === g.hero && g.hero.hp <= 0) return 'faint';
    return;
  }
  let s = null;
  if (e.aware) {
    const tgt = targets.sort((a, b) => dist(a, e) - dist(b, e))[0];
    s = bfsStep(g, e, (x, y) => Math.max(Math.abs(x - tgt.x), Math.abs(y - tgt.y)) <= 1, 900);
    if (s && occupied(g, e.x + s[0], e.y + s[1])) s = stepToward(g, e, tgt.x, tgt.y);
    if (dist(e, g.hero) > 10) e.aware = false;
  } else {
    if (!e.goal || (e.x === e.goal.x && e.y === e.goal.y) || g.rng() < 0.03) {
      const rm = g.rng.pick(g.map.rooms);
      e.goal = { x: rm.x + Math.floor(rm.w / 2), y: rm.y + Math.floor(rm.h / 2) };
    }
    s = bfsStep(g, e, (x, y) => x === e.goal.x && y === e.goal.y, 1500);
    if (s && occupied(g, e.x + s[0], e.y + s[1])) s = null;
  }
  if (s) { e.x += s[0]; e.y += s[1]; e.face = s; }
}

function sees(g, e, t) {
  const re = roomOf(g.map, e.x, e.y), rt = roomOf(g.map, t.x, t.y);
  if (re >= 0 && re === rt) return true;
  return dist(e, t) <= 2;
}

function endTurn(g, ev) {
  g.turn++;
  lumiTurn(g, ev);
  for (const e of [...g.enemies]) {
    if (enemyTurn(g, e, ev) === 'faint') { ev.push({ t: 'faint', id: 0 }); break; }
  }
  // belly and regen
  if (g.turn % 10 === 0) {
    const before = g.hunger;
    g.hunger = Math.max(0, g.hunger - 1);
    if (before > 20 && g.hunger <= 20) { g.log.push("Ember's tummy is rumbling..."); ev.push({ t: 'hungry' }); }
    if (before > 0 && g.hunger === 0) { g.log.push('Ember is starving! Eat something fast.'); ev.push({ t: 'hungry' }); }
  }
  if (g.hunger === 0) {
    g.hero.hp -= 1;
    ev.push({ t: 'damage', id: 0, amount: 1, quiet: true });
    if (g.hero.hp <= 0 && !ev.some((x) => x.t === 'faint')) ev.push({ t: 'faint', id: 0 });
  } else if (g.turn % 5 === 0 && g.hero.hp < g.hero.maxhp) g.hero.hp++;
  if (g.turn % 6 === 0 && !g.lumi.down && g.lumi.hp < g.lumi.maxhp) g.lumi.hp++;
  if (g.turn % 7 === 0 && g.save.lumi.sp < g.save.lumi.maxsp) g.save.lumi.sp++;
  // new arrivals now and then
  if (g.turn % 45 === 0 && g.enemies.length < 12) {
    const pool = Object.keys(ENEMIES).filter((k) => g.depth >= ENEMIES[k].from && g.depth <= ENEMIES[k].to);
    const p = randomFloorSpot(g, true);
    if (p) { const en = makeEnemy(g.rng.pick(pool), p.x, p.y, g.depth); g.enemies.push(en); ev.push({ t: 'spawn', id: en.id }); }
  }
  updateSeen(g);
  return ev;
}

// ---------------------------------------------------------------- helpers for dash and auto

export function shouldStopRun(g, startRoom) {
  if (visibleEnemies(g).length) return 'foe';
  if (g.items.some((i) => i.x === g.hero.x && i.y === g.hero.y)) return 'item';
  if (g.map.stairs && g.hero.x === g.map.stairs.x && g.hero.y === g.map.stairs.y) return 'stairs';
  const r = roomOf(g.map, g.hero.x, g.hero.y);
  if (r !== startRoom) return 'room';
  if (r < 0) {
    let exits = 0;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (isFloor(g.map, g.hero.x + dx, g.hero.y + dy)) exits++;
    if (exits > 2) return 'fork';
  }
  return null;
}

export function autoDir(g) {
  if (g.mode !== 'dungeon') return null;
  if (visibleEnemies(g).length) return null;
  const { map } = g;
  const vis = g.items.filter((i) => g.seen[i.y * map.w + i.x]);
  if (vis.length) {
    const s = bfsStep(g, g.hero, (x, y) => vis.some((i) => i.x === x && i.y === y));
    if (s) return s;
  }
  const s = bfsStep(g, g.hero, (x, y) => {
    if (!isFloor(map, x, y)) return false;
    for (const [dx, dy] of DIRS8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      if (!g.seen[ny * map.w + nx]) return true;
    }
    return false;
  });
  if (s) return s;
  if (g.hero.x === map.stairs.x && g.hero.y === map.stairs.y) return null;
  return bfsStep(g, g.hero, (x, y) => x === map.stairs.x && y === map.stairs.y);
}
