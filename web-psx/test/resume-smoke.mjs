#!/usr/bin/env node
import assert from 'node:assert/strict';
import * as S from '../src/sim.js';
import * as Save from '../src/save.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

function playFloor1() {
  const save = Save.normalizeProfile(S.newSave());
  save.seen.intro = true;
  save.tut.step = 9;
  const g = S.createGame(save, 42);
  S.enterFloor(g, 1);
  // Move, wait, pick up if possible, use bun if bag has it
  S.heroMove(g, 0, 1);
  S.heroWait(g);
  const under = g.items.find((i) => i.x === g.hero.x && i.y === g.hero.y);
  if (under && under.item && g.save.bag.length < 20) {
    // pickup happens by standing; simulate bag add from floor item removal
    g.save.bag.push(under.item);
    g.items = g.items.filter((i) => i !== under);
  }
  if (g.save.bag.includes('bun')) {
    const idx = g.save.bag.indexOf('bun');
    S.useItem(g, idx);
  } else {
    S.heroWait(g);
  }
  return g;
}

{
  const storage = memStorage();
  const store = Save.createSaveStore(storage);
  const g = playFloor1();
  const before = {
    depth: g.depth,
    x: g.hero.x,
    y: g.hero.y,
    hp: g.hero.hp,
    hunger: g.hunger,
    bag: g.save.bag.slice(),
    dig: S.canonicalRunDigest(g),
    next: null,
  };
  const commit = store.commit(g.save, S.snapshotRun(g), 0);
  assert.equal(commit.ok, true);

  // Reload from storage
  const loaded = store.load();
  assert.ok(loaded.env && loaded.env.run);
  const g2 = S.restoreRun(Save.normalizeProfile(loaded.env.profile), loaded.env.run);
  assert.equal(g2.depth, before.depth);
  assert.equal(g2.hero.x, before.x);
  assert.equal(g2.hero.y, before.y);
  assert.equal(g2.hero.hp, before.hp);
  assert.equal(g2.hunger, before.hunger);
  assert.deepEqual(g2.save.bag, before.bag);
  assert.equal(S.canonicalRunDigest(g2), before.dig);

  const n1 = S.heroWait(g).map((e) => e.t + ':' + (e.id ?? ''));
  const n2 = S.heroWait(g2).map((e) => e.t + ':' + (e.id ?? ''));
  assert.deepEqual(n2, n1);
}

// Boss windup resume
{
  const save = Save.normalizeProfile(S.newSave());
  const g = S.createGame(save, 42);
  S.enterFloor(g, 3);
  const w = g.enemies[0];
  w.hp = w.maxhp / 2;
  w.aware = true;
  g.lumi.down = true;
  Object.assign(g.hero, { x: w.x, y: w.y + 1, face: [0, -1] });
  S.heroWait(g);
  assert.ok(w.strikeTile);
  const snap = S.snapshotRun(g);
  const g2 = S.restoreRun(JSON.parse(JSON.stringify(g.save)), snap);
  const w2 = g2.enemies.find((e) => e.boss);
  assert.deepEqual(w2.strikeTile, w.strikeTile);
  const ev = S.heroWait(g2);
  assert.ok(ev.some((e) => e.t === 'wardenStrike'));
}

// Faint clears run
{
  const storage = memStorage();
  const store = Save.createSaveStore(storage);
  const g = playFloor1();
  store.commit(g.save, S.snapshotRun(g), 0);
  S.faintReset(g);
  store.commit(g.save, null, 1);
  const loaded = store.load();
  assert.equal(loaded.env.run, null);
  assert.equal(g.mode, 'town');
}

console.log('PASS: mid-dungeon resume exact next action; boss windup; faint clears run');
