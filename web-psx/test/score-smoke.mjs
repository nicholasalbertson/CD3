#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cues = [
  'music_town.mp3',
  'music_lantern_hollow.mp3',
  'music_crystal_depths.mp3',
  'music_ember_sanctuary.mp3',
  'music_boss_warden.mp3',
];
for (const name of cues) {
  const p = path.join(root, 'assets/audio', name);
  assert.ok(fs.existsSync(p), `missing cue ${name}`);
  assert.ok(fs.statSync(p).size > 1000, `tiny cue ${name}`);
}

const game = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
assert.match(game, /function disposeGroup/);
assert.match(game, /function hardReset/);
assert.match(game, /music_boss_warden/);
assert.match(game, /countGeometries/);

console.log('PASS: five original score cues present; dispose/reset/boss music hooks in game.js');
