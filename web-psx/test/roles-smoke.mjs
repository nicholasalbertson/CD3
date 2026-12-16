#!/usr/bin/env node
import assert from 'node:assert/strict';
import * as S from '../src/sim.js';

const roles = new Set(Object.values(S.ENEMIES).map((e) => e.role));
for (const need of ['chase', 'ranged', 'flee', 'summon', 'charge', 'sleep']) {
  assert.ok(roles.has(need), `missing role ${need}`);
}

{
  const g = S.createGame(S.newSave(), 7);
  S.enterFloor(g, 2);
  assert.ok(S.LUMI_ORDERS.length === 4);
  assert.equal(S.setLumiOrder(g, 'guard'), true);
  assert.equal(g.save.lumi.order, 'guard');
}

{
  const g = S.createGame(S.newSave(), 9);
  S.enterFloor(g, 1);
  g.save.lumi.link = 100;
  g.lumi.x = g.hero.x + 1; g.lumi.y = g.hero.y;
  const foe = S.makeEnemy ? null : g.enemies[0];
  if (!foe) {
    // place a dummy adjacent foe via spawn path
    g.enemies.push({
      id: 99, kind: 'cinderling', team: 'foe', name: 'Cinderling',
      x: g.hero.x - 1, y: g.hero.y, hp: 20, maxhp: 20, atk: 1, def: 0, xp: 1, face: [1, 0], role: 'chase',
    });
  }
  const ev = S.linkSpend(g, 'blow');
  assert.ok(ev.some((e) => e.t === 'link'));
  assert.equal(g.save.lumi.link, 0);
}

{
  const g = S.createGame(S.newSave(), 3);
  g.save.metals.cinder = 2;
  g.save.gold = 40;
  const prev = S.forgePreview(g, 'sharp');
  assert.equal(prev.ok, true);
  assert.equal(S.forgeCommit(g, 'sharp'), true);
  assert.ok(g.save.gear.weapon.atk >= 1);
  assert.equal(S.forgeCommit(g, 'sharp'), true);
}

{
  assert.equal(S.resolveCrystalBranch(S.newSave(), 'archive'), true);
  const s = S.newSave();
  S.resolveCrystalBranch(s, 'vigil');
  assert.equal(S.crystalRoute(s).signal, true);
}

{
  const g = S.createGame(S.newSave(), 11);
  S.enterOutdoor(g);
  assert.equal(g.mode, 'outdoor');
  assert.ok(g.map.landmarks.length >= 4);
  assert.equal(S.outdoorDiscover(g, 'watchrock'), true);
  assert.equal(g.save.outdoor.quest, 'active');
  assert.equal(S.outdoorDiscover(g, 'hollow'), true);
  assert.equal(g.save.outdoor.shortcut, true);
}

{
  const g = S.createGame(S.newSave(), 5);
  S.enterGallery(g);
  assert.equal(g.mode, 'gallery');
  assert.ok(g.enemies.length > 0);
}

console.log('PASS: roles, Lumi orders, link, forge, crystal branch, outdoor, gallery');
