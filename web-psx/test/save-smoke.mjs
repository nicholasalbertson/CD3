#!/usr/bin/env node
import assert from 'node:assert/strict';
import * as S from '../src/sim.js';
import * as Save from '../src/save.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    _map: m,
  };
}

// 1.02 snapshot/restore identity
for (const seed of [42, 7, 99]) {
  const g0 = S.createGame(S.newSave(), seed);
  S.enterFloor(g0, 1);
  S.heroWait(g0);
  S.heroMove(g0, 0, 1);
  const dig0 = S.canonicalRunDigest(g0);
  const snap = S.snapshotRun(g0);
  const g1 = S.restoreRun(JSON.parse(JSON.stringify(g0.save)), snap);
  assert.equal(S.canonicalRunDigest(g1), dig0);
  const a0 = S.heroWait(g0).map((e) => e.t);
  const a1 = S.heroWait(g1).map((e) => e.t);
  assert.deepEqual(a1, a0);
}

// Negative control: corrupt RNG diverges
{
  const g0 = S.createGame(S.newSave(), 1234);
  S.enterFloor(g0, 1);
  const snap = S.snapshotRun(g0);
  snap.rng = (snap.rng + 1) >>> 0;
  const gBad = S.restoreRun(g0.save, snap);
  const dig0 = (() => {
    const g = S.createGame(S.newSave(), 1234);
    S.enterFloor(g, 1);
    return S.canonicalRunDigest(g);
  })();
  assert.notEqual(S.canonicalRunDigest(gBad), dig0);
}

// 1.03 dual-slot commit / corrupt primary
{
  const storage = memStorage();
  const store = Save.createSaveStore(storage);
  const profile = Save.normalizeProfile(S.newSave());
  const g = S.createGame(profile, 42);
  S.enterFloor(g, 1);
  const run = S.snapshotRun(g);
  const c1 = store.commit(profile, run, 0);
  assert.equal(c1.ok, true);
  const c2 = store.commit(profile, run, c1.generation);
  assert.equal(c2.ok, true);
  // Corrupt primary
  storage.setItem(Save.PRIMARY_KEY, '{not-json');
  const loaded = store.load();
  assert.ok(loaded.env);
  assert.equal(loaded.env.generation, c2.generation);
}

// Legacy migration
{
  const storage = memStorage();
  storage.setItem(Save.LEGACY_KEY, JSON.stringify({ level: 3, gold: 50, bag: ['bun'], lumi: { sp: 10 } }));
  const store = Save.createSaveStore(storage);
  const loaded = store.load();
  assert.ok(loaded.env);
  assert.equal(loaded.env.profile.level, 3);
  assert.equal(loaded.env.run, null);
}

// Future format left alone
{
  const env = Save.wrapEnvelope(S.newSave(), null, 9);
  env.format = Save.SAVE_FORMAT + 5;
  env.digest = Save.digest({ format: env.format, generation: env.generation, buildId: env.buildId, profile: env.profile, run: null });
  assert.equal(Save.validateEnvelope(env).ok, false);
}

console.log('PASS: save snapshot/restore, negative RNG control, dual-slot, legacy migrate');
