import assert from 'node:assert/strict';
import * as S from '../src/sim.js';
import * as Story from '../src/story.js';
for (const choice of ['archive', 'vigil']) {
  const save = S.newSave();
  assert.equal(Story.resolve(save, choice), false);
  Story.recordWarden(save);
  assert.equal(Story.resolve(save, '__proto__'), false);
  assert.equal(Story.resolve(save, choice), true);
  assert.equal(Story.resolve(save, choice), false);
  assert.equal(Story.progress(JSON.parse(JSON.stringify(save))).choice, choice);
}
assert.deepEqual(Story.progress({seen:{hollowClear:true}}), {warden:true,choice:null});
assert.equal(Story.progress({best:4}).warden,false);
function fight() {
  const g=S.createGame(S.newSave(),42);
  S.enterFloor(g,3);
  const w=g.enemies[0];
  w.hp=w.maxhp/2;
  w.aware=true;
  g.lumi.down=true;
  Object.assign(g.hero,{x:w.x,y:w.y+1,face:[0,-1]});
  return [g,w];
}
{
  const [g,w]=fight();
  const initial=g.hero.hp;
  const first=S.heroWait(g);
  assert(first.some(e=>e.t==='wardenWindup'));
  assert.equal(g.hero.hp,initial);
  assert.deepEqual(w.strikeTile,{x:g.hero.x,y:g.hero.y});
  assert(S.heroWait(g).some(e=>e.t==='wardenStrike'));
  assert.equal(g.hero.hp, initial-5);
  assert.equal(w.strikeTile,undefined);
}
{
  const [g,w]=fight();
  const initial=g.hero.hp;
  S.heroWait(g);
  assert(S.heroMove(g,0,1).some(e=>e.t==='wardenStrike'));
  assert.equal(g.hero.hp,initial);
  assert.equal(w.strikeUsed,true);
}
{
  const [g,w]=fight();
  S.heroWait(g);
  g.hero.atk=200; g.rng=()=>0.5;
  assert(S.heroAttack(g).some(e=>e.t==='bossDown'));
  assert(!g.enemies.includes(w));
  assert.equal(Story.progress(g.save).warden,true);
  assert.equal(g.hero.hp,g.hero.maxhp);
}
console.log('PASS: both story choices, save round-trip, legacy save, gated turn-in, telegraph, stay, dodge, interrupt.');
