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
  cureherb: { name: 'Clear Herb', desc: 'Cures sleep, burn, slow and confusion, and restores 10 HP.', kind: 'heal', price: 25 },
  sleepseed: { name: 'Doze Seed', desc: 'Throw it: the nearest foe in sight falls asleep.', kind: 'throw', price: 30 },
  blastseed: { name: 'Blast Seed', desc: 'Throw it at the foe in front of you for 35 damage.', kind: 'throw', price: 45 },
  sleeporb: { name: 'Lull Orb', desc: 'Every foe in the room falls asleep.', kind: 'orb', price: 80 },
  sloworb: { name: 'Drag Orb', desc: 'Every foe in the room slows down.', kind: 'orb', price: 60 },
  revive: { name: 'Rekindle Ember', desc: 'If you faint, you get right back up with full HP. Used up when it saves you.', kind: 'passive', price: 250 },
  ironclaw: { name: 'Iron Claw', desc: 'Equip: +3 attack. Bram can sharpen it.', kind: 'claw', atk: 3, price: 150 },
  emberclaw: { name: 'Ember Claw', desc: 'Equip: +6 attack, and hits can set foes burning.', kind: 'claw', atk: 6, adds: ['burn'], price: 420 },
  leafcharm: { name: 'Leaf Charm', desc: 'Equip: +3 defense. Bram can polish it.', kind: 'amulet', def: 3, price: 150 },
  stonecharm: { name: 'Stone Charm', desc: 'Equip: +6 defense.', kind: 'amulet', def: 6, price: 420 },
  thriftcharm: { name: 'Thrift Charm', desc: 'Equip: +1 defense, and your belly drains half as fast.', kind: 'amulet', def: 1, adds: ['thrift'], price: 300 },
  pebble: { name: 'Gravel Stone', desc: 'Throw it straight ahead: hits the first foe in line for 10.', kind: 'shot', dmg: 10, price: 8 },
  ironspike: { name: 'Iron Spike', desc: 'Throw it straight ahead: hits the first foe in line for 22.', kind: 'shot', dmg: 22, price: 24 },
};
// Garden, kitchen and building materials.
Object.assign(ITEMS, {
  seed_emberroot: { name: 'Emberroot Seeds', desc: 'Plant in your garden. Grows in spring and autumn, ready in 3 days.', kind: 'seed', crop: 'emberroot', price: 30 },
  seed_glowberry: { name: 'Glowberry Seeds', desc: 'Plant in your garden. Grows in summer, ready in 4 days.', kind: 'seed', crop: 'glowberry', price: 40 },
  seed_frostmint: { name: 'Frostmint Seeds', desc: 'Plant in your garden. The one crop that grows in winter, ready in 3 days.', kind: 'seed', crop: 'frostmint', price: 35 },
  seed_sunbloom: { name: 'Sunbloom Seeds', desc: 'Plant in your garden. Grows in summer, ready in 5 days. Villagers adore the flower.', kind: 'seed', crop: 'sunbloom', price: 60 },
  seed_moonpod: { name: 'Moonpod Seeds', desc: 'Plant in your garden. Grows in autumn, ready in 4 days.', kind: 'seed', crop: 'moonpod', price: 50 },
  emberroot: { name: 'Emberroot', desc: 'A warm, peppery root. Fills your belly by 25% and restores 10 HP.', kind: 'dish', belly: 25, heal: 10, price: 30 },
  glowberry: { name: 'Glowberry', desc: 'A berry that shines faintly. Restores 30 HP.', kind: 'dish', heal: 30, price: 40 },
  frostmint: { name: 'Frostmint', desc: 'Cool leaves that clear your head. Cures sleep, burn, slow and dizziness.', kind: 'dish', cure: true, heal: 5, price: 35 },
  sunbloom: { name: 'Sunbloom', desc: 'A golden flower. Everyone in Ashvale loves getting one.', kind: 'dish', heal: 5, price: 90 },
  moonpod: { name: 'Moonpod', desc: "A silver pod. Refills Lumi's SP by 25.", kind: 'dish', sp: 25, price: 55 },
  emberstew: { name: 'Ember Stew', desc: 'Fills your belly all the way and restores 40 HP.', kind: 'dish', belly: 100, heal: 40, price: 120 },
  berrytart: { name: 'Glowberry Tart', desc: 'Restores all HP and fills your belly by 50%.', kind: 'dish', heal: 999, belly: 50, price: 160 },
  minttea: { name: 'Frostmint Tea', desc: "Cures every ailment, restores 25 HP and 20 of Lumi's SP.", kind: 'dish', cure: true, heal: 25, sp: 20, price: 90 },
  sunsalad: { name: 'Sunbloom Salad', desc: "Ember's attacks hit 50% harder for 20 turns, and it restores 20 HP.", kind: 'dish', kindle: 20, heal: 20, price: 180 },
  moonsoup: { name: 'Moonpod Soup', desc: "Refills Lumi's SP and fills your belly by 60%.", kind: 'dish', sp: 99, belly: 60, price: 150 },
  heartypie: { name: 'Hearthside Pie', desc: 'Restores all HP, fills your belly and fires Ember up for 12 turns.', kind: 'dish', heal: 999, belly: 100, kindle: 12, price: 320 },
  oldtimber: { name: 'Old Timber', desc: 'Sturdy beams from the deep. Used for town projects.', kind: 'material', price: 40 },
  lanternglass: { name: 'Lantern Glass', desc: 'Clear glass that holds a glow. Used for town projects.', kind: 'material', price: 60 },
});
// The big item round: more claws and charms, forging fluxes, brews, throwables, orbs, scrolls, keepsakes and heart stones.
export const ADD_NAMES = { burn: 'Burn', slow: 'Slow', sleep: 'Sleep', confuse: 'Daze', heal: 'Mend', gold: 'Gold', sweep: 'Sweep', thrift: 'Thrift', ward: 'Ward', counter: 'Thorns', dodge: 'Dodge', regen: 'Spring' };
export const ADD_INFO = { burn: 'hits can set foes burning', slow: 'hits can slow foes', sleep: 'hits can put foes to sleep', confuse: 'hits can daze foes', heal: 'hits can heal Ember a little', gold: 'beaten foes drop gold', sweep: 'swings hit the foes beside your target too', thrift: 'your belly drains half as fast', ward: 'shrugs off half of all ailments', counter: 'returns a quarter of the damage you take', dodge: 'dodges one hit in eight', regen: 'heals Ember a little every few steps' };
const CLAW_ADDS = ['burn', 'slow', 'sleep', 'confuse', 'heal', 'gold', 'sweep'];
Object.assign(ITEMS, {
  twigclaw: { name: 'Twig Claw', kind: 'claw', atk: 1, price: 40 },
  copperclaw: { name: 'Copper Claw', kind: 'claw', atk: 2, price: 90 },
  hookclaw: { name: 'Hook Claw', kind: 'claw', atk: 4, price: 220 },
  goldclaw: { name: 'Prospector Claw', kind: 'claw', atk: 3, adds: ['gold'], price: 350 },
  frostclaw: { name: 'Rime Claw', kind: 'claw', atk: 5, adds: ['slow'], price: 360 },
  sparkclaw: { name: 'Crackle Claw', kind: 'claw', atk: 5, adds: ['confuse'], price: 380 },
  duskclaw: { name: 'Dusk Claw', kind: 'claw', atk: 5, adds: ['sleep'], price: 380 },
  mendclaw: { name: 'Mending Claw', kind: 'claw', atk: 4, adds: ['heal'], price: 400 },
  forkclaw: { name: 'Fork Claw', kind: 'claw', atk: 6, adds: ['sweep'], price: 520 },
  rootclaw: { name: 'Rootwood Claw', kind: 'claw', atk: 8, adds: ['slow'], price: 640 },
  glassclaw: { name: 'Glass Claw', kind: 'claw', atk: 10, price: 800 },
  starclaw: { name: 'Starfall Claw', kind: 'claw', atk: 13, price: 1400 },
  barkcharm: { name: 'Bark Charm', kind: 'amulet', def: 2, price: 80 },
  shellcharm: { name: 'Shell Charm', kind: 'amulet', def: 5, price: 300 },
  wardcharm: { name: 'Ward Charm', kind: 'amulet', def: 4, adds: ['ward'], price: 380 },
  cloudcharm: { name: 'Cloud Charm', kind: 'amulet', def: 3, adds: ['dodge'], price: 400 },
  thorncharm: { name: 'Thorn Charm', kind: 'amulet', def: 4, adds: ['counter'], price: 420 },
  mendcharm: { name: 'Spring Charm', kind: 'amulet', def: 4, adds: ['regen'], price: 450 },
  kilncharm: { name: 'Kiln Charm', kind: 'amulet', def: 7, adds: ['ward'], price: 600 },
  glasscharm: { name: 'Glass Charm', kind: 'amulet', def: 9, price: 780 },
  starcharm: { name: 'Starfall Charm', kind: 'amulet', def: 12, price: 1400 },
  // forging fluxes: add one to two claws or two charms at the home stove
  bindflux: { name: 'Binding Flux', kind: 'flux', fx: 'bind', desc: 'Forging: the new piece keeps only the first piece\'s add-ons.', price: 120 },
  keenflux: { name: 'Keen Flux', kind: 'flux', fx: 'keen', desc: 'Forging: the new piece takes the stronger of the two kinds, whichever you pick first.', price: 160 },
  weldflux: { name: 'Weld Flux', kind: 'flux', fx: 'weld', desc: 'Forging: the new piece can hold three add-ons instead of two.', price: 260 },
  riseflux: { name: 'Rising Flux', kind: 'flux', fx: 'rise', desc: 'Forging: the new piece gets 2 extra levels.', price: 220 },
  emberflux: { name: 'Ember Flux', kind: 'flux', add: 'burn', slot: 'claw', price: 140 },
  frostflux: { name: 'Frost Flux', kind: 'flux', add: 'slow', slot: 'claw', price: 140 },
  sparkflux: { name: 'Crackle Flux', kind: 'flux', add: 'confuse', slot: 'claw', price: 150 },
  duskflux: { name: 'Dusk Flux', kind: 'flux', add: 'sleep', slot: 'claw', price: 150 },
  goldflux: { name: 'Prospector Flux', kind: 'flux', add: 'gold', slot: 'claw', price: 160 },
  mendflux: { name: 'Mending Flux', kind: 'flux', add: 'heal', slot: 'claw', price: 170 },
  thornflux: { name: 'Thorn Flux', kind: 'flux', add: 'counter', slot: 'amulet', price: 160 },
  wardflux: { name: 'Ward Flux', kind: 'flux', add: 'ward', slot: 'amulet', price: 150 },
  cloudflux: { name: 'Cloud Flux', kind: 'flux', add: 'dodge', slot: 'amulet', price: 160 },
  // brews
  bigtonic: { name: 'Great Tonic', desc: 'Restores 120 HP.', kind: 'brew', heal: 120, price: 110 },
  focusbrew: { name: 'Focus Brew', desc: "Ember's attacks hit 50% harder for 20 turns.", kind: 'brew', kindle: 20, price: 140 },
  ironbrew: { name: 'Ironbark Brew', desc: 'Ember takes 40% less damage for 20 turns.', kind: 'brew', guard: 20, price: 140 },
  brightoil: { name: 'Bright Oil', desc: "Fills Lumi's SP and relights her to full health.", kind: 'brew', sp: 999, lumi: true, price: 150 },
  clearbroth: { name: 'Clear Broth', desc: 'Cures every ailment, restores 30 HP and fills your belly by 15%.', kind: 'brew', cure: true, heal: 30, belly: 15, price: 70 },
  // throwables that seek the nearest foe in sight
  frostcone: { name: 'Frost Cone', desc: 'Throw it: the nearest foe in sight takes 18 and slows down.', kind: 'throw', dmg: 18, inflict: ['slow', 10], price: 45 },
  emberpine: { name: 'Ember Pinecone', desc: 'Throw it: the nearest foe in sight takes 20 and catches fire.', kind: 'throw', dmg: 20, inflict: ['burn', 5], price: 50 },
  dizzynut: { name: 'Dizzy Nut', desc: 'Throw it: the nearest foe in sight gets dazed.', kind: 'throw', dmg: 4, inflict: ['confuse', 8], price: 40 },
  heavystone: { name: 'Heavy Stone', desc: 'Throw it straight ahead: hits the first foe in line for 40.', kind: 'shot', dmg: 40, price: 50 },
  starshot: { name: 'Star Shard', desc: 'Throw it straight ahead: hits the first foe in line for 70.', kind: 'shot', dmg: 70, price: 110 },
  // orbs: work on every foe in sight
  blastorb: { name: 'Burst Orb', desc: 'Every foe in the room takes 30.', kind: 'orb', aoe: 30, price: 120 },
  fireorb: { name: 'Kindle Orb', desc: 'Every foe in the room catches fire.', kind: 'orb', status: ['burn', 6], price: 100 },
  dizzorb: { name: 'Spin Orb', desc: 'Every foe in the room gets dazed.', kind: 'orb', status: ['confuse', 8], price: 90 },
  mendorb: { name: 'Hearth Orb', desc: 'Heals Ember and Lumi by 80.', kind: 'orb', healAll: 80, price: 130 },
  revealorb: { name: 'Sight Orb', desc: 'Shows the whole floor, its traps and its items.', kind: 'orb', reveal: true, price: 70 },
  // scrolls and tools
  twinleaf: { name: 'Twin Leaf', desc: 'Copies one other item in your bag. It can\'t copy keepsakes, Rekindle Embers or other Twin Leaves.', kind: 'scroll', price: 600 },
  whetstone: { name: 'Whetstone', desc: 'Your equipped claw gains a level.', kind: 'scroll', tune: 'claw', price: 180 },
  polishcloth: { name: 'Polish Cloth', desc: 'Your equipped charm gains a level.', kind: 'scroll', tune: 'amulet', price: 180 },
  mapscroll: { name: "Surveyor's Map", desc: 'Shows the whole floor on your map.', kind: 'scroll', price: 50 },
  trapchalk: { name: 'Trap Chalk', desc: 'Marks every trap on the floor.', kind: 'scroll', price: 40 },
  lurescroll: { name: "Magpie's Lure", desc: 'Pulls every item on the floor into your bag, while there is room.', kind: 'scroll', price: 90 },
  // keepsakes: left behind when Bram retires a well-forged piece of gear
  clawmemento: { name: 'Claw Keepsake', desc: 'Use it: +1 attack for good.', kind: 'memento', price: 400 },
  charmmemento: { name: 'Charm Keepsake', desc: 'Use it: +1 defense for good.', kind: 'memento', price: 400 },
  heartmemento: { name: 'Heart Keepsake', desc: 'Use it: +8 max HP for good.', kind: 'memento', price: 600 },
  // heart stones: one big blast at everything in sight
  emberstone: { name: 'Emberheart Stone', desc: 'Every foe in sight takes 40 and catches fire.', kind: 'stone', aoe: 40, status: ['burn', 6], price: 260 },
  froststone: { name: 'Winterheart Stone', desc: 'Every foe in sight takes 30 and slows down.', kind: 'stone', aoe: 30, status: ['slow', 12], price: 220 },
  stormstone: { name: 'Stormheart Stone', desc: 'Every foe in sight takes 60.', kind: 'stone', aoe: 60, price: 320 },
});
for (const [k, it] of Object.entries(ITEMS)) {
  if (it.kind === 'flux' && it.add) it.desc = `Forging: adds ${ADD_NAMES[it.add]} to ${it.slot === 'claw' ? 'claws' : 'charms'} (${ADD_INFO[it.add]}).`;
  if ((it.kind === 'claw' || it.kind === 'amulet') && !it.desc) it.desc = `Equip: +${it.atk || it.def} ${it.kind === 'claw' ? 'attack' : 'defense'}${(it.adds || []).length ? `, and ${it.adds.map((a) => ADD_INFO[a]).join(', and ')}` : ''}.`;
}
export const addsOf = (k) => (ITEMS[k] && ITEMS[k].adds) || [];
// What deeper floors can hold beyond the basics; ed is the effective depth.
export function deepLoot(ed) {
  const l = ['frostcone', 'dizzynut', 'heavystone', 'clearbroth', 'bigtonic', 'mapscroll', 'trapchalk', 'twigclaw', 'copperclaw', 'barkcharm', 'bindflux', 'emberflux', 'frostflux'];
  if (ed >= 8) l.push('emberpine', 'focusbrew', 'ironbrew', 'brightoil', 'blastorb', 'dizzorb', 'revealorb', 'hookclaw', 'shellcharm', 'goldclaw', 'riseflux', 'sparkflux', 'duskflux', 'wardflux', 'blazewand3', 'swapwand3', 'whetstone', 'polishcloth');
  if (ed >= 12) l.push('fireorb', 'mendorb', 'lurescroll', 'frostclaw', 'sparkclaw', 'duskclaw', 'mendclaw', 'wardcharm', 'cloudcharm', 'thorncharm', 'keenflux', 'goldflux', 'mendflux', 'thornflux', 'cloudflux', 'froststone', 'starshot');
  if (ed >= 20) l.push('forkclaw', 'mendcharm', 'kilncharm', 'rootclaw', 'weldflux', 'emberstone', 'twinleaf');
  if (ed >= 30) l.push('glassclaw', 'glasscharm', 'stormstone', 'twinleaf');
  if (ed >= 42) l.push('starclaw', 'starcharm');
  return l;
}
// Forged gear is saved with the game and registered as items of its own (keys fg1, fg2 ...).
export function registerForged(save) {
  for (const [k, def] of Object.entries(save.forged || {})) ITEMS[k] = def;
}
// Wands: each charge is its own key (gustwand3 -> gustwand2 ...), so the bag stays a plain list.
export const WANDS = {
  gustwand: { name: 'Gust Wand', max: 5, price: 150, desc: 'Zaps the first foe in front of you: it flies back up to 5 tiles, and takes 8 if it slams into a wall.' },
  dozewand: { name: 'Doze Wand', max: 4, price: 180, desc: 'Zaps the first foe in front of you to sleep.' },
  mirewand: { name: 'Mire Wand', max: 5, price: 120, desc: 'Zaps the first foe in front of you and slows it down.' },
  blazewand: { name: 'Blaze Wand', max: 4, price: 200, desc: 'Zaps the first foe in front of you for 12 and sets it burning.' },
  swapwand: { name: 'Swap Wand', max: 5, price: 160, desc: 'Zaps the first foe in front of you, and you trade places with it.' },
};
for (const [id, w] of Object.entries(WANDS)) {
  for (let n = 1; n <= w.max; n++) ITEMS[id + n] = { name: `${w.name} (${n})`, desc: `${w.desc} ${n} charge${n === 1 ? '' : 's'} left.`, kind: 'wand', wand: id, charges: n, price: Math.round(w.price * n / w.max) };
}
export const wandOf = (key) => (ITEMS[key] && ITEMS[key].kind === 'wand' ? ITEMS[key].wand : null);
export const baseOf = (key) => (ITEMS[key] && ITEMS[key].base) || wandOf(key) || key;

export const SHOP_STOCK = ['bun', 'loaf', 'tonic', 'spark', 'oil', 'charm'];
export function shopStock(save) {
  const list = ['bun', 'loaf', 'tonic', 'cureherb', 'spark', 'sleepseed', 'oil', 'charm', 'ironclaw', 'leafcharm'];
  if (save.best >= 4) list.push('blastseed', 'sloworb', 'sleeporb', 'emberclaw', 'stonecharm');
  if (save.best >= 7) list.push('thriftcharm', 'revive', 'bigtonic', 'clearbroth', 'shellcharm', 'hookclaw');
  if (save.cleared) list.push('focusbrew', 'ironbrew', 'brightoil', 'mapscroll', 'whetstone', 'polishcloth', 'bindflux', 'riseflux');
  if ((save.sideClear || {}).archive) list.push('keenflux', 'weldflux', 'wardcharm', 'frostclaw', 'blastorb');
  return list;
}
// Dibble's cart (arrives after the first boss): throwing stones and wands.
export function dibbleStock(save) {
  const list = ['pebble', 'ironspike', 'spark', 'mirewand5', 'gustwand5'];
  if ((save.chapter || 0) >= 2) list.push('dozewand4', 'blastseed', 'frostcone', 'dizzynut', 'heavystone');
  if (save.cleared) list.push('emberpine', 'blazewand4', 'swapwand5', 'trapchalk', 'emberflux', 'frostflux', 'sparkflux');
  if ((save.sideClear || {}).archive) list.push('starshot', 'duskflux', 'goldflux', 'thornflux', 'wardflux');
  return list;
}
export const isGear = (k) => ITEMS[k] && (ITEMS[k].kind === 'claw' || ITEMS[k].kind === 'amulet');
export const upgradeCost = (lv) => 100 * (lv + 1);
export const MAX_UPGRADE = 5;
export function gearAtk(save) { const c = save.gear?.claw; return c ? ITEMS[c].atk + (save.gearLv?.claw || 0) : 0; }
export function gearDef(save) { const a = save.gear?.amulet; return a ? ITEMS[a].def + (save.gearLv?.amulet || 0) : 0; }
export const STATUS_NAMES = { sleep: 'Asleep', burn: 'Burning', slow: 'Slowed', confuse: 'Dizzy', kindle: 'Kindled', guard: 'Guarded' };

export const ENEMIES = {
  cinderling: { name: 'Cinderling', hp: 9, atk: 4, def: 0, xp: 6, from: 1, to: 5 },
  bramble: { name: 'Bramblepod', hp: 13, atk: 5, def: 1, xp: 8, from: 2, to: 6 },
  mite: { name: 'Kiln Mite', hp: 11, atk: 6, def: 1, xp: 9, from: 2, to: 7 },
  glint: { name: 'Glint', hp: 15, atk: 7, def: 2, xp: 12, from: 4, to: 10 },
  shardling: { name: 'Shardling', hp: 22, atk: 8, def: 3, xp: 15, from: 5, to: 10 },
  ashhorn: { name: 'Ashhorn', hp: 32, atk: 10, def: 4, xp: 22, from: 7, to: 10, inflict: ['burn', 0.2, 4] },
  moth: { name: 'Pilfer Moth', hp: 12, atk: 3, def: 1, xp: 10, from: 2, to: 10, trick: 'thief' },
  puff: { name: 'Spore Puff', hp: 14, atk: 5, def: 1, xp: 11, from: 3, to: 10, trick: 'ranged' },
  wax: { name: 'Wax Slime', hp: 18, atk: 6, def: 2, xp: 12, from: 4, to: 10, trick: 'split' },
};
ENEMIES.bramble.inflict = ['sleep', 0.15, 3];
// The Sunken Archive's own foes. arc is the range of Archive floors they live on; the tower never uses them.
Object.assign(ENEMIES, {
  inkling: { name: 'Inkling', hp: 39, atk: 12, def: 5, xp: 34, from: 99, to: 0, arc: [1, 6], inflict: ['slow', 0.25, 5] },
  pagewisp: { name: 'Page Wisp', hp: 32, atk: 11, def: 4, xp: 32, from: 99, to: 0, arc: [1, 7], trick: 'ranged', shot: 'flings a sharp page' },
  bookmite: { name: 'Bookmite', hp: 44, atk: 12, def: 7, xp: 36, from: 99, to: 0, arc: [2, 8], trick: 'thief' },
  quillknight: { name: 'Quill Knight', hp: 56, atk: 15, def: 9, xp: 48, from: 99, to: 0, arc: [3, 9] },
  driftlamp: { name: 'Drift Lantern', hp: 51, atk: 14, def: 7, xp: 46, from: 99, to: 0, arc: [6, 12], inflict: ['confuse', 0.25, 4] },
  barnacle: { name: 'Barnacle Golem', hp: 84, atk: 16, def: 13, xp: 62, from: 99, to: 0, arc: [6, 13] },
  eelstring: { name: 'Eelstring', hp: 48, atk: 17, def: 7, xp: 50, from: 99, to: 0, arc: [7, 14], trick: 'ranged', shot: 'lashes out' },
  gloomfin: { name: 'Gloomfin', hp: 65, atk: 19, def: 9, xp: 60, from: 99, to: 0, arc: [11, 15], inflict: ['sleep', 0.2, 3] },
  mirrorshade: { name: 'Mirror Shade', hp: 74, atk: 19, def: 11, xp: 66, from: 99, to: 0, arc: [11, 15], trick: 'split' },
  hollowchoir: { name: 'Hollow Choir', hp: 69, atk: 21, def: 12, xp: 70, from: 99, to: 0, arc: [12, 15], inflict: ['confuse', 0.3, 4] },
});
// The Rootmaze (dungeon three) and the Skyward Stair (dungeon four). dun names the dungeon; arc its floors.
Object.assign(ENEMIES, {
  sprigling: { name: 'Sprigling', hp: 72, atk: 21, def: 9, xp: 70, from: 99, to: 0, dun: 'rootmaze', arc: [1, 8] },
  rootsnap: { name: 'Rootsnap', hp: 80, atk: 22, def: 10, xp: 76, from: 99, to: 0, dun: 'rootmaze', arc: [1, 9], inflict: ['slow', 0.12, 3] },
  burrowbug: { name: 'Burrow Beetle', hp: 70, atk: 20, def: 13, xp: 74, from: 99, to: 0, dun: 'rootmaze', arc: [2, 10], trick: 'thief' },
  acornard: { name: 'Acornard', hp: 64, atk: 22, def: 8, xp: 72, from: 99, to: 0, dun: 'rootmaze', arc: [3, 12], trick: 'ranged', shot: 'pelts you with acorns' },
  thistlehog: { name: 'Thistlehog', hp: 104, atk: 24, def: 14, xp: 90, from: 99, to: 0, dun: 'rootmaze', arc: [5, 13] },
  glowcap: { name: 'Glowcap', hp: 86, atk: 24, def: 10, xp: 88, from: 99, to: 0, dun: 'rootmaze', arc: [8, 16], trick: 'ranged', shot: 'puffs glowing spores', inflict: ['sleep', 0.2, 3] },
  lumoth: { name: 'Lumoth', hp: 78, atk: 25, def: 9, xp: 86, from: 99, to: 0, dun: 'rootmaze', arc: [9, 16], inflict: ['confuse', 0.25, 4] },
  puffball: { name: 'Puffball', hp: 96, atk: 24, def: 11, xp: 90, from: 99, to: 0, dun: 'rootmaze', arc: [10, 18], trick: 'split' },
  thornling: { name: 'Thornling', hp: 100, atk: 27, def: 13, xp: 98, from: 99, to: 0, dun: 'rootmaze', arc: [14, 20], inflict: ['burn', 0.2, 4] },
  bramblewolf: { name: 'Bramble Wolf', hp: 128, atk: 29, def: 15, xp: 112, from: 99, to: 0, dun: 'rootmaze', arc: [15, 20] },
  puffcloud: { name: 'Puffcloud', hp: 104, atk: 28, def: 12, xp: 110, from: 99, to: 0, dun: 'sky', arc: [1, 9], inflict: ['sleep', 0.2, 3] },
  zephyr: { name: 'Zephyr Wisp', hp: 92, atk: 29, def: 11, xp: 108, from: 99, to: 0, dun: 'sky', arc: [1, 10], trick: 'ranged', shot: 'throws a cutting gust' },
  magpie: { name: 'Sky Magpie', hp: 98, atk: 27, def: 13, xp: 110, from: 99, to: 0, dun: 'sky', arc: [2, 12], trick: 'thief' },
  kitewing: { name: 'Kitewing', hp: 110, atk: 31, def: 12, xp: 118, from: 99, to: 0, dun: 'sky', arc: [4, 13] },
  hailgolem: { name: 'Hail Golem', hp: 160, atk: 31, def: 19, xp: 140, from: 99, to: 0, dun: 'sky', arc: [8, 17], inflict: ['slow', 0.12, 3] },
  sparkjelly: { name: 'Spark Jelly', hp: 118, atk: 32, def: 13, xp: 130, from: 99, to: 0, dun: 'sky', arc: [9, 18], inflict: ['confuse', 0.25, 4] },
  thundermite: { name: 'Thundermite', hp: 124, atk: 34, def: 14, xp: 136, from: 99, to: 0, dun: 'sky', arc: [10, 19], inflict: ['burn', 0.2, 4] },
  nimbusram: { name: 'Nimbus Ram', hp: 170, atk: 35, def: 18, xp: 156, from: 99, to: 0, dun: 'sky', arc: [14, 22] },
  starling: { name: 'Starling', hp: 132, atk: 35, def: 15, xp: 150, from: 99, to: 0, dun: 'sky', arc: [17, 25], trick: 'split' },
  comet: { name: 'Comet Imp', hp: 128, atk: 37, def: 14, xp: 156, from: 99, to: 0, dun: 'sky', arc: [18, 25], trick: 'ranged', shot: 'hurls a tiny comet', inflict: ['burn', 0.2, 4] },
});
for (const e of Object.values(ENEMIES)) if (e.dun) { e.hp = Math.round(e.hp * 0.85); e.atk = Math.round(e.atk * (e.dun === 'sky' ? 0.76 : 0.82)); }
ENEMIES.glint.inflict = ['slow', 0.2, 5];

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

// Side dungeons: optional, with their own rules. Ember goes in at level 1 with an empty bag and no gear,
// and comes back out with everything as it was. Gold found inside is kept. Nic's rule: each later dungeon adds 5 floors.
export const SIDE = {
  well: { id: 'well', name: 'Sunken Well', floors: 15, unlock: 4, reward: 1000, reset: true, rules: 'Start at level 1 with an empty bag and no gear. Gold you find is yours to keep.' },
  // Post-game: no bottom. Normal rules (your own level, bag and gear; fainting costs the bag and half your gold).
  deep: { id: 'deep', name: 'Endless Deep', floors: Infinity, reward: 0, reset: false, rules: 'Bring your own level, bag and gear. It never ends, and it gets tougher every floor.' },
  // The second dungeon: 15 floors under the relit flame, opened once the tower is cleared.
  archive: { id: 'archive', name: 'Sunken Archive', floors: 15, reward: 1500, reset: false, own: true,
    rules: 'Bring your own level, bag and gear. Fainting costs your bag and half your gold.',
    areas: [{ name: 'Sunken Archive', theme: 'archive' }, { name: 'Drowned Stacks', theme: 'tide' }, { name: 'Abyssal Index', theme: 'abyss' }],
    bosses: {
      5: { kind: 'inkmother', name: 'Inkmother', hp: 240, atk: 19, def: 8, xp: 520 },
      10: { kind: 'colossus', name: 'Tide Colossus', hp: 360, atk: 22, def: 12, xp: 900 },
      15: { kind: 'keeper', name: 'The Drowned Keeper', hp: 500, atk: 25, def: 14, xp: 1600 },
    } },
  rootmaze: { id: 'rootmaze', name: 'Rootmaze', floors: 20, reward: 3000, reset: false, own: true, base: 25, grow: 0.03,
    rules: 'Bring your own level, bag and gear. Fainting costs your bag and half your gold.',
    areas: [{ name: 'Rootmaze', theme: 'roots' }, { name: 'Glowcap Caverns', theme: 'fungus' }, { name: 'Thornheart', theme: 'thorn' }],
    bosses: {
      7: { kind: 'mossback', name: 'Old Mossback', hp: 620, atk: 30, def: 15, xp: 2400 },
      14: { kind: 'sporequeen', name: 'The Spore Queen', hp: 820, atk: 33, def: 16, xp: 3400 },
      20: { kind: 'thornheart', name: 'Thornheart', hp: 1100, atk: 36, def: 18, xp: 5000 },
    } },
  sky: { id: 'sky', name: 'Skyward Stair', floors: 25, reward: 6000, reset: false, own: true, base: 40, grow: 0.025,
    rules: 'Bring your own level, bag and gear. Fainting costs your bag and half your gold.',
    areas: [{ name: 'Cloudwalk', theme: 'cloud' }, { name: 'Stormcrown', theme: 'storm' }, { name: 'Starfield', theme: 'star' }],
    bosses: {
      8: { kind: 'galekite', name: 'Gale Kite', hp: 1000, atk: 38, def: 18, xp: 5600 },
      16: { kind: 'thunderhorn', name: 'Thunderhorn', hp: 1350, atk: 41, def: 20, xp: 7400 },
      25: { kind: 'hollowstar', name: 'The Hollow Star', hp: 1900, atk: 45, def: 22, xp: 12000 },
    } },
};
export function foePool(g, ed = effDepth(g)) {
  const run = sideRun(g);
  if (run && SIDE[run.id].own) return Object.keys(ENEMIES).filter((k) => ENEMIES[k].arc && (ENEMIES[k].dun || 'archive') === run.id && g.depth >= ENEMIES[k].arc[0] && g.depth <= ENEMIES[k].arc[1]);
  const pd = poolDepth(ed);
  return Object.keys(ENEMIES).filter((k) => pd >= ENEMIES[k].from && pd <= ENEMIES[k].to);
}
export const poolDepth = (ed) => Math.min(10, ed);
const SIDE_THEMES = ['stone', 'crystal', 'ember'];
export const sideRun = (g) => g.save.sideRun || null;
export function effDepth(g, depth = g.depth) {
  const run = sideRun(g);
  if (!run) return depth;
  if (run.id === 'deep') return 9 + Math.floor(depth / 3);
  if (SIDE[run.id].own) return (SIDE[run.id].base ?? 10) + depth;
  return Math.max(1, Math.ceil(depth * 10 / SIDE[run.id].floors));
}
export function areaOf(g) {
  const run = sideRun(g);
  if (!run) return areaFor(g.depth);
  const sd = SIDE[run.id];
  const per = sd.areas ? Math.ceil(sd.floors / sd.areas.length) : 5;
  const band = Math.floor((g.depth - 1) / per);
  if (sd.areas) { const b = Math.min(sd.areas.length - 1, band), a = sd.areas[b]; return { name: a.name, theme: a.theme, floors: [b * per + 1, Math.min(sd.floors, b * per + per)] }; }
  return { name: sd.name, theme: SIDE_THEMES[run.id === 'deep' ? band % 3 : Math.min(2, band)], floors: [1, sd.floors] };
}
export const lastFloor = (g) => (sideRun(g) ? SIDE[sideRun(g).id].floors : LAST_FLOOR);
const STASH_KEYS = ['level', 'xp', 'maxhp', 'atk', 'def', 'bag', 'gear', 'gearLv', 'lumi'];
export function enterSide(g, id) {
  const s = g.save, fresh = newSave();
  if (s.sideRun) restoreSide(g);
  if (!SIDE[id].reset) { s.sideRun = { id }; enterFloor(g, 1); g.log.push(`Into the ${SIDE[id].name}.`); return; }
  const stash = JSON.parse(JSON.stringify(Object.fromEntries(STASH_KEYS.map((k) => [k, s[k]]))));
  for (const k of STASH_KEYS) s[k] = JSON.parse(JSON.stringify(fresh[k]));
  s.bag = [];
  s.sideRun = { id, stash };
  enterFloor(g, 1);
  g.log.push(`Into the ${SIDE[id].name}. Level 1, empty bag.`);
}
// Put Ember's real level, bag and gear back. Safe to call when no side run is going.
export function restoreSide(g) {
  const s = g.save, run = s.sideRun;
  if (!run) return null;
  if (run.stash) for (const k of STASH_KEYS) s[k] = run.stash[k];
  delete s.sideRun;
  return run.id;
}
export function clearSide(g) {
  const run = sideRun(g);
  if (!run) return 0;
  const sd = SIDE[run.id];
  g.save.sideClear = g.save.sideClear || {};
  g.save.sideClear[run.id] = (g.save.sideClear[run.id] || 0) + 1;
  g.save.gold += sd.reward;
  enterTown(g, `You made it through the ${sd.name}! ${sd.reward} gold reward.`);
  return sd.reward;
}

// Villager requests: posted on the town board after the first boss. Fetch requests take the item from the bag.
export const REQUESTS = [
  { id: 'herb', from: 'Tilly', text: 'Bring me a Clear Herb. My cousin caught a chill down by the well.', fetch: 'cureherb', reward: { gold: 120, item: 'loaf' } },
  { id: 'deep5', from: 'Marlo', text: 'Reach 5F in the tower so I know the Crystal Depths are safe.', need: (s) => s.best >= 5, reward: { item: 'ironclaw' } },
  { id: 'cinder', from: 'Bram', text: 'Knock out 12 Cinderlings. They keep singeing my deliveries.', need: (s) => (s.kills?.cinderling || 0) >= 12, reward: { gold: 250 } },
  { id: 'moths', from: 'Dibble', text: 'Beat 4 Pilfer Moths. They stole my good polishing cloth!', need: (s) => (s.kills?.moth || 0) >= 4, reward: { item: 'gustwand5' } },
  { id: 'well5', from: 'Old Orrin', text: 'Reach 5F of the Sunken Well and tell me what you see.', need: (s) => (s.sideBest?.well || 0) >= 5, reward: { item: 'revive' } },
  { id: 'spark', from: 'Wren', text: 'Bring me 2 Spark Stones for my lighthouse model.', fetch: 'spark', count: 2, reward: { gold: 90, item: 'dozewand4' } },
  { id: 'warden', from: 'Old Orrin', text: 'The Ember Ashhorn still rules the bottom. Relight the great flame.', need: (s) => (s.chapter || 0) >= 3, reward: { gold: 1000 } },
];
export function requestState(save, r) {
  if ((save.reqDone || []).includes(r.id)) return 'done';
  if (r.fetch) return save.bag.filter((k) => k === r.fetch).length >= (r.count || 1) ? 'ready' : 'open';
  return r.need(save) ? 'ready' : 'open';
}
export function claimRequest(g, id) {
  const s = g.save, r = REQUESTS.find((x) => x.id === id);
  if (!r || requestState(s, r) !== 'ready') return null;
  if (r.fetch) for (let i = 0; i < (r.count || 1); i++) s.bag.splice(s.bag.indexOf(r.fetch), 1);
  if (r.reward.item && s.bag.length >= 20) { g.log.push('Your bag is full. Make room first.'); return null; }
  s.reqDone = (s.reqDone || []).concat(r.id);
  if (r.reward.gold) s.gold += r.reward.gold;
  if (r.reward.item) s.bag.push(r.reward.item);
  return r;
}

export function areaFor(depth) {
  return DUNGEON.find((d) => depth >= d.floors[0] && depth <= d.floors[1]) || DUNGEON[DUNGEON.length - 1];
}

export const SKILLS = [
  { id: 'glow', name: 'Glow', cost: 10, lv: 1, desc: 'Lumi heals you for 25 HP.' },
  { id: 'flare', name: 'Flare', cost: 15, lv: 3, desc: 'Burns every foe next to you or Lumi for 16.' },
  { id: 'beacon', name: 'Beacon', cost: 20, lv: 5, desc: 'Lights up the whole floor map, traps included.' },
  { id: 'lullaby', name: 'Lullaby', cost: 18, lv: 7, desc: 'Every foe in sight falls asleep.' },
  { id: 'kindle', name: 'Kindle', cost: 15, lv: 9, desc: "Ember's attacks hit 50% harder for 12 turns." },
];
export const skillReady = (save, s) => save.level >= s.lv;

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
  const map = { w, h, tiles, roomAt, rooms, stairs: { x: tx, y: ty }, start: { x: sx, y: sy }, depth, traps: [] };
  const trapTypes = ['spike', 'spike', 'doze', 'warp', 'grumble', 'tar'];
  const nTraps = 2 + Math.floor(depth / 2);
  for (let i = 0, tries = 0; i < nTraps && tries < 200; tries++) {
    const rm = r.pick(rooms);
    const [x, y] = floorIn(rm);
    if ((x === sx && y === sy) || (x === tx && y === ty) || map.traps.some((t) => t.x === x && t.y === y)) continue;
    map.traps.push({ x, y, type: trapTypes[Math.min(trapTypes.length - 1, Math.floor(r() * (3 + depth)))], seen: false });
    i++;
  }
  if (depth >= 2 && r() < 0.22) {
    const cands = rooms.filter((rm) => rm !== startRoom && rm !== stairRoom && rm.w * rm.h >= 20);
    if (cands.length) map.house = r.pick(cands).id;
  }
  return map;
}

export function genBossFloor(depth, boss = BOSSES[depth]) {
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
  return { w, h, tiles, roomAt, rooms, stairs: null, bossStairs: { x: 15, y: 5 }, start: { x: 15, y: 21 }, depth, boss };
}

export function genTown(chapter = 0, life = null) {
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
  // Story chapters: each boss beaten brings something new to Ashvale.
  if (chapter >= 1) props.push({ type: 'stall', x: 12, y: 4, w: 2, h: 1 }, { type: 'board', x: 3, y: 9, w: 1, h: 1 });
  const decor = [];
  if (chapter >= 1) decor.push({ type: 'bunting', x0: 9, y0: 6, x1: 16, y1: 6, colors: [0xe05a3a, 0xf0c040, 0x4a8ad8] });
  if (chapter >= 2) decor.push({ type: 'bunting', x0: 7, y0: 10, x1: 14, y1: 12, colors: [0x8ad8ff, 0xc0a0ff, 0xffffff] }, { type: 'crystals', x: 25.7, y: 3 }, { type: 'crystals', x: -0.7, y: 16 });
  if (chapter >= 3) decor.push({ type: 'bunting', x0: 16, y0: 6, x1: 23, y1: 17, colors: [0xff8a3a, 0xffd060, 0xff5a3a] });
  if (life && life.festival) {
    decor.push({ type: 'bunting', x0: 9, y0: 8.6, x1: 16, y1: 8.6, colors: [0xffd060, 0xff8a5a, 0xffe8a0], h: 2.6 }, { type: 'bunting', x0: 9, y0: 11.6, x1: 16, y1: 11.6, colors: [0xffd060, 0xff8a5a, 0xffe8a0], h: 2.6 });
    for (const [x, y] of [[9.6, 8.6], [15.4, 8.6], [9.6, 11.6], [15.4, 11.6]]) decor.push({ type: 'lantern', x, y });
  }
  const built = (life && life.projects) || {};
  if (built.bakery) props.push({ type: 'house', id: 'bakery', x: 21, y: 9, w: 3, h: 2, roof: 0xd08a3a, label: 'Bakery', small: true });
  if (built.lookout) props.push({ type: 'lookout', x: 23, y: 3, w: 1, h: 1 });
  if (built.annex) props.push({ type: 'house', id: 'annex', x: 1, y: 16, w: 2, h: 2, roof: 0x6a4a9a, label: 'Library', small: true });
  if (built.bathhouse) props.push({ type: 'house', id: 'bath', x: 23, y: 12, w: 2, h: 3, roof: 0x4a8ab0, label: 'Bathhouse', small: true, steam: true });
  if (built.fountain) props.push({ type: 'fountain', x: 5, y: 10, w: 2, h: 2 });
  if (built.fence) props.push({ type: 'scarecrow', x: 1, y: 18, w: 1, h: 1 });
  if (built.lanterns) for (const [x, y] of [[3, 6], [13, 6], [22, 6], [20, 9]]) props.push({ type: 'lamp', x, y, w: 1, h: 1 });
  const plots = 6 + (built.fence ? 2 : 0);
  for (let i = 0; i < plots; i++) props.push({ type: 'plot', i, x: 3 + i, y: 18, w: 1, h: 1 });
  for (const p of props) block(p.x, p.y, p.w, p.h);
  // Villagers keep routines: where they stand depends on the time of day, the weather and festivals.
  const npcs = [];
  const who = { tilly: ['frog', 'Tilly'], marlo: ['rabbit', 'Marlo'], dibble: ['mole', 'Dibble'], wren: ['duck', 'Wren'], shopkeep: ['hedgehog', 'Bram'], elder: ['owl', 'Old Orrin'] };
  for (const [id, n] of Object.entries(NEWCOMERS)) who[id] = [n.kind, FRIENDS[id].name];
  const here = { tilly: true, marlo: true, dibble: chapter >= 1, wren: chapter >= 2 };
  for (const id of Object.keys(NEWCOMERS)) here[id] = !!(life && life.here && life.here[id]);
  for (const [id, spot] of Object.entries(villagerSpots(life))) {
    if (!spot || (here[id] === false) || (!(id in here) && !(life && life.festival))) continue;
    npcs.push({ id, kind: who[id][0], name: who[id][1], x: spot[0], y: spot[1] });
  }
  const door = (id, x, y) => ({ type: 'door', to: id, x, y });
  const triggers = [
    door('shop', 5, 5), door('store', 19, 5), door('elder', 4, 15), door('home', 11, 16), door('home', 12, 16),
    door('tower', 19, 16), door('tower', 20, 16),
    { type: 'well', x: 12, y: 9 }, { type: 'well', x: 13, y: 9 }, { type: 'well', x: 12, y: 10 }, { type: 'well', x: 13, y: 10 },
  ];
  for (const p of props) if (p.type === 'plot') triggers.push({ type: 'garden', to: p.i, x: p.x, y: p.y });
  if (built.bakery) triggers.push({ type: 'bakery', x: 21, y: 9 }, { type: 'bakery', x: 22, y: 9 }, { type: 'bakery', x: 23, y: 9 });
  if (built.lookout) triggers.push({ type: 'lookout', x: 23, y: 3 });
  if (built.fountain) for (const [x, y] of [[5, 10], [6, 10], [5, 11], [6, 11]]) triggers.push({ type: 'fountain', x, y });
  if (chapter >= 1) triggers.push({ type: 'talk', npc: 'dibble', x: 12, y: 4 }, { type: 'talk', npc: 'dibble', x: 13, y: 4 }, { type: 'talk', npc: 'board', x: 3, y: 9 });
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
    props, decor, npcs, triggers, paths, start: { x: 19, y: 18 }, town: true, chapter, life,
  };
}
// Where each villager stands. null means they're indoors.
export function villagerSpots(life) {
  const t = life || { clock: 'morning', weather: 'clear' };
  if (t.festival) return { tilly: [10, 9], marlo: [14, 9], dibble: [11, 12], wren: [15, 11], shopkeep: [9, 11], elder: [13, 12], juniper: [9, 5], sable: [14, 5], hattie: [17, 10], nutmeg: [10, 5], gus: [15, 5], vesper: null };
  const eve = t.clock === 'evening', w = t.weather;
  return {
    tilly: eve ? null : w === 'rain' ? [10, 9] : w === 'snow' ? [9, 9] : [11, 10],
    marlo: w === 'rain' || w === 'storm' ? null : eve ? [10, 11] : w === 'snow' ? [9, 12] : [12, 18],
    dibble: w === 'storm' ? null : [12, 5],
    wren: eve ? [18, 10] : w === 'rain' ? [11, 12] : [4, 9],
    juniper: w === 'storm' ? null : [7, 12],
    sable: eve ? [10, 9] : w === 'rain' || w === 'storm' || w === 'snow' ? null : [14, 5],
    hattie: eve ? null : [20, 10],
    nutmeg: eve || w === 'rain' || w === 'storm' ? null : [3, 16],
    gus: [24, 16],
    vesper: eve ? [22, 4] : null,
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
    triggers.push({ type: 'stove', x: 7, y: 3 });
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
    lumi: { maxhp: 24, atk: 4, def: 2, sp: 30, maxsp: 55 },
    best: 0, seen: { intro: false },
    gear: { claw: null, amulet: null }, gearLv: { claw: 0, amulet: 0 },
  };
}

export function xpForLevel(lv) { return Math.floor(12 * lv * (lv + 1) / 2); }

let nextId = 1;
function makeEnemy(kind, x, y, depth) {
  const d = ENEMIES[kind];
  const scale = 1 + Math.max(0, depth - (d.arc ? d.arc[0] : d.from)) * (d.arc ? (SIDE[d.dun || 'archive'].grow || 0.07) : 0.12);
  const hp = Math.round(d.hp * scale);
  return {
    id: nextId++, kind, team: 'foe', name: d.name, x, y, hp, maxhp: hp,
    atk: Math.round(d.atk * scale), def: d.def + Math.max(0, Math.floor((depth - (d.arc ? d.arc[0] : d.from)) / 3)),
    xp: Math.round(d.xp * scale), face: [0, 1], st: {},
  };
}

export function createGame(save, seed = Date.now()) {
  registerForged(save);
  const g = {
    save, seed, rng: makeRng(seed), mode: 'town', depth: 0, turn: 0,
    map: genTown(save.chapter || 0, lifeOf(save)), log: [], enemies: [], items: [], seen: null,
    hero: null, lumi: null, hunger: 100, runId: 0,
  };
  if (save.sideRun) restoreSide(g);
  save.chapter = Math.max(save.chapter || 0, save.cleared ? 3 : save.best >= 7 ? 2 : save.best >= 4 ? 1 : 0);
  enterTown(g, null);
  return g;
}

function placeHeroAndLumi(g, x, y) {
  const s = g.save;
  const keepHp = g.hero && g.mode === 'dungeon' && g.depth > 1 ? g.hero.hp : s.maxhp;
  g.hero = { id: 0, kind: 'hero', team: 'ally', name: 'Ember', x, y, hp: Math.min(keepHp, s.maxhp), maxhp: s.maxhp, atk: s.atk + gearAtk(s), def: s.def + gearDef(s), face: [0, 1], st: {} };
  const lhp = g.lumi && g.mode === 'dungeon' && g.depth > 1 ? Math.max(1, g.lumi.hp) : s.lumi.maxhp;
  const spot = freeNeighbour(g, x, y) || { x, y };
  g.lumi = { id: -1, kind: 'lumi', team: 'ally', name: 'Lumi', x: spot.x, y: spot.y, hp: lhp, maxhp: s.lumi.maxhp, atk: s.lumi.atk, def: s.lumi.def, face: [0, 1], down: false, st: {} };
}

export function enterTown(g, reason) {
  const fromDive = g.mode === 'dungeon';
  restoreSide(g);
  g.mode = 'town';
  g.depth = 0;
  if (fromDive) g.save.clock = 'evening';
  g.map = genTown(g.save.chapter || 0, lifeOf(g.save));
  g.enemies = [];
  g.items = [];
  g.hunger = 100;
  placeHeroAndLumi(g, g.map.start.x, g.map.start.y);
  g.hero.hp = g.hero.maxhp;
  g.save.lumi.sp = Math.max(g.save.lumi.sp, 20);
  g.seen = new Uint8Array(g.map.w * g.map.h).fill(1);
  g.runId++;
  if (fromDive || !g.save.visits) g.save.visits = (g.save.visits || 0) + 1;
  if (reason) g.log.push(reason);
}

export function enterFloor(g, depth) {
  const first = g.mode === 'town';
  if (first && g.save.clock === 'evening') { g.lastDay = newDay(g); g.log.push('You rested, then set off at first light.'); }
  const freshDive = first;
  g.mode = 'dungeon';
  g.depth = depth;
  const side = sideRun(g), ed = effDepth(g, depth);
  const bossDef = side ? (SIDE[side.id].bosses || {})[depth] : BOSSES[depth];
  g.map = bossDef ? genBossFloor(depth, bossDef) : genFloor(Math.min(ed, 20), (g.seed + depth * 7919 + g.runId * 104729 + (side ? 55331 : 0)) >>> 0);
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
  if (freshDive && hasProject(g.save, 'bathhouse')) { g.hero.st = { kindle: 15 }; g.log.push('Fresh from the bathhouse, Ember is fired up!'); }
  const r = g.rng;
  if (g.map.boss) {
    const b = g.map.boss;
    g.enemies.push({ id: nextId++, kind: b.kind, team: 'foe', name: b.name, x: 15, y: 7, hp: b.hp, maxhp: b.hp, atk: b.atk, def: b.def, xp: b.xp, face: [0, 1], boss: true, aware: false, bossTurns: 0 });
    g.items.push({ x: 13, y: 20, item: 'tonic' }, { x: 17, y: 20, item: 'bun' });
    if (!side) g.save.best = Math.max(g.save.best, depth);
    updateSeen(g);
    return;
  }
  const pool = foePool(g, ed);
  const nEnemies = 4 + Math.floor(Math.min(ed, 16) / 2) + r.int(0, 2);
  for (let i = 0; i < nEnemies; i++) {
    const p = randomFloorSpot(g, true);
    if (p) g.enemies.push(makeEnemy(r.pick(pool), p.x, p.y, sideRun(g) && SIDE[sideRun(g).id].own ? depth : ed));
  }
  if (g.map.house !== undefined) {
    const rm = g.map.rooms[g.map.house];
    const n = 5 + Math.floor(Math.min(ed, 16) / 2);
    for (let i = 0, tries = 0; i < n && tries < 100; tries++) {
      const x = r.int(rm.x, rm.x + rm.w - 1), y = r.int(rm.y, rm.y + rm.h - 1);
      if (occupied(g, x, y)) continue;
      const e = makeEnemy(r.pick(pool), x, y, sideRun(g) && SIDE[sideRun(g).id].own ? depth : ed);
      e.dormant = true;
      g.enemies.push(e);
      i++;
    }
    for (let i = 0; i < 3; i++) {
      const x = r.int(rm.x, rm.x + rm.w - 1), y = r.int(rm.y, rm.y + rm.h - 1);
      if (!g.items.some((it) => it.x === x && it.y === y)) g.items.push({ x, y, item: r.pick(['elixir', 'sleeporb', 'blastseed', 'revive', 'gold']), amount: 30 * ed });
    }
  }
  const nItems = 4 + r.int(0, 3);
  const loot = ['bun', 'pebble', 'bun', 'tonic', 'pebble', 'spark', 'cureherb', 'feather', 'sleepseed', 'ironspike', 'oil', 'loaf', 'tonic', 'mirewand3', 'blastseed', 'sloworb', 'gustwand3', 'charm', 'ironclaw', 'leafcharm', 'dozewand2', 'sleeporb', 'elixir', 'revive'];
  for (let i = 0; i < nItems; i++) {
    const p = randomFloorSpot(g, true);
    if (!p) continue;
    if (r() < 0.3) g.items.push({ x: p.x, y: p.y, item: 'gold', amount: r.int(8, 20) * ed });
    else if (side && SIDE[side.id].own && r() < 0.3) g.items.push({ x: p.x, y: p.y, item: r() < 0.7 ? 'bun' : 'loaf' });
    else if (!(side && SIDE[side.id].reset) && r() < 0.16) g.items.push({ x: p.x, y: p.y, item: r.pick(ed >= 4 ? ['seed_emberroot', 'seed_glowberry', 'seed_frostmint', 'seed_moonpod', 'seed_sunbloom', 'oldtimber', 'lanternglass', 'oldtimber'] : ['seed_emberroot', 'seed_glowberry', 'seed_frostmint', 'oldtimber']) });
    else if (ed >= 6 && r() < Math.min(0.6, 0.12 + ed * 0.012)) g.items.push({ x: p.x, y: p.y, item: r.pick(deepLoot(ed)) });
    else g.items.push({ x: p.x, y: p.y, item: loot[Math.min(loot.length - 1, Math.floor(r() * (8 + Math.min(ed, 16))))] });
  }
  if (side) { g.save.sideBest = g.save.sideBest || {}; g.save.sideBest[side.id] = Math.max(g.save.sideBest[side.id] || 0, depth); }
  else g.save.best = Math.max(g.save.best, depth);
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

export function applyStatus(g, ent, key, turns, ev) {
  if (!ent || ent.down || ent.boss && key === 'sleep') return;
  ent.st = ent.st || {};
  const fresh = !ent.st[key];
  ent.st[key] = Math.max(ent.st[key] || 0, turns);
  ev.push({ t: 'status', id: ent.id, key });
  if (fresh) {
    const who = ent.name;
    const msg = { sleep: `${who} fell asleep!`, burn: `${who} caught fire!`, slow: `${who} slowed down!`, confuse: `${who} is dizzy!`, kindle: `${who} is fired up!`, guard: `${who} feels tough as bark!` }[key];
    if (msg) g.log.push(msg);
  }
}

function attackTile(g, att, x, y, ev) {
  const target = occupied(g, x, y);
  ev.push({ t: 'attack', id: att.id, dx: x - att.x, dy: y - att.y });
  if (!target || target.team === att.team || target.team === undefined) {
    if (att === g.hero) g.log.push('You swing at the air.');
    return;
  }
  // a thief grabs instead of hitting
  if (att.team === 'foe' && ENEMIES[att.kind]?.trick === 'thief' && target === g.hero && !att.loot && g.rng() < 0.45) {
    const choices = g.save.bag.map((k, i) => i);
    if (choices.length) {
      const i = g.rng.pick(choices);
      att.loot = g.save.bag.splice(i, 1)[0];
      g.log.push(`${att.name} snatched your ${ITEMS[att.loot].name}!`);
      const p = randomFloorSpot(g, true);
      if (p) { att.x = p.x; att.y = p.y; }
      att.aware = false; att.goal = null;
      ev.push({ t: 'steal', id: att.id });
      return;
    }
  }
  let mult = att === g.hero && g.hero.st?.kindle ? 1.5 : 1;
  const charm = target === g.hero ? addsOf(g.save.gear?.amulet) : [];
  if (target === g.hero && g.hero.st?.guard) mult *= 0.6;
  if (charm.includes('dodge') && g.rng() < 0.125) { ev.push({ t: 'miss', id: target.id }); g.log.push(`Ember dodged ${att.name}!`); return; }
  const dmg = hit(g, att.atk, target.def, ev, att, target, mult);
  if (dmg && charm.includes('counter') && att.hp > 0) {
    const back = Math.max(1, Math.floor(dmg / 4)); att.hp -= back; ev.push({ t: 'damage', id: att.id, amount: back });
    g.log.push(`Thorns prick ${att.name} for ${back}.`);
    if (att.hp <= 0) { kill(g, att, ev, g.hero); return; }
  }
  if (dmg) {
    g.log.push(`${att.name} hits ${target.name} for ${dmg}.`);
    if (target.st?.sleep) target.st.sleep = 0;
    if (target.dormant) target.dormant = false;
  }
  if (dmg && att === g.hero) clawAddons(g, target, dmg, ev);
  if (dmg && att.team === 'foe' && ENEMIES[att.kind]?.inflict && target.hp > 0) {
    const [key, chance, turns] = ENEMIES[att.kind].inflict;
    if (g.rng() < chance && !(charm.includes('ward') && g.rng() < 0.5)) applyStatus(g, target, key, turns, ev);
  }
  if (target.hp <= 0) kill(g, target, ev, att);
  else if (dmg && target.team === 'foe' && ENEMIES[target.kind]?.trick === 'split' && target.hp >= 6 && g.enemies.length < 12 && g.rng() < 0.4) {
    const spot = freeNeighbour(g, target.x, target.y);
    if (spot) {
      const half = Math.floor(target.hp / 2);
      target.hp -= half;
      const twin = { ...target, id: nextId++, x: spot.x, y: spot.y, hp: half, maxhp: target.maxhp, st: {}, xp: Math.ceil(target.xp / 2) };
      g.enemies.push(twin);
      ev.push({ t: 'split', id: twin.id, from: target.id });
      g.log.push(`${target.name} split in two!`);
    }
  }
}

// What Ember's claw does on a hit, from its add-ons.
function clawAddons(g, target, dmg, ev) {
  const adds = addsOf(g.save.gear?.claw);
  if (!adds.length) return;
  if (target.hp > 0) {
    for (const [a, st, ch, turns] of [['burn', 'burn', 0.25, 4], ['slow', 'slow', 0.2, 8], ['sleep', 'sleep', 0.12, 4], ['confuse', 'confuse', 0.18, 5]]) {
      if (adds.includes(a) && g.rng() < ch) applyStatus(g, target, st, turns, ev);
    }
  }
  if (adds.includes('heal') && g.rng() < 0.3 && g.hero.hp < g.hero.maxhp) { const a = Math.min(g.hero.maxhp - g.hero.hp, 5 + Math.ceil(dmg / 5)); g.hero.hp += a; ev.push({ t: 'heal', id: 0, amount: a }); }
  if (adds.includes('gold')) target.goldDrop = true;
  if (adds.includes('sweep') && !g.__sweeping) {
    const [fx, fy] = [Math.sign(target.x - g.hero.x), Math.sign(target.y - g.hero.y)];
    const sides = fx && fy ? [[fx, 0], [0, fy]] : fx ? [[fx, 1], [fx, -1]] : [[1, fy], [-1, fy]];
    g.__sweeping = true;
    for (const [dx, dy] of sides) { const e = occupied(g, g.hero.x + dx, g.hero.y + dy); if (e && e.team === 'foe') { const d2 = hit(g, g.hero.atk, e.def, ev, g.hero, e, 0.6); if (d2) g.log.push(`The sweep catches ${e.name} for ${d2}.`); if (e.hp <= 0) kill(g, e, ev, g.hero); } }
    g.__sweeping = false;
  }
}

function heroDown(g, ev) {
  const i = g.save.bag.indexOf('revive');
  if (i >= 0) {
    g.save.bag.splice(i, 1);
    g.hero.hp = g.hero.maxhp;
    g.hero.st = {};
    ev.push({ t: 'revive' });
    ev.push({ t: 'heal', id: 0, amount: g.hero.maxhp });
    g.log.push('The Rekindle Ember flares up. Ember is back on their feet!');
    return false;
  }
  ev.push({ t: 'faint', id: 0 });
  return true;
}

function kill(g, target, ev, by) {
  if (target.team === 'foe') {
    g.enemies = g.enemies.filter((e) => e !== target);
    ev.push({ t: 'die', id: target.id });
    g.log.push(`${target.name} faded away.`);
    if (target.boss) {
      g.map.stairs = g.map.bossStairs;
      for (const e of [...g.enemies]) { g.enemies = g.enemies.filter((x) => x !== e); ev.push({ t: 'die', id: e.id }); }
      ev.push({ t: 'bossDown', name: target.name });
      if (!sideRun(g)) g.save.chapter = Math.max(g.save.chapter || 0, { 3: 1, 6: 2, 10: 3 }[g.depth] || 0);
    }
    if (by && by.team === 'ally') { g.save.kills = g.save.kills || {}; g.save.kills[target.kind] = (g.save.kills[target.kind] || 0) + 1; }
    if (target.loot) { g.items.push({ x: target.x, y: target.y, item: target.loot }); g.log.push(`${target.name} dropped your ${ITEMS[target.loot].name}.`); }
    else if (target.goldDrop && !target.boss) { const amt = 10 + Math.round(target.xp / 3); g.items.push({ x: target.x, y: target.y, item: 'gold', amount: amt }); }
    if (by && by.team === 'ally') gainXp(g, target.xp, ev);
  } else if (target === g.lumi) {
    g.lumi.down = true;
    g.lumi.hp = 0;
    ev.push({ t: 'down', id: g.lumi.id });
    g.log.push("Lumi's flame went out! She'll relight on the next floor.");
  } else if (target === g.hero) {
    heroDown(g, ev);
  }
}

function gainXp(g, xp, ev) {
  const s = g.save;
  xp = Math.round(xp * (hasProject(s, 'annex') ? 1.1 : 1));
  s.xp += xp;
  while (s.xp >= xpForLevel(s.level)) {
    s.xp -= xpForLevel(s.level);
    s.level++;
    s.maxhp += 6;
    if (s.level % 2) s.def++; else s.atk++;
    s.lumi.maxhp += 4;
    if (s.level % 3 === 0) s.lumi.atk++;
    g.hero.maxhp = s.maxhp; g.hero.atk = s.atk + gearAtk(s); g.hero.def = s.def + gearDef(s);
    g.hero.hp = Math.min(g.hero.maxhp, g.hero.hp + 6);
    g.lumi.maxhp = s.lumi.maxhp; g.lumi.atk = s.lumi.atk;
    ev.push({ t: 'levelup', level: s.level });
    g.log.push(`Ember grew to level ${s.level}!`);
  }
}

// ---------------------------------------------------------------- actions
// Every action returns a list of events for the renderer to play.

function sleepTurn(g) {
  g.log.push('Ember is fast asleep...');
  return endTurn(g, [{ t: 'snore', id: 0 }]);
}

export function heroMove(g, dx, dy) {
  const ev = [];
  if (g.mode !== 'town' && g.hero.st?.sleep) return sleepTurn(g);
  if (g.mode !== 'town' && g.hero.st?.confuse && g.rng() < 0.5) { [dx, dy] = g.rng.pick(DIRS8); g.log.push('Ember stumbles around, dizzy.'); }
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
  stepTrap(g, ev);
  checkHouse(g, ev);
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
  g.map = genTown(g.save.chapter || 0, lifeOf(g.save));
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
  if (g.hero.st?.sleep) return sleepTurn(g);
  const [dx, dy] = g.hero.face;
  attackTile(g, g.hero, g.hero.x + dx, g.hero.y + dy, ev);
  return endTurn(g, ev);
}

function stepTrap(g, ev) {
  const tr = g.map.traps?.find((t) => t.x === g.hero.x && t.y === g.hero.y);
  if (!tr) return;
  tr.seen = true;
  if (g.rng() > 0.85) { g.log.push('Ember stepped around a trap.'); ev.push({ t: 'trapSeen', x: tr.x, y: tr.y }); return; }
  ev.push({ t: 'trap', type: tr.type, x: tr.x, y: tr.y });
  const h = g.hero;
  switch (tr.type) {
    case 'spike': { const d = 6 + effDepth(g); h.hp -= d; ev.push({ t: 'damage', id: 0, amount: d }); g.log.push(`Spikes! Ember takes ${d} damage.`); if (h.hp <= 0) heroDown(g, ev); break; }
    case 'doze': applyStatus(g, h, 'sleep', 4, ev); g.log.push('A puff of sleepy dust!'); break;
    case 'tar': applyStatus(g, h, 'slow', 8, ev); g.log.push('Sticky tar!'); break;
    case 'grumble': g.hunger = Math.max(0, g.hunger - 15); g.log.push('A Grumble trap! Your belly drops by 15%.'); break;
    case 'warp': {
      const p = randomFloorSpot(g, false);
      if (p) { h.x = p.x; h.y = p.y; }
      ev.push({ t: 'warp' }); g.log.push('A warp trap whisks Ember away!');
      break;
    }
  }
}

function checkHouse(g, ev) {
  if (g.map.house === undefined || g.map.houseAwake) return;
  if (roomOf(g.map, g.hero.x, g.hero.y) !== g.map.house) return;
  g.map.houseAwake = true;
  for (const e of g.enemies) if (e.dormant) { e.dormant = false; e.aware = true; }
  ev.push({ t: 'monsterHouse' });
  g.log.push("It's a Monster House!");
}

export function heroWait(g) {
  if (g.mode === 'town') return [];
  if (g.hero.st?.sleep) return sleepTurn(g);
  const ev = [{ t: 'wait' }];
  return endTurn(g, ev);
}

// Levels Bram (or a Whetstone) added while a piece was equipped stay with it when it comes off.
export function bakeLevel(save, key, extra) {
  if (!extra || !ITEMS[key]) return key;
  const it = ITEMS[key], base = baseOf(key), b = ITEMS[base];
  const lv = Math.min(MAX_FORGE_LV, (it.forged ? it.lv : 0) + extra);
  save.forged = save.forged || {};
  save.forgeN = (save.forgeN || 0) + 1;
  const nk = 'fg' + save.forgeN;
  const adds = [...(it.adds || [])];
  const stat = (b.atk || b.def || 0) + lv;
  const def = { name: `${b.name} +${lv}`, kind: b.kind, base, lv, adds, forged: true, price: Math.round(b.price * 0.6 + lv * 45),
    desc: `${b.name}, level ${lv}. Equip: +${stat} ${b.kind === 'claw' ? 'attack' : 'defense'}${adds.length ? `, and ${adds.map((a) => ADD_INFO[a]).join(', and ')}` : ''}.${lv >= 8 ? ' Bram can retire it for a keepsake.' : ''}` };
  if (b.kind === 'claw') def.atk = stat; else def.def = stat;
  save.forged[nk] = def; ITEMS[nk] = def;
  if (it.forged) delete save.forged[key];
  return nk;
}
export function equipItem(g, idx) {
  const key = g.save.bag[idx];
  if (!isGear(key)) return [];
  const slot = ITEMS[key].kind;
  const prev = g.save.gear[slot];
  g.save.bag.splice(idx, 1);
  if (prev) g.save.bag.push(bakeLevel(g.save, prev, g.save.gearLv[slot] || 0));
  g.save.gear[slot] = key;
  g.save.gearLv[slot] = 0;
  refreshHeroStats(g);
  g.log.push(`Ember equipped the ${ITEMS[key].name}.`);
  return [{ t: 'equip' }];
}
export function unequip(g, slot) {
  const key = g.save.gear[slot];
  if (!key) return [];
  if (g.save.bag.length >= 20) { g.log.push('Your bag is full.'); return []; }
  const lv = g.save.gearLv[slot] || 0;
  g.save.gear[slot] = null; g.save.gearLv[slot] = 0;
  g.save.bag.push(bakeLevel(g.save, key, lv));
  refreshHeroStats(g);
  g.log.push(`Ember took off the ${ITEMS[key].name}.`);
  return [{ t: 'equip' }];
}
export function upgradeGear(g, slot) {
  const lv = g.save.gearLv[slot] || 0;
  const cost = upgradeCost(lv);
  if (!g.save.gear[slot] || lv >= MAX_UPGRADE || g.save.gold < cost) return false;
  g.save.gold -= cost;
  g.save.gearLv[slot] = lv + 1;
  refreshHeroStats(g);
  return true;
}
export function refreshHeroStats(g) {
  g.hero.atk = g.save.atk + gearAtk(g.save);
  g.hero.def = g.save.def + gearDef(g.save);
}

function pickup(g, ev) {
  const it = g.items.find((i) => i.x === g.hero.x && i.y === g.hero.y);
  if (!it) return;
  if (it.item === 'gold') {
    it.amount = Math.round(it.amount * (hasProject(g.save, 'lanterns') ? 1.1 : 1));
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
  if (isGear(key)) return equipItem(g, idx);
  if (g.mode !== 'town' && g.hero.st?.sleep) return sleepTurn(g);
  if (it.kind === 'flux') { g.log.push(`Add the ${it.name} when you forge at the stove at home.`); return ev; }
  if (it.kind === 'memento') {
    g.save.bag.splice(idx, 1);
    if (key === 'clawmemento') g.save.atk += 1; else if (key === 'charmmemento') g.save.def += 1; else { g.save.maxhp += 8; g.hero.maxhp = g.save.maxhp; g.hero.hp += 8; }
    refreshHeroStats(g);
    g.log.push(`The ${it.name} glows and fades. Ember feels ${key === 'heartmemento' ? 'heartier' : 'stronger'} for good.`);
    return ev;
  }
  if (key === 'twinleaf') { g.log.push('Pick an item for the Twin Leaf to copy.'); return ev; }
  if (it.kind === 'scroll' && it.tune) {
    const lv = g.save.gearLv[it.tune] || 0;
    if (!g.save.gear[it.tune]) { g.log.push(`Equip a ${it.tune === 'claw' ? 'claw' : 'charm'} first.`); return ev; }
    if (lv >= 9) { g.log.push("It can't take any more."); return ev; }
    g.save.bag.splice(idx, 1); g.save.gearLv[it.tune] = lv + 1; refreshHeroStats(g);
    g.log.push(`Your ${ITEMS[g.save.gear[it.tune]].name} gains a level (+${lv + 1}).`);
    return g.mode === 'town' ? ev : endTurn(g, ev);
  }
  if (it.kind === 'brew' && (g.mode !== 'town' || !(it.kindle || it.guard))) {
    g.save.bag.splice(idx, 1);
    const h = g.hero;
    if (it.heal) { const a = Math.min(it.heal, h.maxhp - h.hp); h.hp += a; if (a) ev.push({ t: 'heal', id: 0, amount: a }); }
    if (it.belly) g.hunger = Math.min(100, g.hunger + it.belly);
    if (it.cure) h.st = {};
    if (it.sp) g.save.lumi.sp = g.save.lumi.maxsp;
    if (it.lumi && g.lumi && !g.lumi.down) g.lumi.hp = g.lumi.maxhp;
    if (it.kindle) applyStatus(g, h, 'kindle', it.kindle, ev);
    if (it.guard) applyStatus(g, h, 'guard', it.guard, ev);
    g.log.push(`Ember drank the ${it.name}.`);
    return g.mode === 'town' ? ev : endTurn(g, ev);
  }
  if (it.kind === 'seed' || it.kind === 'material') { g.log.push(it.kind === 'seed' ? `Plant the ${it.name} in your garden at home.` : `The ${it.name} is for town projects. Take it to the board.`); return ev; }
  if (it.kind === 'dish') {
    g.save.bag.splice(idx, 1);
    const h = g.hero;
    if (it.belly) g.hunger = Math.min(100, g.hunger + it.belly);
    if (it.heal) { const a = Math.min(it.heal, h.maxhp - h.hp); h.hp += a; if (a) ev.push({ t: 'heal', id: 0, amount: a }); }
    if (it.sp) g.save.lumi.sp = Math.min(g.save.lumi.maxsp, g.save.lumi.sp + it.sp);
    if (it.cure) h.st = {};
    if (it.kindle && g.mode !== 'town') applyStatus(g, h, 'kindle', it.kindle, ev);
    g.log.push(`Ember ate the ${it.name}. Delicious!`);
    return g.mode === 'town' ? ev : endTurn(g, ev);
  }
  if (g.mode === 'town' && it.kind !== 'food' && it.kind !== 'heal') {
    g.log.push(`Save the ${it.name} for the dungeon.`);
    return ev;
  }
  g.save.bag.splice(idx, 1);
  const h = g.hero;
  if (it.kind === 'shot' || it.kind === 'wand') {
    const shot = lineShot(g);
    ev.push({ t: 'shot', x0: h.x, y0: h.y, x1: shot.x, y1: shot.y, kind: it.kind === 'wand' ? it.wand : key });
    if (it.kind === 'wand' && it.charges > 1) g.save.bag.splice(idx, 0, it.wand + (it.charges - 1));
    else if (it.kind === 'wand') g.log.push(`The ${WANDS[it.wand].name} crumbles to dust.`);
    const t = shot.e;
    if (!t) { g.log.push(it.kind === 'wand' ? 'The zap fizzles out. Nothing there.' : `The ${it.name} clatters away.`); return endTurn(g, ev); }
    if (it.kind === 'shot') {
      t.hp -= it.dmg; ev.push({ t: 'damage', id: t.id, amount: it.dmg });
      g.log.push(`The ${it.name} hits ${t.name} for ${it.dmg}.`);
      if (t.hp <= 0) kill(g, t, ev, h);
    } else if (it.wand === 'dozewand') {
      if (t.boss) g.log.push(`${t.name} shrugs off the zap!`); else applyStatus(g, t, 'sleep', 10, ev);
    } else if (it.wand === 'mirewand') applyStatus(g, t, 'slow', 14, ev);
    else if (it.wand === 'blazewand') { t.hp -= 12; ev.push({ t: 'damage', id: t.id, amount: 12 }); if (t.hp <= 0) kill(g, t, ev, h); else applyStatus(g, t, 'burn', 8, ev); }
    else if (it.wand === 'swapwand') {
      if (t.boss) g.log.push(`${t.name} won't budge!`);
      else { const [x, y] = [h.x, h.y]; h.x = t.x; h.y = t.y; t.x = x; t.y = y; t.dormant = false; ev.push({ t: 'warp' }); g.log.push(`Ember swapped places with ${t.name}!`); }
    }
    else if (it.wand === 'gustwand') {
      if (t.boss) g.log.push(`${t.name} is too heavy to budge!`);
      else {
        const [dx, dy] = h.face;
        let moved = 0, hit = false;
        while (moved < 5) {
          const nx = t.x + dx, ny = t.y + dy;
          if (!isFloor(g.map, nx, ny) || occupied(g, nx, ny)) { hit = true; break; }
          t.x = nx; t.y = ny; moved++;
        }
        t.dormant = false;
        g.log.push(`${t.name} is blown back${hit ? ' and slams into something' : ''}!`);
        if (hit) { t.hp -= 8; ev.push({ t: 'damage', id: t.id, amount: 8 }); if (t.hp <= 0) kill(g, t, ev, h); }
      }
    }
    return endTurn(g, ev);
  }
  if ((it.kind === 'throw' && it.dmg !== undefined) || it.kind === 'orb' && (it.aoe || it.status || it.healAll || it.reveal) || it.kind === 'stone') {
    if (it.kind === 'throw') {
      const t = visibleEnemies(g).filter((e) => dist(e, h) <= 6).sort((a, b) => dist(a, h) - dist(b, h))[0];
      if (!t) g.log.push(`The ${it.name} bounces away. No foe in sight.`);
      else {
        ev.push({ t: 'bolt', from: 0, to: t.id, kind: 'seed' });
        if (it.dmg) { t.hp -= it.dmg; ev.push({ t: 'damage', id: t.id, amount: it.dmg }); g.log.push(`The ${it.name} hits ${t.name} for ${it.dmg}.`); }
        if (t.hp <= 0) kill(g, t, ev, h); else if (it.inflict) applyStatus(g, t, it.inflict[0], it.inflict[1], ev);
      }
    } else {
      if (it.healAll) { const a = Math.min(it.healAll, h.maxhp - h.hp); h.hp += a; ev.push({ t: 'heal', id: 0, amount: a }); if (!g.lumi.down) g.lumi.hp = Math.min(g.lumi.maxhp, g.lumi.hp + it.healAll); g.log.push('A warm glow washes over Ember and Lumi.'); }
      if (it.reveal) { for (let i = 0; i < g.seen.length; i++) if (g.map.tiles[i] === FLOOR) g.seen[i] = 1; for (const t of g.map.traps || []) t.seen = true; g.map.beacon = true; g.log.push('The whole floor lights up on your map.'); }
      const targets = it.aoe || it.status ? visibleEnemies(g) : [];
      ev.push({ t: 'orb', key: it.status ? it.status[0] : it.aoe ? 'blast' : 'heal' });
      if ((it.aoe || it.status) && !targets.length) g.log.push(`The ${it.name} flares, but no foe is near.`);
      for (const e of targets) {
        if (it.aoe) { e.hp -= it.aoe; ev.push({ t: 'damage', id: e.id, amount: it.aoe }); }
        if (e.hp <= 0) { kill(g, e, ev, h); continue; }
        if (it.status) applyStatus(g, e, it.status[0], it.status[1], ev);
        e.dormant = false;
      }
      if (targets.length && it.aoe) g.log.push(`The ${it.name} hits ${targets.length} foe${targets.length > 1 ? 's' : ''} for ${it.aoe}.`);
    }
    return endTurn(g, ev);
  }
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
    case 'cureherb': { h.st = {}; const a = Math.min(10, h.maxhp - h.hp); h.hp += a; ev.push({ t: 'heal', id: 0, amount: a }); g.log.push('Ember feels clear-headed again.'); break; }
    case 'sleepseed': {
      const t = visibleEnemies(g).filter((e) => dist(e, h) <= 6).sort((a, b) => dist(a, h) - dist(b, h))[0];
      if (!t) { g.log.push('The Doze Seed rolls away. No foe in sight.'); break; }
      ev.push({ t: 'bolt', from: 0, to: t.id, kind: 'seed' });
      if (t.boss) g.log.push(`${t.name} shrugs off the Doze Seed!`); else applyStatus(g, t, 'sleep', 8, ev);
      break;
    }
    case 'blastseed': {
      const [fx, fy] = h.face;
      const t = g.enemies.find((e) => e.x === h.x + fx && e.y === h.y + fy);
      if (!t) { g.log.push('The Blast Seed pops harmlessly.'); ev.push({ t: 'blast', x: h.x + fx, y: h.y + fy }); break; }
      ev.push({ t: 'blast', x: t.x, y: t.y });
      t.hp -= 35; ev.push({ t: 'damage', id: t.id, amount: 35 });
      g.log.push(`Boom! ${t.name} takes 35.`);
      if (t.hp <= 0) kill(g, t, ev, h);
      break;
    }
    case 'sleeporb': case 'sloworb': {
      const key2 = key === 'sleeporb' ? 'sleep' : 'slow';
      const targets = visibleEnemies(g);
      ev.push({ t: 'orb', key: key2 });
      if (!targets.length) g.log.push('The orb glows, but no foe is near.');
      for (const e of targets) if (!(e.boss && key2 === 'sleep')) applyStatus(g, e, key2, key2 === 'sleep' ? 8 : 12, ev);
      break;
    }
    case 'mapscroll': for (let i = 0; i < g.seen.length; i++) if (g.map.tiles[i] === FLOOR) g.seen[i] = 1; g.map.beacon = true; g.log.push('The whole floor is on your map now.'); break;
    case 'trapchalk': for (const t of g.map.traps || []) t.seen = true; ev.push({ t: 'orb', key: 'reveal' }); g.log.push(`Chalk marks ${(g.map.traps || []).length} trap${(g.map.traps || []).length === 1 ? '' : 's'}.`); break;
    case 'lurescroll': {
      let n = 0;
      for (const it2 of [...g.items]) {
        if (it2.item === 'gold') { g.save.gold += it2.amount || 0; g.items = g.items.filter((x) => x !== it2); n++; continue; }
        if (g.save.bag.length >= 20) break;
        g.save.bag.push(it2.item); g.items = g.items.filter((x) => x !== it2); n++;
      }
      ev.push({ t: 'orb', key: 'reveal' });
      g.log.push(n ? `A magpie's whistle! ${n} thing${n === 1 ? '' : 's'} flew into your bag.` : 'Nothing comes. The floor is empty.');
      break;
    }
    case 'revive': g.save.bag.push('revive'); g.log.push('The Rekindle Ember works on its own. Keep it in your bag.'); return [];
    default:
      if (isGear(key)) { g.save.bag.splice(idx, 0, key); return equipItem(g, idx); }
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
  if (!skillReady(g.save, s)) { g.log.push(`Lumi learns ${s.name} when Ember reaches level ${s.lv}.`); return ev; }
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
    for (const t of g.map.traps || []) t.seen = true;
    g.map.beacon = true;
    g.log.push('The whole floor glows on your map.');
  } else if (id === 'lullaby') {
    const targets = visibleEnemies(g).filter((e) => !e.boss);
    if (!targets.length) g.log.push('Lumi hums a lullaby to nobody in particular.');
    for (const e of targets) applyStatus(g, e, 'sleep', 6, ev);
  } else if (id === 'kindle') {
    applyStatus(g, g.hero, 'kindle', 12, ev);
  }
  return endTurn(g, ev);
}

export function descend(g) {
  const ev = [];
  if (g.mode !== 'dungeon' || !g.map.stairs || g.hero.x !== g.map.stairs.x || g.hero.y !== g.map.stairs.y) {
    g.log.push('There are no stairs here.');
    return ev;
  }
  if (g.depth >= lastFloor(g)) { ev.push({ t: sideRun(g) ? 'sideCleared' : 'cleared' }); return ev; }
  ev.push({ t: 'descend' });
  return ev;
}

export function faintReset(g) {
  if (sideRun(g) && SIDE[sideRun(g).id].reset) { const id = sideRun(g).id; enterTown(g, null); return { lostItems: 0, lostGold: 0, side: id }; }
  const deep = sideRun(g) ? g.depth : 0;
  if (deep) { const lostItems = g.save.bag.length, lostGold = Math.floor(g.save.gold / 2); g.save.bag = []; g.save.gold -= lostGold; enterTown(g, null); return { lostItems, lostGold, side: 'deep', depth: deep }; }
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
  if (L.down || L.st?.sleep) return;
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
  if (e.dormant) return;
  if (e.st?.sleep) return;
  if (e.st?.slow && g.turn % 2) return;
  if (e.st?.confuse && g.rng() < 0.5) {
    const [dx, dy] = g.rng.pick(DIRS8);
    if (canStep(g, e, dx, dy) && !occupied(g, e.x + dx, e.y + dy)) { e.x += dx; e.y += dy; e.face = [dx, dy]; }
    return;
  }
  if (e.loot) {
    // a thief with loot runs from Ember
    let best = null, bd = -1;
    for (const [dx, dy] of DIRS8) {
      if (!canStep(g, e, dx, dy) || occupied(g, e.x + dx, e.y + dy)) continue;
      const d = dist({ x: e.x + dx, y: e.y + dy }, g.hero);
      if (d > bd) { bd = d; best = [dx, dy]; }
    }
    if (best && dist(e, g.hero) < 8) { e.x += best[0]; e.y += best[1]; e.face = best; }
    return;
  }
  if (ENEMIES[e.kind]?.trick === 'ranged' && e.aware !== false && sees(g, e, g.hero)) {
    const dx = g.hero.x - e.x, dy = g.hero.y - e.y;
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    const straight = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
    if (straight && d >= 2 && d <= 4 && clearLine(g, e, g.hero) && g.rng() < 0.45) {
      e.aware = true;
      e.face = [Math.sign(dx), Math.sign(dy)];
      ev.push({ t: 'spit', from: e.id, to: 0 });
      if (g.rng() < 0.5) applyStatus(g, g.hero, 'confuse', 4, ev);
      else { const dmg = Math.max(1, e.atk - Math.floor(g.hero.def / 2)); g.hero.hp -= dmg; ev.push({ t: 'damage', id: 0, amount: dmg }); g.log.push(`${e.name} ${ENEMIES[e.kind].shot || 'spits spores'} for ${dmg}!`); if (g.hero.hp <= 0 && heroDown(g, ev)) return 'faint'; }
      return;
    }
  }
  if (e.boss && e.aware) {
    e.bossTurns++;
    if (e.bossTurns % 6 === 0 && g.enemies.length < 3) {
      const ed = effDepth(g), pool = foePool(g, ed);
      const spot = freeNeighbour(g, e.x, e.y);
      if (spot && pool.length) {
        const own = sideRun(g) && SIDE[sideRun(g).id].own;
        const m = makeEnemy(g.rng.pick(pool), spot.x, spot.y, own ? g.depth - 1 : ed - 1);
        m.aware = true;
        g.enemies.push(m);
        ev.push({ t: 'summon', id: m.id, by: e.id });
        g.log.push(`${e.name} calls for help!`);
        return;
      }
    }
  }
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

// First foe straight ahead of Ember, up to 10 tiles; Lumi is passed over.
function lineShot(g, range = 10) {
  const h = g.hero, [dx, dy] = h.face;
  let x = h.x, y = h.y;
  for (let i = 0; i < range; i++) {
    const nx = x + dx, ny = y + dy;
    if (!isFloor(g.map, nx, ny)) break;
    if (dx && dy && (!isFloor(g.map, x + dx, y) || !isFloor(g.map, x, y + dy))) break;
    x = nx; y = ny;
    const e = g.enemies.find((en) => en.x === x && en.y === y);
    if (e) return { e, x, y };
  }
  return { e: null, x, y };
}

function clearLine(g, a, b) {
  const sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
  let x = a.x + sx, y = a.y + sy;
  while (x !== b.x || y !== b.y) {
    if (!isFloor(g.map, x, y) || occupied(g, x, y)) return false;
    x += sx; y += sy;
  }
  return true;
}

function sees(g, e, t) {
  const re = roomOf(g.map, e.x, e.y), rt = roomOf(g.map, t.x, t.y);
  if (re >= 0 && re === rt) return true;
  return dist(e, t) <= 2;
}

function tickStatus(g, ent, ev) {
  if (!ent || !ent.st) return;
  if (ent.st.burn > 0 && ent.hp > 0) {
    ent.hp -= 2;
    ev.push({ t: 'damage', id: ent.id, amount: 2, burn: true });
    if (ent.hp <= 0) {
      if (ent === g.hero) heroDown(g, ev);
      else kill(g, ent, ev, g.hero);
    }
  }
  for (const k of Object.keys(ent.st)) {
    if (ent.st[k] > 0) ent.st[k]--;
    if (ent.st[k] <= 0) {
      delete ent.st[k];
      const m = { sleep: 'Ember woke up.', burn: 'The flames went out.', slow: 'Ember can move freely again.', confuse: "Ember's head cleared.", kindle: "Ember's fire settled down.", guard: "Ember's toughness wears off." }[k];
      if (ent === g.hero && m) g.log.push(m);
    }
  }
}

function endTurn(g, ev) {
  g.turn++;
  lumiTurn(g, ev);
  const rounds = g.hero.st?.slow ? 2 : 1;
  outer: for (let r = 0; r < rounds; r++) {
    for (const e of [...g.enemies]) {
      if (enemyTurn(g, e, ev) === 'faint') { if (!ev.some((x) => x.t === 'faint')) ev.push({ t: 'faint', id: 0 }); break outer; }
    }
  }
  if (!ev.some((x) => x.t === 'faint')) {
    tickStatus(g, g.hero, ev);
    tickStatus(g, g.lumi, ev);
    for (const e of [...g.enemies]) tickStatus(g, e, ev);
  }
  // belly and regen
  const charmAdds = addsOf(g.save.gear?.amulet), thrift = charmAdds.includes('thrift');
  if (charmAdds.includes('regen') && g.turn % 3 === 0 && g.hero.hp < g.hero.maxhp && g.hunger > 0) g.hero.hp = Math.min(g.hero.maxhp, g.hero.hp + 1 + Math.floor(g.hero.maxhp / 120));
  if (g.turn % (thrift ? 20 : 10) === 0) {
    const before = g.hunger;
    g.hunger = Math.max(0, g.hunger - 1);
    if (before > 20 && g.hunger <= 20) { g.log.push("Ember's tummy is rumbling..."); ev.push({ t: 'hungry' }); }
    if (before > 0 && g.hunger === 0) { g.log.push('Ember is starving! Eat something fast.'); ev.push({ t: 'hungry' }); }
  }
  if (g.hunger === 0) {
    g.hero.hp -= 1;
    ev.push({ t: 'damage', id: 0, amount: 1, quiet: true });
    if (g.hero.hp <= 0 && !ev.some((x) => x.t === 'faint')) heroDown(g, ev);
  } else if (g.turn % 5 === 0 && g.hero.hp < g.hero.maxhp) g.hero.hp++;
  if (g.turn % 6 === 0 && !g.lumi.down && g.lumi.hp < g.lumi.maxhp) g.lumi.hp++;
  if (g.turn % 7 === 0 && g.save.lumi.sp < g.save.lumi.maxsp) g.save.lumi.sp++;
  // new arrivals now and then
  if (g.turn % 45 === 0 && g.enemies.length < 12) {
    const ed = effDepth(g), pool = foePool(g, ed), own = sideRun(g) && SIDE[sideRun(g).id].own;
    const p = randomFloorSpot(g, true);
    if (p && pool.length && !g.map.boss) { const en = makeEnemy(g.rng.pick(pool), p.x, p.y, own ? g.depth : ed); g.enemies.push(en); ev.push({ t: 'spawn', id: en.id }); }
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

// ------------------------------------------------------------------ friendship with villagers
// Points 0-1000, one heart per 100. Each town visit allows one chat bonus and one gift per villager.
export const FRIENDS = {
  shopkeep: { name: 'Bram', loves: ['loaf', 'ironspike', 'emberclaw', 'berrytart', 'heartypie'], likes: ['bun', 'pebble', 'ironclaw', 'tonic'], dislikes: ['blastseed', 'sleepseed'],
    gifts: { 3: 'elixir', 6: 'stonecharm' } },
  elder: { name: 'Old Orrin', loves: ['elixir', 'oil', 'revive', 'minttea'], likes: ['tonic', 'cureherb', 'feather'], dislikes: ['spark', 'blastseed'],
    gifts: { 3: 'revive', 6: 'thriftcharm' } },
  tilly: { name: 'Tilly', loves: ['loaf', 'sleeporb', 'sunbloom', 'glowberry'], likes: ['bun', 'feather', 'cureherb'], dislikes: ['ironspike', 'pebble'],
    gifts: { 3: 'feather', 6: 'sleeporb' } },
  marlo: { name: 'Marlo', loves: ['cureherb', 'sleepseed', 'sunbloom', 'emberstew'], likes: ['bun', 'loaf', 'tonic'], dislikes: ['blastseed', 'spark'],
    gifts: { 3: 'loaf', 6: 'leafcharm' } },
  dibble: { name: 'Dibble', loves: ['ironspike', 'spark', 'gustwand', 'moonpod', 'lanternglass'], likes: ['pebble', 'mirewand', 'dozewand'], dislikes: ['loaf', 'bun'],
    gifts: { 3: 'ironspike', 6: 'gustwand5' } },
  wren: { name: 'Wren', loves: ['oil', 'feather', 'sunbloom', 'moonsoup'], likes: ['tonic', 'sloworb', 'charm'], dislikes: ['blastseed', 'ironspike'],
    gifts: { 3: 'oil', 6: 'charm' } },
  juniper: { name: 'Juniper', loves: ['frostmint', 'minttea', 'sloworb', 'moonsoup'], likes: ['bun', 'pebble', 'cureherb', 'glowberry'], dislikes: ['spark', 'oil'],
    gifts: { 3: 'tonic', 6: 'mirewand5' } },
  sable: { name: 'Sable', loves: ['berrytart', 'lanternglass', 'feather', 'elixir'], likes: ['loaf', 'oil', 'charm', 'glowberry'], dislikes: ['pebble', 'oldtimber'],
    gifts: { 3: 'sleeporb', 6: 'thriftcharm' } },
  hattie: { name: 'Hattie', loves: ['emberroot', 'glowberry', 'sunbloom', 'heartypie'], likes: ['bun', 'loaf', 'oldtimber'], dislikes: ['sleepseed', 'blastseed'],
    gifts: { 3: 'loaf', 6: 'heartypie' } },
  nutmeg: { name: 'Nutmeg', loves: ['moonpod', 'feather', 'lanternglass', 'minttea'], likes: ['charm', 'tonic', 'oil', 'dozewand'], dislikes: ['blastseed', 'ironspike'],
    gifts: { 3: 'charm', 6: 'dozewand5' } },
  gus: { name: 'Gus', loves: ['emberstew', 'oldtimber', 'revive', 'frostmint'], likes: ['tonic', 'cureherb', 'loaf'], dislikes: ['sloworb', 'gustwand'],
    gifts: { 3: 'elixir', 6: 'stonecharm' } },
  vesper: { name: 'Vesper', loves: ['glowberry', 'moonpod', 'moonsoup', 'sleeporb'], likes: ['oil', 'feather', 'berrytart'], dislikes: ['spark', 'sunbloom'],
    gifts: { 3: 'oil', 6: 'revive' } },
};
// Newer villagers move to Ashvale as the town grows. Returns which of them live here now.
export const NEWCOMERS = {
  juniper: { kind: 'otter', why: 'the pump', test: (s) => !!s.projects?.pump },
  hattie: { kind: 'badger', why: 'the bakery', test: (s) => !!s.projects?.bakery },
  nutmeg: { kind: 'squirrel', why: 'the library', test: (s) => !!s.projects?.annex },
  gus: { kind: 'turtle', why: 'the bathhouse', test: (s) => !!s.projects?.bathhouse },
  sable: { kind: 'fox', why: 'the relit flame', test: (s) => !!s.cleared },
  vesper: { kind: 'bat', why: 'the starry nights', test: (s) => (s.chapter || 0) >= 1 && (s.day || 1) >= 8 },
};
export function residents(save) {
  const out = { shopkeep: 1, elder: 1, tilly: 1, marlo: 1 };
  if ((save.chapter || 0) >= 1) out.dibble = 1;
  if ((save.chapter || 0) >= 2) out.wren = 1;
  for (const [id, n] of Object.entries(NEWCOMERS)) if (n.test(save)) out[id] = 1;
  return out;
}
// Juniper's fishing spot: one cast a day, from the well stream.
const CATCH = ['pebble', 'pebble', 'frostmint', 'glowberry', 'oldtimber', 'lanternglass', 'tonic', 'cureherb', 'moonpod', 'feather'];
export const canFish = (save) => (save.fishDay || 0) !== (save.day || 1);
export function fish(g) {
  const s = g.save;
  if (!canFish(s)) return null;
  s.fishDay = s.day || 1;
  const k = CATCH[Math.floor(dayHash((s.day || 1) * 13 + (s.fished || 0) * 7) * CATCH.length)];
  s.fished = (s.fished || 0) + 1;
  if (s.bag.length < 20) s.bag.push(k); else (s.storage = s.storage || []).push(k);
  return k;
}
// Newcomers who arrived since the last check, for a morning note.
export function newArrivals(save) {
  save.met = save.met || {};
  const fresh = Object.keys(NEWCOMERS).filter((id) => residents(save)[id] && !save.met[id]);
  for (const id of fresh) save.met[id] = save.day || 1;
  return fresh;
}
export const GIFT_POINTS = { love: 80, like: 45, neutral: 20, dislike: -15 };
function friendData(save) {
  save.friends = save.friends || {};
  save.friendFlags = save.friendFlags || {};
  save.giftKnown = save.giftKnown || {};
  save.visits = save.visits || 1;
  return save;
}
export const friendPoints = (save, id) => (friendData(save).friends[id] || 0);
export const hearts = (save, id) => Math.min(10, Math.floor(friendPoints(save, id) / 100));
export function giftReaction(id, key) {
  const f = FRIENDS[id]; if (!f) return 'neutral';
  const k = wandOf(key) || key;
  if (f.loves.includes(k)) return 'love';
  if (f.likes.includes(k)) return 'like';
  if (f.dislikes.includes(k)) return 'dislike';
  return 'neutral';
}
function addPoints(save, id, n) {
  const before = hearts(save, id);
  save.friends[id] = Math.max(0, Math.min(1000, (save.friends[id] || 0) + n));
  return { before, after: hearts(save, id) };
}
// presents a villager hands over when you reach a heart level, once each
function heartPresents(save, id, before, after) {
  const out = [], f = FRIENDS[id];
  for (const [lv, item] of Object.entries(f.gifts)) {
    const flag = `${id}:gift${lv}`;
    if (after >= +lv && !save.friendFlags[flag]) { save.friendFlags[flag] = true; (save.bag.length < 20 ? save.bag : save.storage).push(item); out.push(item); }
  }
  return out;
}
export const canChat = (save, id) => friendData(save).friendFlags[`${id}:chat`] !== (save.day || 1);
export const canGift = (save, id) => friendData(save).friendFlags[`${id}:gift`] !== (save.day || 1);
export function chat(g, id) {
  const s = friendData(g.save);
  if (!FRIENDS[id] || !canChat(s, id)) return { points: 0, presents: [] };
  s.friendFlags[`${id}:chat`] = s.day || 1;
  const { before, after } = addPoints(s, id, 10);
  return { points: 10, before, after, presents: heartPresents(s, id, before, after) };
}
export function giveGift(g, id, bagIndex) {
  const s = friendData(g.save);
  const key = s.bag[bagIndex];
  if (!FRIENDS[id] || !key || !canGift(s, id)) return null;
  s.bag.splice(bagIndex, 1);
  s.friendFlags[`${id}:gift`] = s.day || 1;
  const reaction = giftReaction(id, key);
  const bday = isBirthday(s, id);
  (s.giftKnown[id] = s.giftKnown[id] || {})[wandOf(key) || key] = reaction;
  const { before, after } = addPoints(s, id, GIFT_POINTS[reaction] * (bday && reaction !== 'dislike' ? 2 : 1));
  return { key, reaction, before, after, bday, presents: heartPresents(s, id, before, after) };
}
// which story beat (2, 4, 6, 8 hearts) is waiting to be seen, if any
export function pendingBeat(save, id) {
  friendData(save);
  for (const lv of [2, 4, 6, 8]) if (hearts(save, id) >= lv && !save.friendFlags[`${id}:beat${lv}`]) return lv;
  return 0;
}
export function markBeat(save, id, lv) { friendData(save).friendFlags[`${id}:beat${lv}`] = true; }

// ------------------------------------------------------------------ calendar, seasons, weather, festivals
// Each day is one trip down. Coming home makes it evening; sleeping, or setting off again, starts the next morning.
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const WEEKDAYS = ['Kindleday', 'Sparkday', 'Glowday', 'Emberday', 'Hearthday', 'Ashday', 'Restday'];
export const DAYS_PER_SEASON = 14;
export const FESTIVALS = {
  '0:8': { name: 'Blossom Lantern Night', gift: 'loaf', text: 'Everyone floats paper lanterns down the well stream. Orrin hands out honey loaves.' },
  '1:12': { name: 'Firefly Fair', gift: 'elixir', text: 'Fireflies fill the plaza and Bram sells nothing: tonight every snack is free.' },
  '2:9': { name: 'Harvest Ember Feast', gift: 'revive', text: 'The town shares one long table. Orrin keeps a Rekindle Ember for the bravest diver.' },
  '3:13': { name: 'Long Night Vigil', gift: 'oil', text: 'On the longest night, the whole town keeps the tower lamp company until dawn.' },
};
export const BIRTHDAYS = { tilly: '0:5', marlo: '1:3', dibble: '1:10', wren: '2:4', shopkeep: '2:13', elder: '3:6', juniper: '0:11', sable: '3:2', hattie: '2:7', nutmeg: '1:6', gus: '3:10', vesper: '0:2' };
function dayHash(d) { let x = (d * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }
export function weatherFor(day) {
  const season = Math.floor((day - 1) / DAYS_PER_SEASON) % 4, sday = (day - 1) % DAYS_PER_SEASON + 1;
  if (FESTIVALS[`${season}:${sday}`]) return 'clear';
  if (day <= 2) return 'clear';
  const r = dayHash(day);
  if (season === 3) return r < 0.35 ? 'snow' : r < 0.45 ? 'fog' : 'clear';
  if (season === 0) return r < 0.3 ? 'rain' : r < 0.38 ? 'fog' : 'clear';
  if (season === 1) return r < 0.12 ? 'storm' : r < 0.22 ? 'rain' : 'clear';
  return r < 0.28 ? 'rain' : r < 0.42 ? 'fog' : 'clear';
}
export function calendar(save) {
  const day = save.day || 1;
  const season = Math.floor((day - 1) / DAYS_PER_SEASON) % 4, sday = (day - 1) % DAYS_PER_SEASON + 1;
  const fest = FESTIVALS[`${season}:${sday}`] || null;
  const bday = Object.entries(BIRTHDAYS).filter(([, d]) => d === `${season}:${sday}`).map(([id]) => id);
  return {
    day, season, seasonName: SEASONS[season], sday, year: Math.floor((day - 1) / (DAYS_PER_SEASON * 4)) + 1,
    weekday: WEEKDAYS[(day - 1) % 7], weather: weatherFor(day), festival: fest, birthdays: bday, clock: save.clock || 'morning',
  };
}
export function lifeOf(save) { const c = calendar(save); return { clock: c.clock, weather: c.weather, season: c.season, festival: c.festival && c.clock === 'morning' ? c.festival : null, projects: Object.assign({}, save.projects || {}), here: residents(save) }; }
// The special of the day at Bram's: one item, a quarter off.
export function dailySpecial(save) {
  const list = shopStock(save);
  return list[Math.floor(dayHash((save.day || 1) * 7 + 3) * list.length)];
}
export function newDay(g) {
  const s = g.save;
  growGarden(s);
  s.day = (s.day || 1) + 1;
  s.clock = 'morning';
  const c = calendar(s);
  return c;
}
export const isBirthday = (save, id) => calendar(save).birthdays.includes(id);
export function claimFestival(g) {
  const s = g.save, c = calendar(s);
  if (!c.festival) return null;
  const key = `${c.year}:${c.season}`;
  s.festDone = s.festDone || {};
  if (s.festDone[key]) return null;
  s.festDone[key] = true;
  (s.bag.length < 20 ? s.bag : s.storage).push(c.festival.gift);
  return c.festival;
}

// ------------------------------------------------------------------ garden
// Plots by the south fence. A crop grows one stage each day it was watered (rain waters everything),
// and only in its seasons. Out of season, a growing crop wilts.
export const CROPS = {
  emberroot: { name: 'Emberroot', days: 3, seasons: [0, 2], yield: [2, 3] },
  glowberry: { name: 'Glowberry', days: 4, seasons: [1], yield: [3, 4] },
  frostmint: { name: 'Frostmint', days: 3, seasons: [3], yield: [2, 3] },
  sunbloom: { name: 'Sunbloom', days: 5, seasons: [1], yield: [1, 2] },
  moonpod: { name: 'Moonpod', days: 4, seasons: [2], yield: [2, 3] },
};
export const plotCount = (save) => 6 + (hasProject(save, 'fence') ? 2 : 0);
export function gardenOf(save) {
  save.garden = save.garden || [];
  while (save.garden.length < plotCount(save)) save.garden.push(null);
  return save.garden;
}
export function plotState(save, i) {
  const p = gardenOf(save)[i];
  if (!p) return { empty: true };
  const c = CROPS[p.crop];
  return { crop: p.crop, name: c.name, growth: p.growth, days: c.days, ready: p.growth >= c.days, watered: p.watered === (save.day || 1) || weatherFor(save.day || 1) === 'rain' || weatherFor(save.day || 1) === 'storm' || hasProject(save, 'pump'), wilted: !!p.wilted };
}
export function plant(g, i, bagIndex) {
  const s = g.save, key = s.bag[bagIndex], it = ITEMS[key];
  if (!it || it.kind !== 'seed' || gardenOf(s)[i]) return null;
  const c = CROPS[it.crop], season = calendar(s).season;
  if (!c.seasons.includes(season)) return { refused: `${c.name} won't grow in ${SEASONS[season].toLowerCase()}.` };
  s.bag.splice(bagIndex, 1);
  s.garden[i] = { crop: it.crop, growth: 0, watered: 0 };
  return { planted: it.crop };
}
export function water(g, i) {
  const p = gardenOf(g.save)[i];
  if (!p || p.wilted) return false;
  p.watered = g.save.day || 1;
  return true;
}
export function harvest(g, i) {
  const s = g.save, st = plotState(s, i);
  if (st.empty) return null;
  if (st.wilted) { s.garden[i] = null; return { cleared: true }; }
  if (!st.ready) return null;
  const c = CROPS[st.crop], n = c.yield[0] + ((s.day || 1) * 7 + i) % (c.yield[1] - c.yield[0] + 1);
  let got = 0;
  for (let k = 0; k < n; k++) { (s.bag.length < 20 ? s.bag : s.storage).push(st.crop); got++; }
  s.garden[i] = null;
  s.harvested = (s.harvested || 0) + got;
  return { crop: st.crop, count: got };
}
function growGarden(s) {
  const today = s.day || 1, nextSeason = Math.floor(today / DAYS_PER_SEASON) % 4;
  for (let i = 0; i < gardenOf(s).length; i++) {
    const p = s.garden[i];
    if (!p || p.wilted) continue;
    const st = plotState(s, i);
    if (st.watered && p.growth < CROPS[p.crop].days) p.growth++;
    if (!CROPS[p.crop].seasons.includes(nextSeason) && p.growth < CROPS[p.crop].days) p.wilted = true;
  }
}

// ------------------------------------------------------------------ cooking (the stove at home)
export const RECIPES = [
  { id: 'emberstew', needs: { emberroot: 1, bun: 1 } },
  { id: 'berrytart', needs: { glowberry: 2, loaf: 1 } },
  { id: 'minttea', needs: { frostmint: 2 } },
  { id: 'sunsalad', needs: { sunbloom: 1, emberroot: 1 } },
  { id: 'moonsoup', needs: { moonpod: 2, bun: 1 } },
  { id: 'heartypie', needs: { emberroot: 2, glowberry: 1, loaf: 1 } },
];
export function canCook(save, r) { return Object.entries(r.needs).every(([k, n]) => save.bag.filter((x) => x === k).length >= n); }
export function cook(g, id) {
  const s = g.save, r = RECIPES.find((x) => x.id === id);
  if (!r || !canCook(s, r)) return null;
  for (const [k, n] of Object.entries(r.needs)) for (let i = 0; i < n; i++) s.bag.splice(s.bag.indexOf(k), 1);
  s.bag.push(id);
  s.cooked = s.cooked || {}; s.cooked[id] = (s.cooked[id] || 0) + 1;
  return r;
}

// ------------------------------------------------------------------ town projects (funded at the board)
export const PROJECTS = [
  { id: 'fence', name: 'Garden fence and scarecrow', gold: 200, items: {}, desc: 'Two more garden plots by the south fence.' },
  { id: 'pump', name: 'Well pump', gold: 400, items: { pebble: 3 }, desc: 'Your garden stays watered every day.' },
  { id: 'lanterns', name: 'Lantern Row', gold: 500, items: { lanternglass: 3 }, desc: 'New street lamps, and 10% more gold from every pile you find.' },
  { id: 'bakery', name: 'The bakery', gold: 800, items: { emberroot: 3, oldtimber: 2 }, desc: "Bram's daughter opens a bakery. Fresh food every day, and buns at half price." },
  { id: 'lookout', name: "Wren's lookout", gold: 1200, items: { oldtimber: 4, lanternglass: 1 }, desc: "Wren tells you tomorrow's weather every morning." },
  { id: 'annex', name: 'Library annex', gold: 1500, items: { oldtimber: 3, lanternglass: 2 }, desc: 'Orrin teaches what the keepers knew: 10% more experience from every fight.' },
  { id: 'bathhouse', name: 'The bathhouse', gold: 2000, items: { lanternglass: 3, oldtimber: 3 }, desc: 'Start every trip down fired up for 15 turns.' },
  { id: 'fountain', name: 'Plaza fountain', gold: 3000, items: { sunbloom: 2 }, desc: 'A fountain for the plaza. Everyone in town grows a little fonder of you.' },
];
export const hasProject = (save, id) => !!(save.projects && save.projects[id]);
export function projectReady(save, p) { return save.gold >= p.gold && Object.entries(p.items).every(([k, n]) => save.bag.filter((x) => x === k).length >= n); }
export function fundProject(g, id) {
  const s = g.save, p = PROJECTS.find((x) => x.id === id);
  if (!p || hasProject(s, id) || !projectReady(s, p)) return null;
  s.gold -= p.gold;
  for (const [k, n] of Object.entries(p.items)) for (let i = 0; i < n; i++) s.bag.splice(s.bag.indexOf(k), 1);
  s.projects = Object.assign({}, s.projects, { [id]: s.day || 1 });
  if (id === 'fountain') { friendData(s); for (const f of Object.keys(FRIENDS)) s.friends[f] = Math.min(1000, (s.friends[f] || 0) + 100); }
  return p;
}
export const BAKERY_STOCK = ['bun', 'loaf', 'emberstew', 'berrytart'];
export const bakeryPrice = (k) => (k === 'bun' ? Math.round(ITEMS.bun.price / 2) : ITEMS[k].price);
export const SEED_STOCK = { 0: ['seed_emberroot'], 1: ['seed_glowberry', 'seed_sunbloom'], 2: ['seed_emberroot', 'seed_moonpod'], 3: ['seed_frostmint'] };

// ------------------------------------------------------------------ collections: bestiary, item codex, donations, achievements
export const FOE_LORE = {
  cinderling: 'A coal that woke up angry when the flame went out. Warm to the touch, warmer to the bite.',
  bramble: 'Thorny seed pods that drift on cold drafts. Their pollen makes you sleepy.',
  mite: 'Kiln Mites lived in the tower ovens. Now the ovens are cold and they are hungry.',
  glint: 'A crystal with a grudge. Its flashes slow you down.',
  shardling: 'Glints that grew too big. They crack, then keep coming.',
  ashhorn: 'Stubborn beasts that guard the deep fires. Their horns still glow.',
  moth: 'Pilfer Moths love shiny things, your bag included. They drop what they took when beaten.',
  puff: 'A mushroom that spits spores from a distance. Close the gap fast.',
  wax: 'Old candle wax that crawls. Hit it and it might split in two.',
  inkling: "Spilled ink from the keepers' pens, still trying to write. It leaves you sluggish.",
  pagewisp: 'Loose pages that learned to fly. Their edges are sharper than they look.',
  bookmite: 'It eats books and, given the chance, the things in your bag.',
  quillknight: 'Guards of the Archive, sworn to keep the books dry. They hit hard.',
  driftlamp: 'Drowned lantern jellies. Their glow makes your head spin.',
  barnacle: 'Stone that the sea slowly turned into a guard. Very hard to hurt.',
  eelstring: 'Eels that lash from a distance in the flooded stacks.',
  gloomfin: 'A deep fish with a lure. Stare at the light too long and you nod off.',
  mirrorshade: 'Living reflections. Break one and you may get two.',
  hollowchoir: 'Three masks singing a song nobody remembers. It scrambles your thoughts.',
  warden: 'The Hollow Warden kept the first stairway. A lantern crown sits on its coal head.',
  sentinel: 'The Crystal Sentinel guards the Depths with blades of living glass.',
  emberking: 'The Ember Ashhorn ruled the flame itself until Ember came.',
  inkmother: 'Where the Archive\'s ink pools deepest, the Inkmother waits with eight long arms.',
  colossus: 'A guard so old the sea built a reef on its back.',
  keeper: 'The last of the old keepers, drowned with the Archive and still holding its lamp.',
  sprigling: 'A sapling that pulled up its own roots to go for a walk. It does not like company.',
  rootsnap: 'Roots that learned to bite. They wrap your feet and slow you down.',
  burrowbug: 'A shiny beetle that digs through bags as easily as dirt.',
  acornard: 'It keeps a cheek full of acorns and spits them hard.',
  thistlehog: 'A spiny boar of thistles. Running into it is a bad idea, and so is letting it run into you.',
  glowcap: 'A mushroom that glows soft blue. Its spores put you right to sleep.',
  lumoth: 'Pale moths that drink the glow of the caverns. Their wing dust makes you dizzy.',
  puffball: 'Hit it and it bursts, and the bits grow into new puffballs.',
  thornling: 'A knot of red thorns, hot to the touch. It leaves burns that sting for a while.',
  bramblewolf: 'The Thornheart\'s hunters, made of bramble and bark. They hunt in silence.',
  puffcloud: 'A little cloud that wants a nap and wants you to have one too.',
  zephyr: 'A wisp of wind with a sharp edge. It cuts from far away.',
  magpie: 'Sky Magpies collect shiny things. Your bag is full of shiny things.',
  kitewing: 'A living kite that rides the updrafts and dives without warning.',
  hailgolem: 'Packed hail in the shape of a giant. Cold enough to slow your wings.',
  sparkjelly: 'It floats through storm clouds, crackling. One touch scrambles your head.',
  thundermite: 'Tiny, angry and full of lightning. Small does not mean safe.',
  nimbusram: 'Storm rams butt heads up here, and the noise is the thunder you hear in Ashvale.',
  starling: 'A fallen spark of starlight. Strike it and it splits into two smaller stars.',
  comet: 'An imp riding a comet tail. It throws little comets with very good aim.',
  mossback: 'A beetle so old a whole meadow grew on its shell. It guards the Rootmaze gate.',
  sporequeen: 'She rules the Glowcap Caverns from a throne of mushrooms, and her crown glows.',
  thornheart: 'The bramble at the bottom of the Rootmaze. Every root in the maze grows from it.',
  galekite: 'A great kite of wind and cloth. Some say the first keepers built it, then lost the string.',
  thunderhorn: 'The oldest storm ram, with horns that crackle. Its stomp shakes the clouds.',
  hollowstar: 'A star that went out and wants every other light to go out too. Even yours.',
};
export const BOSS_NAMES = { warden: 'Hollow Warden', sentinel: 'Crystal Sentinel', emberking: 'Ember Ashhorn', inkmother: 'Inkmother', colossus: 'Tide Colossus', keeper: 'Drowned Keeper', mossback: 'Old Mossback', sporequeen: 'The Spore Queen', thornheart: 'Thornheart', galekite: 'Gale Kite', thunderhorn: 'Thunderhorn', hollowstar: 'The Hollow Star' };
export const BOSS_KINDS = Object.keys(BOSS_NAMES);
export const BESTIARY = [...Object.keys(ENEMIES), ...BOSS_KINDS];
export const codexKey = (k) => baseOf(k);
export const CODEX = [...new Set(Object.keys(ITEMS).map(codexKey))];
export function noteFinds(save) {
  save.found = save.found || {};
  for (const k of [...save.bag, ...(save.storage || []), save.gear?.claw, save.gear?.amulet]) if (k && ITEMS[k]) save.found[codexKey(k)] = 1;
}
export function donate(g, bagIndex) {
  const s = g.save, k = s.bag[bagIndex];
  if (!k || !ITEMS[k]) return null;
  s.donated = s.donated || {};
  const ck = codexKey(k);
  if (s.donated[ck]) return { already: true };
  s.bag.splice(bagIndex, 1);
  s.donated[ck] = s.day || 1;
  const n = Object.keys(s.donated).length;
  const reward = { 5: 'elixir', 15: 'revive', 30: 'emberclaw', 45: 'heartypie' }[n] || null;
  if (reward) (s.bag.length < 20 ? s.bag : s.storage).push(reward);
  return { key: ck, count: n, reward };
}
const maxHearts = (s) => Math.max(0, ...Object.keys(FRIENDS).map((id) => hearts(s, id)));
export const ACHIEVEMENTS = [
  { id: 'f3', name: 'Into the Hollow', desc: 'Reach 3F of the Lantern Tower.', test: (s) => s.best >= 3 },
  { id: 'warden', name: 'Lantern Crown', desc: 'Beat the Hollow Warden.', test: (s) => (s.kills?.warden || 0) > 0 || (s.chapter || 0) >= 1 },
  { id: 'sentinel', name: 'Glass Breaker', desc: 'Beat the Crystal Sentinel.', test: (s) => (s.chapter || 0) >= 2 },
  { id: 'cleared', name: 'Relit', desc: 'Relight the great flame.', test: (s) => !!s.cleared },
  { id: 'well', name: 'Bottom of the Well', desc: 'Clear the Sunken Well.', test: (s) => (s.sideClear?.well || 0) > 0 },
  { id: 'arc5', name: 'Ink-Stained', desc: 'Beat the Inkmother.', test: (s) => (s.kills?.inkmother || 0) > 0 },
  { id: 'arc10', name: 'Reef Breaker', desc: 'Beat the Tide Colossus.', test: (s) => (s.kills?.colossus || 0) > 0 },
  { id: 'archive', name: 'Keeper of the Keepers', desc: 'Clear the Sunken Archive.', test: (s) => (s.sideClear?.archive || 0) > 0 },
  { id: 'root7', name: 'Moss Mover', desc: 'Beat Old Mossback.', test: (s) => (s.kills?.mossback || 0) > 0 },
  { id: 'rootmaze', name: 'Root and Branch', desc: 'Clear the Rootmaze.', test: (s) => (s.sideClear?.rootmaze || 0) > 0 },
  { id: 'sky8', name: 'Cut the String', desc: 'Beat the Gale Kite.', test: (s) => (s.kills?.galekite || 0) > 0 },
  { id: 'sky', name: 'Starlight', desc: 'Clear the Skyward Stair.', test: (s) => (s.sideClear?.sky || 0) > 0 },
  { id: 'deep10', name: 'Deep Diver', desc: 'Reach 10F of the Endless Deep.', test: (s) => (s.sideBest?.deep || 0) >= 10 },
  { id: 'lv10', name: 'Fledgling', desc: 'Reach level 10.', test: (s) => s.level >= 10 },
  { id: 'lv25', name: 'Full Plumage', desc: 'Reach level 25.', test: (s) => s.level >= 25 },
  { id: 'k100', name: 'Hundred Fights', desc: 'Beat 100 foes.', test: (s) => Object.values(s.kills || {}).reduce((a, b) => a + b, 0) >= 100 },
  { id: 'k500', name: 'Five Hundred', desc: 'Beat 500 foes.', test: (s) => Object.values(s.kills || {}).reduce((a, b) => a + b, 0) >= 500 },
  { id: 'friend4', name: 'Good Neighbour', desc: 'Reach 4 hearts with a villager.', test: (s) => maxHearts(s) >= 4 },
  { id: 'friend10', name: 'Best Friends', desc: 'Reach 10 hearts with a villager.', test: (s) => maxHearts(s) >= 10 },
  { id: 'allfriends', name: 'Everyone Knows Ember', desc: 'Reach 3 hearts with every villager.', test: (s) => Object.keys(FRIENDS).every((id) => hearts(s, id) >= 3) },
  { id: 'harvest', name: 'Green Wings', desc: 'Harvest 20 crops.', test: (s) => (s.harvested || 0) >= 20 },
  { id: 'harvest100', name: 'Market Garden', desc: 'Harvest 100 crops.', test: (s) => (s.harvested || 0) >= 100 },
  { id: 'cook', name: 'Home Cooking', desc: 'Cook a dish.', test: (s) => Object.keys(s.cooked || {}).length >= 1 },
  { id: 'chef', name: 'Ashvale Chef', desc: 'Cook every recipe.', test: (s) => RECIPES.every((r) => s.cooked?.[r.id]) },
  { id: 'project', name: 'Builder', desc: 'Fund a town project.', test: (s) => Object.keys(s.projects || {}).length >= 1 },
  { id: 'town', name: 'Ashvale Reborn', desc: 'Fund every town project.', test: (s) => PROJECTS.every((p) => s.projects?.[p.id]) },
  { id: 'fest', name: 'Festival Goer', desc: 'Celebrate a festival.', test: (s) => Object.keys(s.festDone || {}).length >= 1 },
  { id: 'year', name: 'A Year in Ashvale', desc: 'See all four festivals.', test: (s) => Object.keys(s.festDone || {}).length >= 4 },
  { id: 'days28', name: 'Settled In', desc: 'Live 28 days in Ashvale.', test: (s) => (s.day || 1) >= 28 },
  { id: 'rich', name: 'Nest Egg', desc: 'Hold 10,000 gold at once.', test: (s) => s.gold >= 10000 },
  { id: 'donate10', name: 'Patron', desc: "Donate 10 finds to Orrin's collection.", test: (s) => Object.keys(s.donated || {}).length >= 10 },
  { id: 'bestiary', name: 'Naturalist', desc: 'Fill half the bestiary.', test: (s) => BESTIARY.filter((k) => s.kills?.[k]).length >= BESTIARY.length / 2 },
  { id: 'codex', name: 'Collector', desc: 'Find half of all items.', test: (s) => CODEX.filter((k) => s.found?.[k]).length >= CODEX.length / 2 },
  { id: 'fulltown', name: 'Full House', desc: 'Welcome all twelve villagers to Ashvale.', test: (s) => Object.keys(residents(s)).length >= 12 },
  { id: 'angler', name: 'Angler', desc: 'Fish with Juniper 10 times.', test: (s) => (s.fished || 0) >= 10 },
  { id: 'forge1', name: 'First Fire', desc: 'Forge a piece of gear at the stove.', test: (s) => (s.forgedCount || 0) >= 1 },
  { id: 'forge15', name: 'Master Smith', desc: 'Forge a piece of gear to +15 or more.', test: (s) => Object.values(s.forged || {}).some((d) => d.lv >= 15) },
  { id: 'keepsake', name: 'Keepsake', desc: 'Retire forged gear for a keepsake.', test: (s) => !!s.ach?.keepsake || (s.found || {}).clawmemento || (s.found || {}).charmmemento || (s.found || {}).heartmemento },
  { id: 'upgrade', name: 'Sharp as Bram', desc: 'Upgrade a piece of gear to +5.', test: (s) => (s.gearLv?.claw || 0) >= 5 || (s.gearLv?.amulet || 0) >= 5 },
];
// Returns the achievements newly earned since the last check.
export function checkAchievements(save) {
  save.ach = save.ach || {};
  const fresh = [];
  for (const a of ACHIEVEMENTS) if (!save.ach[a.id] && a.test(save)) { save.ach[a.id] = save.day || 1; fresh.push(a); }
  return fresh;
}
export function completion(save) {
  const part = (n, d) => (d ? Math.min(1, n / d) : 0);
  const parts = [
    part(BESTIARY.filter((k) => save.kills?.[k]).length, BESTIARY.length),
    part(CODEX.filter((k) => save.found?.[k]).length, CODEX.length),
    part(Object.keys(save.donated || {}).length, 45),
    part(Object.keys(save.ach || {}).length, ACHIEVEMENTS.length),
    part(Object.keys(save.projects || {}).length, PROJECTS.length),
    part(Object.keys(FRIENDS).reduce((a, id) => a + hearts(save, id), 0), Object.keys(FRIENDS).length * 10),
    part((save.cleared ? 1 : 0) + ['archive', 'well', 'rootmaze', 'sky'].filter((d) => save.sideClear?.[d]).length, 5),
  ];
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100);
}

// ------------------------------------------------------------------ forging at the home stove
// Two claws (or two charms) plus an optional flux become one new piece. The first piece picked leads:
// the new piece is its kind unless a Keen Flux picks the stronger kind. Levels add up, add-ons carry over
// (two at most, three with a Weld Flux), and a flux can add one of its own.
export const FORGE_FEE = 150;
export const MAX_FORGE_LV = 30;
const gearLevel = (k) => (ITEMS[k] && ITEMS[k].forged ? ITEMS[k].lv : 1);
const baseStat = (k) => { const b = ITEMS[baseOf(k)]; return b.atk || b.def || 0; };
export function forgePreview(save, aKey, bKey, fluxKey) {
  const A = ITEMS[aKey], B = ITEMS[bKey], F = fluxKey ? ITEMS[fluxKey] : null;
  if (!A || !B || A.kind !== B.kind || !isGear(aKey)) return { error: 'Pick two claws or two charms.' };
  if (F && F.kind !== 'flux') return { error: 'That is not a flux.' };
  if (F && F.slot && F.slot !== A.kind) return { error: `The ${F.name} only works on ${F.slot === 'claw' ? 'claws' : 'charms'}.` };
  let base = baseOf(aKey);
  if (F && F.fx === 'keen' && baseStat(bKey) > baseStat(aKey)) base = baseOf(bKey);
  const lv = Math.min(MAX_FORGE_LV, gearLevel(aKey) + gearLevel(bKey) + (F && F.fx === 'rise' ? 2 : 0));
  const cap = F && F.fx === 'weld' ? 3 : 2;
  const order = [...(F && F.add ? [F.add] : []), ...addsOf(aKey), ...(F && F.fx === 'bind' ? [] : addsOf(bKey))];
  const adds = [...new Set(order)].filter((a) => (A.kind === 'claw' ? CLAW_ADDS.includes(a) : !CLAW_ADDS.includes(a))).slice(0, cap);
  const b = ITEMS[base];
  const stat = (b.atk || b.def || 0) + lv;
  const name = `${b.name} +${lv}`;
  return { base, lv, adds, kind: b.kind, stat, name, cost: FORGE_FEE };
}
export function forge(g, aIdx, bIdx, fIdx = -1) {
  const s = g.save, bag = s.bag;
  if (aIdx === bIdx || aIdx < 0 || bIdx < 0) return null;
  const aKey = bag[aIdx], bKey = bag[bIdx], fKey = fIdx >= 0 ? bag[fIdx] : null;
  const pv = forgePreview(s, aKey, bKey, fKey);
  if (pv.error) return pv;
  if (s.gold < FORGE_FEE) return { error: `Forging costs ${FORGE_FEE}G.` };
  s.gold -= FORGE_FEE;
  for (const i of [aIdx, bIdx, fIdx].filter((i) => i >= 0).sort((x, y) => y - x)) bag.splice(i, 1);
  s.forged = s.forged || {};
  const held = new Set([...bag, ...(s.storage || []), s.gear?.claw, s.gear?.amulet]);
  for (const k of [aKey, bKey]) if (ITEMS[k].forged && !held.has(k)) delete s.forged[k];
  s.forgeN = (s.forgeN || 0) + 1;
  const key = 'fg' + s.forgeN;
  const b = ITEMS[pv.base];
  const def = {
    name: pv.name, kind: pv.kind, base: pv.base, lv: pv.lv, adds: pv.adds, forged: true,
    price: Math.round(b.price * 0.6 + pv.lv * 45),
    desc: `Forged ${b.name}, level ${pv.lv}. Equip: +${pv.stat} ${pv.kind === 'claw' ? 'attack' : 'defense'}${pv.adds.length ? `, and ${pv.adds.map((a) => ADD_INFO[a]).join(', and ')}` : ''}.${pv.lv >= 8 ? ' Bram can retire it for a keepsake.' : ''}`,
  };
  if (pv.kind === 'claw') def.atk = pv.stat; else def.def = pv.stat;
  s.forged[key] = def; ITEMS[key] = def;
  bag.push(key);
  s.forgedCount = (s.forgedCount || 0) + 1;
  s.found = s.found || {}; s.found[pv.base] = 1;
  return { key, ...pv };
}
// Bram retires a forged piece of level 8 or more and hands back a keepsake (a Heart Keepsake from level 15).
export function retireGear(g, idx) {
  const s = g.save, k = s.bag[idx], it = ITEMS[k];
  if (!it || !it.forged || it.lv < 8) return null;
  s.bag.splice(idx, 1);
  const out = it.lv >= 15 ? 'heartmemento' : it.kind === 'claw' ? 'clawmemento' : 'charmmemento';
  s.bag.push(out);
  if (s.forged) delete s.forged[k];
  return out;
}
// The Twin Leaf copies another item in the bag; a forged piece is copied as a new piece of its own.
export const twinnable = (k) => !!ITEMS[k] && !['twinleaf', 'revive'].includes(k) && ITEMS[k].kind !== 'memento';
export function useTwinLeaf(g, leafIdx, targetIdx) {
  const s = g.save, k = s.bag[targetIdx];
  if (s.bag[leafIdx] !== 'twinleaf' || leafIdx === targetIdx || !twinnable(k)) return null;
  s.bag.splice(leafIdx, 1);
  let copy = k;
  if (ITEMS[k].forged) { s.forgeN = (s.forgeN || 0) + 1; copy = 'fg' + s.forgeN; s.forged[copy] = { ...ITEMS[k], adds: [...ITEMS[k].adds] }; ITEMS[copy] = s.forged[copy]; }
  s.bag.push(copy);
  return copy;
}
