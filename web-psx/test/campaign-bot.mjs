#!/usr/bin/env node
// Bounded bots across floors 1–10. Holdout seeds never used for silent tuning.
import * as S from '../src/sim.js';

const HOLDOUT = Object.freeze([111, 222, 333]);
const TRAIN = [42, 7, 99, 1234, 2026];
const MAX = 12000;

function cautious(g) {
  if (g.hunger <= 40) {
    const i = g.save.bag.findIndex((k) => k === 'bun' || k === 'loaf');
    if (i >= 0) return S.useItem(g, i);
  }
  if (g.hero.hp <= g.hero.maxhp * 0.4) {
    const i = g.save.bag.findIndex((k) => k === 'tonic' || k === 'elixir');
    if (i >= 0) return S.useItem(g, i);
    if (g.save.lumi.sp >= 10 && !g.lumi.down) return S.lumiSkill(g, 'glow');
  }
  for (const [dx, dy] of S.DIRS8) {
    const e = g.enemies.find((en) => en.x === g.hero.x + dx && en.y === g.hero.y + dy);
    if (e) { g.hero.face = [dx, dy]; return S.heroAttack(g); }
  }
  if (g.map.stairs && g.hero.x === g.map.stairs.x && g.hero.y === g.map.stairs.y) return S.descend(g);
  const vis = S.visibleEnemies(g);
  if (vis.length) {
    const t = vis[0];
    const step = S.bfsStep(g, g.hero, (x, y) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) === 1);
    if (step) return S.heroMove(g, step[0], step[1]);
  }
  let dir = S.autoDir(g);
  if (!dir && g.map.stairs) dir = S.bfsStep(g, g.hero, (x, y) => x === g.map.stairs.x && y === g.map.stairs.y);
  return dir ? S.heroMove(g, dir[0], dir[1]) : S.heroWait(g);
}

function runSeed(seed, policy) {
  const save = S.newSave();
  save.bag = ['bun', 'bun', 'tonic', 'tonic', 'oil', 'charm'];
  const g = S.createGame(save, seed);
  S.enterFloor(g, 1);
  let actions = 0, faint = false, cleared = false, softlock = false;
  while (actions < MAX) {
    actions++;
    const before = `${g.depth}:${g.hero.x},${g.hero.y}:${g.turn}`;
    const ev = policy(g) || [];
    if (ev.some((e) => e.t === 'faint')) { faint = true; break; }
    if (ev.some((e) => e.t === 'cleared')) { cleared = true; break; }
    if (ev.some((e) => e.t === 'descend')) S.enterFloor(g, g.depth + 1);
    const after = `${g.depth}:${g.hero.x},${g.hero.y}:${g.turn}`;
    if (after === before && !ev.length) { softlock = true; break; }
  }
  return { seed, actions, faint, cleared, softlock, depth: g.depth, timeout: actions >= MAX };
}

let fails = 0;
for (const seed of TRAIN) {
  const r = runSeed(seed, cautious);
  const ok = r.cleared || r.depth >= 3;
  console.log(`${ok ? 'PASS' : 'WARN'} train seed=${seed} depth=${r.depth} clear=${r.cleared} faint=${r.faint} softlock=${r.softlock} actions=${r.actions}`);
  if (r.softlock) fails++;
}
for (const seed of HOLDOUT) {
  const r = runSeed(seed, cautious);
  console.log(`HOLD seed=${seed} depth=${r.depth} clear=${r.cleared} faint=${r.faint} actions=${r.actions}`);
}
if (fails) process.exit(1);
console.log('PASS: campaign bots finished; holdout listed without tuning');
