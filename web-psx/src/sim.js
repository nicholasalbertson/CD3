// Ashlantern PSX: game rules with no rendering. Runs in the browser and in node tests.
// Turn-based dungeon crawl: every hero action is one turn, then the partner, then enemies.

import { recordWarden } from './story.js';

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
  r.state = () => a >>> 0;
  r.setState = (s) => { a = s >>> 0; };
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
  cinderling: { name: 'Cinderling', hp: 9, atk: 4, def: 0, xp: 6, from: 1, to: 5, role: 'chase' },
  bramble: { name: 'Bramblepod', hp: 13, atk: 5, def: 1, xp: 8, from: 2, to: 6, role: 'ranged' },
  mite: { name: 'Kiln Mite', hp: 11, atk: 6, def: 1, xp: 9, from: 2, to: 7, role: 'summon' },
  glint: { name: 'Glint', hp: 15, atk: 7, def: 2, xp: 12, from: 4, to: 10, role: 'chase' },
  shardling: { name: 'Shardling', hp: 22, atk: 8, def: 3, xp: 15, from: 5, to: 10, role: 'flee' },
  ashhorn: { name: 'Ashhorn', hp: 32, atk: 10, def: 4, xp: 22, from: 7, to: 10, role: 'charge' },
  ashling: { name: 'Ashling', hp: 14, atk: 6, def: 1, xp: 10, from: 3, to: 8, role: 'sleep' },
  prismite: { name: 'Prismite', hp: 18, atk: 7, def: 2, xp: 14, from: 4, to: 9, role: 'ranged' },
};

export const BOSSES = {
  3: { kind: 'warden', name: 'Hollow Warden', hp: 60, atk: 8, def: 3, xp: 60 },
  6: { kind: 'sentinel', name: 'Crystal Sentinel', hp: 95, atk: 10, def: 4, xp: 130 },
  10: { kind: 'emberking', name: 'Ember Ashhorn', hp: 150, atk: 12, def: 5, xp: 260 },
};

export const DUNGEON = [
  { name: 'Lantern Hollow', theme: 'stone', floors: [1, 3] },
  { name: 'Crystal Depths', theme: 'crystal', floors: [4, 6] },
  { name: 'Ember Sanctuary', theme: 'ember', floors: [7, 10] },
];
// Nic's call (Dec 1): the first dungeon is 10 floors; each later dungeon adds 5 more.
export const LAST_FLOOR = 10;

export function areaFor(depth) {
  return DUNGEON.find((d) => depth >= d.floors[0] && depth <= d.floors[1]) || DUNGEON[DUNGEON.length - 1];
}

export const SKILLS = [
  { id: 'glow', name: 'Glow', cost: 10, desc: 'Lumi heals you for 25 HP.' },
  { id: 'flare', name: 'Flare', cost: 15, desc: 'Burns every foe next to you or Lumi for 16.' },
  { id: 'beacon', name: 'Beacon', cost: 20, desc: 'Lights up the whole floor map.' },
];

export const LUMI_ORDERS = [
  { id: 'follow', name: 'Follow', desc: 'Stay near Ember.' },
  { id: 'guard', name: 'Guard', desc: 'Hold a tile and strike adjacent foes.' },
  { id: 'lure', name: 'Lure', desc: 'Draw aware foes toward Lumi.' },
  { id: 'stay', name: 'Stay', desc: 'Do not move; still act if adjacent.' },
];

export const FORGE_RECIPES = [
  { id: 'sharp', name: 'Hone edge', cost: 8, metal: 'cinder', effect: { atk: 1 } },
  { id: 'guard', name: 'Coat plate', cost: 8, metal: 'prism', effect: { def: 1 } },
  { id: 'ember', name: 'Ember affix', cost: 8, metal: 'kiln', effect: { affix: 'ember' } },
  { id: 'ward', name: 'Hunger ward', cost: 8, metal: 'cinder', effect: { hungerWard: 8 } },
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

export function genBossFloor(depth) {
  const w = 30, h = 26;
  const tiles = new Uint8Array(w * h);
  const roomAt = new Int16Array(w * h).fill(-1);
  const rooms = [];
  const room = (x, y, rw, rh) => {
    const r = { x, y, w: rw, h: rh, id: rooms.length };
    rooms.push(r);
    for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) { tiles[j * w + i] = FLOOR; roomAt[j * w + i] = r.id; }
  };
  room(12, 19, 6, 4); // landing
  room(7, 3, 16, 11); // arena
  for (let j = 14; j < 19; j++) tiles[j * w + 15] = FLOOR;
  // a few pillars in the arena
  for (const [x, y] of [[10, 6], [19, 6], [10, 10], [19, 10]]) tiles[y * w + x] = WALL;
  return { w, h, tiles, roomAt, rooms, stairs: null, bossStairs: { x: 15, y: 5 }, start: { x: 15, y: 21 }, depth, boss: BOSSES[depth] };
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
    { type: 'house', id: 'shop', x: 3, y: 2, w: 5, h: 4, roof: 0x3d5fb0, label: "Bram's Goods" },
    { type: 'house', id: 'store', x: 17, y: 2, w: 5, h: 4, roof: 0x5c8a3a, label: 'Storehouse' },
    { type: 'house', id: 'elder', x: 2, y: 12, w: 5, h: 4, roof: 0xb0402f, label: "Orrin's Hut" },
    { type: 'house', id: 'home', x: 10, y: 13, w: 4, h: 4, roof: 0xc47a2a, label: 'Home' },
    { type: 'tower', id: 'tower', x: 17, y: 11, w: 6, h: 6 },
    { type: 'rock', x: 11, y: 4, w: 1, h: 1 },
    { type: 'rock', x: 23, y: 15, w: 1, h: 1 },
    { type: 'tree', x: 1, y: 8, w: 1, h: 1 },
    { type: 'tree', x: 24, y: 8, w: 1, h: 1 },
    { type: 'tree', x: 8, y: 3, w: 1, h: 1 },
    { type: 'tree', x: 14, y: 3, w: 1, h: 1 },
    { type: 'well', x: 12, y: 9, w: 2, h: 2 },
    { type: 'lamp', x: 9, y: 6, w: 1, h: 1 }, { type: 'lamp', x: 14, y: 12, w: 1, h: 1 },
    { type: 'lamp', x: 7, y: 10, w: 1, h: 1 }, { type: 'lamp', x: 23, y: 17, w: 1, h: 1 }, { type: 'lamp', x: 16, y: 6, w: 1, h: 1 },
    { type: 'bench', x: 14, y: 10, w: 1, h: 1 },
    { type: 'sign', x: 18, y: 9, w: 1, h: 1, text: 'Lantern Tower' },
  ];
  for (const p of props) block(p.x, p.y, p.w, p.h);
  const npcs = [
    { id: 'tilly', kind: 'frog', name: 'Tilly', x: 11, y: 10 },
    { id: 'marlo', kind: 'rabbit', name: 'Marlo', x: 22, y: 8 },
  ];
  const door = (id, x, y) => ({ type: 'door', to: id, x, y });
  const triggers = [
    door('shop', 5, 5), door('store', 19, 5), door('elder', 4, 15), door('home', 11, 16), door('home', 12, 16),
    door('tower', 19, 16), door('tower', 20, 16),
  ];
  const paths = [];
  for (let i = 2; i < w - 2; i++) paths.push([i, 7], [i, 8]);
  for (let j = 6; j < 8; j++) paths.push([5, j], [19, j]);
  for (let j = 8; j < 18; j++) paths.push([15, j], [16, j]);
  for (let i = 15; i < 23; i++) paths.push([i, 17], [i, 18]);
  for (let j = 8; j < 17; j++) paths.push([8, j]);
  for (let i = 4; i < 15; i++) paths.push([i, 17]);
  for (let j = 16; j < 18; j++) paths.push([4, j]);
  return {
    w, h, tiles, roomAt, rooms: [{ x: 1, y: 1, w: w - 2, h: h - 2, id: 0 }],
    props, npcs, triggers, paths, start: { x: 19, y: 18 }, town: true,
  };
}

// Interiors: small rooms with furniture. The south wall holds the exit door.
export const INTERIORS = {
  home: { name: 'Home', w: 9, h: 7, floor: 'wood', wall: 0xd8c0a0, doorX: 4, back: { x: 11, y: 17 } },
  shop: { name: "Bram's Goods", w: 11, h: 7, floor: 'wood', wall: 0xc8d4e8, doorX: 5, back: { x: 5, y: 6 } },
  store: { name: 'Storehouse', w: 11, h: 7, floor: 'stone', wall: 0xc8c0b0, doorX: 5, back: { x: 19, y: 6 } },
  elder: { name: "Orrin's Hut", w: 9, h: 7, floor: 'wood', wall: 0xd8b8a0, doorX: 4, back: { x: 4, y: 16 } },
  tower: { name: 'Lantern Tower', w: 11, h: 9, floor: 'stone', wall: 0xb8a890, doorX: 5, back: { x: 19, y: 17 } },
};

export function genInterior(id) {
  const def = INTERIORS[id];
  const w = def.w, h = def.h;
  const tiles = new Uint8Array(w * h).fill(FLOOR);
  const roomAt = new Int16Array(w * h).fill(0);
  const wall = (x, y) => { tiles[y * w + x] = WALL; };
  for (let i = 0; i < w; i++) { wall(i, 0); wall(i, h - 1); }
  for (let j = 0; j < h; j++) { wall(0, j); wall(w - 1, j); }
  const furn = [];
  const put = (type, x, y, fw = 1, fh = 1, extra = {}) => {
    furn.push({ type, x, y, w: fw, h: fh, ...extra });
    if (!extra.walk) for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) wall(i, j);
  };
  const npcs = [], triggers = [{ type: 'exit', x: def.doorX, y: h - 1 }];
  let start = { x: def.doorX, y: h - 2 };
  if (id === 'home') {
    put('bed', 1, 1, 2, 2); put('table', 5, 2, 2, 1); put('stool', 5, 3, 1, 1, { walk: true }); put('shelf', 4, 1, 2, 1);
    put('plant', 7, 1); put('rug', 3, 3, 3, 2, { walk: true }); put('stove', 7, 3);
    put('window', 2, 0, 1, 1, { wallDeco: true }); put('window', 6, 0, 1, 1, { wallDeco: true });
    triggers.push({ type: 'bed', x: 1, y: 2 }, { type: 'bed', x: 2, y: 2 });
  } else if (id === 'shop') {
    for (let i = 2; i < 9; i++) put('counter', i, 3);
    npcs.push({ id: 'shopkeep', kind: 'hedgehog', name: 'Bram', x: 5, y: 2 });
    put('shelf', 1, 1, 3, 1); put('shelf', 7, 1, 3, 1); put('barrel', 1, 4); put('barrel', 9, 4); put('crate', 9, 5);
    put('rug', 4, 4, 3, 2, { walk: true }); put('window', 4, 0, 1, 1, { wallDeco: true }); put('window', 6, 0, 1, 1, { wallDeco: true });
    for (let i = 2; i < 9; i++) triggers.push({ type: 'talk', npc: 'shopkeep', x: i, y: 3 });
  } else if (id === 'store') {
    for (let i = 2; i < 9; i += 2) put('chest', i, 1);
    put('crate', 1, 3); put('crate', 1, 4); put('barrel', 9, 3); put('barrel', 9, 4); put('rug', 4, 3, 3, 2, { walk: true });
    for (let i = 2; i < 9; i += 2) triggers.push({ type: 'storage', x: i, y: 1 });
  } else if (id === 'elder') {
    put('fireplace', 3, 1, 3, 1); put('bookcase', 1, 1, 1, 2); put('bookcase', 7, 1, 1, 2); put('armchair', 6, 3);
    put('rug', 2, 3, 4, 2, { walk: true }); put('table', 1, 4, 1, 1); put('plant', 7, 5);
    npcs.push({ id: 'elder', kind: 'owl', name: 'Old Orrin', x: 5, y: 3 });
  } else if (id === 'tower') {
    put('stairwell', 4, 2, 3, 3);
    for (const [x, y] of [[2, 1], [8, 1], [2, 6], [8, 6]]) put('pillar', x, y);
    put('banner', 3, 0, 1, 1, { wallDeco: true }); put('banner', 7, 0, 1, 1, { wallDeco: true });
    for (let i = 4; i < 7; i++) triggers.push({ type: 'dungeon', x: i, y: 4 }, { type: 'dungeon', x: i, y: 2 });
    triggers.push({ type: 'dungeon', x: 4, y: 3 }, { type: 'dungeon', x: 6, y: 3 });
    put('rug', 4, 5, 3, 2, { walk: true });
    start = { x: def.doorX, y: h - 2 };
  }
  if (id === 'home') start = { x: 3, y: 3 };
  return { w, h, tiles, roomAt, rooms: [{ x: 1, y: 1, w: w - 2, h: h - 2, id: 0 }], props: [], furn, npcs, triggers, paths: [], start, town: true, interior: id, def };
}

export const isFloor = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === FLOOR;
export const roomOf = (map, x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? map.roomAt[y * map.w + x] : -1);

// ---------------------------------------------------------------- state

export function newSave() {
  return {
    level: 1, xp: 0, maxhp: 30, atk: 5, def: 2,
    gold: 100, bag: ['bun', 'tonic'], storage: [],
    metals: { cinder: 0, prism: 0, kiln: 0 },
    gear: { weapon: null, coat: null, hungerWard: 0 },
    lumi: { maxhp: 24, atk: 4, def: 2, sp: 30, maxsp: 55, order: 'follow', link: 0 },
    best: 0, story: { warden: false, choice: null, crystal: null },
    galleryBest: 0,
    outdoor: { discoveries: {}, quest: null, shortcut: false },
    seen: { intro: false },
    tut: { step: 0, tips: {} },
  };
}

export function xpForLevel(lv) { return Math.floor(12 * lv * (lv + 1) / 2); }

function allocId(g) {
  const id = g.nextId++;
  return id;
}

export function makeEnemy(g, kind, x, y, depth) {
  const d = ENEMIES[kind];
  const scale = 1 + Math.max(0, depth - d.from) * 0.12;
  const hp = Math.round(d.hp * scale);
  return {
    id: allocId(g), kind, team: 'foe', name: d.name, x, y, hp, maxhp: hp,
    atk: Math.round(d.atk * scale), def: d.def + Math.floor((depth - d.from) / 3),
    xp: Math.round(d.xp * scale), face: [0, 1], asleep: d.role === 'sleep',
    role: d.role || 'chase', charge: 0, intent: d.role === 'sleep' ? 'ZZZ' : null,
  };
}

export function createGame(save, seed = Date.now()) {
  const g = {
    save, seed, rng: makeRng(seed), mode: 'town', depth: 0, turn: 0,
    map: genTown(), log: [], enemies: [], items: [], seen: null,
    hero: null, lumi: null, hunger: 100, runId: 0, nextId: 1,
  };
  enterTown(g, null);
  return g;
}

function cloneEntity(e) {
  if (!e) return null;
  const o = { ...e };
  if (Array.isArray(e.face)) o.face = e.face.slice();
  if (e.strikeTile) o.strikeTile = { ...e.strikeTile };
  return o;
}

export function snapshotRun(g) {
  if (!g || g.mode !== 'dungeon') return null;
  const map = g.map;
  return {
    version: 1,
    seed: g.seed >>> 0,
    rng: g.rng.state(),
    nextId: g.nextId | 0,
    runId: g.runId | 0,
    mode: g.mode,
    depth: g.depth | 0,
    turn: g.turn | 0,
    hunger: g.hunger | 0,
    log: (g.log || []).slice(-40),
    hero: cloneEntity(g.hero),
    lumi: cloneEntity(g.lumi),
    enemies: g.enemies.map(cloneEntity),
    items: g.items.map((i) => {
      const o = { x: i.x | 0, y: i.y | 0 };
      if (i.item != null) o.item = i.item;
      if (i.gold != null) o.gold = i.gold | 0;
      return o;
    }),
    seen: Array.from(g.seen || []),
    map: {
      w: map.w, h: map.h, depth: map.depth,
      tiles: Array.from(map.tiles),
      roomAt: Array.from(map.roomAt),
      rooms: (map.rooms || []).map((r) => ({ ...r })),
      stairs: map.stairs ? { ...map.stairs } : null,
      bossStairs: map.bossStairs ? { ...map.bossStairs } : null,
      start: map.start ? { ...map.start } : null,
      boss: map.boss ? { ...map.boss } : null,
      beacon: !!map.beacon,
      fire: map.fire ? [...map.fire] : null,
      traps: map.traps ? map.traps.map((t) => ({ ...t })) : null,
      town: false,
      outdoor: !!map.outdoor,
      landmarks: map.landmarks ? map.landmarks.map((l) => ({ ...l })) : null,
    },
  };
}

export function validateRunSnapshot(run) {
  if (!run || typeof run !== 'object') return { ok: false, reason: 'no-run' };
  if (run.mode !== 'dungeon') return { ok: false, reason: 'mode' };
  if (!Number.isFinite(run.depth) || run.depth < 1 || run.depth > LAST_FLOOR) return { ok: false, reason: 'depth' };
  if (!run.map || !Array.isArray(run.map.tiles) || !Array.isArray(run.map.roomAt)) return { ok: false, reason: 'map' };
  const cells = (run.map.w | 0) * (run.map.h | 0);
  if (cells <= 0 || cells > 80 * 60) return { ok: false, reason: 'map-size' };
  if (run.map.tiles.length !== cells || run.map.roomAt.length !== cells) return { ok: false, reason: 'map-len' };
  if (!Array.isArray(run.seen) || run.seen.length !== cells) return { ok: false, reason: 'seen' };
  if (!run.hero || !run.lumi) return { ok: false, reason: 'actors' };
  if (!Array.isArray(run.enemies) || !Array.isArray(run.items)) return { ok: false, reason: 'lists' };
  for (const it of run.items) {
    if (it.item === 'gold' || (it.gold > 0 && !it.item)) continue;
    if (!it.item || !ITEMS[it.item]) return { ok: false, reason: 'item-id' };
  }
  const ids = new Set([0, -1]);
  for (const e of run.enemies) {
    if (!Number.isFinite(e.id) || ids.has(e.id)) return { ok: false, reason: 'id' };
    ids.add(e.id);
  }
  if (!Number.isFinite(run.nextId) || run.nextId < 1) return { ok: false, reason: 'nextId' };
  if (!Number.isFinite(run.rng)) return { ok: false, reason: 'rng' };
  return { ok: true };
}

export function restoreRun(save, run) {
  const chk = validateRunSnapshot(run);
  if (!chk.ok) throw new Error(`bad-run:${chk.reason}`);
  const g = {
    save,
    seed: run.seed >>> 0,
    rng: makeRng(0),
    mode: 'dungeon',
    depth: run.depth | 0,
    turn: run.turn | 0,
    map: null,
    log: Array.isArray(run.log) ? run.log.slice() : [],
    enemies: [],
    items: [],
    seen: null,
    hero: null,
    lumi: null,
    hunger: run.hunger | 0,
    runId: run.runId | 0,
    nextId: run.nextId | 0,
  };
  g.rng.setState(run.rng >>> 0);
  const m = run.map;
  g.map = {
    w: m.w, h: m.h, depth: m.depth,
    tiles: Uint8Array.from(m.tiles),
    roomAt: Int16Array.from(m.roomAt),
    rooms: (m.rooms || []).map((r) => ({ ...r })),
    stairs: m.stairs ? { ...m.stairs } : null,
    bossStairs: m.bossStairs ? { ...m.bossStairs } : null,
    start: m.start ? { ...m.start } : null,
    boss: m.boss ? { ...m.boss } : null,
    beacon: !!m.beacon,
    fire: m.fire ? new Set(m.fire) : null,
    traps: m.traps ? m.traps.map((t) => ({ ...t })) : null,
    outdoor: !!m.outdoor,
    landmarks: m.landmarks ? m.landmarks.map((l) => ({ ...l })) : null,
  };
  g.seen = Uint8Array.from(run.seen);
  g.hero = cloneEntity(run.hero);
  g.lumi = cloneEntity(run.lumi);
  g.enemies = run.enemies.map(cloneEntity);
  g.items = run.items.map((i) => ({ x: i.x | 0, y: i.y | 0, item: i.item, gold: i.gold }));
  return g;
}

export function canonicalRunDigest(g) {
  const snap = snapshotRun(g);
  if (!snap) return null;
  // Exclude log text noise; keep mechanical fields.
  const body = { ...snap, log: undefined };
  const s = JSON.stringify(body);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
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
  g.map = BOSSES[depth] ? genBossFloor(depth) : genFloor(depth, (g.seed + depth * 7919 + g.runId * 104729) >>> 0);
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
  plantFloorHazards(g);
  const r = g.rng;
  if (g.map.boss) {
    const b = g.map.boss;
    g.enemies.push({ id: allocId(g), kind: b.kind, team: 'foe', name: b.name, x: 15, y: 7, hp: b.hp, maxhp: b.hp, atk: b.atk, def: b.def, xp: b.xp, face: [0, 1], boss: true, aware: false, bossTurns: 0 });
    g.items.push({ x: 13, y: 20, item: 'tonic' }, { x: 17, y: 20, item: 'bun' });
    g.save.best = Math.max(g.save.best, depth);
    updateSeen(g);
    return;
  }
  const pool = Object.keys(ENEMIES).filter((k) => depth >= ENEMIES[k].from && depth <= ENEMIES[k].to);
  const nEnemies = 4 + Math.floor(depth / 2) + r.int(0, 2);
  for (let i = 0; i < nEnemies; i++) {
    const p = randomFloorSpot(g, true);
    if (p) g.enemies.push(makeEnemy(g, r.pick(pool), p.x, p.y, depth));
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
  let atk = att.atk;
  if (att === g.hero) atk += (g.save.gear?.weapon?.atk || 0);
  let def = target.def;
  if (target === g.hero) def += (g.save.gear?.coat?.def || 0);
  const dmg = hit(g, atk, def, ev, att, target);
  if (dmg) g.log.push(`${att.name} hits ${target.name} for ${dmg}.`);
  if (att === g.hero && target.team === 'foe' && !g.lumi.down && dist(g.lumi, g.hero) <= 1) {
    g.save.lumi.link = Math.min(100, (g.save.lumi.link || 0) + 20);
  }
  if (target.hp <= 0) kill(g, target, ev, att);
}

function kill(g, target, ev, by) {
  if (target.team === 'foe') {
    g.enemies = g.enemies.filter((e) => e !== target);
    ev.push({ t: 'die', id: target.id });
    g.log.push(`${target.name} faded away.`);
    if (target.boss) {
      if (target.kind === 'warden') recordWarden(g.save);
      g.map.stairs = g.map.bossStairs;
      for (const e of [...g.enemies]) { g.enemies = g.enemies.filter((x) => x !== e); ev.push({ t: 'die', id: e.id }); }
      ev.push({ t: 'bossDown', name: target.name });
    }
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
    if (trig && trig.type === 'talk') ev.push({ t: 'talk', npc: trig.npc });
    else if (trig) ev.push({ t: 'trigger', trig: trig.type, to: trig.to });
    return ev;
  }
  const ox = g.hero.x, oy = g.hero.y;
  g.hero.x = nx; g.hero.y = ny;
  if (g.lumi.x === nx && g.lumi.y === ny) { g.lumi.x = ox; g.lumi.y = oy; }
  else if (Math.max(Math.abs(g.lumi.x - nx), Math.abs(g.lumi.y - ny)) > 1) { g.lumi.x = ox; g.lumi.y = oy; }
  g.lumi.face = [Math.sign(nx - g.lumi.x), Math.sign(ny - g.lumi.y)];
  ev.push({ t: 'step' });
  const trig = g.map.triggers.find((t) => t.x === nx && t.y === ny);
  if (trig && trig.type !== 'talk') ev.push({ t: 'trigger', trig: trig.type, to: trig.to });
  return ev;
}

export function enterInterior(g, id) {
  g.mode = 'town';
  g.map = genInterior(id);
  g.enemies = []; g.items = [];
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.hero.face = [0, -1];
  g.seen = new Uint8Array(g.map.w * g.map.h).fill(1);
}

export function exitInterior(g) {
  const back = g.map.def.back;
  g.map = genTown();
  g.enemies = []; g.items = [];
  placeHeroAndLumi(g, back.x, back.y);
  g.hero.face = [0, 1];
  g.seen = new Uint8Array(g.map.w * g.map.h).fill(1);
}

export function heroFace(g, dx, dy) { g.hero.face = [dx, dy]; return [{ t: 'face' }]; }

export function heroAttack(g) {
  const ev = [];
  if (g.mode === 'town') {
    const [dx, dy] = g.hero.face;
    const npc = g.map.npcs.find((n) => n.x === g.hero.x + dx && n.y === g.hero.y + dy);
    const trig = g.map.triggers.find((t) => t.x === g.hero.x + dx && t.y === g.hero.y + dy);
    if (npc) ev.push({ t: 'talk', npc: npc.id });
    else if (trig && trig.type === 'talk') ev.push({ t: 'talk', npc: trig.npc });
    else if (trig) ev.push({ t: 'trigger', trig: trig.type, to: trig.to });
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
  if (g.mode !== 'dungeon' || !g.map.stairs || g.hero.x !== g.map.stairs.x || g.hero.y !== g.map.stairs.y) {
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
  const order = g.save.lumi.order || 'follow';
  const adj = g.enemies.filter((e) => dist(e, L) === 1 && canStep(g, L, e.x - L.x, e.y - L.y) !== false);
  if (adj.length) {
    const t = adj.sort((a, b) => a.hp - b.hp)[0];
    L.face = [t.x - L.x, t.y - L.y];
    attackTile(g, L, t.x, t.y, ev);
    return;
  }
  if (order === 'stay' || order === 'guard') return;
  let tx = g.hero.x, ty = g.hero.y;
  if (order === 'lure') {
    const foe = g.enemies.find((e) => e.aware) || g.enemies[0];
    if (foe) { tx = foe.x; ty = foe.y; }
  }
  if (dist(L, { x: tx, y: ty }) > 1) {
    const s = bfsStep(g, L, (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty)) <= 1 && !(x === tx && y === ty), 1500);
    if (s && !occupied(g, L.x + s[0], L.y + s[1])) {
      L.x += s[0]; L.y += s[1]; L.face = s;
    }
  }
}

function enemyTurn(g, e, ev) {
  if (!g.enemies.includes(e)) return;
  e.intent = null;
  // ESTIMATE: one stationary, tile-locked windup after half HP. A deliberate move dodges it.
  if (e.kind === 'warden' && e.strikeTile) {
    const { x, y } = e.strikeTile;
    delete e.strikeTile;
    ev.push({ t: 'wardenStrike', id: e.id, x, y });
    if (g.hero.x === x && g.hero.y === y) {
      const amount = 5;
      g.hero.hp = Math.max(0, g.hero.hp - amount);
      ev.push({ t: 'damage', id: g.hero.id, amount });
      if (!g.hero.hp) { kill(g, g.hero, ev, e); return 'faint'; }
    }
    return;
  }
  if (e.kind === 'warden' && e.aware && !e.strikeUsed && e.hp * 2 <= e.maxhp &&
      dist(e, g.hero) === 1 && canStep(g, e, g.hero.x - e.x, g.hero.y - e.y)) {
    e.strikeUsed = true;
    e.strikeTile = { x: g.hero.x, y: g.hero.y };
    e.intent = '!';
    ev.push({ t: 'wardenWindup', id: e.id });
    return;
  }
  // Crystal Sentinel: second pattern — mark a cross of tiles (ESTIMATE)
  if (e.kind === 'sentinel' && e.aware && !e.crossUsed && e.hp * 2 <= e.maxhp) {
    e.crossUsed = true;
    e.strikeTile = { x: g.hero.x, y: g.hero.y, cross: true };
    e.intent = 'AIM';
    ev.push({ t: 'sentinelWindup', id: e.id });
    return;
  }
  if (e.kind === 'sentinel' && e.strikeTile) {
    const { x, y, cross } = e.strikeTile;
    delete e.strikeTile;
    const tiles = cross
      ? [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
      : [[x, y]];
    ev.push({ t: 'sentinelStrike', id: e.id, tiles });
    for (const [tx, ty] of tiles) {
      if (g.hero.x === tx && g.hero.y === ty) {
        g.hero.hp = Math.max(0, g.hero.hp - 7);
        ev.push({ t: 'damage', id: 0, amount: 7 });
        if (!g.hero.hp) { kill(g, g.hero, ev, e); return 'faint'; }
      }
    }
    return;
  }
  if (e.boss && e.aware) {
    e.bossTurns++;
    if (e.bossTurns % 6 === 0 && g.enemies.length < 3) {
      const pool = Object.keys(ENEMIES).filter((k) => g.depth >= ENEMIES[k].from && g.depth <= ENEMIES[k].to);
      const spot = freeNeighbour(g, e.x, e.y);
      if (spot) {
        const m = makeEnemy(g, g.rng.pick(pool), spot.x, spot.y, g.depth - 1);
        m.aware = true;
        g.enemies.push(m);
        ev.push({ t: 'summon', id: m.id, by: e.id });
        g.log.push(`${e.name} calls for help!`);
        return;
      }
    }
  }
  if (e.asleep) {
    e.intent = 'ZZZ';
    if (sees(g, e, g.hero) && dist(e, g.hero) <= 1) { e.asleep = false; e.aware = true; }
    else return;
  }
  const targets = [g.hero, g.lumi].filter((t) => t && !t.down);
  const seesHero = sees(g, e, g.hero);
  if (seesHero) e.aware = true;
  const role = e.role || ENEMIES[e.kind]?.role || 'chase';

  if (role === 'flee' && e.aware && e.hp * 2 <= e.maxhp) {
    e.intent = 'FLEE';
    const away = stepToward(g, e, e.x * 2 - g.hero.x, e.y * 2 - g.hero.y);
    if (away) { e.x += away[0]; e.y += away[1]; e.face = away; }
    return;
  }
  if (role === 'charge' && e.aware) {
    if (e.charge > 0) {
      e.charge = 0;
      e.intent = '!';
      const s = bfsStep(g, e, (x, y) => x === g.hero.x && y === g.hero.y, 400);
      if (s) {
        const nx = e.x + s[0] * 2, ny = e.y + s[1] * 2;
        if (isFloor(g.map, e.x + s[0], e.y + s[1]) && !occupied(g, e.x + s[0], e.y + s[1])) {
          e.x += s[0]; e.y += s[1]; e.face = s;
        }
        if (isFloor(g.map, nx, ny) && !occupied(g, nx, ny)) { e.x = nx; e.y = ny; }
        if (dist(e, g.hero) === 1) {
          attackTile(g, e, g.hero.x, g.hero.y, ev);
          if (g.hero.hp <= 0) return 'faint';
        }
      }
      return;
    }
    if (dist(e, g.hero) >= 3 && g.depth >= 5 && g.rng() < 0.28) {
      e.charge = 1;
      e.intent = '!';
      ev.push({ t: 'chargeWindup', id: e.id });
      return;
    }
  }
  if (role === 'ranged' && e.aware) {
    e.intent = 'AIM';
    if (dist(e, g.hero) === 1) {
      const back = stepToward(g, e, e.x * 2 - g.hero.x, e.y * 2 - g.hero.y);
      if (back) { e.x += back[0]; e.y += back[1]; e.face = back; return; }
    }
    if (dist(e, g.hero) <= 3 && sees(g, e, g.hero) && roomOf(g.map, e.x, e.y) === roomOf(g.map, g.hero.x, g.hero.y)) {
      const amount = Math.max(1, Math.floor(e.atk * 0.55) - Math.floor(g.hero.def * 0.3));
      g.hero.hp = Math.max(0, g.hero.hp - amount);
      ev.push({ t: 'damage', id: 0, amount, ranged: true });
      if (!g.hero.hp) { kill(g, g.hero, ev, e); return 'faint'; }
      return;
    }
  }
  if (role === 'summon' && e.aware && !e.called && g.enemies.length < 10 && g.depth >= 3 && g.rng() < 0.15) {
    e.called = true;
    e.intent = 'CALL';
    const spot = freeNeighbour(g, e.x, e.y);
    if (spot) {
      const m = makeEnemy(g, 'cinderling', spot.x, spot.y, g.depth);
      m.aware = true;
      g.enemies.push(m);
      ev.push({ t: 'summon', id: m.id, by: e.id });
      return;
    }
  }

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
    const tgt = (g.save.lumi.order === 'lure' && !g.lumi.down)
      ? g.lumi
      : targets.sort((a, b) => dist(a, e) - dist(b, e))[0];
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
    if ((g.save.gear?.hungerWard || 0) > 0) g.save.gear.hungerWard -= 1;
    else g.hunger = Math.max(0, g.hunger - 1);
    if (before > 20 && g.hunger <= 20) { g.log.push("Ember's tummy is rumbling..."); ev.push({ t: 'hungry' }); }
    if (before > 0 && g.hunger === 0) { g.log.push('Ember is starving! Eat something fast.'); ev.push({ t: 'hungry' }); }
  }
  applyAreaHazard(g, ev);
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
    if (p) { const en = makeEnemy(g, g.rng.pick(pool), p.x, p.y, g.depth); g.enemies.push(en); ev.push({ t: 'spawn', id: en.id }); }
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
  if (!map.stairs || (g.hero.x === map.stairs.x && g.hero.y === map.stairs.y)) return null;
  return bfsStep(g, g.hero, (x, y) => x === map.stairs.x && y === map.stairs.y);
}

// ---------------------------------------------------------------- partner / forge / hazards / meta

export function setLumiOrder(g, order) {
  if (!LUMI_ORDERS.some((o) => o.id === order)) return false;
  g.save.lumi.order = order;
  g.log.push(`Lumi will ${order}.`);
  return true;
}

export function linkSpend(g, kind) {
  const ev = [];
  const link = g.save.lumi.link || 0;
  if (g.mode === 'town' || g.lumi.down) { g.log.push('Link needs the dungeon and a lit Lumi.'); return ev; }
  if (kind === 'blow') {
    if (link < 100) { g.log.push('Link meter is not full.'); return ev; }
    if (dist(g.lumi, g.hero) > 1) { g.log.push('Stand beside Lumi to link.'); return ev; }
    g.save.lumi.link = 0;
    const foes = g.enemies.filter((e) => dist(e, g.hero) <= 1 || dist(e, g.lumi) <= 1);
    ev.push({ t: 'link', kind: 'blow' });
    for (const e of [...foes]) {
      e.hp -= 10;
      ev.push({ t: 'damage', id: e.id, amount: 10, link: true });
      if (e.hp <= 0) kill(g, e, ev, g.hero);
    }
    g.log.push('Linked blow!');
    return endTurn(g, ev);
  }
  if (kind === 'heal') {
    if (link < 40) { g.log.push('Need more Link.'); return ev; }
    if (g.hero.hp > 6) { g.log.push('Rescue heal only when Ember is at 6 HP or less.'); return ev; }
    g.save.lumi.link -= 40;
    g.hero.hp = Math.min(g.hero.maxhp, g.hero.hp + 4);
    ev.push({ t: 'link', kind: 'heal' }, { t: 'heal', id: 0, amount: 4 });
    g.log.push('Lumi braces your flame.');
    return endTurn(g, ev);
  }
  if (kind === 'brace') {
    if (link < 40) { g.log.push('Need more Link.'); return ev; }
    g.save.lumi.link -= 40;
    g.hero.brace = 1;
    ev.push({ t: 'link', kind: 'brace' });
    g.log.push('Lumi braces for the next blow.');
    return endTurn(g, ev);
  }
  return ev;
}

export function forgePreview(g, recipeId) {
  const r = FORGE_RECIPES.find((x) => x.id === recipeId);
  if (!r) return null;
  const have = g.save.metals?.[r.metal] || 0;
  return { ...r, have, ok: have >= 1 && g.save.gold >= r.cost };
}

export function forgeCommit(g, recipeId) {
  const p = forgePreview(g, recipeId);
  if (!p || !p.ok) { g.log.push('Bram cannot forge that.'); return false; }
  g.save.metals[p.metal] -= 1;
  g.save.gold -= p.cost;
  g.save.gear = g.save.gear || { weapon: null, coat: null, hungerWard: 0 };
  if (p.effect.atk) {
    g.save.gear.weapon = { name: 'Honed tip', atk: (g.save.gear.weapon?.atk || 0) + p.effect.atk };
    g.hero.atk = g.save.atk + g.save.gear.weapon.atk;
  }
  if (p.effect.def) {
    g.save.gear.coat = { name: 'Plated coat', def: (g.save.gear.coat?.def || 0) + p.effect.def };
    g.hero.def = g.save.def + g.save.gear.coat.def;
  }
  if (p.effect.affix) g.save.gear.affix = p.effect.affix;
  if (p.effect.hungerWard) g.save.gear.hungerWard = (g.save.gear.hungerWard || 0) + p.effect.hungerWard;
  g.log.push(`Bram finishes ${p.name}.`);
  return true;
}

function applyAreaHazard(g, ev) {
  if (g.mode !== 'dungeon') return;
  const theme = areaFor(g.depth).theme;
  // Crystal ice: off-road slide one open tile (ESTIMATE)
  if (theme === 'crystal' && roomOf(g.map, g.hero.x, g.hero.y) < 0) {
    const [fx, fy] = g.hero.face || [0, 1];
    const nx = g.hero.x + fx, ny = g.hero.y + fy;
    if (isFloor(g.map, nx, ny) && !occupied(g, nx, ny)) {
      g.hero.x = nx; g.hero.y = ny;
      ev.push({ t: 'iceSlide' });
    }
  }
  // Ember fire tiles
  if (theme === 'ember' && g.map.fire) {
    const key = `${g.hero.x},${g.hero.y}`;
    if (g.map.fire.has(key)) {
      g.hunger = Math.max(0, g.hunger - 1);
      ev.push({ t: 'scorch' });
    }
  }
}

export function plantFloorHazards(g) {
  if (g.mode !== 'dungeon' || g.map.boss) return;
  const theme = areaFor(g.depth).theme;
  if (theme === 'ember') {
    g.map.fire = new Set();
    for (let i = 0; i < 6; i++) {
      const p = randomFloorSpot(g, true);
      if (p && roomOf(g.map, p.x, p.y) < 0) g.map.fire.add(`${p.x},${p.y}`);
    }
  }
  if (!g.map.traps) g.map.traps = [];
  const p = randomFloorSpot(g, true);
  if (p) g.map.traps.push({ x: p.x, y: p.y, kind: 'spike', seen: false });
}

export function resolveCrystalBranch(save, choice) {
  if (!['archive', 'vigil', 'unresolved'].includes(choice)) return false;
  if (save.story?.crystal) return false;
  save.story = { ...(save.story || {}), crystal: choice };
  return true;
}

export function crystalRoute(save) {
  const c = save.story?.crystal;
  if (c === 'archive') return { doorBonus: true, label: 'maintenance path' };
  if (c === 'vigil') return { signal: true, label: 'relay approach' };
  return { label: 'standard path' };
}

export function enterGallery(g) {
  g.mode = 'gallery';
  g.depth = Math.max(1, g.save.galleryBest || 1);
  g.map = genFloor(g.depth, (g.seed + 9001 + g.depth * 17) >>> 0);
  g.enemies = [];
  g.items = [];
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.seen = new Uint8Array(g.map.w * g.map.h);
  const pool = Object.keys(ENEMIES);
  for (let i = 0; i < 6; i++) {
    const p = randomFloorSpot(g, true);
    if (p) g.enemies.push(makeEnemy(g, g.rng.pick(pool), p.x, p.y, g.depth));
  }
  updateSeen(g);
  g.log.push('Ash Gallery — how deep can you go?');
}

export function genOutdoorRegion(seed = 1) {
  const r = makeRng(seed);
  const w = 40, h = 28;
  const tiles = new Uint8Array(w * h).fill(FLOOR);
  const roomAt = new Int16Array(w * h).fill(0);
  const landmarks = [
    { id: 'ashvale', x: 20, y: 14, label: 'Ashvale gate' },
    { id: 'hollow', x: 8, y: 8, label: 'Lantern Hollow mouth' },
    { id: 'crystal', x: 32, y: 10, label: 'Crystal cleft' },
    { id: 'ember', x: 22, y: 22, label: 'Ember trail' },
    { id: 'watchrock', x: 14, y: 18, label: 'Watch rock' },
  ];
  for (const L of landmarks) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = L.x + dx, y = L.y + dy;
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1) tiles[y * w + x] = FLOOR;
    }
  }
  // sparse rocks
  for (let i = 0; i < 40; i++) {
    const x = r.int(2, w - 3), y = r.int(2, h - 3);
    if (landmarks.some((L) => Math.abs(L.x - x) + Math.abs(L.y - y) < 3)) continue;
    tiles[y * w + x] = WALL;
  }
  return {
    w, h, tiles, roomAt, rooms: [{ x: 1, y: 1, w: w - 2, h: h - 2, id: 0 }],
    outdoor: true, landmarks, start: { x: 20, y: 14 },
    stairs: null, props: [], npcs: [],     triggers: landmarks.map((L) => ({ type: 'landmark', to: L.id, x: L.x, y: L.y })),
  };
}

export function enterOutdoor(g) {
  g.mode = 'outdoor';
  g.depth = 0;
  g.map = genOutdoorRegion(g.seed ^ 0x0a51);
  g.enemies = [];
  g.items = [];
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.seen = new Uint8Array(g.map.w * g.map.h).fill(1);
  g.log.push('The trails around Ashvale open.');
}

export function outdoorDiscover(g, id) {
  g.save.outdoor = g.save.outdoor || { discoveries: {}, quest: null, shortcut: false };
  if (g.save.outdoor.discoveries[id]) return false;
  g.save.outdoor.discoveries[id] = true;
  if (id === 'watchrock' && !g.save.outdoor.quest) g.save.outdoor.quest = 'active';
  if (id === 'hollow' && g.save.outdoor.quest === 'active') {
    g.save.outdoor.quest = 'done';
    g.save.outdoor.shortcut = true;
    g.log.push('You mark a shortcut back to Ashvale.');
  }
  return true;
}
