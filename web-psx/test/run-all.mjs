#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const suites = [
  'sim-smoke.mjs',
  'clear-smoke.mjs',
  'story-smoke.mjs',
  'score-smoke.mjs',
  'save-smoke.mjs',
  'resume-smoke.mjs',
  'roles-smoke.mjs',
  'campaign-bot.mjs',
];
let failed = 0;
for (const s of suites) {
  const p = path.join(dir, s);
  const r = spawnSync(process.execPath, [p], { stdio: 'inherit', timeout: 120000 });
  if (r.status !== 0) {
    console.error(`FAIL ${s} status=${r.status}`);
    failed++;
  }
}
if (failed) process.exit(1);
console.log('PASS: all Node suites');
