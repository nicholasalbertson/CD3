#!/usr/bin/env node
// Headless smoke for web-psx/src/sim.js. Exit 0 on PASS.
import * as S from '../src/sim.js';

let failed = 0;
function check(name, cond) {
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    console.error(`FAIL  ${name}`);
  }
}

const save = S.newSave();
check('newSave has Ember starter kit', save.bag.includes('bun') && save.gold >= 0 && save.lumi.maxsp > 0);

const g = S.createGame(save, 42);
check('createGame starts in town', g.mode === 'town' && g.hero?.name === 'Ember' && g.lumi?.name === 'Lumi');
check('town map has floor cells', g.map && [...g.map.tiles].some((t) => t === S.FLOOR));

S.enterFloor(g, 1);
check('enterFloor 1 is dungeon', g.mode === 'dungeon' && g.depth === 1);
check('floor 1 places stairs', !!g.map.stairs);
check('hunger starts full on dungeon entry from town', g.hunger === 100);

const beforeGold = g.save.gold;
g.save.bag = ['bun', 'tonic', 'spark'];
const r = S.faintReset(g);
check('faintReset returns to town', g.mode === 'town' && g.depth === 0);
check('faintReset clears bag', g.save.bag.length === 0 && r.lostItems === 3);
check('faintReset takes half gold', r.lostGold === Math.floor(beforeGold / 2) && g.save.gold === beforeGold - r.lostGold);

S.enterFloor(g, 3);
check('boss floor 3 exists', g.map.boss && g.enemies.some((e) => e.boss));

g.hero.x = g.map.stairs?.x ?? g.hero.x;
g.hero.y = g.map.stairs?.y ?? g.hero.y;
// Boss floors may still expose stairs after clear; descend without stairs should no-op safely.
const empty = S.descend(g);
check('descend returns an array', Array.isArray(empty));

check('LAST_FLOOR is 10', S.LAST_FLOOR === 10);
check('article helper', S.article('Ember Tonic') === 'an Ember Tonic');

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nAll sim smoke checks passed');
