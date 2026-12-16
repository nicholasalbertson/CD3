#!/usr/bin/env node
// Careful bot: clear Lantern Hollow (floors 1–3) without fainting when possible.
import * as S from '../src/sim.js';

const MAX_ACTIONS = 8000;
const SEEDS = [42, 7, 99, 1234, 2026];

function adjacentFoe(g) {
  for (const [dx, dy] of S.DIRS8) {
    const e = g.enemies.find((en) => en.x === g.hero.x + dx && en.y === g.hero.y + dy);
    if (e) return [dx, dy, e];
  }
  return null;
}

function healIfNeeded(g) {
  if (g.hero.hp > g.hero.maxhp * 0.45 && g.hunger > 35) return null;
  const bag = g.save.bag;
  if (g.hunger <= 35) {
    const i = bag.findIndex((k) => k === 'bun' || k === 'loaf');
    if (i >= 0) return () => S.useItem(g, i);
  }
  if (g.hero.hp <= g.hero.maxhp * 0.45) {
    const i = bag.findIndex((k) => k === 'tonic' || k === 'elixir');
    if (i >= 0) return () => S.useItem(g, i);
    if (g.save.lumi.sp >= 10 && !g.lumi.down) return () => S.lumiSkill(g, 'glow');
  }
  return null;
}

function actOnce(g) {
  const heal = healIfNeeded(g);
  if (heal) return heal();

  const adj = adjacentFoe(g);
  if (adj) {
    g.hero.face = [adj[0], adj[1]];
    return S.heroAttack(g);
  }

  // Path toward a visible foe
  const vis = S.visibleEnemies(g);
  if (vis.length) {
    const t = vis[0];
    const step = S.bfsStep(g, g.hero, (x, y) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) === 1);
    if (step) return S.heroMove(g, step[0], step[1]);
  }

  // On stairs → descend (after boss, stairs appear)
  if (g.map.stairs && g.hero.x === g.map.stairs.x && g.hero.y === g.map.stairs.y) {
    return S.descend(g);
  }

  // Explore / toward stairs
  let dir = S.autoDir(g);
  if (!dir && g.map.stairs) {
    dir = S.bfsStep(g, g.hero, (x, y) => x === g.map.stairs.x && y === g.map.stairs.y);
  }
  if (dir) return S.heroMove(g, dir[0], dir[1]);

  return S.heroWait(g);
}

function playSeed(seed) {
  const save = S.newSave();
  save.bag = ['bun', 'bun', 'bun', 'tonic', 'tonic', 'oil'];
  const g = S.createGame(save, seed);
  S.enterFloor(g, 1);

  let actions = 0;
  let fainted = false;
  let hollowClear = false;
  let maxDepth = 1;

  while (actions < MAX_ACTIONS) {
    actions++;
    const ev = actOnce(g) || [];
    for (const e of ev) {
      if (e.t === 'faint') {
        fainted = true;
        break;
      }
      if (e.t === 'bossDown' && g.depth === 3) hollowClear = true;
      if (e.t === 'descend') {
        if (g.depth >= 3 && hollowClear) break;
        S.enterFloor(g, g.depth + 1);
        maxDepth = Math.max(maxDepth, g.depth);
      }
      if (e.t === 'cleared') hollowClear = true;
    }
    if (fainted || (hollowClear && g.depth >= 3 && ev.some((e) => e.t === 'bossDown' || e.t === 'descend' || e.t === 'cleared'))) {
      if (hollowClear) break;
      if (fainted) break;
    }
    // Boss down on 3 without needing descend for "demo clear"
    if (hollowClear) break;
  }

  return { seed, actions, fainted, hollowClear, maxDepth, hp: g.hero?.hp, gold: g.save.gold };
}

let fails = 0;
const rows = [];
for (const seed of SEEDS) {
  const r = playSeed(seed);
  rows.push(r);
  const ok = r.hollowClear && !r.fainted;
  console.log(`${ok ? 'PASS' : 'FAIL'}  seed=${r.seed} actions=${r.actions} depth=${r.maxDepth} clear=${r.hollowClear} faint=${r.fainted} hp=${r.hp}`);
  if (!ok) fails++;
}

if (fails) {
  console.error(`\n${fails}/${SEEDS.length} seeds failed Lantern Hollow clear`);
  process.exit(1);
}
console.log(`\nAll ${SEEDS.length} seeds cleared Hollow Warden (demo beat)`);
