// Ashlantern PSX: renderer, HUD, menus, touch pad and audio. Rules live in sim.js.
import * as THREE from 'three';
import * as S from './sim.js';
import * as M from './models.js';
import * as M2 from './models2.js';
import * as M3 from './models3.js';
import * as M4 from './models4.js';
import { createMusic } from './music.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ------------------------------------------------------------------ storage (safe)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const settings = Object.assign({ music: true, sfx: true, retro: false, shadows: true, bloom: true, tips: true, quality: 'auto', view: 'full', soundtrack: 'score' }, store.get('ashlantern_psx_settings', {}));
// Graphics tiers. Auto picks High on phones and Ultra on bigger screens.
const isPhone = /iPhone|iPad|Android/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 600;
const tier = () => (settings.quality === 'auto' ? (isPhone ? 'high' : 'ultra') : settings.quality);
const QUALITY_NAMES = { auto: 'Auto', low: 'Low', high: 'High', ultra: 'Ultra' };
const saveSettings = () => store.set('ashlantern_psx_settings', settings);
// The save lives in two slots, so a write cut short by a closed tab can never take the only copy with it.
const loadSave = () => {
  const a = store.get('ashlantern_psx_save', null), b = store.get('ashlantern_psx_save_bak', null);
  const ok = (x) => x && typeof x === 'object' && Array.isArray(x.bag) && typeof x.level === 'number';
  if (ok(a) && ok(b)) return (b.stamp || 0) > (a.stamp || 0) ? b : a;
  return ok(a) ? a : ok(b) ? b : {};
};
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { /* not offered */ }
let save = Object.assign(S.newSave(), loadSave());
save.lumi = Object.assign(S.newSave().lumi, save.lumi || {});
save.seen = Object.assign({ intro: false }, save.seen || {});
save.tut = Object.assign({ step: save.seen.intro ? 9 : 0, tips: {} }, save.tut || {});
const achQueue = [];
const persist = () => { S.noteFinds(g.save); for (const a of S.checkAchievements(g.save)) { g.log.push(`Achievement: ${a.name}!`); achQueue.push(a); } g.save.stamp = Date.now(); store.set('ashlantern_psx_save', g.save); store.set('ashlantern_psx_save_bak', g.save); };
// Save codes: the whole save as one line of text you can keep in Notes and paste back later.
const SAVE_PREFIX = 'ASHLANTERN1:';
function saveCode() { return SAVE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(g.save)))); }
function readSaveCode(text) {
  try {
    const t = String(text || '').trim();
    if (!t.startsWith(SAVE_PREFIX)) return null;
    const v = JSON.parse(decodeURIComponent(escape(atob(t.slice(SAVE_PREFIX.length)))));
    return v && Array.isArray(v.bag) && typeof v.level === 'number' ? v : null;
  } catch { return null; }
}
function openSaveMenu() {
  pushMenu({
    title: 'Keep your save safe',
    wide: true,
    info: 'iPhone can clear a website\'s data if you don\'t visit for a while. A save code is your backup.',
    rows: [
      { label: 'Copy save code', info: 'Copies your whole save as text. Paste it into Notes to keep it.', fn: () => {
        const code = saveCode();
        const done = () => pushDialog([{ who: '', text: 'Save code copied. Paste it into Notes or a message to yourself to keep it safe.' }]);
        try { navigator.clipboard.writeText(code).then(done, () => { window.prompt('Copy this save code:', code); }); } catch { window.prompt('Copy this save code:', code); }
      } },
      { label: 'Restore from a code', info: 'Paste a save code to load it. This replaces your current save.', fn: () => {
        const v = readSaveCode(window.prompt('Paste your save code:') || '');
        if (!v) { pushDialog([{ who: '', text: "That doesn't look like an Ashlantern save code. Nothing changed." }]); return; }
        pushMenu({ title: `Load this save (Lv ${v.level}, ${v.gold}G)?`, rows: [
          { label: 'Yes, load it', fn: () => { closeAllUi(); g.save = Object.assign(S.newSave(), v); persist(); location.reload(); } },
          { label: 'No', fn: () => popUi() },
        ] });
      } },
      { label: 'Home Screen tip', info: 'Saves are safest when Ashlantern is on your Home Screen.', fn: () => pushDialog([{ who: 'Lumi', text: 'In Safari, tap Share, then Add to Home Screen. Open Ashlantern from that icon and your iPhone keeps our save for good.' }]) },
      { label: 'Back', fn: () => popUi() },
    ],
  });
}

const g = S.createGame(save, (Date.now() % 1e9) | 0);

// ------------------------------------------------------------------ DOM
const $ = (id) => document.getElementById(id);
const stage = $('stage'), glCanvas = $('gl'), hud = $('hud'), ctx = hud.getContext('2d');

// ------------------------------------------------------------------ renderer
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('err').textContent = 'This browser could not start 3D graphics.';
  throw e;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = settings.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.1, 120);
const camTarget = new THREE.Vector3();
const camOffset = new THREE.Vector3(0, 7.2, 6.2);
const camLook = new THREE.Vector3();

const hemi = new THREE.HemisphereLight(0x8f9bb8, 0x2a2018, 0.6);
const sun = new THREE.DirectionalLight(0xfff0e0, 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(tier() === 'low' ? 1024 : 2048, tier() === 'low' ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
sun.shadow.camera.updateProjectionMatrix();
const rim = new THREE.DirectionalLight(0x86a6ff, 0.5);
scene.add(hemi, sun, sun.target, rim, rim.target);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// ambient occlusion: soft contact shadows in corners and under everything (Ultra only)
const gtao = new GTAOPass(scene, camera, 320, 240);
gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
gtao.updatePdMaterial({ radius: 6, rings: 2, samples: 12 });
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 192), 0.5, 0.45, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// film grade: gentle contrast curve, warm/cool split, vignette and a little grain
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: 0.32 }, warm: { value: new THREE.Vector3(1.03, 1.0, 0.95) }, cool: { value: new THREE.Vector3(0.94, 0.98, 1.06) }, grain: { value: 0.03 }, hurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vig, grain, hurt; uniform vec3 warm, cool; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(c * cool, c * warm, smoothstep(0.15, 0.75, l));
      c = mix(vec3(l), c, 1.08);
      c = c*c*(3.0-2.0*c)*0.35 + c*0.65;
      vec2 d = vUv - 0.5; float v = 1.0 - dot(d, d) * vig * 2.2;
      c *= v;
      c = mix(c, vec3(0.6,0.05,0.03), hurt * (1.0 - v) * 1.6);
      c += (hash(vUv * 900.0 + time) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`,
});
composer.addPass(grade);
const smaa = new SMAAPass(320, 240);
composer.addPass(smaa);
// image-based lighting from a soft studio room, for believable reflections on every surface
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
scene.environment = envTex;
let envLevel = 0.5;
function applyQuality() {
  const t = tier();
  gtao.enabled = t === 'ultra';
  smaa.enabled = t !== 'low';
  bloom.enabled = settings.bloom;
  grade.uniforms.grain.value = t === 'low' ? 0 : 0.03;
  renderer.shadowMap.enabled = settings.shadows;
  sun.shadow.mapSize.set(t === 'low' ? 1024 : 2048, t === 'low' ? 1024 : 2048);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
function setEnvLevel(k) {
  envLevel = k;
  level.traverse((o) => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if ('envMapIntensity' in m) m.envMapIntensity = m.userData.env ?? k; });
}
const lanternLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa850, 0, 6, 1.4); scene.add(l); return l; });

let W = 320, H = 240, hudScale = 1;
let HT = 0, HB = 240; // HUD top inset and bottom edge (HUD units) when the controls float over the picture
const appEl = document.getElementById('app');
// Keep the horizontal field of view the same on any screen shape, so a tall phone sees as much width as a wide one.
let hfovWant = 46;
function setFov() {
  const want = 2 * Math.atan(Math.tan((hfovWant * Math.PI) / 360) / Math.max(0.3, camera.aspect)) * 180 / Math.PI;
  const f = Math.min(88, Math.max(30, want));
  if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
}
function resize() {
  appEl.classList.toggle('full', settings.view !== 'classic');
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  stage.classList.toggle('retro', settings.retro);
  renderer.setPixelRatio(settings.retro ? Math.min(1, 320 / w) : dpr);
  renderer.setSize(w, h, false);
  const pr = settings.retro ? Math.min(1, 320 / w) : tier() === 'low' ? Math.min(dpr, 1.25) : tier() === 'high' ? Math.min(dpr, 1.6) : dpr;
  renderer.setPixelRatio(pr);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
  W = 320; H = 320 * h / w; hudScale = hud.width / 320;
  HT = 0; HB = H;
  if (settings.view !== 'classic') {
    const u = 320 / w;
    const top = document.getElementById('top').getBoundingClientRect();
    HT = Math.max(0, (top.bottom - r.top) * u + 2);
    let padTop = r.bottom;
    for (const el of document.querySelectorAll('#lcol, #stick, #rgrid')) { const b = el.getBoundingClientRect(); if (b.height) padTop = Math.min(padTop, b.top); }
    HB = Math.max(H * 0.45, (padTop - r.top) * u - 4);
  }
  setFov();
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ textures
const loader = new THREE.TextureLoader();
const tex = {};
function loadTex(name, color = true, rep = 1) {
  const t = loader.load(`assets/tex/${name}.png`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(rep, rep);
  return t;
}
for (const n of ['stone_atlas', 'wall', 'cap_stone', 'cobble', 'wood', 'dirt', 'crystal_atlas', 'lava_atlas', 'cap_crust', 'cap_moss', 'cliff', 'moss', 'crack', 'puddle', 'glow', 'growth']) tex[n] = loadTex(n);
for (const n of ['stone_atlas_n', 'wall_n', 'grass_n', 'cobble_n', 'wood_n', 'crystal_atlas_n', 'lava_atlas_n', 'cliff_n', 'cap_stone_n', 'dirt_n']) tex[n] = loadTex(n, false);
tex.towerBrick = loadTex('wall', true); tex.towerBrick.repeat.set(6, 3);
tex.grass = loadTex('grass');
// High-detail PBR sets (tools/gen_textures.py): albedo, normal, roughness and glow maps, tiled in world space.
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const HD = {};
function loadHD(name, emissive = false) {
  const ld = (suf, color) => { const t = loader.load(`assets/hd/${name}_${suf}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  HD[name] = { c: ld('c', true), n: ld('n', false), r: ld('r', false), e: emissive ? ld('e', true) : null };
  return HD[name];
}
for (const n of ['stone', 'wall', 'wood', 'grass', 'dirt', 'cobble']) loadHD(n);
for (const n of ['cliff', 'cliffember', 'crystal', 'lava']) loadHD(n, true);
// models and interiors read these keys
for (const n of ['wood', 'cobble', 'dirt']) { tex[n] = HD[n].c; tex[n + '_n'] = HD[n].n; tex[n + '_r'] = HD[n].r; }
tex.grass = HD.grass.c; tex.grass_n = HD.grass.n; tex.grass_r = HD.grass.r;
tex.hdScale = 3;
// A floor or wall made of many tiles, as one mesh with world-space UVs so textures flow across tiles.
function tileMesh(cells, mat, y = 0, scale = 3) {
  const pos = [], uv = [], nrm = [], idx = [];
  for (const [x, z] of cells) {
    const b = pos.length / 3;
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { pos.push(x + dx, y, z + dz); uv.push((x + dx) / scale, -(z + dz) / scale); nrm.push(0, 1, 0); }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeTangents?.();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.own = true;
  return m;
}
// Walls between the camera and Ember get a soft cut-out so Ember is never hidden behind them.
const heroU = { value: new THREE.Vector3(0, 0, -999) };
function cutaway(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHero = heroU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvCutPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos; uniform vec3 uHero;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec2 d = vCutPos.xz - uHero.xz; float r = length(vec2(d.x, d.y * 0.6)); if (vCutPos.z > uHero.z + 0.4 && vCutPos.y > 0.08 && r < 1.7) { float n = fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453); if (n > smoothstep(1.7, 1.1, r) * 0.95) {} else discard; } }');
  };
  m.customProgramCacheKey = () => 'cutaway';
  return m;
}
// Only the faces of wall blocks that border open floor, plus their tops, with world-space UVs.
function wallMesh(map, walls, sideMat, capMat, WH, scale = 2.2) {
  const P = [[], []], U = [[], []], Nn = [[], []], I = [[], []];
  const quad = (g, a, b, c, d, n, uvs) => { const base = P[g].length / 3; for (const v of [a, b, c, d]) P[g].push(...v); for (const t of uvs) U[g].push(...t); for (let k = 0; k < 4; k++) Nn[g].push(...n); I[g].push(base, base + 1, base + 2, base, base + 2, base + 3); };
  for (const [x, z] of walls) {
    const x0 = x - 0.5, x1 = x + 0.5, z0 = z - 0.5, z1 = z + 0.5, h = WH;
    const u = (a) => a / scale, v = (b) => b / scale;
    if (S.isFloor(map, x, z + 1)) quad(0, [x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], [[u(x0), v(0)], [u(x1), v(0)], [u(x1), v(h)], [u(x0), v(h)]]);
    if (S.isFloor(map, x, z - 1)) quad(0, [x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1], [[u(-x1), v(0)], [u(-x0), v(0)], [u(-x0), v(h)], [u(-x1), v(h)]]);
    if (S.isFloor(map, x + 1, z)) quad(0, [x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [1, 0, 0], [[u(-z1), v(0)], [u(-z0), v(0)], [u(-z0), v(h)], [u(-z1), v(h)]]);
    if (S.isFloor(map, x - 1, z)) quad(0, [x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0], [[u(z0), v(0)], [u(z1), v(0)], [u(z1), v(h)], [u(z0), v(h)]]);
    quad(1, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, 1, 0], [[u(x0), v(-z1)], [u(x1), v(-z1)], [u(x1), v(-z0)], [u(x0), v(-z0)]]);
  }
  const grp = new THREE.Group();
  [sideMat, capMat].forEach((m, gi) => {
    if (!I[gi].length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P[gi], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(Nn[gi], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U[gi], 2));
    geo.setIndex(I[gi]);
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.own = true;
    grp.add(mesh);
  });
  return grp;
}

// ------------------------------------------------------------------ audio
const audio = { ctx: null, buf: {}, music: null, track: null, unlocked: false };
const SFX = ['sfx_hit', 'sfx_hurt', 'sfx_faint', 'sfx_step', 'sfx_ui', 'sfx_hunger', 'sting_victory'];
function unlockAudio() {
  if (audio.unlocked) return;
  audio.unlocked = true;
  try {
    audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    for (const n of SFX) {
      fetch(`assets/audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio.ctx.decodeAudioData(b)).then((d) => { audio.buf[n] = d; }).catch(() => {});
    }
  } catch { /* no audio */ }
  playMusicFor();
}
function sfx(name, vol = 0.7) {
  if (!settings.sfx || !audio.ctx || !audio.buf[name]) return;
  try {
    const s = audio.ctx.createBufferSource(); s.buffer = audio.buf[name];
    const gn = audio.ctx.createGain(); gn.gain.value = vol;
    s.connect(gn).connect(audio.ctx.destination); s.start();
  } catch { /* ignore */ }
}
// Music: "Local Forecast - Elevator" by Kevin MacLeod (incompetech.com), CC BY 4.0.
// Town and rooms play it clean; the dungeon plays it muffled, as if heard from far above.
const MUZAK = 'assets/music/local_forecast_elevator.mp3';
function setupMuzak() {
  if (audio.el) return;
  const el = new Audio(MUZAK);
  el.loop = true; el.preload = 'auto';
  el.addEventListener('error', () => { audio.muzakFailed = true; audio.el = null; playMusicFor(); });
  audio.el = el;
  try {
    if (audio.ctx) {
      const src = audio.ctx.createMediaElementSource(el);
      audio.filter = audio.ctx.createBiquadFilter(); audio.filter.type = 'lowpass'; audio.filter.frequency.value = 20000;
      audio.gain = audio.ctx.createGain(); audio.gain.gain.value = 0.5;
      src.connect(audio.filter).connect(audio.gain).connect(audio.ctx.destination);
    } else el.volume = 0.5;
  } catch { el.volume = 0.5; }
}
// Which piece of the score fits where Ember is right now.
let songPick = null; // a tune Sable is playing on request, until you leave town
function scoreTrack() {
  if (!started) return 'title';
  if (songPick && g.mode === 'town' && !g.map.interior) return songPick;
  if (g.mode === 'dungeon') {
    if (g.map.boss && g.enemies.some((e) => e.boss)) return ['ember', 'abyss', 'thorn', 'star'].includes(S.areaOf(g).theme) ? 'finale' : 'boss'; // each dungeon's last guardian gets its own piece
    return S.areaOf(g).theme;
  }
  if (g.map.interior) return 'home';
  const c = S.calendar(g.save);
  if (g.map.life && g.map.life.festival) return 'festival';
  if (c.clock === 'evening') return 'night';
  return ['spring', 'summer', 'autumn', 'winter'][c.season];
}
function playMusicFor() {
  if (!audio.unlocked) return;
  const under = g.mode === 'dungeon';
  if (!settings.music) { if (audio.el) audio.el.pause(); if (audio.music) audio.music.pause(); if (audio.score) audio.score.stop(); return; }
  if (settings.soundtrack !== 'muzak' && audio.ctx) {
    if (audio.el) audio.el.pause(); if (audio.music) audio.music.pause();
    if (!audio.score) audio.score = createMusic(audio.ctx, audio.ctx.destination);
    audio.score.play(scoreTrack());
    return;
  }
  if (audio.score) audio.score.stop();
  if (!audio.muzakFailed) {
    setupMuzak();
    if (audio.filter) {
      const t = audio.ctx.currentTime;
      audio.filter.frequency.setTargetAtTime(under ? 850 : 20000, t, 0.4);
      audio.gain.gain.setTargetAtTime(under ? 0.38 : 0.5, t, 0.4);
    } else if (audio.el) audio.el.volume = under ? 0.3 : 0.5;
    if (audio.el && audio.el.paused) audio.el.play().catch(() => {});
    return;
  }
  // fallback to the older generated tracks if the muzak file is missing
  const track = !under ? 'music_town' : `music_${{ stone: 'lantern_hollow', crystal: 'crystal_depths', ember: 'ember_sanctuary' }[S.areaOf(g).theme]}`;
  if (audio.track === track && audio.music && !audio.music.paused) return;
  if (audio.music) audio.music.pause();
  audio.music = new Audio(`assets/audio/${track}.mp3`);
  audio.music.loop = true; audio.music.volume = 0.45;
  audio.track = track;
  audio.music.play().catch(() => {});
}

// ------------------------------------------------------------------ level building
let level = new THREE.Group();
scene.add(level);
const views = new Map(); // id -> view
const itemViews = new Map(); // item object -> view
let stairsView = null, lanternSpots = [], particles = null, sky = null, smokes = [], flickers = [], towerLamp = null, marker = null, stairwellRing = null;

function disposeGroup(grp) {
  grp.traverse((o) => { if (o.isInstancedMesh || (o.geometry && o.userData.own)) o.geometry.dispose(); });
}

function buildLevel() {
  if (g.mode !== 'town') songPick = null;
  occluders = [];
  scene.remove(level);
  disposeGroup(level);
  level = new THREE.Group();
  scene.add(level);
  views.clear();
  itemViews.clear();
  trapViews.clear();
  stairsView = null; lanternSpots = []; particles = null; sky = null; smokes = []; flickers = []; towerLamp = null; stairwellRing = null;
  if (g.map.interior) buildInterior(); else if (g.mode === 'town') buildTown(); else buildDungeon();
  if (g.map.npcs) for (const n of g.map.npcs) {
    const v = makeView(npcModel(n.kind), n.x, n.y);
    v.npc = n; v.yaw = v.targetYaw = 0;
    ownMaterials(v);
    views.set('npc:' + n.id, v);
  }
  addEntityView(g.hero, M.makeHero());
  addEntityView(g.lumi, M.makeLumi());
  for (const e of g.enemies) addEntityView(e, foeModel(e));
  marker = M2.makeMarker(); marker.visible = false; level.add(marker);
  syncItems();
  fxGroup = new THREE.Group(); level.add(fxGroup); fx.length = 0;
  setEnvLevel(g.map.interior ? 0.45 : g.mode === 'town' ? (townLook().L.env ?? 0.75) : 0.3);
  const h = views.get(0);
  camTarget.set(h.x, 0, h.z);
  updateCamera(1);
  playMusicFor();
}

// ------------------------------------------------------------------ effects: dust, sparks, hit flash, shake, hit-stop
let fxGroup = new THREE.Group();
const fx = [];
const softTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function spawnFx(x, y, z, o = {}) {
  const m = new THREE.SpriteMaterial({ map: softTex, color: o.color ?? 0xb8a890, transparent: true, opacity: o.opacity ?? 0.5, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(o.size ?? 0.25);
  fxGroup.add(sp);
  fx.push({ sp, vx: o.vx ?? 0, vy: o.vy ?? 0.3, vz: o.vz ?? 0, grow: o.grow ?? 0.6, life: o.life ?? 0.6, t: 0, op: m.opacity, grav: o.grav ?? 0 });
}
function dustPuff(x, z, n = 3) {
  if (tier() === 'low') n = 1;
  const col = g.mode === 'dungeon' ? ({ stone: 0x9a8c78, crystal: 0x8aa0c8, ember: 0x6a4a3a, archive: 0x8a7a68, tide: 0x7aa0a0, abyss: 0x6a5a98 }[S.areaOf(g).theme]) : 0xb8a888;
  for (let i = 0; i < n; i++) spawnFx(x + (Math.random() - 0.5) * 0.3, 0.06, z + (Math.random() - 0.5) * 0.3, { color: col, opacity: 0.35, size: 0.18, vx: (Math.random() - 0.5) * 0.4, vy: 0.15 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 0.4, grow: 0.9, life: 0.55 });
}
function sparks(x, z, color = 0xffc070, n = 10) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 2; spawnFx(x, 0.45, z, { color, add: true, opacity: 0.9, size: 0.09, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 2, vz: Math.sin(a) * sp, grav: 7, grow: -0.08, life: 0.5 + Math.random() * 0.3 }); }
  spawnFx(x, 0.5, z, { color, add: true, opacity: 0.8, size: 0.6, vy: 0, grow: 2.5, life: 0.25 });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    const k = f.t / f.life;
    if (k >= 1) { fxGroup.remove(f.sp); f.sp.material.dispose(); fx.splice(i, 1); continue; }
    f.vy -= f.grav * dt;
    f.sp.position.x += f.vx * dt; f.sp.position.y = Math.max(0.02, f.sp.position.y + f.vy * dt); f.sp.position.z += f.vz * dt;
    f.vx *= 0.96; f.vz *= 0.96;
    f.sp.scale.multiplyScalar(1 + f.grow * dt);
    f.sp.material.opacity = f.op * (1 - k);
  }
}
let shakeAmp = 0, hitStop = 0;
function shake(a) { shakeAmp = Math.max(shakeAmp, a); }
// Characters: matte surfaces get a fine fur/feather texture and soft sheen, glossy ones a clear coat.
const furN = (() => { const t = loader.load('assets/hd/fur_n.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })();
function upgradeMat(m) {
  if (tier() === 'low' || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m.clone();
  const p = new THREE.MeshPhysicalMaterial({
    color: m.color, roughness: m.roughness, metalness: m.metalness, map: m.map, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity,
    emissiveMap: m.emissiveMap, flatShading: m.flatShading, side: m.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite,
  });
  if (!m.flatShading && m.roughness >= 0.55 && m.metalness < 0.3 && !m.normalMap) {
    p.normalMap = furN; p.normalScale = new THREE.Vector2(0.45, 0.45);
    if (tier() === 'ultra') { p.sheen = 0.7; p.sheenRoughness = 0.55; }
    p.sheenColor = new THREE.Color(m.color).lerp(new THREE.Color(0xffffff), 0.35);
    p.userData.fur = true;
  } else if (m.roughness < 0.4) {
    p.clearcoat = 0.8; p.clearcoatRoughness = 0.12; p.normalMap = m.normalMap;
  } else p.normalMap = m.normalMap;
  return p;
}
// Fur and feathers: stacked see-through shells around each soft body part, drawn as one instanced mesh per part.
// Each shell keeps fewer strands than the one below, so the surface reads as soft fluff with dark roots.
const furAlpha = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const img = x.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = Math.random(); const k = Math.round(Math.pow(v, 0.8) * 255); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = k; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 13); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
})();
const furMats = new Map();
function furMat(color, n) {
  const key = color.getHexString() + n;
  if (furMats.has(key)) return furMats.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, alphaMap: furAlpha, alphaTest: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uN = { value: n };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vShell; uniform float uN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShell = (float(gl_InstanceID) + 1.0) / uN;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShell;').replace('#include <alphatest_fragment>', 'if (diffuseColor.a < 0.18 + vShell * 0.74) discard;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.5 + 0.6 * vShell;');
  };
  m.customProgramCacheKey = () => 'fur' + n;
  furMats.set(key, m);
  return m;
}
const _fm = new THREE.Matrix4();
function addFur(v) {
  const n = tier() === 'ultra' ? 12 : tier() === 'high' ? 7 : 0;
  if (!n) return;
  const list = [];
  v.obj.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.fur && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius >= 0.1) list.push(o); });
  for (const o of list) {
    const r = o.geometry.parameters.radius, len = Math.min(0.022, r * 0.08);
    const shells = new THREE.InstancedMesh(o.geometry, furMat(o.material.color, n), n);
    for (let i = 0; i < n; i++) { const f = 1 + (len / r) * ((i + 1) / n); shells.setMatrixAt(i, _fm.makeScale(f, f, f)); }
    shells.castShadow = false; shells.receiveShadow = true; shells.userData.noShadow = true; shells.frustumCulled = false;
    o.add(shells);
  }
}
// per-entity material copies so a hit flash lights up only the one who was hit
function ownMaterials(v) {
  v.mats = [];
  v.obj.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.material || o.material.isShaderMaterial || o.material.transparent) return;
    if (!('emissive' in o.material)) return;
    o.material = upgradeMat(o.material);
    v.mats.push({ m: o.material, e: o.material.emissive.clone(), ei: o.material.emissiveIntensity });
  });
  addFur(v);
}

const THEMES = {
  stone: { hdFloor: 'stone', hdWall: 'wall', glow: 0, hdTint: 0xf4ece0, hdWallTint: 0xe8dccc, floor: 'stone_atlas', wall: 'wall', cap: 'cap_stone', floorTint: 0xc9bca8, wallTint: 0xb8a690, capTint: 0x8a8278, fog: 0x0b0a0e, hemiSky: 0x8f9bb8, hemiGround: 0x2a2018, key: 0xffe8cc, dust: 0xffd9a0 },
  crystal: { hdFloor: 'crystal', hdWall: 'cliff', glow: 0.9, hdTint: 0xe8f0ff, hdWallTint: 0xd8e4ff, floor: 'crystal_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0xa8b8d8, wallTint: 0x8fa3c4, capTint: 0x6a7a90, fog: 0x070c18, hemiSky: 0x7aa0e0, hemiGround: 0x101828, key: 0xd8e8ff, dust: 0x9fdcff },
  archive: { hdFloor: 'wood', hdWall: 'wall', glow: 0, hdTint: 0xb89878, hdWallTint: 0x9a8070, floor: 'stone_atlas', wall: 'wall', cap: 'cap_stone', floorTint: 0x9a8a78, wallTint: 0x8a7868, capTint: 0x4a3a30, fog: 0x0e0a08, hemiSky: 0xc0a080, hemiGround: 0x20160e, key: 0xffd8a0, dust: 0xffe0b0 },
  tide: { hdFloor: 'cobble', hdWall: 'cliff', glow: 0.4, hdTint: 0x88b0b0, hdWallTint: 0x6a9a9a, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0x7a9a9a, wallTint: 0x5a8080, capTint: 0x2a4a4a, fog: 0x04121a, hemiSky: 0x60b0c8, hemiGround: 0x081a20, key: 0xa0e0ff, dust: 0x9affe8 },
  abyss: { hdFloor: 'crystal', hdWall: 'cliff', glow: 1.1, hdTint: 0x9a80d0, hdWallTint: 0x6a5a98, floor: 'crystal_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0x7a6aa8, wallTint: 0x5a4a88, capTint: 0x2a2048, fog: 0x07041a, hemiSky: 0x8070e0, hemiGround: 0x100828, key: 0xc8b0ff, dust: 0xc8a0ff },
  roots: { hdFloor: 'dirt', hdWall: 'cliff', glow: 0.15, hdTint: 0xb0a080, hdWallTint: 0x8a9a6a, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0x8a8a5a, wallTint: 0x6a7a4a, capTint: 0x3a5a2a, fog: 0x08120a, hemiSky: 0xa0d080, hemiGround: 0x1a1a0a, key: 0xfff0b0, dust: 0xe8ff9a },
  fungus: { hdFloor: 'cobble', hdWall: 'cliff', glow: 0.7, hdTint: 0x7a8aa8, hdWallTint: 0x6a6aa0, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0x6a7a98, wallTint: 0x5a5a90, capTint: 0x2a2a50, fog: 0x050a18, hemiSky: 0x70b0ff, hemiGround: 0x100a24, key: 0xb0d8ff, dust: 0x8af4ff },
  thorn: { hdFloor: 'dirt', hdWall: 'cliffember', glow: 0.6, hdTint: 0xa07060, hdWallTint: 0xc08070, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_crust', floorTint: 0x8a5a4a, wallTint: 0x7a4a3a, capTint: 0x4a2018, fog: 0x140405, hemiSky: 0xd08070, hemiGround: 0x200806, key: 0xffc0a0, dust: 0xff6a5a },
  cloud: { hdFloor: 'stone', hdWall: 'cliff', glow: 0, hdTint: 0xf0f4ff, hdWallTint: 0xd8e4f4, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_stone', floorTint: 0xe0e8f4, wallTint: 0xc8d4e8, capTint: 0xc8d8f0, fog: 0x8ab4e8, hemiSky: 0xd0e8ff, hemiGround: 0x6080a0, key: 0xfff8e8, dust: 0xffffff },
  storm: { hdFloor: 'cobble', hdWall: 'cliff', glow: 0, hdTint: 0x8a90a0, hdWallTint: 0x707890, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_stone', floorTint: 0x7a8090, wallTint: 0x60687a, capTint: 0x3a4050, fog: 0x161a24, hemiSky: 0x8090b0, hemiGround: 0x101218, key: 0xe8f0ff, dust: 0xc8d8ff },
  star: { hdFloor: 'crystal', hdWall: 'cliff', glow: 0.9, hdTint: 0x6a78c0, hdWallTint: 0x40487a, floor: 'crystal_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0x5a68a8, wallTint: 0x3a4078, capTint: 0x141838, fog: 0x03041a, hemiSky: 0x7a80e0, hemiGround: 0x0a0820, key: 0xffe8b0, dust: 0xffe080 },
  ember: { hdFloor: 'lava', hdWall: 'cliffember', glow: 1.8, hdTint: 0xfff0e8, hdWallTint: 0xffe4d8, floor: 'stone_atlas', wall: 'cliff', cap: 'cap_crust', floorTint: 0x9a7a6a, wallTint: 0x8a5a48, capTint: 0x5a3a30, fog: 0x120705, hemiSky: 0xc08070, hemiGround: 0x2a0a04, key: 0xffc8a0, dust: 0xff8a40 },
};

function buildDungeon() {
  const map = g.map;
  const th = THEMES[S.areaOf(g).theme];
  scene.background = new THREE.Color(th.fog);
  scene.fog = new THREE.Fog(th.fog, 12, 26);
  hemi.color.set(th.hemiSky); hemi.groundColor.set(th.hemiGround); hemi.intensity = 0.85;
  sun.color.set(th.key); sun.intensity = 1.5;
  rim.intensity = 0.55;
  renderer.toneMappingExposure = 1.1;
  const hf = HD[th.hdFloor], hw = HD[th.hdWall];
  const pbr = (set, tint, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: set.c, normalMap: set.n, roughnessMap: set.r, roughness: 1, color: tint, normalScale: new THREE.Vector2(1.2, 1.2) }, set.e ? { emissiveMap: set.e, emissive: new THREE.Color(0xffffff), emissiveIntensity: th.glow || 0.8 } : {}, extra));
  const floorMat = pbr(hf, th.hdTint || 0xffffff);
  const wallMat = pbr(hw, th.hdWallTint || 0xffffff);
  const rk = HD.cliff; const capMat = new THREE.MeshStandardMaterial({ map: rk.c, normalMap: rk.n, roughnessMap: rk.r, roughness: 1, normalScale: new THREE.Vector2(1.6, 1.6), color: new THREE.Color(th.capTint).multiplyScalar(0.7) });
  const floors = [], walls = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (S.isFloor(map, x, y)) { floors.push([x, y]); continue; }
    let near = false;
    for (const [dx, dy] of S.DIRS8) if (S.isFloor(map, x + dx, y + dy)) { near = true; break; }
    if (near) walls.push([x, y]);
  }
  level.add(tileMesh(floors, floorMat, 0, 3));
  const WH = 1.35;
  level.add(wallMesh(map, walls, cutaway(wallMat), cutaway(capMat), WH));
  // solid rock between rooms: a flat rock top at wall height, so there is no black void
  const wallSet = new Set(walls.map(([x, y]) => x + ',' + y)), rock = [];
  for (let y = -6; y < map.h + 6; y++) for (let x = -6; x < map.w + 6; x++) if (!S.isFloor(map, x, y) && !wallSet.has(x + ',' + y)) rock.push([x, y]);
  const rockTop = tileMesh(rock, capMat, WH, 2.2); rockTop.castShadow = false; level.add(rockTop);
  // lanterns on the north wall of each room, facing the camera
  const rng = S.makeRng(g.depth * 31 + 7);
  for (const rm of map.rooms) {
    for (let x = rm.x + 1; x < rm.x + rm.w - 1; x += 3 + rng.int(0, 2)) {
      if (S.isFloor(map, x, rm.y - 1)) continue;
      const l = M.makeWallLantern();
      l.position.set(x, 0, rm.y - 0.5);
      level.add(l);
      lanternSpots.push(new THREE.Vector3(x, 0.9, rm.y - 0.25));
    }
    const thm = S.areaOf(g).theme;
    if (thm === 'archive') {
      // bookcases along the north wall of each room
      for (let x = rm.x; x < rm.x + rm.w; x += 2) { if (S.isFloor(map, x, rm.y - 1) || rng() < 0.35) continue; const b = M2.makeFurniture('bookcase', tex); b.position.set(x, 0, rm.y - 0.35); M2.shadows(b); level.add(b); }
    }
    if (thm === 'tide' || thm === 'abyss') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M.makeCrystalCluster(k + rm.id * 3);
        c.traverse((o) => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.set(thm === 'tide' ? 0x6affd8 : 0xb07aff); if (o.material.emissive) o.material.emissive.set(thm === 'tide' ? 0x20a080 : 0x6a30c0); } if (o.isPointLight) o.color.set(thm === 'tide' ? 0x6affd8 : 0xb07aff); });
        c.position.set(cx + (k ? 0.35 : -0.35), 0, cy); level.add(c);
      }
    }
    if (thm === 'fungus' || thm === 'roots') {
      for (let k = 0; k < (thm === 'fungus' ? 3 : 1); k++) {
        const cx = rm.x + (k % 2 ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M4.makeMushrooms(k + rm.id * 5, thm === 'fungus' ? [0x4a8ad0, 0x9a4ad0, 0x3ab0a0][k % 3] : 0xc0603a, thm === 'fungus' ? [0x2a8aff, 0xa040ff, 0x20e0c0][k % 3] : 0x000000);
        c.position.set(cx + (k % 2 ? 0.3 : -0.3), 0, cy); level.add(c);
      }
    }
    if (thm === 'thorn' || thm === 'roots') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const b = M4.makeBramble(k + rm.id * 3, thm === 'thorn' ? 0x4a1a14 : 0x3a4a1a); b.position.set(cx + (k ? 0.35 : -0.35), 0, cy); level.add(b);
      }
    }
    if (thm === 'cloud' || thm === 'storm') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M4.makeCloudBank(k + rm.id * 7, thm === 'storm'); c.position.set(cx + (k ? 0.4 : -0.4), 0, cy); level.add(c);
      }
    }
    if (thm === 'star') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M4.makeStarShard(k + rm.id * 3); c.position.set(cx + (k ? 0.35 : -0.35), 0, cy); level.add(c);
      }
    }
    if (thm === 'crystal') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M.makeCrystalCluster(k + rm.id);
        c.position.set(cx + (k ? 0.35 : -0.35), 0, cy);
        level.add(c);
      }
    }
  }
  addDungeonDecor(map, floors);
  if (map.stairs) placeStairs();
  // floating dust or embers
  const n = 220;
  const pg = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 18; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = (Math.random() - 0.5) * 18; }
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  particles = new THREE.Points(pg, new THREE.PointsMaterial({ color: th.dust, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  particles.userData.rise = { ember: 0.5, tide: 0.25, thorn: 0.35, fungus: 0.12, cloud: -0.1, storm: -0.9, star: 0.04 }[S.areaOf(g).theme] ?? 0.06;
  level.add(particles);
}

function placeStairs() {
  stairsView = M.makeStairs();
  stairsView.position.set(g.map.stairs.x, 0, g.map.stairs.y);
  level.add(stairsView);
}

function addDungeonDecor(map, floors) {
  const theme = S.areaOf(g).theme;
  const rr = S.makeRng(g.depth * 97 + g.runId * 13);
  for (const rm of map.rooms) {
    for (const [cx, cy] of [[rm.x - 1, rm.y - 1], [rm.x + rm.w, rm.y - 1], [rm.x - 1, rm.y + rm.h], [rm.x + rm.w, rm.y + rm.h]]) {
      if (!S.isFloor(map, cx, cy)) { const p = M2.makePillar(theme); p.position.set(cx, 0, cy); level.add(p); }
    }
    if (theme !== 'crystal' && rr() < 0.7) {
      const x = rm.x + rr.int(0, rm.w - 1);
      if (!S.isFloor(map, x, rm.y - 1)) { const r = M2.makeRoots(x); r.position.set(x, 0, rm.y - 0.02); level.add(r); }
    }
    for (let k = 0; k < 2; k++) {
      const x = rm.x + rr.int(0, rm.w - 1);
      if (S.isFloor(map, x, rm.y - 1)) continue;
      const rb = M2.makeRubble(x + k * 5, theme); rb.position.set(x + (rr() - 0.5) * 0.4, 0, rm.y - 0.32); level.add(rb);
    }
  }
  const kinds = theme === 'roots' ? [['moss', 0x7aa04a], ['growth', 0x6a5a2a], ['puddle', 0x5a7a6a]] : theme === 'fungus' ? [['glow', 0x4ad0ff, true], ['moss', 0x4a6a9a], ['glow', 0xb070ff, true]] : theme === 'thorn' ? [['growth', 0x6a2018], ['crack', 0x3a1008], ['glow', 0xff4a30, true]] : theme === 'cloud' ? [['puddle', 0xffffff], ['moss', 0xd8e8ff]] : theme === 'storm' ? [['puddle', 0x8a9ab8], ['crack', 0x3a4050]] : theme === 'star' ? [['glow', 0xffe070, true], ['glow', 0x9a80ff, true], ['crack', 0x2a2a60]] : theme === 'archive' ? [['crack', 0x5a4030], ['puddle', 0x3a3050], ['moss', 0x8a8a60]] : theme === 'tide' ? [['puddle', 0x6ad0e0], ['moss', 0x4a9a7a], ['glow', 0x5affd8, true]] : theme === 'abyss' ? [['glow', 0xb07aff, true], ['crack', 0x3a2a60], ['puddle', 0x5a4aa0]] : theme === 'stone' ? [['moss', 0x9ab070], ['crack', 0x6a6050], ['puddle', 0x8aa0b8]] : theme === 'crystal' ? [['crack', 0x5a6a80], ['glow', 0x5ab8ff, true], ['puddle', 0x8ab0e0]] : [['crack', 0x3a2018], ['glow', 0xff6a20, true], ['growth', 0x8a4a2a]];
  for (const [x, y] of floors) {
    if (rr() > 0.13) continue;
    const [k, tint, em] = kinds[Math.floor(rr() * kinds.length)];
    const d = M2.makeDecal(tex[k], 0.8 + rr() * 0.5, tint, !!em);
    d.position.set(x + (rr() - 0.5) * 0.3, 0.006, y + (rr() - 0.5) * 0.3);
    d.rotation.z = rr() * 6.28;
    level.add(d);
  }
}

// Town light for the time of day, weather and season.
function townLook() {
  const c = S.calendar(g.save), life = g.map.life || {};
  const eve = c.clock === 'evening', w = c.weather, dawn = !g.save.cleared && !eve;
  let L = eve
    ? { bg: 0x1e2644, fog: 0x222a4a, near: 20, far: 58, hemi: 0x5a6ab0, hemiI: 0.32, sun: 0xff9060, sunI: 0.55, top: 0x0a1230, bottom: 0xd0704a, exp: 0.95, env: 0.18 }
    : dawn
      ? { bg: 0xf0b890, fog: 0xe8b898, near: 28, far: 75, hemi: 0xb8c4ff, hemiI: 0.8, sun: 0xffc890, sunI: 2.2, top: 0x3a5aa8, bottom: 0xffbc88, exp: 1.0 }
      : { bg: 0xb8d8f4, fog: 0xc8e0f4, near: 28, far: 75, hemi: 0xd8ecff, hemiI: 0.95, sun: 0xfff1d6, sunI: 2.6, top: 0x4a88e0, bottom: 0xd8ecff, exp: 1.0 };
  if (w === 'rain' || w === 'storm') L = Object.assign(L, eve ? { bg: 0x1e2430, fog: 0x232a36, top: 0x141a24, bottom: 0x4a5462, sunI: 0.35, hemiI: 0.5, near: 14, far: 44 } : { bg: 0x8a96a6, fog: 0x8e98a6, top: 0x5c6878, bottom: 0xa4aeba, hemi: 0xb8c4d4, sun: 0xd8dce4, sunI: w === 'storm' ? 0.6 : 0.9, hemiI: 0.9, near: 16, far: 50 });
  if (w === 'fog') L = Object.assign(L, { fog: eve ? 0x3a4256 : 0xc8ccd2, bg: eve ? 0x3a4256 : 0xc8ccd2, near: 4, far: 24, sunI: L.sunI * 0.6 });
  if (w === 'snow') L = Object.assign(L, eve ? { bg: 0x2a3448, fog: 0x34405a, top: 0x18203a, bottom: 0x8a94b0, near: 16, far: 50 } : { bg: 0xd4dde8, fog: 0xd8e0ea, top: 0x8aa4c8, bottom: 0xe8eef4, hemi: 0xe8f0ff, sun: 0xf4f6ff, sunI: 1.8, hemiI: 1.05, near: 18, far: 55 });
  return { L, c, eve, w, life };
}
let weatherFx = null, flash = 0;
const plotObjs = [];
// Buildings between the camera and Ember fade out, so Ember is never hidden behind a roof or the tower.
let occluders = [];
function addOccluder(o) {
  const mats = [];
  o.traverse((m) => { if (m.isMesh && m.material && !m.material.isShaderMaterial) { m.material = m.material.clone(); mats.push(m.material); } });
  o.updateMatrixWorld(true);
  occluders.push({ box: new THREE.Box3().setFromObject(o), mats, k: 1 });
}
const _ray = new THREE.Ray(), _hit = new THREE.Vector3();
function updateOccluders(dt) {
  const h = views.get(0); if (!h || !occluders.length) return;
  const target = new THREE.Vector3(h.x, 0.45, h.z);
  _ray.origin.copy(camera.position); _ray.direction.copy(target).sub(camera.position);
  const dist = _ray.direction.length(); _ray.direction.normalize();
  for (const oc of occluders) {
    const hit = _ray.intersectBox(oc.box, _hit) && camera.position.distanceTo(_hit) < dist - 0.3;
    const want = hit ? 0.28 : 1;
    if (Math.abs(oc.k - want) < 0.01) continue;
    oc.k += (want - oc.k) * Math.min(1, dt * 8);
    if (Math.abs(oc.k - want) < 0.01) oc.k = want;
    for (const m of oc.mats) { const tr = oc.k < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = oc.k; m.depthWrite = !tr; }
  }
}
function refreshPlot(i) {
  const old = plotObjs[i]; if (!old) return;
  const o = M3.makePlot(S.plotState(g.save, i)); o.position.copy(old.position); level.remove(old); level.add(o); plotObjs[i] = o;
}
function makeWeather() {
  weatherFx = null;
  const w = S.calendar(g.save).weather;
  if (g.map.interior || !['rain', 'storm', 'snow'].includes(w)) return;
  const n = tier() === 'low' ? 300 : w === 'snow' ? 900 : 1100;
  if (w === 'snow') {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 24; pos[i * 3 + 1] = Math.random() * 10; pos[i * 3 + 2] = (Math.random() - 0.5) * 24; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTex, color: 0xffffff, size: 0.11, transparent: true, opacity: 0.9, depthWrite: false }));
    pts.frustumCulled = false; level.add(pts); weatherFx = { kind: 'snow', obj: pts, n };
  } else {
    const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 24, y = Math.random() * 10, z = (Math.random() - 0.5) * 24; pos.set([x, y, z, x + 0.03, y + 0.45, z + 0.02], i * 6); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ln = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc0cce0, transparent: true, opacity: 0.45, depthWrite: false }));
    ln.frustumCulled = false; level.add(ln); weatherFx = { kind: w, obj: ln, n };
  }
}
function updateWeather(dt) {
  if (!weatherFx) return;
  const p = weatherFx.obj.geometry.attributes.position, snow = weatherFx.kind === 'snow';
  weatherFx.obj.position.set(camTarget.x, 0, camTarget.z);
  if (snow) {
    const tt = performance.now() / 1000;
    for (let i = 0; i < weatherFx.n; i++) { let y = p.getY(i) - dt * (0.6 + (i % 5) * 0.12); if (y < 0) y += 10; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(tt + i) * dt * 0.25); }
  } else {
    const v = weatherFx.kind === 'storm' ? 16 : 11;
    for (let i = 0; i < weatherFx.n; i++) { let y = p.getY(i * 2) - dt * v; if (y < 0) y += 10; p.setY(i * 2, y); p.setY(i * 2 + 1, y + 0.45); }
    if (weatherFx.kind === 'storm') {
      if (flash <= 0 && Math.random() < dt * 0.12) flash = 0.35;
      if (flash > 0) { flash -= dt; hemi.intensity = 0.6 + Math.max(0, flash) * 8; if (flash <= 0) hemi.intensity = townLook().L.hemiI; }
    }
  }
  p.needsUpdate = true;
}
function buildTown() {
  const map = g.map;
  const { L, c, eve, w } = townLook();
  scene.background = new THREE.Color(L.bg);
  scene.fog = new THREE.Fog(L.fog, L.near, L.far);
  hemi.color.set(L.hemi); hemi.groundColor.set(0x5a5a3a); hemi.intensity = L.hemiI;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  rim.intensity = eve ? 0.5 : 0.3; rim.color.set(eve ? 0x6a7aff : 0x86a6ff);
  renderer.toneMappingExposure = L.exp;
  // seasons: leaves blossom, deepen, turn and frost; the grass follows
  M.foliageSeason.col.value.set([0xffd0dc, 0x6aa040, 0xff7a2a, 0xe8f0ff][c.season]);
  M.foliageSeason.mix.value = [0.18, 0.0, 0.72, 0.55][c.season];
  for (const l of lanternLights) l.intensity = 0;
  const rp = (t, n) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(n, n); return c; };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: rp(HD.grass.c, 15), normalMap: rp(HD.grass.n, 15), roughnessMap: rp(HD.grass.r, 15), color: [0xe8f0d8, 0xd4eac0, 0xf0d8a8, 0xf8fcff][c.season], roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(map.w / 2, -0.01, map.h / 2);
  ground.receiveShadow = true;
  level.add(ground);
  const pathMat = new THREE.MeshStandardMaterial({ map: HD.cobble.c, normalMap: HD.cobble.n, roughnessMap: HD.cobble.r, color: 0xf0e4d0, roughness: 1, normalScale: new THREE.Vector2(1.4, 1.4), polygonOffset: true, polygonOffsetFactor: -1 });
  const seen = new Set();
  const paths = map.paths.filter(([x, y]) => { const k = x + ',' + y; if (seen.has(k)) return false; seen.add(k); return true; });
  level.add(tileMesh(paths, pathMat, 0.004, 2.5));
  let seed = 1;
  for (const p of map.props) {
    let o;
    if (p.type === 'house') o = M.makeHouse(p, tex);
    else if (p.type === 'tower') o = M.makeTower(p, tex);
    else if (p.type === 'plot') { o = M3.makePlot(S.plotState(g.save, p.i)); o.position.set(p.x, 0, p.y); plotObjs[p.i] = o; }
    else if (p.type === 'scarecrow') { o = M3.makeScarecrow(); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'lookout') { o = M3.makeLookout(); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'fountain') { o = M3.makeFountain(); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'rock') { o = M.makeRock(seed++, 1.2); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'tree') { o = M.makeTree(seed++); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'well') { o = M.makeWell(); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'stall') { o = M2.makeStall(); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'board') { o = M2.makeBoard(); o.position.set(p.x, 0, p.y); }
    if (o) level.add(o);
    if (o && (p.type === 'house' || p.type === 'tower' || p.type === 'lookout')) addOccluder(o);
  }
  // a ring of trees around the plaza, outside the walkable border
  const rr = S.makeRng(9);
  for (let i = -3; i < map.w + 3; i += 1.6) for (const y of [-1.2, -3.2, map.h + 6.5, map.h + 8.5]) {
    const t = M.makeTree(rr.int(1, 50)); t.position.set(i + rr() * 0.8, 0, y + rr() * 0.8); t.scale.setScalar(0.9 + rr() * 0.6); level.add(t);
  }
  for (let j = 0; j < map.h; j += 1.6) for (const x of [-0.8, -2.8, map.w - 0.2, map.w + 1.8]) {
    const t = M.makeTree(rr.int(1, 50)); t.position.set(x + rr() * 0.8, 0, j + rr() * 0.8); t.scale.setScalar(0.9 + rr() * 0.6); level.add(t);
  }
  // low fence along the inside border
  const fence = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0xb89a78, roughness: 0.9 });
  for (let x = 0; x < map.w; x++) for (const y of [0, map.h - 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), fence); post.position.set(x, 0.3, y); post.castShadow = true; level.add(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.05), fence); rail.position.set(x + 0.5, 0.45, y); level.add(rail);
  }
  for (let y = 0; y < map.h; y++) for (const x of [0, map.w - 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), fence); post.position.set(x, 0.3, y); post.castShadow = true; level.add(post);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1), fence); rail.position.set(x, 0.45, y + 0.5); level.add(rail);
  }
  addTownDetail(map);
}

const npcModel = (kind) => (kind === 'hedgehog' || kind === 'owl' ? M.makeNpc(kind) : M3.VILLAGER3_KINDS.includes(kind) ? M3.makeVillager3(kind) : M2.makeVillager(kind));

function addTownDetail(map) {
  const rr = S.makeRng(77);
  const flora = M2.makeFlora(map, rr);
  const season = S.calendar(g.save).season;
  flora.userData.grass.material.color.set([0x6aa040, 0x4a9030, 0xb08a40, 0xc8d4d8][season]);
  for (const f of flora.userData.flowers) f.visible = season === 0 || season === 1;
  level.add(flora);
  level.add(M2.makeHills());
  level.add(M2.makeClouds(rr));
  const look = townLook().L;
  sky = M2.makeSky(look.top, look.bottom);
  level.add(sky);
  for (const d of map.decor || []) {
    if (d.type === 'bunting') level.add(M2.makeBunting(d.x0, d.y0, d.x1, d.y1, d.colors, d.h));
    if (d.type === 'lantern') { const o = M2.makeLampPost(); o.position.set(d.x, 0, d.y); o.scale.setScalar(1.15); level.add(o); }
    if (d.type === 'crystals') { const c = M.makeCrystalCluster(d.x + d.y); c.position.set(d.x, 0, d.y); c.scale.setScalar(1.6); c.traverse((o) => { if (o.material && o.material.emissive) { o.material = o.material.clone(); o.material.emissiveIntensity *= 0.3; } if (o.isPointLight) o.intensity *= 0.4; }); level.add(c); }
  }
  for (const p of map.props) {
    if (p.type === 'lamp') { const o = M2.makeLampPost(); o.position.set(p.x, 0, p.y); level.add(o); }
    if (p.type === 'bench') { const o = M2.makeBench(); o.position.set(p.x, 0, p.y); level.add(o); }
    if (p.type === 'sign') { const o = M2.makeSignpost(p.text); o.position.set(p.x, 0, p.y); level.add(o); }
    if (p.type === 'house') {
      const sm = M2.makeChimneySmoke();
      sm.position.set(p.x + p.w / 2 - 0.5 + (p.w - 0.15) / 2 - 0.5, 1.6 + 1.25, p.y + p.h / 2 - 0.5 - (p.h - 0.15) / 4);
      sm.material.map = softTex; sm.material.size = 0.55; sm.material.opacity = 0.28; sm.material.needsUpdate = true; level.add(sm); smokes.push(sm);
    }
    if (p.type === 'tower') level.traverse((o) => { if (o.userData.lamp) towerLamp = o.userData.lamp; });
  }
  for (const [x, z, k] of [[6.2, 6.3, 'barrel'], [6.9, 6.2, 'crate'], [2.6, 6.2, 'barrel'], [22.4, 6.3, 'crate']]) {
    const o = M2.makeFurniture(k, tex); o.position.set(x, 0, z); M2.shadows(o); level.add(o);
  }
  setTowerLamp(!!g.save.cleared || !!introLampOn);
  makeWeather();
}
let introLampOn = false;
function setTowerLamp(on) {
  if (!towerLamp) return;
  towerLamp.light.intensity = on ? 6 : 0;
  towerLamp.mat.emissiveIntensity = on ? 1.8 : 0.05;
  towerLamp.mat.color.set(on ? 0xffe0a0 : 0x3a3530);
}

function buildInterior() {
  const map = g.map;
  scene.background = new THREE.Color(0x0a0806);
  scene.fog = new THREE.Fog(0x0a0806, 16, 32);
  hemi.color.set(0xffe8d0); hemi.groundColor.set(0x3a2a1a); hemi.intensity = 0.55;
  sun.color.set(0xffe0c0); sun.intensity = 0.7; rim.intensity = 0.15;
  renderer.toneMappingExposure = 1.15;
  for (const l of lanternLights) l.intensity = 0;
  const room = M2.makeInterior(map, tex);
  level.add(room);
  room.traverse((o) => { if (o.userData.flicker) flickers.push(o.userData.flicker); if (o.userData.ring) stairwellRing = o.userData.ring; });
}

function makeView(obj, x, y) {
  obj.position.set(x, 0, y);
  level.add(obj);
  return { obj, x, z: y, fx: x, fz: y, tx: x, tz: y, t: 1, dur: 0.14, yaw: 0, targetYaw: 0, lunge: 0, lungeDir: [0, 1], hitT: 0, dieT: 0, born: performance.now() };
}
function addEntityView(ent, obj) {
  const v = makeView(obj, ent.x, ent.y);
  ownMaterials(v);
  v.ent = ent;
  v.yaw = v.targetYaw = Math.atan2(ent.face[0], ent.face[1]);
  views.set(ent.id, v);
  return v;
}
const foeModel = (e) => (e.boss ? (M4.WILD_BOSSES.includes(e.kind) ? M4.makeWildBoss(e.kind) : ['inkmother', 'colossus', 'keeper'].includes(e.kind) ? M3.makeArchiveBoss(e.kind) : M2.makeBoss(e.kind)) : M4.WILD_FOES.includes(e.kind) ? M4.makeWildFoe(e.kind) : S.ENEMIES[e.kind] && S.ENEMIES[e.kind].arc ? M3.makeArchiveFoe(e.kind) : ['moth', 'puff', 'wax'].includes(e.kind) ? M2.makeTrickster(e.kind) : M.makeEnemy(e.kind));
const trapViews = new Map();
function syncTraps() {
  for (const t of g.map.traps || []) {
    if (!t.seen || trapViews.has(t)) continue;
    const o = M2.makeTrap(t.type); o.position.set(t.x, 0, t.y); level.add(o);
    trapViews.set(t, o);
  }
}
function syncItems() {
  syncTraps();
  for (const [it, v] of itemViews) if (!g.items.includes(it)) { level.remove(v.obj); itemViews.delete(it); }
  for (const it of g.items) if (!itemViews.has(it)) {
    const o = M4.makeItem4(it.item, S.ITEMS[it.item]) || M3.makeItem3(it.item) || M2.makeItem2(it.item) || M.makeItem(it.item); o.position.set(it.x, 0, it.y); level.add(o);
    itemViews.set(it, { obj: o, phase: Math.random() * 6 });
  }
}

function syncViews(dur) {
  const live = new Set([0, -1, ...g.enemies.map((e) => e.id)]);
  for (const e of g.enemies) if (!views.has(e.id)) { const v = addEntityView(e, foeModel(e)); v.obj.scale.setScalar(0.01); v.spawnT = 0; }
  for (const [id, v] of views) {
    if (typeof id === 'string') continue;
    if (!live.has(id)) continue;
    const e = v.ent;
    if (e.x !== v.tx || e.y !== v.tz) {
      v.fx = v.x; v.fz = v.z; v.tx = e.x; v.tz = e.y; v.t = 0; v.dur = dur;
      if (dur === 0) { v.x = v.tx; v.z = v.tz; v.t = 1; }
    }
    v.targetYaw = Math.atan2(e.face[0], e.face[1]);
  }
  const lv = views.get(-1);
  if (lv) lv.obj.visible = !g.lumi.down;
}

// ------------------------------------------------------------------ camera and per-frame animation
let camOverride = null; // test hook for close portraits
function updateCamera(k) {
  if (camOverride) { camOverride(camera); return; }
  const h = views.get(0);
  if (!h) return;
  camTarget.x += (h.x - camTarget.x) * k;
  camTarget.z += (h.z - camTarget.z) * k;
  const full = settings.view !== 'classic';
  const off = g.map.interior ? (full ? new THREE.Vector3(0, 4.7, 5.4) : new THREE.Vector3(0, 6.4, 6.6)) : g.mode === 'town' ? (full ? new THREE.Vector3(0, 5.6, 6.6) : new THREE.Vector3(0, 8.4, 8.0)) : (full ? new THREE.Vector3(0, 5.0, 5.0) : camOffset);
  hfovWant = full ? (g.mode === 'town' && !g.map.interior ? 50 : 44) : 49; setFov();
  // aim a little toward the camera so the hero sits in the open middle of the screen, above the controls
  const lift = full ? ((H - HB) / H) * 2.2 + 0.2 : 0.4;
  const sx = (Math.random() - 0.5) * shakeAmp, sy = (Math.random() - 0.5) * shakeAmp;
  camera.position.set(camTarget.x + off.x + sx, off.y + sy, camTarget.z + off.z);
  camLook.set(camTarget.x + sx * 0.5, 0.3, camTarget.z + lift);
  camera.lookAt(camLook);
  sun.position.set(camTarget.x - 5, 12, camTarget.z + 6);
  sun.target.position.set(camTarget.x, 0, camTarget.z);
  rim.position.set(camTarget.x + 2, 5, camTarget.z - 8);
  rim.target.position.set(camTarget.x, 0, camTarget.z);
}

const ease = (t) => t * t * (3 - 2 * t);
function animate(dt, now) {
  const tt = now / 1000;
  for (const [id, v] of views) {
    const ud = v.obj.userData;
    if (v.t < 1) {
      v.t = Math.min(1, v.t + dt / v.dur);
      const e = ease(v.t);
      v.x = v.fx + (v.tx - v.fx) * e; v.z = v.fz + (v.tz - v.fz) * e;
    }
    let dy = v.targetYaw - v.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    v.yaw += dy * Math.min(1, dt * 16);
    let ox = 0, oz = 0;
    if (v.lunge > 0) {
      v.lunge = Math.max(0, v.lunge - dt / 0.26);
      const p = 1 - v.lunge;
      // wind up, strike, settle back
      const s = p < 0.28 ? -Math.sin(p / 0.28 * Math.PI / 2) * 0.1 : Math.sin((p - 0.28) / 0.72 * Math.PI) * 0.44;
      ox = v.lungeDir[0] * s; oz = v.lungeDir[1] * s;
    }
    if (v.mats && (v.flashT > 0 || v.flashOn)) {
      v.flashT = Math.max(0, (v.flashT || 0) - dt);
      const k = v.flashT / 0.16;
      for (const q of v.mats) { if (k > 0) { q.m.emissive.setRGB(1, 0.95, 0.9); q.m.emissiveIntensity = 0.9 * k; } else { q.m.emissive.copy(q.e); q.m.emissiveIntensity = q.ei; } }
      v.flashOn = k > 0;
    }
    if (v.t < 1 && v.t > 0 && !v.puffed && (g.mode === 'dungeon' || g.map.town) && v.ent && !v.ent.boss && !(ud.float)) { v.puffed = true; if (Math.random() < 0.7) dustPuff(v.tx, v.tz, 2); }
    if (v.t >= 1) v.puffed = false;
    if (v.hitT > 0) { v.hitT = Math.max(0, v.hitT - dt); ox += Math.sin(now * 0.09) * 0.06 * (v.hitT / 0.3); }
    v.obj.position.set(v.x + ox, 0, v.z + oz);
    v.obj.rotation.y = v.yaw;
    const moving = v.t < 1;
    const body = ud.body;
    if (ud.kind === 'hero') {
      const ph = moving ? v.t * Math.PI * 2 : 0;
      body.position.y = ud.baseY + (moving ? Math.abs(Math.sin(ph)) * 0.06 : Math.sin(tt * 2.4) * 0.008);
      body.scale.set(1 + Math.sin(tt * 2.4) * 0.01, 1 - Math.sin(tt * 2.4) * 0.01, 1);
      body.rotation.x += ((moving ? 0.16 : 0) - body.rotation.x) * Math.min(1, dt * 10);
      if (moving) { const land = Math.max(0, Math.cos(v.t * Math.PI * 2)); body.scale.y *= 1 - land * 0.06; body.scale.x *= 1 + land * 0.04; }
      ud.legs[0].rotation.x = moving ? Math.sin(ph) * 0.6 : 0;
      ud.legs[1].rotation.x = moving ? -Math.sin(ph) * 0.6 : 0;
      const flap = v.lunge > 0 ? Math.sin((1 - v.lunge) * Math.PI) * 1.1 : moving ? Math.sin(ph * 2) * 0.25 : Math.sin(tt * 1.6) * 0.05;
      ud.wings[0].rotation.z = -flap; ud.wings[1].rotation.z = flap;
      ud.beakBot.rotation.x = Math.PI / 2 + 0.25 + (v.lunge > 0 ? 0.5 : 0);
      ud.tail.rotation.x = Math.sin(tt * 3) * 0.08;
      ud.scarfTail.rotation.x = 0.2 + (moving ? 0.5 : Math.sin(tt * 2) * 0.1);
    } else if (ud.kind === 'lumi') {
      body.position.y = ud.baseY + Math.sin(tt * 2.2) * 0.06;
      body.rotation.z = Math.sin(tt * 1.7) * 0.06;
      ud.flame.scale.set(1 + Math.sin(tt * 17) * 0.1, 1 + Math.sin(tt * 23) * 0.18, 1);
      ud.light.intensity = (g.mode === 'town' ? 1.5 : 5.5) * (1 + Math.sin(tt * 13) * 0.05 + Math.sin(tt * 7.3) * 0.05) * (v.skillT > 0 ? 2.2 : 1);
      ud.tassel.rotation.x = moving ? 0.5 : Math.sin(tt * 2) * 0.15;
      if (v.skillT > 0) v.skillT -= dt;
    } else if (v.npc) {
      body.position.y = ud.baseY + Math.abs(Math.sin(tt * 2)) * 0.02;
      // NPCs turn to face the hero when close
      const h = views.get(0);
      if (h && Math.hypot(h.x - v.x, h.z - v.z) < 3) v.targetYaw = Math.atan2(h.x - v.x, h.z - v.z); else v.targetYaw = 0;
      if (v.roarT > 0) { v.roarT -= dt; }
    } else if (body) {
      const bob = ud.float ? Math.sin(tt * 2 + (id % 7)) * 0.08 : Math.abs(Math.sin(tt * 3 + (id % 5))) * 0.03;
      body.position.y = ud.baseY + bob + (moving ? Math.sin(v.t * Math.PI) * 0.08 : 0);
      body.scale.set(1 + Math.sin(tt * 4 + id) * 0.02, 1 - Math.sin(tt * 4 + id) * 0.02, 1);
      if (body.userData.orbit) body.userData.orbit.rotation.y += dt * 2.5;
      if (body.userData.wingL) { const f = Math.sin(tt * 18) * 0.7; body.userData.wingL.rotation.z = f; body.userData.wingR.rotation.z = -f; }
      if (v.ent && v.ent.st && v.ent.st.sleep) { body.scale.y *= 0.92; if (Math.floor(tt * 1.2) !== v.zz) { v.zz = Math.floor(tt * 1.2); if (S.inView(g, v.ent.x, v.ent.y)) popup(id, 'z', '#c8d4ff'); } }
      if (v.ent && v.ent.dormant) body.scale.y *= 0.9;
      if (ud.float) body.rotation.y += dt * 0.8;
      if (v.roarT > 0) { v.roarT -= dt; const k = Math.sin(Math.min(1, 1 - v.roarT / 1.2) * Math.PI * 6) * 0.08 * Math.max(0, v.roarT / 1.2); body.scale.multiplyScalar(1 + Math.abs(k) * 2); }
    }
    if (v.spawnT !== undefined) { v.spawnT += dt; v.obj.scale.setScalar(Math.min(1, v.spawnT / 0.4)); if (v.spawnT > 0.4) delete v.spawnT; }
    if (v.dieT > 0) {
      v.dieT += dt;
      const k = Math.min(1, v.dieT / 0.45);
      v.obj.scale.setScalar(1 - k);
      v.obj.position.y = k * 0.6;
      v.obj.rotation.y += dt * 12;
      if (k >= 1) { level.remove(v.obj); views.delete(id); }
    }
  }
  for (const [, v] of itemViews) {
    v.obj.userData.inner.rotation.y += dt * 1.2;
    v.obj.userData.inner.position.y = 0.2 + Math.sin(tt * 2.5 + v.phase) * 0.04;
  }
  if (stairsView) stairsView.userData.rune.material.opacity = 0.5 + Math.sin(tt * 3) * 0.3;
  if (stairwellRing) stairwellRing.material.color.setHSL(0.53, 0.8, 0.55 + Math.sin(tt * 3) * 0.15);
  for (const f of flickers) f.intensity = 2.6 + Math.sin(tt * 13) * 0.4 + Math.sin(tt * 7.7) * 0.3;
  M.foliageTime.value = tt;
  updateWeather(dt);
  if (g.mode === 'town' && !g.map.interior) updateOccluders(dt);
  if (sky) sky.position.copy(camera.position);
  for (const sm of smokes) {
    const p = sm.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * 0.45;
      if (y > 3) y = 0; else if (y < 0) y = 3;
      p.setY(i, y); p.setX(i, Math.sin(tt * 0.7 + i) * 0.12 * y); p.setZ(i, -y * 0.25);
    }
    p.needsUpdate = true;
  }
  updateMarker(tt);
  if (g.mode === 'dungeon' && S.areaOf(g).theme === 'storm') {
    if (flash <= 0 && Math.random() < dt * 0.08) flash = 0.3;
    if (flash > 0) { flash -= dt; hemi.intensity = 0.85 + Math.max(0, flash) * 7; if (flash <= 0) hemi.intensity = 0.85; }
  }
  if (particles) {
    const p = particles.geometry.attributes.position;
    const rise = particles.userData.rise;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * rise * (0.5 + (i % 5) * 0.2);
      if (y > 3) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(tt + i) * dt * 0.05);
    }
    p.needsUpdate = true;
    particles.position.set(camTarget.x, 0, camTarget.z);
  }
  // keep the three wall lanterns nearest the hero lit
  if (g.mode === 'dungeon' && lanternSpots.length) {
    const h = views.get(0);
    const near = lanternSpots.map((p) => [p, (p.x - h.x) ** 2 + (p.z - h.z) ** 2]).sort((a, b) => a[1] - b[1]);
    lanternLights.forEach((l, i) => {
      if (near[i] && near[i][1] < 100) { l.position.copy(near[i][0]); l.intensity = 2.2 + Math.sin(tt * 11 + i) * 0.15; } else l.intensity = 0;
    });
  } else for (const l of lanternLights) l.intensity = 0;
}

// ------------------------------------------------------------------ action playback
let busyUntil = 0;
let timeline = [];
let after = [];
let popups = [];
let bolts = [];
let blasts = [];
function popup(id, text, color) {
  const v = views.get(id);
  if (!v) return;
  popups.push({ x: v.x, z: v.z, text, color, t0: performance.now() });
}

function play(ev, moveDur = 0.14) {
  const now = performance.now();
  if (ev.some((e) => e.t === 'warp')) moveDur = 0;
  syncViews(moveDur);
  let cursor = 0;
  const at = (dt, fn) => timeline.push({ at: now + dt * 1000, fn });
  for (const e of ev) {
    switch (e.t) {
      case 'attack': {
        at(cursor, () => { const v = views.get(e.id); if (v) { v.lunge = 1; v.lungeDir = [e.dx, e.dy]; v.targetYaw = Math.atan2(e.dx, e.dy); } });
        cursor += 0.2;
        break;
      }
      case 'damage':
        at(Math.max(0, cursor - 0.08), () => {
          const v = views.get(e.id);
          if (v) { v.hitT = 0.3; if (!e.quiet) v.flashT = 0.16; }
          if (!e.quiet) {
            hitStop = Math.max(hitStop, e.amount >= 20 ? 0.09 : 0.05);
            if (e.id === 0) { shake(0.12 + Math.min(0.15, e.amount / 120)); grade.uniforms.hurt.value = Math.min(1, 0.35 + e.amount / 40); }
            else shake(0.04);
            if (v) sparks(v.x, v.z, e.id === 0 ? 0xff6a50 : 0xfff0c0, tier() === 'low' ? 3 : 6);
          }
          if (!e.quiet) popup(e.id, String(e.amount), e.id <= 0 ? '#ff7a6a' : '#ffffff');
          if (!e.quiet) sfx(e.id <= 0 ? 'sfx_hurt' : 'sfx_hit', 0.6);
        });
        break;
      case 'miss': at(Math.max(0, cursor - 0.08), () => popup(e.id, 'Miss', '#c8d0ff')); break;
      case 'heal': at(cursor, () => popup(e.id, '+' + e.amount, '#7aff9a')); break;
      case 'die': at(cursor, () => { const v = views.get(e.id); if (v) { v.dieT = 0.0001; sparks(v.x, v.z, 0xffd890, tier() === 'low' ? 5 : 14); hitStop = Math.max(hitStop, 0.08); } }); cursor += 0.12; break;
      case 'down': at(cursor, () => { const v = views.get(-1); if (v) v.obj.visible = false; }); break;
      case 'levelup': at(cursor, () => { popup(0, 'LEVEL UP!', '#ffe070'); sfx('sting_victory', 0.5); }); cursor += 0.3; break;
      case 'bolt': at(cursor, () => { const a = views.get(0), b = views.get(e.to); if (a && b) bolts.push({ a: new THREE.Vector3(a.x, 0.5, a.z), b: new THREE.Vector3(b.x, 0.4, b.z), t0: performance.now() }); }); cursor += 0.22; break;
      case 'skill': at(cursor, () => { const v = views.get(-1); if (v) v.skillT = 0.6; sfx('sfx_ui', 0.6); }); cursor += 0.3; break;
      case 'pickup': at(cursor, () => sfx('sfx_ui', 0.5)); break;
      case 'status': at(Math.max(0, cursor - 0.05), () => popup(e.id, S.STATUS_NAMES[e.key] || e.key, { sleep: '#c8b0ff', burn: '#ff9a4a', slow: '#7ae0d0', confuse: '#ffe070', kindle: '#ffb040' }[e.key] || '#fff')); break;
      case 'snore': at(cursor, () => popup(0, 'z z z', '#c8d4ff')); cursor += 0.25; break;
      case 'trap': at(cursor, () => { syncTraps(); popup(0, 'Trap!', '#ff8a6a'); sfx('sfx_hurt', 0.5); }); cursor += 0.35; break;
      case 'trapSeen': at(cursor, () => syncTraps()); break;
      case 'steal': at(cursor, () => { popup(e.id, 'Snatched!', '#ffd07a'); sfx('sfx_ui', 0.5); }); cursor += 0.25; break;
      case 'split': at(cursor, () => popup(e.from, 'Split!', '#ffe0a0')); break;
      case 'spit': at(cursor, () => { const a = views.get(e.from), b = views.get(0); if (a && b) bolts.push({ a: new THREE.Vector3(a.x, 0.4, a.z), b: new THREE.Vector3(b.x, 0.5, b.z), t0: performance.now(), color: 'spore' }); }); cursor += 0.25; break;
      case 'blast': at(cursor, () => { blasts.push({ x: e.x, z: e.y, t0: performance.now() }); sfx('sfx_hit', 0.9); shake(0.22); sparks(e.x, e.y, 0xff8a30, 18); }); cursor += 0.25; break;
      case 'orb': at(cursor, () => { blasts.push({ x: g.hero.x, z: g.hero.y, t0: performance.now(), big: true, color: e.key }); sfx('sfx_ui', 0.7); }); cursor += 0.35; break;
      case 'revive': at(cursor, () => { popup(0, 'Rekindled!', '#ffd060'); sfx('sting_victory', 0.6); }); cursor += 0.4; break;
      case 'monsterHouse': at(cursor, () => { popup(0, 'Monster House!', '#ff6a5a'); sfx('sfx_hurt', 0.8); }); cursor += 0.5; after.push(e); break;
      case 'equip': at(cursor, () => sfx('sfx_ui', 0.5)); break;
      case 'shot': at(cursor, () => { bolts.push({ a: new THREE.Vector3(e.x0, 0.5, e.y0), b: new THREE.Vector3(e.x1, 0.4, e.y1), t0: performance.now(), color: e.kind === 'pebble' || e.kind === 'ironspike' ? 'stone' : e.kind }); sfx('sfx_ui', 0.4); }); cursor += 0.22; break;
      case 'step': if (g.mode === 'dungeon') sfx('sfx_step', 0.25); break;
      case 'hungry': at(cursor, () => sfx('sfx_hunger', 0.6)); break;
      case 'warp': break;
      case 'summon': at(cursor, () => popup(e.by, '!', '#ff8a5a')); cursor += 0.15; break;
      default: after.push(e);
    }
  }
  syncItems();
  busyUntil = now + Math.max(moveDur, cursor) * 1000 + 10;
}

function act(fn, moveDur) {
  const ev = fn();
  if (ev && ev.length) play(ev, moveDur);
  return ev || [];
}

function runAfter() {
  const list = after; after = [];
  for (const e of list) {
    switch (e.t) {
      case 'faint': return faint();
      case 'escape': return fadeTo(() => { S.enterTown(g, 'Back home, safe and sound.'); persist(); }, 'Home');
      case 'descend': return fadeTo(() => { S.enterFloor(g, g.depth + 1); persist(); }, onFloorEnter);
      case 'bossDown': return bossDefeated(e);
      case 'monsterHouse': if (!g.save.tut.tips.house) { g.save.tut.tips.house = true; persist(); pushDialog([{ who: 'Lumi', text: "A Monster House! This room is packed with foes. Use an orb or my Flare, or back into the corridor so they come one at a time!" }]); }  continue;
      case 'cleared': return cleared();
      case 'sideCleared': {
        let reward = 0; const which = S.sideRun(g).id;
        return fadeTo(() => { reward = S.clearSide(g); persist(); }, () => {
          sfx('sting_victory', 0.8);
          if (which === 'archive') pushDialog([{ who: 'Lumi', text: `The Drowned Keeper is at rest, and the whole Sunken Archive is ours to read. ${reward} gold, too!` }, { who: 'Old Orrin', text: "Hoo. So the old keepers wrote it all down after all. Bring me any pages you find, little finch. There's more below than either of us knew." }]);
          else if (which === 'rootmaze') pushDialog([{ who: 'Lumi', text: `Thornheart is quiet, and the roots are letting go of the old stones. ${reward} gold, Ember!` }, { who: 'Marlo', text: 'My garden just sprouted three days early. Whatever you did down there, thank you!' }]);
          else if (which === 'sky') pushDialog([{ who: 'Lumi', text: `The Hollow Star is gone, and every light above Ashvale is shining. ${reward} gold!` }, { who: 'Vesper', text: "I saw it from the lookout. A dark patch in the sky, then a burst of light, and now there's a brand new star. I'm calling it Ember's Lantern." }]);
          else pushDialog([{ who: 'Lumi', text: `We did it, all ${S.SIDE.well.floors} floors of the Sunken Well! Bram's going to love this: ${reward} gold. And look, your gear and bag are right where we left them.` }]);
        });
      }
      case 'onStairs': if (!dashing && !autoOn) stairsPrompt(); else { stopRun(); stairsPrompt(); } return;
      case 'talk': return talk(e.npc);
      case 'trigger': return trigger(e.trig, e.to);
    }
  }
}

// ------------------------------------------------------------------ flows
let fade = { a: 0, dir: 0, fn: null, post: null };
let titleCard = null;
function fadeTo(fn, post) {
  if (typeof post !== 'function') post = null;
  fade = { a: fade.a, dir: 1, fn, post };
  stopRun();
}
const WEATHER_LINES = { clear: 'Clear skies today.', rain: "It's raining. Tilly will be out splashing.", storm: 'A storm is rolling over the valley. Most folk are staying in.', fog: 'Thick fog over Ashvale this morning.', snow: 'Snow is falling on Ashvale.' };
function morningSummary() {
  const c = S.calendar(g.save);
  const pages = [];
  if (c.sday === 1) pages.push({ who: '', text: `${c.seasonName} has come to Ashvale.` });
  pages.push({ who: '', text: `${c.weekday}, ${c.seasonName} ${c.sday}. ${WEATHER_LINES[c.weather]}` });
  if (S.hasProject(g.save, 'lookout')) pages.push({ who: 'Wren', text: `From the lookout: tomorrow looks like ${FORECAST[S.weatherFor((g.save.day || 1) + 1)]}.` });
  const garden = S.gardenOf(g.save).map((_, i) => S.plotState(g.save, i)).filter((p) => p.ready).length;
  if (garden) pages.push({ who: 'Lumi', text: `${garden} garden plot${garden === 1 ? ' is' : 's are'} ready to harvest!` });
  const sp = S.dailySpecial(g.save);
  pages.push({ who: 'Lumi', text: `Bram's special today is ${S.article(S.ITEMS[sp].name)}, a quarter off.` });
  if (c.festival) pages.push({ who: 'Lumi', text: `Today is the ${c.festival.name}! Everyone's gathering by the well. ${c.festival.text}` });
  for (const id of c.birthdays) pages.push({ who: 'Lumi', text: `It's ${S.FRIENDS[id].name}'s birthday today. A gift counts double!` });
  showCard();
  pushDialog(pages);
}
function homeScreenTip() {
  const standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (standalone || !/iPhone|iPad/i.test(navigator.userAgent) || g.save.seen.homeTip || (g.save.visits || 0) < 2) return;
  g.save.seen.homeTip = true; persist();
  setTimeout(() => { if (!ui.length && !cut) pushDialog([{ who: 'Lumi', text: "Ember, one thing! iPhone can forget our save if we don't visit for a while." }, { who: 'Lumi', text: 'In Safari, tap Share, then Add to Home Screen, and play from that icon. You can also copy a save code in Settings > Save backup.' }]); }, 1800);
}
const ARRIVAL_LINES = {
  juniper: ["Hello hello! I'm Juniper. I heard Ashvale's pump was running again, and an otter follows fresh water.", "I'll be fishing by the old elder's hut. Come cast a line with me any day!"],
  hattie: ["Oh! You must be Ember. I'm Hattie. Bram's daughter sent me to run the new bakery.", "Flour everywhere already. That's how you know it's a good bakery."],
  nutmeg: ["Shh... oh, it's you. I'm Nutmeg, the new librarian. The annex has more books than shelves.", "If you want to know anything about the old keepers, I'm by the library door."],
  gus: ["Hmm. Hello, young one. Gus. I keep bathhouse fires. Have done for, oh, ninety years.", "Come sit by the steam when your feathers ache. I'll tell you a story or two."],
  sable: ['Evening, flame-bringer! Sable, fiddler of the four roads. Word of the relit tower reached every inn.', "I'll play by the north plaza. Ask for any tune you've heard in Ashvale."],
  vesper: ["Oh! Good evening. I'm Vesper. I watch the sky at night from up by the lookout.", "The stars are clearer here than anywhere. Visit after dark, if you're awake."],
};
function arrivalCheck(tries = 0) {
  if (g.mode !== 'town' || g.map.interior) return;
  if (ui.length || cut) { if (tries < 30) setTimeout(() => arrivalCheck(tries + 1), 1500); return; }
  const fresh = S.newArrivals(g.save);
  if (!fresh.length) return;
  persist();
  const pages = [];
  for (const id of fresh) {
    pages.push({ who: 'Lumi', text: `Ember, someone new moved to Ashvale, drawn by ${S.NEWCOMERS[id].why}!` });
    for (const t of ARRIVAL_LINES[id]) pages.push({ who: S.FRIENDS[id].name, text: t });
  }
  pushDialog(pages);
}
function showCard() {
  if (g.mode === 'town' && !g.map.interior) { homeScreenTip(); setTimeout(() => arrivalCheck(), 2600); }
  if (g.map.interior) titleCard = { big: g.map.def.name, small: 'Ashvale', t0: performance.now() };
  else if (g.mode === 'town') { const c = S.calendar(g.save); titleCard = { big: 'Ashvale', small: `${c.seasonName} ${c.sday}, ${c.clock === 'evening' ? 'evening' : 'morning'}`, t0: performance.now() }; }
  else titleCard = { big: S.areaOf(g).name, small: `${g.depth}F`, t0: performance.now() };
}

function faint() {
  stopRun();
  sfx('sfx_faint', 0.8);
  setTimeout(() => {
    pushDialog([{ who: '', text: 'Ember fainted...' }, { who: 'Lumi', text: "Hang on, I've got you! Let's get you home." }], () => {
      fadeTo(() => {
        const r = S.faintReset(g);
        persist();
        if (r.side === 'deep') { pushDialog([{ who: 'Lumi', text: `We made it out. We lost ${r.lostItems} item${r.lostItems === 1 ? '' : 's'} and ${r.lostGold} gold, but we got down to ${r.depth}F. Next time, deeper!` }]); return; }
        if (r.side) { pushDialog([{ who: 'Lumi', text: "We're out of the well. No harm done: your level, bag and gear are just like before. Any gold we found down there is still ours." }]); return; }
        pushDialog([{ who: 'Lumi', text: `We made it back. We lost ${r.lostItems} item${r.lostItems === 1 ? '' : 's'} and ${r.lostGold} gold down there... next time we'll pack more Seed Buns.` }]);
      });
    });
  }, 500);
}

function cleared() {
  stopRun();
  endingCut();
}

function stairsPrompt() {
  const last = g.depth >= S.lastFloor(g);
  pushMenu({
    title: last ? (S.sideRun(g) ? 'Climb out of the well?' : 'Relight the great lantern?') : `Go down to ${g.depth + 1}F?`,
    rows: [
      { label: 'Yes', fn: () => { popUi(); play(S.descend(g)); } },
      { label: 'No', fn: () => popUi() },
    ],
  });
}

const ORRIN_TIPS = [
  'Hoo... your belly empties as you walk. Keep a Seed Bun or two in your bag.',
  'DASH runs down a corridor until something interesting turns up.',
  "AUTO explores for you and stops the moment a foe comes into view.",
  "Lumi's Beacon lights the whole floor on your map. Handy when you're lost.",
  'Faint below and you lose your bag and half your gold. A Hearth Charm brings you home safe.',
  'Tap FACE, then tilt the stick to turn without taking a step. 8WAY locks you to diagonals.',
  'Foes in a room can see you anywhere in that room. In corridors they only notice you up close.',
  "The old well in the square goes much deeper than it looks. Folk say you go down it with nothing but your wits.",
];
let orrinTip = 0;
const VILLAGER_LINES = {
  tilly: ["Ribbit! Ever since the big flame went out, the well water's been freezing my toes.", "Mom says the lanterns used to glow so bright you could read at midnight. Can you make them glow again?", "I'm practicing my hops for when you come back a hero!"],
  dibble: ["I dig up stones and old wands down in the Hollow, then polish 'em up. Have a look at the cart!", "Wands only hold so many charges. When it's empty, it crumbles. Buy a spare!", "Face a foe before you zap. Wands only fly straight."],
  wren: ["I saw your tower's light from the coast and had to come see. Ashvale's prettier than they said.", "Folk pin requests on the board by Orrin's hut. Help them out and they'll pay you back.", "Back home I kept a lighthouse. A lantern tower is the same idea, just inland."],
  juniper: ["The water in Ashvale tastes like stone and sunshine. Best I've swum in.", "Cast at dawn, eat by noon. That's the otter way.", "I once caught a boot with a fish already in it. Two for one!"],
  hattie: ["Dad says I knead too hard. Dad's bread is also a bit flat. Just saying.", "If you bring me crops from your garden, I'll treasure them. Emberroot especially.", "The oven runs warmer since you relit the flame. Everything rises better."],
  nutmeg: ["The keepers wrote everything down. Weather, foes, even what they had for lunch.", "Returning books late is a crime in some valleys. Not here. I'm just disappointed.", "Orrin and I argue about which keeper built the Archive. He's wrong, obviously."],
  gus: ["Hot water fixes most things. The rest, it makes easier to think about.", "Slow is not the same as late. Remember that, young one.", "I knew Orrin when he was a fluffy owlet. Don't tell him I said fluffy."],
  sable: ["Every town has a song. Ashvale's goes up and down, like tower stairs.", "Coins are nice, but a good audience is better. You're a good audience.", "I learned my first tune from a cricket. Terrible teacher. Great rhythm."],
  vesper: ["See that bright one low in the west? The Lantern. The keepers named it after your tower.", "Day folk think night is empty. It's full. You just have to look up.", "I sleep through the mornings. Don't tell Hattie, she thinks I'm lazy."],
  marlo: ["My carrots won't grow without the lantern warmth. Bring it back and I'll name a carrot after you.", "Orrin knows every tunnel in the Hollow. Pop into his hut if you get stuck.", "Bram's buns are the best thing to have in your bag down there. Trust me."],
};
// Story beats each villager shares as you grow closer (2, 4, 6 and 8 hearts).
const FRIEND_BEATS = {
  shopkeep: {
    2: ["Between you and me, Ember, I wasn't always a shopkeeper. I used to carry lamp oil up and down the tower stairs.", "Then my knees said no more stairs. So now I sell buns to folk who still climb them."],
    4: ["See this little dent in the counter? My daughter carved it when she was a hoglet. She runs a bakery two valleys over now.", "She sends me the recipe for the Honey Loaf every spring, in case I forget it. I never do."],
    6: ["I've been saving these spikes for a customer who'd use them well. Turns out that's you.", "Don't tell the other customers I have favourites."],
    8: ["When the flame went out, I nearly closed the shop. Who buys buns in the cold and dark?", "You kept coming in, gold in hand, asking for buns. So I kept baking. Thank you for that."],
  },
  elder: {
    2: ["Hoo. I was the tower's keeper once, before my wings got stiff. I know its stones like my own feathers.", "The Hollow shifts its floors each time you enter. Nobody knows why. I have my theories."],
    4: ["My theory? The tower is alive, in its way. It rearranges itself to keep the flame safe from thieves.", "Which means it trusts you, little finch, or you'd never reach the bottom."],
    6: ["I wrote a journal of every floor I walked. Lost it on the fifth floor, years ago.", "If you ever find pages with an owl's scratchy hand on them... well. An old bird can hope."],
    8: ["Ember, I'm proud of you. I don't say that to many. I've said it to two birds in my life, and you're the second.", "The first was the keeper who trained me. You'd have liked her."],
  },
  tilly: {
    2: ["Wanna know a secret? I can hop clear over the well. Well, almost. I've only fallen in twice.", "Three times. Don't tell Mom."],
    4: ["I made you a list of the best puddles in Ashvale. Number one is by the tower door. It's so deep!", "...You didn't need to know that. But now you do."],
    6: ["When I grow up I want to go into the Hollow like you. Mom says frogs aren't dungeon creatures.", "But you're a finch, and finches aren't dungeon creatures either, and you go anyway."],
    8: ["I hopped over the well today. All the way! Nobody saw it except a snail.", "I wanted you to be the first person I told. You're my best friend, Ember."],
  },
  marlo: {
    2: ["My grandpa planted the first carrot patch in Ashvale. He said carrots grow best near warm stone.", "That's why our patch sits right by the tower. It's been cold this year."],
    4: ["I tried growing herbs too. Clear Herbs, the kind that wake you up from a doze. They're fussy.", "If you find seeds down there, I'll plant anything you bring me."],
    6: ["I named a carrot after you. It's lopsided and stubborn and it won't stop growing.", "That's a compliment, Ember."],
    8: ["The patch is warm again. Grandpa would have liked seeing a finch bring the heat back.", "Come by any time. There's always a carrot with your name on it. Literally, I carved it."],
  },
  dibble: {
    2: ["Most folk think moles hate light. Not me. I just like it in small, shiny pieces.", "That's why I polish stones. Every one has a little light trapped inside."],
    4: ["I dug for three years before I found my first wand. Thought it was a stick. Zapped my own nose.", "Read the charges, Ember. Always read the charges."],
    6: ["I'm digging a tunnel from my cart to the well. Don't tell Orrin, he'll call it a safety hazard.", "It is a safety hazard. But a fun one."],
    8: ["You know why I came to Ashvale? I followed the glow from the tower, the night you relit the first floor.", "Never seen anything shine like that. Not even my best stones."],
  },
  wren: {
    2: ["My lighthouse stood on a rock called the Gull's Tooth. Ships came home by my light for twenty years.", "Then they built a bigger one up the coast, and mine went dark."],
    4: ["I didn't mind, not really. But I missed having a light that mattered to someone.", "Your tower reminds me of it. A light that a whole town counts on."],
    6: ["I've been teaching Tilly to read the wind. She's a natural. Too much energy for a lighthouse, though.", "She'd keep hopping up the stairs to check the lamp."],
    8: ["I'm staying, Ember. Ashvale feels like the coast used to, before the big lighthouse.", "If the tower ever needs a keeper's hand, you know where to find me."],
  },
};
Object.assign(FRIEND_BEATS, {
  juniper: {
    2: ["My family runs a ferry on the Long River. Twelve otters and one boat. It's loud.", "I wanted somewhere quiet with good water. Then I met Tilly. So much for quiet."],
    4: ["I'm teaching Tilly to swim properly. Frogs think they know swimming. They know splashing.", "She's getting better. She only splashed me eleven times yesterday."],
    6: ["I found something odd in the stream. Pages, soggy ones, with an owl's scratchy writing.", "I gave them to Orrin. He went very quiet, then hugged me. Owls don't hug, Ember."],
    8: ["I wrote to my family. Told them I'm staying. Told them about you too.", "My little brother wants to meet the finch who relit a tower. Fair warning: he bites."],
  },
  hattie: {
    2: ["Dad and I didn't talk much, years back. He wanted me to run his shop. I wanted ovens.", "Then he sent a recipe one spring, no letter, just the recipe. That was his way of saying sorry."],
    4: ["Now he comes by at dawn and pretends to inspect my loaves. He eats three every time.", "I pretend not to count."],
    6: ["I made a pie from your emberroot. It was the best thing I ever baked. Don't tell Dad.", "Fine, tell Dad. He'll be proud. He'll also want the recipe."],
    8: ["When I was little, the tower's glow came in my window at night. I'd bake in my dreams.", "Now I bake by it for real. You gave me that, Ember. Thank you."],
  },
  nutmeg: {
    2: ["I came to Ashvale for the Archive. The real one, under the sea. Did you really walk it?", "I've read every book about it and none of them were written by someone who came back."],
    4: ["Will you tell me what the Inkmother looked like? Every detail. I'll write it down.", "Someone has to write the new books. Might as well be a squirrel with good handwriting."],
    6: ["I started a book: The Finch Who Went Down. Chapter one is just you buying buns.", "Bram insisted. He says it's historically accurate."],
    8: ["I finished it, Ember. It sits on the shelf next to the keepers' journals.", "When the next keeper comes, they'll read about you. That's what libraries are for."],
  },
  gus: {
    2: ["I've seen three keepers come and go. Each one lit the tower a little differently.", "Yours is the warmest. Even my old shell feels it."],
    4: ["I was slow even as a hatchling. Other turtles laughed. Then they all moved away and I stayed.", "Staying is a skill too. Not everyone has it."],
    6: ["Do you know why the bathhouse faces the tower? So the old keeper could see the flame from the water.", "I built it for her. She liked her baths very hot. So do I."],
    8: ["You remind me of her, a bit. Same stubborn tilt of the head.", "Don't let anyone hurry you, Ember. Good things take their time. Like me."],
  },
  sable: {
    2: ["I've played in forty towns. Most have a square, a well, and someone who hates fiddles.", "Ashvale has a square, a well, and nobody who hates fiddles. Suspicious."],
    4: ["I write a song in every town before I leave. I haven't started Ashvale's yet.", "Maybe that's because I'm not leaving. Hm. Didn't plan that."],
    6: ["Listen to this. Up, up, a little rest, then down again. That's you on the tower stairs.", "It's the first tune I've written about a person. You're the person, by the way."],
    8: ["I hung up my traveling cloak. First time in twelve years. It looks strange on a hook.", "But a fiddler needs a home tune too. Mine is Ashvale's, and it starts with you."],
  },
  vesper: {
    2: ["Most bats sleep in caves. I sleep in a hammock under the lookout. The view is better.", "And the caves are full of bats who snore. Terribly."],
    4: ["I keep a map of the stars. I've added three new ones since I came. Want to name one?", "You can't name it Ember. Wren already tried that."],
    6: ["On the Long Night Vigil, the Lantern star sits right above your tower. Did you know?", "The keepers built it to line up. They were watching the sky too, long ago."],
    8: ["I named a new star after you anyway. Ember's Spark. Wren is furious.", "Look for it on clear nights, east of the Lantern. It's small, but it doesn't go out."],
  },
});
const HEART_WORDS = { love: 'loves it!', like: 'likes it.', neutral: 'thanks you.', dislike: "doesn't like it." };
const heartsText = (id) => { const h = S.hearts(g.save, id); return '♥'.repeat(Math.min(h, 10)) + '♡'.repeat(Math.max(0, 10 - h)); };
function friendResult(id, r) {
  const f = S.FRIENDS[id];
  const v = views.get('npc:' + id);
  if (v && r.after > r.before) popup('npc:' + id, '♥', '#ff8aa8');
  const pages = [];
  if (r.after > r.before) pages.push({ who: '', text: `You and ${f.name} are closer now: ${r.after} heart${r.after === 1 ? '' : 's'}.` });
  for (const k of r.presents || []) pages.push({ who: f.name, text: `Here, I want you to have this. A ${S.ITEMS[k].name}.` }, { who: '', text: `Got ${S.ITEMS[k].name}!${g.save.bag.includes(k) ? '' : ' (Your bag was full, so it went to storage.)'}` });
  persist();
  return pages;
}
function openGift(id, after) {
  const f = S.FRIENDS[id];
  if (!S.canGift(g.save, id)) { pushDialog([{ who: f.name, text: 'You already gave me something today. Come see me tomorrow!' }], after); return; }
  if (!g.save.bag.length) { pushDialog([{ who: '', text: 'Your bag is empty.' }], after); return; }
  const known = (g.save.giftKnown || {})[id] || {};
  pushMenu({
    title: `Give ${f.name} a gift`,
    wide: true,
    info: 'One gift a day. Each villager loves, likes or dislikes different things.',
    rows: () => g.save.bag.map((k, i) => {
      const kn = known[S.wandOf(k) || k];
      return { label: S.ITEMS[k].name, right: kn === 'love' ? '♥ loves' : kn === 'like' ? 'likes' : kn === 'dislike' ? 'dislikes' : '', info: S.ITEMS[k].desc, fn: () => {
        if (S.isGear(k) && (g.save.gear.claw === k || g.save.gear.amulet === k) && g.save.bag.filter((x) => x === k).length <= 1) { pushDialog([{ who: '', text: "You're wearing that. Take it off in Gear first." }]); return; }
        const r = S.giveGift(g, id, i);
        if (!r) return;
        closeAllUi(); sfx('sfx_ui', 0.6);
        const line = { love: "Oh! This is my favourite thing in the whole world!", like: 'Ooh, thank you! I like this.', neutral: 'Thanks, Ember. That was kind of you.', dislike: "Oh... um. Thanks. I'll find a use for it." }[r.reaction];
        pushDialog([{ who: f.name, text: r.bday && r.reaction !== 'dislike' ? `On my birthday, too! ${line}` : line }, { who: '', text: `${f.name} ${HEART_WORDS[r.reaction]}${r.bday && r.reaction !== 'dislike' ? ' Birthday gifts count double.' : ''}` }, ...friendResult(id, r)], after);
      } };
    }),
  });
}
// Talking to a villager: first time each trip home they chat (and you grow a little closer), then you can give a gift.
function villagerMenu(id, extra) {
  const f = S.FRIENDS[id];
  if (g.map.life && g.map.life.festival && !g.map.interior) {
    const fest = S.claimFestival(g);
    if (fest) { persist(); pushDialog([{ who: f.name, text: `Happy ${fest.name}, Ember! ${fest.text}` }, { who: '', text: `Got ${S.article(S.ITEMS[fest.gift].name)}!` }], () => villagerMenu(id, extra)); return; }
  }
  const rows = [];
  if (extra) rows.push(...[].concat(extra));
  rows.push({ label: 'Chat', fn: () => { popUi(); villagerChat(id, () => villagerMenu(id, extra)); } });
  rows.push({ label: 'Give a gift', right: S.canGift(g.save, id) ? '' : 'given', fn: () => { popUi(); openGift(id, () => villagerMenu(id, extra)); } });
  rows.push({ label: 'Bye', fn: () => popUi() });
  pushMenu({ title: () => `${f.name}${S.isBirthday(g.save, id) ? ' (birthday!)' : ''}  ${heartsText(id)}`, wide: true, rows });
}
function villagerChat(id, after) {
  const f = S.FRIENDS[id];
  const beat = S.pendingBeat(g.save, id);
  if (beat && FRIEND_BEATS[id] && FRIEND_BEATS[id][beat]) {
    S.markBeat(g.save, id, beat); persist();
    pushDialog(FRIEND_BEATS[id][beat].map((t) => ({ who: f.name, text: t })), after);
    return;
  }
  const r = S.chat(g, id);
  const lines = chatLines(id);
  const n = (talkCount[id] = (talkCount[id] || 0) + 1) - 1;
  pushDialog([{ who: f.name, text: lines[n % lines.length] }, ...(r.points ? friendResult(id, r) : [])], after);
}
function chatLines(id) {
  if (id === 'shopkeep') return ['Buns, tonics, stones that go zap! Everything a finch needs.', 'Fresh loaves on the shelf. Well, fresh-ish.', "If you see Dibble, tell him to stop polishing my doorknob. It's blinding."];
  if (id === 'elder') return ORRIN_TIPS.slice();
  const name = S.FRIENDS[id].name;
  const done = { tilly: "The well's warm again! Thank you, Ember!", marlo: 'My carrots are huge now. This one is called Ember.' }[id];
  return g.save.cleared && done ? [done, ...VILLAGER_LINES[id]] : VILLAGER_LINES[id] || [`${name} waves at you.`];
}
const SONGS = [['spring', 'Ashvale in Bloom'], ['summer', 'Long Bright Days'], ['autumn', 'Harvest Smoke'], ['winter', 'Snow on the Lantern'], ['night', 'After Dark'], ['festival', 'Square Dance'], ['home', 'Hearthside'], ['stone', 'Hollow Stairs'], ['crystal', 'Glass Depths'], ['ember', 'Ember Sanctuary'], ['archive', 'Ink and Paper'], ['tide', 'Drowned Stacks'], ['abyss', 'Under the Sea'], ['roots', 'Under the Roots'], ['fungus', 'Glowcap Lullaby'], ['thorn', 'Thornheart'], ['cloud', 'Cloudwalk'], ['storm', 'Stormcrown'], ['star', 'Starfield'], ['boss', 'The Guardian'], ['finale', 'The Last Lantern'], ['title', 'Ashlantern']];
const NUTMEG_BOOKS = [
  ['A History of Ashvale, vol. 1', 'Ashvale began as a camp for tower builders. When the tower was done, nobody wanted to leave.'],
  ['On Lanterns', 'A lantern keeps three things: light, warmth, and the hope that someone will see it. The keepers wrote that last one in the margins.'],
  ['The Sunken Archive', 'The keepers stored every record of the tower below the sea, where fire could never reach it. The sea had other plans.'],
  ['Field Notes on Foes', 'Wax Slimes split when struck. Mirror Shades do too. A keeper suggested hitting them very gently. It did not help.'],
  ['The Four Festivals', 'Each season the town gives thanks to the flame in its own way: floating lanterns, fireflies, a long table, and a long night.'],
  ['Gardening in Ash', 'Ash makes good soil. That is the whole secret of Ashvale farming, and also why everything smells faintly of campfire.'],
];
const GUS_STORIES = [
  ["When I was young, the tower had a keeper named Ottoline. She was a heron. Very tall. Very impatient.", "She once climbed all the floors in a day to fix a draft. I took a week to climb one. She waited."],
  ["There was a winter when the well froze solid. The whole town skated on it. Orrin fell eleven times.", "He says it was four. Owls can't count, young one."],
  ["Long ago a fox fiddler came through, a lot like Sable. Played for three nights straight, then left a song behind.", "Nobody could play it after. Ask Sable. Maybe it was waiting for the right paws."],
  ["The bathhouse stones came from the tower's first floor. Warm stones remember the flame.", "Sit on them when you're tired. They'll lend you a little."],
];
const STAR_LINES = ['The Lantern sits low in the west tonight, bright as ever.', 'See the five in a curve? The Ladle. Stir the sky with it, the keepers said.', "That faint smudge is the Moth's Wing. Wren says it looks like a cloud. Wren is wrong.", 'Three in a row: the Stair. The keepers counted their floors by it.'];
let bookIdx = 0, storyIdx = 0, starIdx = 0;
function villagerExtras(id) {
  const back = () => villagerMenu(id, villagerExtras(id));
  switch (id) {
    case 'dibble': return { label: 'Browse the cart', fn: () => { popUi(); openCart(); } };
    case 'marlo': return { label: 'Buy seeds', fn: () => { popUi(); openSeeds(); } };
    case 'hattie': return S.hasProject(g.save, 'bakery') ? { label: 'Bakery', fn: () => { popUi(); openBakery(); } } : null;
    case 'juniper': return { label: 'Go fishing', right: S.canFish(g.save) ? '' : 'done today', fn: () => {
      popUi();
      if (!S.canFish(g.save)) { pushDialog([{ who: 'Juniper', text: "The fish have learned your face for today. Come back tomorrow!" }], back); return; }
      const k = S.fish(g); persist(); sfx('sfx_step', 0.5);
      pushDialog([{ who: '', text: 'You cast a line into the stream beside Juniper...' }, { who: '', text: `A tug! You reeled in ${S.article(S.ITEMS[k].name)}.` }, { who: 'Juniper', text: k === 'pebble' ? 'A pebble! Classic. Keep it for luck, or for throwing.' : 'Ooh, nice catch!' }], back);
    } };
    case 'nutmeg': return { label: 'Read a book', fn: () => { popUi(); const [t, txt] = NUTMEG_BOOKS[bookIdx++ % NUTMEG_BOOKS.length]; pushDialog([{ who: 'Nutmeg', text: `Try this one: ${t}.` }, { who: t, text: txt }], back); } };
    case 'gus': return { label: 'Hear a story', fn: () => { popUi(); pushDialog(GUS_STORIES[storyIdx++ % GUS_STORIES.length].map((t) => ({ who: 'Gus', text: t })), back); } };
    case 'vesper': return { label: 'Stargaze', fn: () => {
      popUi();
      const tm = S.weatherFor((g.save.day || 1) + 1);
      pushDialog([{ who: 'Vesper', text: STAR_LINES[starIdx++ % STAR_LINES.length] }, { who: 'Vesper', text: `By the stars, tomorrow should be ${FORECAST[tm]}.` }], back);
    } };
    case 'sable': return { label: 'Request a song', fn: () => {
      popUi();
      pushMenu({ title: "Sable's songbook", wide: true, info: "Sable plays it while you stay in town. Every tune is from Ashlantern's own score.", rows: SONGS.map(([k, name]) => ({ label: name, right: songPick === k ? '♪' : '', fn: () => { songPick = k; playMusicFor(); closeAllUi(); pushDialog([{ who: 'Sable', text: `"${name}"! One of my favourites.` }], back); } })).concat([{ label: 'Back to the town tune', fn: () => { songPick = null; playMusicFor(); closeAllUi(); back(); } }]) });
    } };
    default: return null;
  }
}
const talkCount = {};
function talk(id) {
  if (id === 'shopkeep') {
    if (g.save.tut.step === 1) {
      const gift = ['bun', 'bun', 'tonic'].filter(() => g.save.bag.length < 20 && g.save.bag.push && true);
      for (const k of gift) if (g.save.bag.length < 20) g.save.bag.push(k);
      g.save.tut.step = 2; persist();
      pushDialog([
        { who: 'Bram', text: "Ember! Heading down to fix the flame? Then you'll need these. Two Seed Buns and an Ember Tonic, on the house." },
        { who: 'Bram', text: "Seed Buns fill your belly. The Tonic patches you up. Open your BAG down there and use them when you need to." },
        { who: 'Lumi', text: "Thanks, Bram! Now let's get to the Lantern Tower, Ember. It's the big round tower south of the well." },
      ], () => hint(['bBag'], 4));
      return;
    }
    villagerMenu('shopkeep', { label: 'Shop', fn: () => { popUi(); openShop(); } });
  } else if (id === 'board') {
    pushMenu({ title: 'Town board', rows: [
      { label: 'Requests', fn: () => { popUi(); openRequests(); } },
      { label: 'Town projects', right: `${S.PROJECTS.filter((p) => S.hasProject(g.save, p.id)).length}/${S.PROJECTS.length}`, fn: () => { popUi(); openProjects(); } },
      { label: 'Back', fn: () => popUi() },
    ] });
  } else if (id === 'elder') {
    const orrinRows = [
      { label: 'Donate finds', right: `${Object.keys(g.save.donated || {}).length}`, fn: () => { popUi(); openDonate(() => villagerMenu('elder', orrinRows)); } },
      { label: 'Ask for a tip', fn: () => { popUi(); pushDialog([{ who: 'Old Orrin', text: ORRIN_TIPS[orrinTip++ % ORRIN_TIPS.length] }], () => villagerMenu('elder', orrinRows)); } },
    ];
    villagerMenu('elder', orrinRows);
  } else if (VILLAGER_LINES[id]) {
    villagerMenu(id, villagerExtras(id));
  }
}

function trigger(type, to) {
  if (type === 'door') {
    return fadeTo(() => { S.enterInterior(g, to); }, () => onEnterInterior(to));
  } else if (type === 'exit') {
    return fadeTo(() => { S.exitInterior(g); }, onExitInterior);
  } else if (type === 'dungeon') {
    const rows = [{ label: 'Go down to 1F', fn: () => { popUi(); enterDungeon(1); } }];
    if (g.save.best >= 4) rows.push({ label: 'Crystal Depths, 4F', fn: () => { popUi(); enterDungeon(4); } });
    if (g.save.best >= 7) rows.push({ label: 'Ember Sanctuary, 7F', fn: () => { popUi(); enterDungeon(7); } });
    if (g.save.cleared) rows.push({ label: `The Sunken Archive${(g.save.sideClear || {}).archive ? ' (cleared)' : (g.save.sideBest || {}).archive ? ` (best ${g.save.sideBest.archive}F)` : ''}`, fn: () => { closeAllUi(); openArchive(); } });
    if ((g.save.sideClear || {}).archive) rows.push({ label: `The Rootmaze${(g.save.sideClear || {}).rootmaze ? ' (cleared)' : (g.save.sideBest || {}).rootmaze ? ` (best ${g.save.sideBest.rootmaze}F)` : ''}`, fn: () => { closeAllUi(); openSide('rootmaze'); } });
    if ((g.save.sideClear || {}).rootmaze) rows.push({ label: `The Skyward Stair${(g.save.sideClear || {}).sky ? ' (cleared)' : (g.save.sideBest || {}).sky ? ` (best ${g.save.sideBest.sky}F)` : ''}`, fn: () => { closeAllUi(); openSide('sky'); } });
    if (g.save.cleared) rows.push({ label: `The Endless Deep${(g.save.sideBest || {}).deep ? ` (best ${g.save.sideBest.deep}F)` : ''}`, fn: () => { closeAllUi(); fadeTo(() => { S.enterSide(g, 'deep'); persist(); }, onFloorEnter); } });
    rows.push({ label: 'Not yet', fn: () => popUi() });
    pushMenu({ title: 'Down into the Hollow?', rows });
  } else if (type === 'garden') openPlot(to);
  else if (type === 'stove') pushMenu({ title: 'The stove', rows: [
    { label: 'Cook', info: 'Turn crops into dishes.', fn: () => { popUi(); openStove(); } },
    { label: 'Forge gear', info: `Fuse two claws or two charms, plus a flux if you like, for ${S.FORGE_FEE}G.`, fn: () => { popUi(); openForge(); } },
    { label: 'Leave', fn: () => popUi() },
  ] });
  else if (type === 'bakery') openBakery();
  else if (type === 'lookout') pushDialog([{ who: 'Wren', text: `From up here I can see the weather coming. Tomorrow looks like ${FORECAST[S.weatherFor((g.save.day || 1) + 1)]}.` }]);
  else if (type === 'fountain') pushDialog([{ who: '', text: 'The fountain splashes softly. Someone has tossed a few coins in for luck.' }]);
  else if (type === 'well') openWell();
  else if (type === 'storage') openStorage();
  else if (type === 'bed') {
    pushMenu({ title: 'Sleep until morning?', rows: [
      { label: 'Sleep', fn: () => { closeAllUi(); fadeTo(() => { S.newDay(g); persist(); }, () => morningSummary()); } },
      { label: 'Not yet', fn: () => popUi() },
    ] });
  }
}

const FORECAST = { clear: 'clear skies', rain: 'rain', storm: 'a storm', fog: 'fog', snow: 'snow' };
function openPlot(i) {
  const st = S.plotState(g.save, i);
  if (st.empty) {
    const seeds = g.save.bag.map((k, bi) => [k, bi]).filter(([k]) => S.ITEMS[k].kind === 'seed');
    if (!seeds.length) { pushDialog([{ who: '', text: 'An empty garden plot. Marlo sells seeds, and you can find them down in the tower too.' }]); return; }
    pushMenu({ title: 'Plant what?', wide: true, rows: seeds.map(([k, bi]) => ({ label: S.ITEMS[k].name, info: S.ITEMS[k].desc, fn: () => {
      const r = S.plant(g, i, bi);
      closeAllUi();
      if (r && r.refused) { pushDialog([{ who: '', text: r.refused }]); return; }
      if (r) { sfx('sfx_step', 0.5); dustPuff(plotObjs[i].position.x, plotObjs[i].position.z, 4); g.log.push(`Planted ${S.ITEMS[k].name}. Water it every day it doesn't rain.`); persist(); refreshPlot(i); }
    } })) });
    return;
  }
  if (st.wilted) { pushMenu({ title: `The ${st.name} wilted`, rows: [{ label: 'Clear the plot', fn: () => { closeAllUi(); S.harvest(g, i); persist(); refreshPlot(i); } }, { label: 'Leave it', fn: () => popUi() }] }); return; }
  if (st.ready) { const r = S.harvest(g, i); persist(); refreshPlot(i); sfx('sting_victory', 0.4); pushDialog([{ who: '', text: `Harvested ${r.count} ${S.ITEMS[r.crop].name}!` }]); return; }
  pushMenu({
    title: `${st.name}: day ${st.growth} of ${st.days}`,
    info: st.watered ? 'Watered today. It grows overnight.' : 'Thirsty! Water it so it grows tonight.',
    rows: [
      { label: st.watered ? 'Watered' : 'Water it', disabled: st.watered, fn: () => { closeAllUi(); S.water(g, i); persist(); refreshPlot(i); sfx('sfx_step', 0.4); g.log.push(`Watered the ${st.name}.`); } },
      { label: 'Back', fn: () => popUi() },
    ],
  });
}
function openStove() {
  pushMenu({
    title: 'Cook something?',
    wide: true,
    info: 'Dishes are better than raw crops. Ingredients come from your garden and Bram.',
    rows: () => S.RECIPES.map((r) => {
      const need = Object.entries(r.needs).map(([k, n]) => `${n} ${S.ITEMS[k].name}`).join(', ');
      const can = S.canCook(g.save, r);
      return { label: S.ITEMS[r.id].name, right: can ? 'cook' : '', disabled: !can, info: `Needs ${need}. ${S.ITEMS[r.id].desc}`, fn: () => { if (S.cook(g, r.id)) { sfx('sting_victory', 0.4); g.log.push(`You cooked ${S.article(S.ITEMS[r.id].name)}!`); persist(); } } };
    }),
  });
}
// Forging: pick the leading piece, then a second piece of the same kind, then a flux (optional), then confirm.
const addText = (k) => S.addsOf(k).map((a) => S.ADD_NAMES[a]).join(', ');
function openForge() {
  if (!g.save.forgeSeen) { g.save.forgeSeen = true; persist(); pushDialog([{ who: 'Lumi', text: 'Ember, this old stove still runs hot enough to forge with! Put two claws or two charms in, and they melt into one.' }, { who: 'Lumi', text: 'Their levels add up, and up to two add-ons carry over. The first piece you pick leads. A flux can add an effect, or change how the forging goes.' }], openForge); return; }
  const gearRows = (filter, onPick) => g.save.bag.map((k, i) => ({ k, i })).filter(({ k }) => S.isGear(k) && filter(k)).map(({ k, i }) => ({ label: S.ITEMS[k].name, right: addText(k), info: S.ITEMS[k].desc, fn: () => onPick(i) }));
  const first = gearRows(() => true, () => {});
  if (first.length < 2) { pushDialog([{ who: 'Lumi', text: "We need two claws or two charms in the bag to forge. Equipped gear has to come off first." }]); return; }
  pushMenu({ title: () => `Forge: pick the leading piece   ${g.save.gold}G`, wide: true, info: 'The leading piece decides what the new one becomes.', rows: () => gearRows(() => true, (ai) => {
    const ak = g.save.bag[ai];
    const second = gearRows((k) => S.ITEMS[k].kind === S.ITEMS[ak].kind, () => {}).filter((r, j, arr) => arr.length);
    if (second.length < 2) { pushDialog([{ who: 'Lumi', text: `We need another ${S.ITEMS[ak].kind === 'claw' ? 'claw' : 'charm'} to forge it with.` }]); return; }
    pushMenu({ title: 'Forge: pick the second piece', wide: true, rows: () => gearRows((k) => S.ITEMS[k].kind === S.ITEMS[ak].kind, (bi) => {
      if (bi === ai) { pushDialog([{ who: 'Lumi', text: "That's the same piece. Pick a different one." }]); return; }
      const fluxRows = g.save.bag.map((k, i) => ({ k, i })).filter(({ k }) => S.ITEMS[k].kind === 'flux' && (!S.ITEMS[k].slot || S.ITEMS[k].slot === S.ITEMS[ak].kind));
      const confirm = (fi) => {
        const pv = S.forgePreview(g.save, g.save.bag[ai], g.save.bag[bi], fi >= 0 ? g.save.bag[fi] : null);
        if (pv.error) { pushDialog([{ who: 'Lumi', text: pv.error }]); return; }
        pushMenu({ title: `Make ${pv.name}?`, wide: true, info: `+${pv.stat} ${pv.kind === 'claw' ? 'attack' : 'defense'}${pv.adds.length ? `. Add-ons: ${pv.adds.map((a) => S.ADD_NAMES[a]).join(', ')}` : ''}. Both pieces${fi >= 0 ? ' and the flux' : ''} are used up.`, rows: [
          { label: `Forge it for ${S.FORGE_FEE}G`, disabled: g.save.gold < S.FORGE_FEE, fn: () => {
            const r = S.forge(g, ai, bi, fi);
            closeAllUi();
            if (!r || r.error) { pushDialog([{ who: 'Lumi', text: (r && r.error) || "That didn't work." }]); return; }
            sfx('sting_victory', 0.6); persist();
            pushDialog([{ who: '', text: `The stove roars... and out comes ${S.article(r.name)}!` }, { who: 'Lumi', text: r.lv >= 8 ? 'That one is strong. Bram could even retire it for a keepsake one day.' : 'Nice! Equip it from your BAG.' }]);
          } },
          { label: 'Not yet', fn: () => popUi() },
        ] });
      };
      pushMenu({ title: 'Forge: add a flux?', wide: true, rows: () => [{ label: 'No flux', fn: () => confirm(-1) }, ...fluxRows.map(({ k, i }) => ({ label: S.ITEMS[k].name, info: S.ITEMS[k].desc, fn: () => confirm(i) }))] });
    }) });
  }) });
}
function openTwinLeaf(leafIdx) {
  const rows = g.save.bag.map((k, i) => ({ k, i })).filter(({ k, i }) => i !== leafIdx && S.twinnable(k));
  if (!rows.length) { pushDialog([{ who: '', text: 'Nothing in your bag can be copied.' }]); return; }
  pushMenu({ title: 'Copy which item?', wide: true, info: S.ITEMS.twinleaf.desc, rows: rows.map(({ k, i }) => ({ label: S.ITEMS[k].name, info: S.ITEMS[k].desc, fn: () => { const c = S.useTwinLeaf(g, leafIdx, i); closeAllUi(); if (c) { sfx('sting_victory', 0.4); g.log.push(`The Twin Leaf made a copy: ${S.ITEMS[c].name}!`); persist(); } } })) });
}
function openBakery() {
  pushMenu({
    title: () => `The Bakery   ${g.save.gold}G`,
    wide: true,
    rows: () => S.BAKERY_STOCK.map((k) => ({ label: S.ITEMS[k].name, right: `${S.bakeryPrice(k)}G`, info: S.ITEMS[k].desc, disabled: g.save.gold < S.bakeryPrice(k) || g.save.bag.length >= 20, fn: () => { g.save.gold -= S.bakeryPrice(k); g.save.bag.push(k); sfx('sfx_ui', 0.6); persist(); } })),
  });
}
function openSeeds() {
  const stock = S.SEED_STOCK[S.calendar(g.save).season];
  pushMenu({
    title: () => `Marlo's seeds   ${g.save.gold}G`,
    wide: true,
    info: 'Marlo only sells what grows this season.',
    rows: () => stock.map((k) => ({ label: S.ITEMS[k].name, right: `${S.ITEMS[k].price}G`, info: S.ITEMS[k].desc, disabled: g.save.gold < S.ITEMS[k].price || g.save.bag.length >= 20, fn: () => { g.save.gold -= S.ITEMS[k].price; g.save.bag.push(k); sfx('sfx_ui', 0.6); persist(); } })),
  });
}
function openProjects() {
  pushMenu({
    title: () => `Town projects   ${g.save.gold}G`,
    wide: true,
    rows: () => S.PROJECTS.map((p) => {
      const done = S.hasProject(g.save, p.id), ready = S.projectReady(g.save, p);
      const need = [`${p.gold}G`, ...Object.entries(p.items).map(([k, n]) => `${n} ${S.ITEMS[k].name}`)].join(', ');
      return { label: p.name, right: done ? 'built' : ready ? 'fund' : '', disabled: done, info: done ? p.desc : `${p.desc} Needs ${need}.`, fn: () => {
        if (done || !ready) { if (!done) pushDialog([{ who: '', text: `Still needed: ${need}.` }]); return; }
        pushMenu({ title: `Fund the ${p.name.toLowerCase()}?`, rows: [
          { label: `Yes, pay ${p.gold}G`, fn: () => { closeAllUi(); const r = S.fundProject(g, p.id); if (!r) return; persist(); fadeTo(() => { g.map = S.genTown(g.save.chapter || 0, S.lifeOf(g.save)); }, () => { buildLevel(); sfx('sting_victory', 0.8); pushDialog([{ who: 'Lumi', text: `The whole town pitched in. The ${p.name.toLowerCase()} is done!` }, { who: '', text: p.desc }]); }); } },
          { label: 'Not yet', fn: () => popUi() },
        ] });
      } };
    }),
  });
}
const SIDE_INTROS = {
  rootmaze: [
    { who: 'Lumi', text: "Ember, the Archive's last door opened onto roots. Huge ones, thicker than the tower stairs, all twisting down into the dark." },
    { who: 'Lumi', text: 'Nutmeg says the old maps call it the Rootmaze: twenty floors of roots, glowing mushrooms, and something red and angry at the bottom.' },
    { who: 'Lumi', text: 'Pack food. Lots of food. Roots go on forever.' },
  ],
  sky: [
    { who: 'Lumi', text: "Ember, look up! Above the great flame there's a stair we never saw before, made of cloud. It only showed once the Rootmaze let go." },
    { who: 'Vesper', text: "I've watched a dark spot crawl across the stars all season. It sits right at the top of that stair. Twenty-five floors up, by my count." },
    { who: 'Lumi', text: "Whatever it is, it's swallowing starlight. Let's go and give it some of ours." },
  ],
};
function openSide(id) {
  const sd = S.SIDE[id];
  const go = () => fadeTo(() => { S.enterSide(g, id); persist(); }, onFloorEnter);
  g.save.seen = g.save.seen || {};
  if (!g.save.seen[id]) { g.save.seen[id] = true; persist(); pushDialog(SIDE_INTROS[id], go); return; }
  pushMenu({ title: `The ${sd.name}: ${sd.floors} floors`, wide: true, rows: [
    { label: 'Go up', info: sd.rules, fn: () => { closeAllUi(); go(); } },
    { label: 'Not now', fn: () => popUi() },
  ].map((r, i) => (i === 0 && id !== 'sky' ? { ...r, label: 'Go down' } : r)) });
}
function openArchive() {
  const go = () => fadeTo(() => { S.enterSide(g, 'archive'); persist(); }, onFloorEnter);
  if (!g.save.seen.archive) {
    g.save.seen.archive = true; persist();
    pushDialog([
      { who: 'Lumi', text: 'Ember, look! Where the great flame burns, the floor has cracked open. There are stairs going down... and they smell like old paper and the sea.' },
      { who: 'Lumi', text: 'Orrin always said the first keepers wrote everything down. Maybe this is where they kept it: a whole archive, sunk under the tower.' },
      { who: 'Lumi', text: 'Fifteen floors, by the sound of the water. Bring your best gear and plenty of buns!' },
    ], go);
    return;
  }
  pushMenu({ title: 'The Sunken Archive: 15 floors', wide: true, rows: [
    { label: 'Go down', info: S.SIDE.archive.rules, fn: () => { closeAllUi(); go(); } },
    { label: 'Not now', fn: () => popUi() },
  ] });
}
function openWell() {
  const sd = S.SIDE.well;
  if (g.save.best < sd.unlock) {
    pushDialog([{ who: 'Lumi', text: "Cold air is coming up out of the well... it goes way deeper than it looks. Let's get further into the tower before we try it." }]);
    return;
  }
  const best = (g.save.sideBest || {}).well || 0, clears = (g.save.sideClear || {}).well || 0;
  pushMenu({
    title: `${sd.name}: ${sd.floors} floors`,
    wide: true,
    rows: [
      { label: 'Climb down', info: sd.rules, fn: () => { closeAllUi(); fadeTo(() => { S.enterSide(g, 'well'); persist(); }, onFloorEnter); } },
      { label: 'The rules', info: sd.rules, fn: () => pushDialog([{ who: 'Lumi', text: `Down the well it's just us. ${sd.rules} Clear all ${sd.floors} floors for ${sd.reward} gold.` }, { who: 'Lumi', text: "If we faint or leave, nothing's lost. We just come back up as we were." }]) },
      { label: 'Record', right: clears ? `cleared x${clears}` : best ? `best ${best}F` : 'none yet', info: 'Your deepest floor and how many times you cleared it.' },
      { label: 'Not now', fn: () => popUi() },
    ],
  });
}

function enterDungeon(depth) {
  fadeTo(() => { S.enterFloor(g, depth); persist(); }, onFloorEnter);
}

// ------------------------------------------------------------------ UI stack (dialogs and menus)
const ui = [];
const topUi = () => ui[ui.length - 1];
function pushDialog(pages, then) { ui.push({ type: 'dialog', pages, page: 0, chars: 0, then }); stopRun(); }
function pushMenu(m) { ui.push(Object.assign({ type: 'menu', sel: 0, top: 0 }, m)); stopRun(); sfx('sfx_ui', 0.4); }
function popUi() { ui.pop(); }
function closeAllUi() { ui.length = 0; }

function openBag() {
  const bag = g.save.bag;
  if (!bag.length) { pushDialog([{ who: '', text: 'Your bag is empty.' }]); return; }
  pushMenu({
    title: `Bag ${bag.length}/20`,
    rows: () => g.save.bag.map((k, i) => ({ label: S.ITEMS[k].name, right: S.isGear(k) ? (addText(k) || 'gear') : S.ITEMS[k].kind === 'flux' ? 'flux' : '', info: S.ITEMS[k].desc, fn: () => itemMenu(i) })),
    wide: true,
  });
}
function openGear() {
  const s = g.save;
  const row = (slot, label) => {
    const k = s.gear[slot];
    return { label: `${label}: ${k ? S.ITEMS[k].name + (s.gearLv[slot] ? ' +' + s.gearLv[slot] : '') : 'none'}`, info: k ? `${S.ITEMS[k].desc} Tap to take it off. Its levels stay with it.` : 'Equip one from your BAG.', fn: () => { if (k) { act(() => S.unequip(g, slot)); persist(); } } };
  };
  pushMenu({ title: () => `Gear  ATK ${g.hero.atk}  DEF ${g.hero.def}`, rows: () => [row('claw', 'Claw'), row('amulet', 'Charm')], wide: true });
}
function itemMenu(i) {
  const k = g.save.bag[i];
  if (!k) return;
  pushMenu({
    title: S.ITEMS[k].name,
    rows: [
      { label: S.isGear(k) ? 'Equip' : S.ITEMS[k].kind === 'shot' || S.ITEMS[k].kind === 'throw' ? 'Throw' : S.ITEMS[k].kind === 'wand' ? 'Zap' : 'Use', fn: () => { if (k === 'twinleaf') { closeAllUi(); openTwinLeaf(i); return; } closeAllUi(); act(() => S.useItem(g, i)); persist(); } },
      { label: 'Drop', disabled: g.mode === 'town', fn: () => { closeAllUi(); act(() => S.dropItem(g, i)); } },
      { label: 'Back', fn: () => popUi() },
    ],
    info: S.ITEMS[k].desc,
  });
}
function openLumi() {
  pushMenu({
    title: `Lumi  SP ${g.save.lumi.sp}/${g.save.lumi.maxsp}`,
    rows: () => [
      ...S.SKILLS.map((s) => {
        const ready = S.skillReady(g.save, s);
        return { label: ready ? s.name : `${s.name} (Lv ${s.lv})`, right: ready ? `${s.cost} SP` : 'locked', info: ready ? s.desc : `Lumi learns this when Ember reaches level ${s.lv}. ${s.desc}`, disabled: !ready || g.save.lumi.sp < s.cost || g.mode === 'town' || g.lumi.down, fn: () => { closeAllUi(); act(() => S.lumiSkill(g, s.id)); } };
      }),
      { label: 'Talk', info: 'See what Lumi thinks.', fn: () => { popUi(); pushDialog([{ who: 'Lumi', text: lumiChat() }]); } },
    ],
  });
}
function lumiChat() {
  const h = g.hero;
  if (g.mode === 'town') return "Ready when you are! The tower door is just south of the well.";
  if (g.hunger < 25) return "Your tummy's growling louder than the Cinderlings. Eat something!";
  if (h.hp < h.maxhp / 3) return "You look rough. Maybe a tonic, or let me Glow?";
  if (g.lumi.down) return '...';
  const lines = ['Hmm, this place is a real maze...', 'I wonder who lit these lanterns in the first place.', "Stairs can't be far. I can feel a draft.", "Stick with me and I'll keep the dark off you."];
  return lines[g.turn % lines.length];
}
function openShop() {
  pushMenu({
    title: () => `Bram's Shop   ${g.save.gold}G`,
    rows: () => [
      ...['claw', 'amulet'].filter((slot) => g.save.gear[slot]).map((slot) => {
        const lv = g.save.gearLv[slot] || 0, cost = S.upgradeCost(lv), name = S.ITEMS[g.save.gear[slot]].name;
        return { label: `${slot === 'claw' ? 'Sharpen' : 'Polish'} ${name}`, right: lv >= S.MAX_UPGRADE ? 'max' : `${cost}G`, info: `Bram adds +1 ${slot === 'claw' ? 'attack' : 'defense'} (now +${lv}, up to +${S.MAX_UPGRADE}).`, disabled: lv >= S.MAX_UPGRADE || g.save.gold < cost, fn: () => { if (S.upgradeGear(g, slot)) { g.log.push(`Bram worked on your ${name}. It's +${lv + 1} now.`); sfx('sting_victory', 0.4); persist(); } } };
      }),
      ...g.save.bag.map((k, i) => ({ k, i })).filter(({ k }) => S.ITEMS[k].forged && S.ITEMS[k].lv >= 8).map(({ k, i }) => ({
        label: `Retire ${S.ITEMS[k].name}`, right: 'keepsake', info: `Bram melts it down and keeps the best part for you: a ${S.ITEMS[k].lv >= 15 ? 'Heart Keepsake (+8 max HP for good)' : S.ITEMS[k].kind === 'claw' ? 'Claw Keepsake (+1 attack for good)' : 'Charm Keepsake (+1 defense for good)'}. The gear is gone after.`,
        fn: () => pushMenu({ title: `Retire ${S.ITEMS[k].name}?`, rows: [
          { label: 'Yes, make a keepsake', fn: () => { const out = S.retireGear(g, i); closeAllUi(); if (out) { g.save.ach = g.save.ach || {}; sfx('sting_victory', 0.6); persist(); pushDialog([{ who: 'Bram', text: `There. All that work, folded into one little ${S.ITEMS[out].name}. Keep it close, or use it and carry it with you for good.` }]); } } },
          { label: 'Keep it', fn: () => popUi() },
        ] }),
      })),
      ...S.shopStock(g.save).map((k) => {
        const special = k === S.dailySpecial(g.save), price = special ? Math.round(S.ITEMS[k].price * 0.75) : S.ITEMS[k].price;
        return {
          label: S.ITEMS[k].name + (special ? ' ★' : ''), right: `${price}G`, info: special ? `Today's special, a quarter off. ${S.ITEMS[k].desc}` : S.ITEMS[k].desc,
          disabled: g.save.gold < price || g.save.bag.length >= 20,
          fn: () => { g.save.gold -= price; g.save.bag.push(k); g.log.push(`Bought ${S.article(S.ITEMS[k].name)}.`); sfx('sfx_ui', 0.6); persist(); },
        };
      }),
    ],
    wide: true,
  });
}
function openCart() {
  pushMenu({
    title: () => `Dibble's Cart ${g.save.gold}G`,
    rows: () => S.dibbleStock(g.save).map((k) => ({
      label: S.ITEMS[k].name, right: `${S.ITEMS[k].price}G`, info: S.ITEMS[k].desc,
      disabled: g.save.gold < S.ITEMS[k].price || g.save.bag.length >= 20,
      fn: () => { g.save.gold -= S.ITEMS[k].price; g.save.bag.push(k); g.log.push(`Bought ${S.article(S.ITEMS[k].name)}.`); sfx('sfx_ui', 0.6); persist(); },
    })),
    wide: true,
  });
}
function openRequests() {
  const rewardText = (r) => [r.reward.gold ? `${r.reward.gold}G` : '', r.reward.item ? S.ITEMS[r.reward.item].name : ''].filter(Boolean).join(' + ');
  pushMenu({
    title: 'Ashvale Requests',
    wide: true,
    rows: () => S.REQUESTS.map((r) => {
      const st = S.requestState(g.save, r);
      return {
        label: `${r.from}`, right: st === 'done' ? 'done' : st === 'ready' ? 'claim!' : 'open',
        info: `${r.text} Reward: ${rewardText(r)}.`,
        fn: () => {
          if (st !== 'ready') { pushDialog([{ who: r.from, text: r.text }, { who: '', text: st === 'done' ? 'You already helped with this one.' : `Reward: ${rewardText(r)}.` }]); return; }
          const got = S.claimRequest(g, r.id);
          if (!got) { pushDialog([{ who: 'Lumi', text: 'Our bag is full. Let\'s make some room first.' }]); return; }
          persist(); sfx('sting_victory', 0.5);
          pushDialog([{ who: r.from, text: `Thank you, Ember! Here, take this: ${rewardText(r)}.` }]);
        },
      };
    }),
  });
}
function checkChapter() {
  const c = g.save.chapter || 0, seen = g.save.chapterSeen || 0;
  if (g.mode !== 'town' || g.map.interior || c <= seen || ui.length || cut) return;
  g.save.chapterSeen = c; persist();
  if (c === 1) pushDialog([
    { who: 'Lumi', text: 'Ember, look! Flags across the square! Word got around that we beat the Hollow Warden.' },
    { who: 'Dibble', text: "Name's Dibble. I dig up throwing stones and old wands down in the Hollow. My cart's up by the north path." },
    { who: 'Old Orrin', text: 'Hoo, and folk have started pinning requests on the board by my hut. Help where you can.' },
  ]);
  else if (c === 2) pushDialog([
    { who: 'Lumi', text: 'More flags, and crystals growing at the edge of town. The Depths are waking up the valley.' },
    { who: 'Wren', text: "Hello! I'm Wren. I kept a lighthouse on the coast, and I saw your tower glow from there. I had to come see." },
    { who: 'Dibble', text: 'And I found Doze Wands down in the Depths. Fresh stock on the cart!' },
  ]);
}

function openStorage() {
  pushMenu({
    title: () => `Storage  ${g.save.storage.length} kept`,
    rows: [
      { label: 'Put away', fn: () => pushMenu({ title: 'Put away', wide: true, rows: () => g.save.bag.map((k, i) => ({ label: S.ITEMS[k].name, fn: () => { g.save.storage.push(g.save.bag.splice(i, 1)[0]); persist(); fixSel(); } })) }) },
      { label: 'Take out', fn: () => pushMenu({ title: 'Take out', wide: true, rows: () => g.save.storage.map((k, i) => ({ label: S.ITEMS[k].name, disabled: g.save.bag.length >= 20, fn: () => { g.save.bag.push(g.save.storage.splice(i, 1)[0]); persist(); fixSel(); } })) }) },
      { label: 'Close', fn: () => popUi() },
    ],
  });
}
function fixSel() { const m = topUi(); if (m) { const n = rowsOf(m).length; if (!n) popUi(); else m.sel = Math.min(m.sel, n - 1); } }
function openMainMenu() {
  pushMenu({
    title: 'Menu',
    rows: [
      { label: 'Bag', fn: () => { popUi(); openBag(); } },
      { label: 'Gear', fn: () => { popUi(); openGear(); } },
      { label: 'Lumi', fn: () => { popUi(); openLumi(); } },
      { label: 'Status', fn: () => { popUi(); openStatus(); } },
      { label: 'Friends', fn: () => { popUi(); openFriends(); } },
      { label: 'Collections', right: () => `${S.completion(g.save)}%`, fn: () => { popUi(); openCollections(); } },
      { label: 'Settings', fn: () => { popUi(); openSettings(); } },
      { label: 'Help', fn: () => { popUi(); openHelp(); } },
      { label: 'Credits', fn: () => { popUi(); openCredits(); } },
    ],
  });
}
function openFriends() {
  const here = S.residents(g.save); const ids = Object.keys(S.FRIENDS).filter((id) => here[id]);
  pushMenu({
    title: 'Friends',
    wide: true,
    info: 'Chat and give one gift each day to grow closer. Birthday gifts count double.',
    rows: ids.map((id) => {
      const known = Object.entries((g.save.giftKnown || {})[id] || {}).filter(([, r]) => r === 'love').map(([k]) => (S.ITEMS[k] || S.ITEMS[k + '5'] || S.ITEMS[k + '4'] || { name: k }).name.replace(/ \(\d+\)$/, ''));
      return { label: S.FRIENDS[id].name, right: heartsText(id), info: known.length ? `Loves: ${known.join(', ')}` : 'Favourite gift: not found yet.' };
    }),
  });
}
function openCollections() {
  persist();
  const s = g.save;
  const seen = S.BESTIARY.filter((k) => s.kills?.[k]).length, found = S.CODEX.filter((k) => s.found?.[k]).length;
  pushMenu({
    title: `Collections  ${S.completion(s)}%`,
    wide: true,
    info: 'Foes, finds, donations, feats, friends and town projects all count toward completion.',
    rows: [
      { label: 'Bestiary', right: `${seen}/${S.BESTIARY.length}`, fn: () => openBestiary() },
      { label: 'Item codex', right: `${found}/${S.CODEX.length}`, fn: () => openCodex() },
      { label: "Orrin's collection", right: `${Object.keys(s.donated || {}).length} donated`, info: 'Donate finds to Old Orrin in his hut.' },
      { label: 'Achievements', right: `${Object.keys(s.ach || {}).length}/${S.ACHIEVEMENTS.length}`, fn: () => openAchievements() },
    ],
  });
}
function openBestiary() {
  const s = g.save;
  pushMenu({
    title: 'Bestiary', wide: true,
    rows: () => S.BESTIARY.map((k) => {
      const n = s.kills?.[k] || 0, e = S.ENEMIES[k];
      const name = e ? e.name : S.BOSS_NAMES[k] || k;
      if (!n) return { label: '???', right: '', info: 'Not met yet.' };
      return { label: name, right: `${n} beaten`, info: (e ? `HP ${e.hp}  ATK ${e.atk}  DEF ${e.def}. ` : '') + (S.FOE_LORE[k] || '') };
    }),
  });
}
function openCodex() {
  const s = g.save;
  pushMenu({
    title: 'Item codex', wide: true,
    rows: () => S.CODEX.map((k) => {
      const it = S.ITEMS[k] || S.ITEMS[Object.keys(S.ITEMS).find((x) => S.codexKey(x) === k)];
      if (!s.found?.[k]) return { label: '???', info: 'Not found yet.' };
      const nm = it.name.replace(/ \(\d+\)$/, '');
      return { label: nm, right: s.donated?.[k] ? 'donated' : '', info: it.desc || '' };
    }),
  });
}
function openAchievements() {
  const s = g.save;
  pushMenu({
    title: 'Achievements', wide: true,
    rows: () => S.ACHIEVEMENTS.map((a) => ({ label: s.ach?.[a.id] ? a.name : '???', right: s.ach?.[a.id] ? `day ${s.ach[a.id]}` : '', info: a.desc })),
  });
}
function openDonate(back) {
  const s = g.save;
  pushMenu({
    title: "Donate to Orrin's collection", wide: true,
    info: 'Orrin keeps one of everything. Gifts at 5, 15, 30 and 45 donations.',
    rows: () => {
      const rows = s.bag.map((k, i) => ({ k, i })).filter(({ k }) => !s.donated?.[S.codexKey(k)]).map(({ k, i }) => ({
        label: S.ITEMS[k].name, info: S.ITEMS[k].desc || '',
        fn: () => {
          const r = S.donate(g, i); if (!r || r.already) return;
          sfx('sting_victory', 0.35);
          g.log.push(`Orrin adds the ${S.ITEMS[r.key]?.name || 'find'} to his shelves. (${r.count})`);
          if (r.reward) g.log.push(`Orrin gives you ${S.article(S.ITEMS[r.reward].name)} as thanks!`);
          persist(); fixSel();
        },
      }));
      return rows.length ? rows : [{ label: 'Nothing new to donate', fn: () => { popUi(); if (back) back(); } }];
    },
  });
}
function openStatus() {
  const s = g.save;
  pushMenu({
    title: 'Status',
    rows: [
      { label: `Ember  Lv ${s.level}`, right: `${s.xp}/${S.xpForLevel(s.level)} XP` },
      { label: 'HP', right: `${g.hero.hp}/${g.hero.maxhp}` },
      { label: 'Attack / Defense', right: `${g.hero.atk} / ${g.hero.def}` },
      { label: 'Gear', right: [s.gear.claw, s.gear.amulet].filter(Boolean).map((k) => S.ITEMS[k].name).join(', ') || 'none' },
      { label: 'Belly', right: `${g.hunger}%` },
      { label: 'Gold', right: `${s.gold}G` },
      { label: 'Lumi HP / SP', right: `${g.lumi.hp}/${g.lumi.maxhp}  ${s.lumi.sp}/${s.lumi.maxsp}` },
      { label: 'Deepest floor', right: s.best ? `${s.best}F` : 'none yet' },
    ],
    wide: true,
  });
}
function openSettings() {
  const tog = (k, label) => ({ label, right: () => (settings[k] ? 'ON' : 'OFF'), fn: () => { settings[k] = !settings[k]; saveSettings(); applySettings(); } });
  pushMenu({
    title: 'Settings',
    rows: [
      tog('music', 'Music'), { label: 'Soundtrack', right: () => (settings.soundtrack === 'muzak' ? 'Elevator' : 'Ashlantern'), info: 'Ashlantern is the game\'s own score. Elevator is the licensed track you picked first.', fn: () => { settings.soundtrack = settings.soundtrack === 'muzak' ? 'score' : 'muzak'; saveSettings(); applySettings(); } }, tog('sfx', 'Sound effects'), tog('tips', 'Tutorial tips'), { label: 'Graphics', right: () => QUALITY_NAMES[settings.quality] + (settings.quality === 'auto' ? ` (${QUALITY_NAMES[tier()]})` : ''), info: 'Low is fastest. Ultra adds soft contact shadows and full resolution.', fn: () => { const order = ['auto', 'low', 'high', 'ultra']; settings.quality = order[(order.indexOf(settings.quality) + 1) % order.length]; saveSettings(); applySettings(); } },
      { label: 'Screen', right: () => (settings.view === 'classic' ? 'Classic' : 'Full'), info: 'Full fills the screen with see-through buttons. Classic keeps the 4:3 window.', fn: () => { settings.view = settings.view === 'classic' ? 'full' : 'classic'; saveSettings(); applySettings(); buildLevel(); } },
      tog('bloom', 'Glow effects'), tog('shadows', 'Soft shadows'), tog('retro', 'Retro PS1 look'),
      { label: 'Save backup', fn: () => openSaveMenu() },
      { label: 'Start a new save', fn: () => pushMenu({ title: 'Erase your progress?', rows: [
        { label: 'Yes, start over', fn: () => { closeAllUi(); g.save = S.newSave(); persist(); S.enterTown(g, 'A fresh start.'); buildLevel(); showCard(); playMusicFor(); } },
        { label: 'No', fn: () => popUi() },
      ] }) },
    ],
  });
}
function applySettings() {
  applyQuality();
  renderer.shadowMap.enabled = settings.shadows;
  scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
  resize();
  playMusicFor();
}
function openCredits() {
  pushDialog([
    { who: 'Ashlantern', text: 'Made by Full Stack Assets. Characters, story, models, art and sound effects are original to this game.' },
    { who: 'Music', text: 'The Ashlantern score is original to this game.' },
    { who: 'Elevator track', text: '"Local Forecast - Elevator" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. creativecommons.org/licenses/by/4.0' },
    { who: 'Tech', text: 'Built with three.js (MIT License).' },
  ]);
}
function openHelp() {
  pushDialog([
    { who: 'How to play', text: 'Stick: move one tile per turn. Every step, swing or item use is one turn, then Lumi and the foes move.' },
    { who: 'How to play', text: 'ATTACK swings at the tile you face. Walking into a foe also attacks. WAIT skips a turn.' },
    { who: 'How to play', text: 'FACE then stick: turn in place. 8WAY: diagonals only. DASH: run down halls. AUTO: explore until something shows up.' },
    { who: 'How to play', text: 'BAG holds 20 items. Watch your belly % at the top right. LUMI uses her skills with SP. STAIRS takes you down when you stand on them.' },
    { who: 'How to play', text: 'On a keyboard: arrows or WASD to move, Q E Z C for diagonals, Space attack, Enter OK, Esc back, B bag, L Lumi, R wait, Shift dash, T auto, > stairs.' },
  ]);
}

function rowsOf(m) { return typeof m.rows === 'function' ? m.rows() : m.rows; }

function uiOk() {
  const m = topUi();
  if (!m) return false;
  if (m.type === 'dialog') {
    const p = m.pages[m.page];
    if (m.chars < p.text.length) { m.chars = p.text.length; return true; }
    m.page++; m.chars = 0;
    if (m.page >= m.pages.length) { ui.splice(ui.indexOf(m), 1); if (m.then) m.then(); }
    sfx('sfx_ui', 0.3);
    return true;
  }
  const rows = rowsOf(m);
  const r = rows[m.sel];
  if (r && r.fn && !r.disabled) r.fn();
  return true;
}
function uiBack() {
  const m = topUi();
  if (!m) return false;
  if (m.type === 'dialog') return uiOk();
  popUi();
  sfx('sfx_ui', 0.3);
  return true;
}
function uiMove(d) {
  const m = topUi();
  if (!m || m.type !== 'menu') return;
  const n = rowsOf(m).length;
  if (!n) return;
  m.sel = (m.sel + d + n) % n;
  sfx('sfx_step', 0.2);
}

// ------------------------------------------------------------------ input
const input = { dir: null, keys: new Set(), faceLock: false, eight: false };
let dashing = false, autoOn = false, runDir = null, runRoom = -2;
function stopRun() { runDir = null; if (autoOn) { autoOn = false; $('bAuto').classList.remove('on'); } }

const stick = $('stick'), knob = $('knob');
let stickId = null;
function stickMove(e) {
  const r = stick.getBoundingClientRect();
  let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2;
  const len = Math.hypot(x, y);
  if (len > max) { x *= max / len; y *= max / len; }
  knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  if (len < max * 0.3) { input.dir = null; return; }
  let a = Math.atan2(y, x);
  let sector;
  if (input.eight) {
    sector = Math.round((a - Math.PI / 4) / (Math.PI / 2)) * 2 + 1;
  } else sector = Math.round(a / (Math.PI / 4));
  const ang = sector * Math.PI / 4;
  input.dir = [Math.round(Math.cos(ang)), Math.round(Math.sin(ang))];
}
stick.addEventListener('pointerdown', (e) => { e.preventDefault(); unlockAudio(); stickId = e.pointerId; stick.setPointerCapture(e.pointerId); stopRun(); stickMove(e); menuRepeat = 0; });
stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
const stickUp = (e) => { if (e.pointerId !== stickId) return; stickId = null; input.dir = null; knob.style.transform = 'translate(-50%, -50%)'; };
stick.addEventListener('pointerup', stickUp);
stick.addEventListener('pointercancel', stickUp);

function bind(id, fn) {
  $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); unlockAudio(); if (started) fn(); });
}
const canAct = () => started && !ui.length && !cut && performance.now() >= busyUntil && fade.dir === 0;
bind('bOk', () => {
  if (uiOk()) return;
  if (!canAct()) return;
  if (g.mode === 'dungeon' && g.map.stairs && g.map.stairs.x === g.hero.x && g.map.stairs.y === g.hero.y) return stairsPrompt();
  if (g.mode === 'town') act(() => S.heroAttack(g)); // talk to whoever is in front
  else { const it = g.items.find((i) => i.x === g.hero.x && i.y === g.hero.y); g.log.push(it ? `${S.ITEMS[it.item]?.name || 'Gold'} is underfoot. Your bag is full.` : 'Nothing here.'); }
});
bind('bBack', () => { if (cut) return skipCut(); if (uiBack()) return; stopRun(); });
bind('bAtk', () => { if (topUi()) return uiOk(); if (canAct()) act(() => S.heroAttack(g)); });
bind('bBag', () => { if (topUi()?.title?.startsWith?.('Bag')) return popUi(); if (!ui.length) openBag(); });
bind('bWait', () => { if (canAct()) act(() => S.heroWait(g), 0.12); });
bind('bLumi', () => { if (!ui.length) openLumi(); });
bind('bStairs', () => { if (!canAct()) return; if (g.mode === 'town') { g.log.push('The dungeon is in the Lantern Tower.'); return; } act(() => S.descend(g)); });
bind('bDash', () => { dashing = !dashing; $('bDash').classList.toggle('on', dashing); });
bind('bAuto', () => {
  if (g.mode !== 'dungeon') { g.log.push('AUTO works in the dungeon.'); return; }
  autoOn = !autoOn; $('bAuto').classList.toggle('on', autoOn);
});
bind('bFace', () => { input.faceLock = !input.faceLock; $('bFace').classList.toggle('on', input.faceLock); });
bind('b8', () => { input.eight = !input.eight; $('b8').classList.toggle('on', input.eight); });
bind('bMenu', () => { if (!ui.length) openMainMenu(); else if (topUi().title === 'Menu') popUi(); });
bind('bHelp', () => { if (!ui.length) openHelp(); });
bind('bSet', () => { if (!ui.length) openSettings(); });

// tap on menus inside the game view
hud.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const m = topUi();
  if (!m) return;
  e.preventDefault();
  if (m.type === 'dialog') return uiOk();
  const r = hud.getBoundingClientRect();
  const ux = (e.clientX - r.left) * (320 / r.width), uy = (e.clientY - r.top) * (320 / r.width);
  if (!m.box) return;
  const { x, y, w, rowH, firstY, top } = m.box;
  if (ux < x || ux > x + w) return uiBack();
  const i = Math.floor((uy - firstY) / rowH) + top;
  const n = rowsOf(m).length;
  if (uy >= firstY && i >= 0 && i < n) {
    if (m.sel === i) uiOk(); else { m.sel = i; sfx('sfx_step', 0.2); }
  }
});

const KEYDIR = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
};
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (!started) { if (e.code === 'Enter' || e.code === 'Space') start(); return; }
  if (KEYDIR[e.code]) { input.keys.add(e.code); e.preventDefault(); stopRun(); if (topUi()) { const d = KEYDIR[e.code][1]; if (d) uiMove(d); } return; }
  const click = (id) => $(id).dispatchEvent(new PointerEvent('pointerdown'));
  const map = { Space: 'bAtk', Enter: 'bOk', Escape: 'bBack', KeyB: 'bBag', KeyL: 'bLumi', KeyR: 'bWait', KeyT: 'bAuto', KeyM: 'bMenu', KeyF: 'bFace', Digit8: 'b8' };
  if (map[e.code]) { e.preventDefault(); click(map[e.code]); }
  if (e.key === '>') click('bStairs');
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { dashing = true; $('bDash').classList.add('on'); }
});
window.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { dashing = false; $('bDash').classList.remove('on'); }
});
function keyDir() {
  let dx = 0, dy = 0;
  for (const k of input.keys) { dx += KEYDIR[k][0]; dy += KEYDIR[k][1]; }
  dx = Math.sign(dx); dy = Math.sign(dy);
  return dx || dy ? [dx, dy] : null;
}

let menuRepeat = 0;
function handleInput(dt) {
  const dir = input.dir || keyDir();
  const m = topUi();
  if (m) {
    if (m.type === 'menu' && input.dir && input.dir[1]) {
      menuRepeat -= dt;
      if (menuRepeat <= 0) { uiMove(input.dir[1]); menuRepeat = 0.22; }
    } else menuRepeat = 0;
    return;
  }
  if (!canAct()) return;
  if (dir) {
    if (input.faceLock) { act(() => S.heroFace(g, dir[0], dir[1])); syncViews(0); return; }
    if (input.eight && !(dir[0] && dir[1])) return;
    if (dashing && g.mode === 'dungeon') { runDir = dir; runRoom = S.roomOf(g.map, g.hero.x, g.hero.y); }
    const ox = g.hero.x, oy = g.hero.y;
    const ev = act(() => S.heroMove(g, dir[0], dir[1]), runDir ? 0.07 : g.mode === 'town' ? 0.16 : 0.15);
    if (g.hero.x === ox && g.hero.y === oy) runDir = null;
    if (!ev.length) { g.hero.face = dir; syncViews(0); }
    return;
  }
  if (runDir) {
    const stop = S.shouldStopRun(g, runRoom);
    if (stop) { runDir = null; return; }
    const ox = g.hero.x, oy = g.hero.y;
    act(() => S.heroMove(g, runDir[0], runDir[1]), 0.07);
    if (g.hero.x === ox && g.hero.y === oy) runDir = null;
    return;
  }
  if (autoOn) {
    const d = S.autoDir(g);
    if (!d) {
      stopRun();
      g.log.push(S.visibleEnemies(g).length ? 'Something is nearby!' : g.map.stairs && g.hero.x === g.map.stairs.x && g.hero.y === g.map.stairs.y ? 'Here are the stairs.' : 'Nowhere left to explore.');
      return;
    }
    act(() => S.heroMove(g, d[0], d[1]), 0.08);
  }
}

// ------------------------------------------------------------------ HUD drawing
let logShown = 0, msg = null, achShow = null;
function outlined(text, x, y, font, fill, align = 'left', lw = 3) {
  ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
function metalGrad(y0, y1) {
  const gr = ctx.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#dfe3ec'); gr.addColorStop(1, '#9aa2b4');
  return gr;
}
function portrait(x, y) {
  ctx.save();
  ctx.translate(x + 12, y + 12);
  ctx.fillStyle = '#4b4c57'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2652b'; ctx.beginPath(); ctx.arc(0, 4, 6.5, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#a8322a'; ctx.fillRect(-8, 2, 16, 2.5);
  ctx.fillStyle = '#c9572a'; ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(0, -15); ctx.lineTo(3, -9); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-3.5, -2, 1.6, 0, 7); ctx.arc(3.5, -2, 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2420'; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(0, 3.5); ctx.lineTo(2, 0); ctx.fill();
  ctx.strokeStyle = '#ffe0a8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function panel(x, y, w, h) {
  const r = 6;
  ctx.save();
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(46,64,170,0.95)'); gr.addColorStop(1, 'rgba(10,16,70,0.95)');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = gr; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#eceef6'; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, r - 2); ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(160,170,230,0.8)'; ctx.stroke();
  ctx.restore();
}
function wrap(text, maxW, font) {
  ctx.font = font;
  const words = text.split(' '); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
const BIG = 'italic 900 17px "Arial Black", "Helvetica Neue", Arial, sans-serif';
const MID = '700 9.5px "Helvetica Neue", Arial, sans-serif';
const DLG = '700 11.5px "Helvetica Neue", Arial, sans-serif';

function drawHud(now, dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, hud.width, hud.height);
  if (!started) return;
  ctx.setTransform(hudScale, 0, 0, hudScale, 0, 0);
  const h = g.hero;
  if (cut) { drawCutHud(now, dt); return; }
  // top stats
  ctx.save(); ctx.translate(0, HT);
  portrait(3, 3);
  const gy = 21;
  const grad = metalGrad(6, 22);
  let x = 30;
  if (g.mode === 'dungeon') { outlined(`${g.depth}F`, x, gy, BIG, grad); x += ctx.measureText(`${g.depth}F`).width + 8; }
  outlined('Lv', x, gy, 'italic 900 12px "Arial Black", Arial, sans-serif', grad); x += 15;
  outlined(String(g.save.level), x, gy, BIG, grad); x += ctx.measureText(String(g.save.level)).width + 9;
  outlined('HP', x, gy, 'italic 900 12px "Arial Black", Arial, sans-serif', grad); x += 22;
  const low = h.hp <= h.maxhp / 4;
  outlined(`${Math.max(0, h.hp)}/${h.maxhp}`, x, gy, BIG, low ? '#ff6a5a' : grad);
  // hp bar
  let sx0 = 154;
  for (const k of Object.keys(h.st || {})) {
    const label = S.STATUS_NAMES[k] || k;
    ctx.font = '700 7px "Helvetica Neue", Arial, sans-serif';
    const w = ctx.measureText(label).width + 6;
    ctx.fillStyle = { sleep: '#6a4ab0', burn: '#c0501a', slow: '#2a8a7a', confuse: '#a08a1a', kindle: '#c07a10' }[k] || '#555';
    ctx.beginPath(); ctx.roundRect(sx0, 21, w, 9, 3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(label, sx0 + 3, 28);
    sx0 += w + 3;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(30, 24, 120, 3);
  ctx.fillStyle = low ? '#ff5a4a' : '#7aff8a'; ctx.fillRect(30, 24, 120 * Math.max(0, h.hp) / h.maxhp, 3);
  if (g.mode === 'dungeon') {
    const L = g.lumi;
    outlined(`Lumi ${L.down ? '--' : L.hp}   ${g.save.gold}G   ${g.save.lumi.sp}/${g.save.lumi.maxsp}`, 30, 37, MID, '#a8c4ff', 'left', 2.5);
    outlined(`${g.hunger}%`, 316, gy, BIG, g.hunger <= 20 ? '#ffb05a' : grad, 'right');
    drawMinimap();
  } else {
    outlined(`${g.save.gold}G`, 30, 37, MID, '#ffe08a', 'left', 2.5);
    const c = S.calendar(g.save);
    const wx = { clear: c.clock === 'evening' ? 'Clear night' : 'Sunny', rain: 'Rain', storm: 'Storm', fog: 'Fog', snow: 'Snow' }[c.weather];
    outlined(`${c.seasonName} ${c.sday}  ${c.weekday}`, 316, 21, MID, '#ffffff', 'right', 2.5);
    outlined(`${c.clock === 'evening' ? 'Evening' : 'Morning'} · ${wx}`, 316, 33, '700 9px "Helvetica Neue", Arial, sans-serif', '#c8d4ff', 'right', 2.5);
  }
  drawObjective();
  drawBossBar();
  ctx.restore();
  // popups
  for (const p of popups) {
    const k = (now - p.t0) / 900;
    if (k > 1) continue;
    const v = new THREE.Vector3(p.x, 1.0 + k * 0.6, p.z).project(camera);
    const sx = (v.x + 1) / 2 * 320, sy = (1 - v.y) / 2 * H;
    ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
    outlined(p.text, sx, sy, 'italic 900 13px "Arial Black", Arial, sans-serif', p.color, 'center', 3);
    ctx.globalAlpha = 1;
  }
  popups = popups.filter((p) => now - p.t0 < 900);
  // spark bolts
  for (const b of bolts) {
    const k = (now - b.t0) / 220;
    if (k > 1) continue;
    const p = b.a.clone().lerp(b.b, k).project(camera);
    const sx = (p.x + 1) / 2 * 320, sy = (1 - p.y) / 2 * H;
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 9);
    const tint = { stone: ['235,230,220', '170,160,150'], gustwand: ['220,245,255', '120,200,255'], dozewand: ['240,225,255', '170,130,255'], mirewand: ['225,255,235', '100,220,160'] }[b.color];
    if (tint) { gr.addColorStop(0, `rgba(${tint[0]},1)`); gr.addColorStop(0.4, `rgba(${tint[1]},0.8)`); gr.addColorStop(1, `rgba(${tint[1]},0)`); }
    else if (b.color === 'spore') { gr.addColorStop(0, 'rgba(255,230,255,1)'); gr.addColorStop(0.4, 'rgba(210,120,200,0.8)'); gr.addColorStop(1, 'rgba(160,60,140,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.4, 'rgba(255,200,60,0.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); }
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fill();
  }
  bolts = bolts.filter((b) => now - b.t0 < 220);
  for (const b of blasts) {
    const k = (now - b.t0) / 450;
    if (k > 1) continue;
    const p = new THREE.Vector3(b.x, 0.4, b.z).project(camera);
    const sx = (p.x + 1) / 2 * 320, sy = (1 - p.y) / 2 * H;
    const r = (b.big ? 60 : 18) * (0.3 + k);
    const c = b.color === 'sleep' ? '176,138,255' : b.color === 'slow' ? '106,224,192' : '255,160,60';
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    gr.addColorStop(0, `rgba(255,255,230,${0.9 * (1 - k)})`); gr.addColorStop(0.5, `rgba(${c},${0.6 * (1 - k)})`); gr.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
  }
  blasts = blasts.filter((b) => now - b.t0 < 450);
  // message bar
  if (g.log.length > logShown) { msg = { lines: g.log.slice(Math.max(logShown, g.log.length - 2)), t0: now }; logShown = g.log.length; if (g.log.length > 200) { g.log.splice(0, 100); logShown = g.log.length; } }
  if (msg && now - msg.t0 < 3800 && !ui.length) {
    const a = Math.min(1, (3800 - (now - msg.t0)) / 400);
    ctx.globalAlpha = a;
    const bh = 6 + msg.lines.length * 12;
    ctx.fillStyle = 'rgba(8,8,12,0.72)'; ctx.fillRect(0, HB - bh, 320, bh);
    ctx.font = '600 9.5px Menlo, "DejaVu Sans Mono", monospace'; ctx.textAlign = 'left';
    msg.lines.forEach((l, i) => { ctx.fillStyle = '#e8f0d8'; ctx.fillText(l, 6, HB - bh + 13 + i * 12); });
    ctx.globalAlpha = 1;
  }
  drawTail(now, dt);
}

function drawTail(now, dt) {
  // dialogs and menus
  for (const m of ui) {
    if (m.type === 'dialog') drawDialog(m, dt);
    else drawMenu(m);
  }
  // title card
  if (titleCard) {
    const k = (now - titleCard.t0) / 2200;
    if (k > 1) titleCard = null;
    else {
      const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, HB / 2 - 26, 320, 46);
      outlined(titleCard.big, 160, HB / 2 - 2, 'italic 700 18px Georgia, "Times New Roman", serif', '#ffe2a8', 'center');
      outlined(titleCard.small, 160, HB / 2 + 14, '700 11px "Helvetica Neue", Arial, sans-serif', '#ffffff', 'center');
      ctx.globalAlpha = 1;
    }
  }
  // achievement banner
  if (!achShow && achQueue.length) { achShow = { a: achQueue.shift(), t0: now }; sfx('sting_victory', 0.3); }
  if (achShow) {
    const k = (now - achShow.t0) / 3200;
    if (k > 1) achShow = null;
    else {
      const a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
      ctx.globalAlpha = a;
      const y = HT + 30 - (k < 0.1 ? (1 - k / 0.1) * 16 : 0);
      ctx.fillStyle = 'rgba(20,14,6,0.82)'; ctx.fillRect(70, y, 180, 30);
      ctx.strokeStyle = '#ffcf70'; ctx.lineWidth = 1; ctx.strokeRect(70.5, y + 0.5, 179, 29);
      outlined('★ Achievement', 160, y + 11, '700 8px "Helvetica Neue", Arial, sans-serif', '#ffcf70', 'center');
      outlined(achShow.a.name, 160, y + 24, 'italic 700 11px Georgia, "Times New Roman", serif', '#ffffff', 'center');
      ctx.globalAlpha = 1;
    }
  }
  if (fade.a > 0) { ctx.fillStyle = `rgba(0,0,0,${fade.a})`; ctx.fillRect(0, 0, 320, H); }
}

function drawMinimap() {
  const map = g.map;
  const s = 1.45;
  const mw = map.w * s, mh = map.h * s;
  const ox = 318 - mw, oy = 27;
  ctx.save();
  ctx.globalAlpha = 0.85;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const i = y * map.w + x;
    if (!g.seen[i] || map.tiles[i] !== S.FLOOR) continue;
    ctx.fillStyle = map.roomAt[i] >= 0 ? 'rgba(96,104,210,0.85)' : 'rgba(80,88,180,0.8)';
    ctx.fillRect(ox + x * s, oy + y * s, s + 0.15, s + 0.15);
  }
  const dot = (x, y, c, r = 1.1) => { ctx.fillStyle = c; ctx.fillRect(ox + x * s + s / 2 - r, oy + y * s + s / 2 - r, r * 2, r * 2); };
  if (map.stairs && g.seen[map.stairs.y * map.w + map.stairs.x]) { ctx.strokeStyle = '#9ff0ff'; ctx.lineWidth = 0.8; ctx.strokeRect(ox + map.stairs.x * s - 0.4, oy + map.stairs.y * s - 0.4, s + 0.8, s + 0.8); }
  for (const it of g.items) if (g.seen[it.y * map.w + it.x]) dot(it.x, it.y, '#7aff9a', 0.8);
  for (const e of g.enemies) if (S.inView(g, e.x, e.y)) dot(e.x, e.y, '#ff5a5a', 1.0);
  if (!g.lumi.down) dot(g.lumi.x, g.lumi.y, '#ffb24a', 1.0);
  if (Math.floor(performance.now() / 300) % 2) dot(g.hero.x, g.hero.y, '#ffffff', 1.3);
  ctx.restore();
}

function drawDialog(m, dt) {
  const p = m.pages[m.page];
  if (!p) return;
  m.chars = Math.min(p.text.length, m.chars + dt * 55);
  const x = 10, w = 300, hgt = 70, y = HB - hgt - 8;
  panel(x, y, w, hgt);
  let ty = y + 17;
  if (p.who) { outlined(p.who, x + 10, ty, DLG, '#ffffff', 'left', 2); ty += 14; }
  const lines = wrap(p.text, w - 22, DLG);
  let left = Math.floor(m.chars);
  for (const l of lines) {
    if (left <= 0) break;
    const part = l.slice(0, left);
    left -= l.length + 1;
    outlined(p.who ? `${part}` : part, x + 10, ty, DLG, '#ffffff', 'left', 2);
    ty += 14;
  }
  if (m.chars >= p.text.length && Math.floor(performance.now() / 350) % 2) {
    ctx.fillStyle = '#ffe070';
    ctx.beginPath(); ctx.moveTo(x + w - 18, y + hgt - 13); ctx.lineTo(x + w - 10, y + hgt - 13); ctx.lineTo(x + w - 14, y + hgt - 8); ctx.fill();
  }
}

function drawMenu(m) {
  const rows = rowsOf(m);
  const title = typeof m.title === 'function' ? m.title() : m.title;
  const rowH = 15, maxRows = Math.max(3, Math.floor((HB - HT - 60) / rowH));
  const w = m.wide ? 220 : 170;
  const vis = Math.min(rows.length, maxRows);
  if (m.sel >= m.top + vis) m.top = m.sel - vis + 1;
  if (m.sel < m.top) m.top = m.sel;
  const sel = rows[m.sel];
  const info = (sel && sel.info) || m.info;
  const hgt = 26 + vis * rowH + (info ? 28 : 6);
  const x = (320 - w) / 2, y = Math.max(HT + 8, HT + (HB - HT - hgt) / 2);
  panel(x, y, w, hgt);
  outlined(title, x + 10, y + 16, DLG, '#ffe8a8', 'left', 2);
  const firstY = y + 22;
  for (let i = 0; i < vis; i++) {
    const r = rows[m.top + i];
    const ry = firstY + i * rowH;
    if (m.top + i === m.sel) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 6, ry, w - 12, rowH - 1);
      ctx.fillStyle = '#ffe070'; ctx.beginPath(); ctx.moveTo(x + 9, ry + 3); ctx.lineTo(x + 15, ry + 7); ctx.lineTo(x + 9, ry + 11); ctx.fill();
    }
    const col = r.disabled ? '#8a90b0' : '#ffffff';
    outlined(r.label, x + 19, ry + 11, DLG, col, 'left', 2);
    const right = typeof r.right === 'function' ? r.right() : r.right;
    if (right) outlined(right, x + w - 10, ry + 11, DLG, col, 'right', 2);
  }
  if (rows.length > vis) {
    ctx.fillStyle = '#c8d0ff';
    if (m.top > 0) ctx.fillText('▲', x + w - 16, firstY - 2);
    if (m.top + vis < rows.length) ctx.fillText('▼', x + w - 16, firstY + vis * rowH + 8);
  }
  if (info) {
    const lines = wrap(info, w - 20, '600 9.5px "Helvetica Neue", Arial, sans-serif');
    lines.slice(0, 2).forEach((l, i) => outlined(l, x + 10, firstY + vis * rowH + 12 + i * 11, '600 9.5px "Helvetica Neue", Arial, sans-serif', '#c8d4ff', 'left', 2));
  }
  m.box = { x, y, w, rowH, firstY, top: m.top };
}


// ------------------------------------------------------------------ cutscenes
let cut = null;
const cutCam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fromPos: new THREE.Vector3(), fromLook: new THREE.Vector3(), toPos: new THREE.Vector3(), toLook: new THREE.Vector3(), t: 1, dur: 1 };
function followCam() {
  const h = g.hero;
  const off = g.map.interior ? [0, 6.4, 6.6] : g.mode === 'town' ? [0, 8.4, 8.0] : [0, 7.2, 6.2];
  return { pos: [h.x + off[0], off[1], h.y + off[2]], look: [h.x, 0.3, h.y + 0.4] };
}
function camTo(pos, look, dur) {
  cutCam.fromPos.copy(cutCam.pos); cutCam.fromLook.copy(cutCam.look);
  cutCam.toPos.set(...pos); cutCam.toLook.set(...look);
  cutCam.dur = Math.max(0.0001, dur); cutCam.t = dur > 0 ? 0 : 1;
  if (dur <= 0) { cutCam.pos.copy(cutCam.toPos); cutCam.look.copy(cutCam.toLook); }
}
function runCut(steps, done) {
  stopRun(); closeAllUi();
  cutCam.pos.copy(camera.position); cutCam.look.copy(camLook); cutCam.t = 1;
  cut = { steps, i: -1, wait: 0, done, letter: 0, waitingDialog: false, fadeDir: 0, fadeDur: 1 };
  nextStep();
}
function nextStep() {
  while (cut) {
    cut.i++;
    const st = cut.steps[cut.i];
    if (!st) return endCut();
    cut.wait = 0; cut.waitingDialog = false;
    if (st.fn) { st.fn(); continue; }
    if (st.card) { titleCard = { big: st.card.big, small: st.card.small, t0: performance.now() }; continue; }
    if (st.camFollow) { const f = followCam(); camTo(f.pos, f.look, st.dur ?? 1); cut.wait = st.dur ?? 1; return; }
    if (st.cam) { camTo(st.cam, st.look, st.dur ?? 1.5); if (st.wait === false) continue; cut.wait = st.dur ?? 1.5; return; }
    if (st.say) { cut.waitingDialog = true; pushDialog(st.say, () => { if (cut) { cut.waitingDialog = false; nextStep(); } }); return; }
    if (st.fade) { cut.fadeDir = st.fade === 'out' ? 1 : -1; cut.fadeDur = st.dur ?? 0.8; cut.wait = cut.fadeDur; return; }
    if (st.wait !== undefined) { cut.wait = st.wait; return; }
  }
}
function updateCut(dt) {
  cut.letter = Math.min(1, cut.letter + dt * 2.5);
  if (cutCam.t < 1) {
    cutCam.t = Math.min(1, cutCam.t + dt / cutCam.dur);
    const e = ease(cutCam.t);
    cutCam.pos.lerpVectors(cutCam.fromPos, cutCam.toPos, e);
    cutCam.look.lerpVectors(cutCam.fromLook, cutCam.toLook, e);
  }
  if (cut.fadeDir) {
    fade.a = Math.min(1, Math.max(0, fade.a + cut.fadeDir * dt / cut.fadeDur));
    if ((cut.fadeDir > 0 && fade.a >= 1) || (cut.fadeDir < 0 && fade.a <= 0)) cut.fadeDir = 0;
  }
  if (!cut.waitingDialog && cut.wait > 0) {
    cut.wait -= dt;
    if (cut.wait <= 0) nextStep();
  }
}
function applyCutCamera() {
  camera.position.copy(cutCam.pos);
  camera.lookAt(cutCam.look);
  camTarget.set(g.hero.x, 0, g.hero.y);
  sun.position.set(cutCam.look.x - 5, 12, cutCam.look.z + 6);
  sun.target.position.copy(cutCam.look);
  rim.position.set(cutCam.look.x + 2, 5, cutCam.look.z - 8);
  rim.target.position.copy(cutCam.look);
}
function endCut() {
  const c = cut;
  cut = null;
  if (c && c.fadeDir) fade.a = 0;
  const h = views.get(0);
  if (h) camTarget.set(h.x, 0, h.z);
  if (c && c.done) c.done();
}
function skipCut() {
  if (!cut) return;
  const rest = cut.steps.slice(cut.i + 1);
  closeAllUi();
  const c = cut;
  cut = null;
  for (const st of rest) if (st.fn && st.keep) st.fn();
  fade.a = 0;
  cut = c; endCut();
}
function drawCutHud(now, dt) {
  const bar = 26 * (cut ? cut.letter : 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 320, bar + HT * (cut ? cut.letter : 0)); ctx.fillRect(0, HB - bar, 320, H - HB + bar);
  if (cut && !ui.length && cut.letter >= 1) outlined('BACK to skip', 314, HT + 16, '600 8px "Helvetica Neue", Arial, sans-serif', 'rgba(255,255,255,0.6)', 'right', 2);
  drawTail(now, dt);
}

// ------------------------------------------------------------------ story beats
function introCut() {
  introLampOn = true; setTowerLamp(true);
  runCut([
    { cam: [6, 10, 34], look: [13, 1, 10], dur: 0 },
    { fn: () => { fade.a = 1; } },
    { fade: 'in', dur: 1.4 },
    { cam: [26, 8, 28], look: [14, 1, 9], dur: 9, wait: false },
    { say: [{ who: '', text: 'Ashvale sits at the edge of the Hollow, a little valley kept warm by its lanterns.' }] },
    { say: [{ who: '', text: 'Every one of those lanterns draws its light from a single great flame, burning deep beneath the Lantern Tower.' }] },
    { cam: [19.5, 5.5, 23], look: [19.5, 6.2, 13.5], dur: 2.5 },
    { wait: 0.6 },
    { fn: () => { introLampOn = false; setTowerLamp(false); sfx('sfx_faint', 0.6); }, keep: true },
    { wait: 1.4 },
    { say: [{ who: '', text: 'Last night, that flame went out.' }] },
    { fade: 'out', dur: 1.0 },
    { fn: () => { introLampOn = false; S.enterInterior(g, 'home'); g.lumi.x = 4; g.lumi.y = 5; buildLevel(); playMusicFor(); }, keep: true },
    { cam: [3.6, 3.4, 7.6], look: [3, 0.4, 3], dur: 0 },
    { fade: 'in', dur: 1.0 },
    { fn: () => popup(0, 'z z z', '#c8d4ff') },
    { wait: 1.4 },
    { say: [{ who: 'Lumi', text: 'Ember! Ember, wake up!' }] },
    { fn: () => { popup(0, '!', '#ffe070'); sfx('sfx_ui', 0.6); g.lumi.x = 4; g.lumi.y = 4; syncViews(0.6); } },
    { wait: 0.7 },
    { say: [
      { who: 'Lumi', text: 'The great flame under the tower went out last night. Every lantern in Ashvale is going cold.' },
      { who: 'Lumi', text: "Somebody has to go down into the Hollow and relight it... and I'm a lantern, so I'm pretty sure that somebody is us." },
      { who: 'Lumi', text: "Let's get moving! Use the stick to walk. The door is at the bottom of the room." },
    ] },
    { camFollow: true, dur: 1.0 },
  ], () => { g.save.seen.intro = true; g.save.tut.step = 0; persist(); showCard(); hint(['stick'], 5); });
}

function onEnterInterior(id) {
  const t = g.save.tut.step;
  if (id === 'tower' && !g.save.seen.tower) {
    const c = [5, 0.4, 3];
    runCut([
      { cam: [5, 4.5, 9], look: c, dur: 0 },
      { cam: [9.5, 4, 6], look: c, dur: 3, wait: false },
      { say: [
        { who: 'Lumi', text: "This is the Lantern Tower. That stairwell spirals all the way down into the Hollow." },
        { who: 'Lumi', text: 'The great flame is at the very bottom: past Lantern Hollow, the Crystal Depths and the Ember Sanctuary. Ten floors in all.' },
        { who: 'Lumi', text: "Step onto the glowing stairwell when you're ready. I'll be right behind you." },
      ] },
      { camFollow: true, dur: 1 },
    ], () => { g.save.seen.tower = true; persist(); });
  } else if (id === 'shop' && t === 1) {
    pushDialog([{ who: 'Lumi', text: "There's Bram behind the counter. Walk up to the counter, face him, and tap OK to talk." }], () => hint(['bOk'], 6));
  }
}
function onExitInterior() {
  if (g.save.tut.step === 0) {
    g.save.tut.step = 1; persist();
    pushDialog([{ who: 'Lumi', text: "Brr, it's cold out here already. Let's see Bram first. His shop is the one with the blue roof, up north. Follow the yellow arrow!" }]);
  }
}
function onFloorEnter() {
  const d = g.depth, t = g.save.tut;
  if (g.map.boss) return bossIntroCut();
  if (S.sideRun(g) && S.sideRun(g).id === 'deep') {
    if (d === 1) setTimeout(() => pushDialog([{ who: 'Lumi', text: "The Endless Deep. No bottom, as far as anyone knows. It gets meaner every floor. Let's see how far we get!" }]), 500);
    else if (d % 10 === 0) setTimeout(() => pushDialog([{ who: 'Lumi', text: `${d} floors down! Nobody's been this deep before.` }]), 500);
    return;
  }
  if (S.sideRun(g)) {
    if (d === 1) setTimeout(() => pushDialog([{ who: 'Lumi', text: "The Sunken Well. Level 1 again and nothing in the bag... we'll have to live off what we find. Stay sharp!" }]), 500);
    else if (d === 6 || d === 11) setTimeout(() => pushDialog([{ who: 'Lumi', text: d === 6 ? 'The walls are turning to crystal down here. Foes are getting tougher.' : "It's getting hot. The bottom can't be far now." }]), 500);
    return;
  }
  if (d === 1 && t.step === 2) {
    t.step = 3; persist();
    setTimeout(() => pushDialog([
      { who: 'Lumi', text: "We're in! This is Lantern Hollow. Somewhere on this floor are stairs going down. Let's find them." },
      { who: 'Lumi', text: "Down here everything is turn-based. When you take a step, everyone else takes a step too, so take your time." },
      { who: 'Lumi', text: 'The map in the top right fills in as we explore. Your belly % is right above it.' },
    ]), 600);
    return;
  }
  if (d === 2 && t.step === 3) {
    t.step = 9; persist();
    setTimeout(() => pushDialog([{ who: 'Lumi', text: "Nice work! You've got the basics. From here on it's floors, foes and finding the flame. I'll still chime in with tips now and then." }]), 600);
    return;
  }
  if ((d === 4 || d === 7) && !g.save.seen['area' + d]) return areaCut(d);
}
function areaCut(d) {
  const h = [g.hero.x, 0.5, g.hero.y];
  const ring = (a, r = 4.2, y = 3) => [h[0] + Math.sin(a) * r, y, h[2] + Math.cos(a) * r];
  const line = d === 4 ? 'Whoa... the walls are glowing. These are the Crystal Depths. The cold in here makes my flame flicker.' : "It's so warm... this is the Ember Sanctuary. The great flame has to be close now.";
  runCut([
    { cam: ring(0.0), look: h, dur: 0 },
    { cam: ring(1.6), look: h, dur: 2.2 },
    { card: { big: S.areaFor(d).name, small: `${d}F` } },
    { cam: ring(3.2), look: h, dur: 2.2 },
    { say: [{ who: 'Lumi', text: line }] },
    { camFollow: true, dur: 1 },
  ], () => { g.save.seen['area' + d] = true; persist(); });
}
const BOSS_LINES = {
  3: ["That's the Hollow Warden! It's guarding the way down.", "Careful, it calls for help when it gets angry. My Flare can hit everything next to us at once!"],
  6: ['A Crystal Sentinel... it is made of the same crystal as the walls.', 'Hit it hard and keep your HP up. Glow is ready whenever you need it!'],
  10: ['The Ember Ashhorn! It is sitting right on top of the great flame.', "This is it, Ember. Let's do this together!"],
};
function bossIntroCut() {
  const b = g.enemies.find((e) => e.boss);
  if (!b) return;
  const first = !g.save.seen['boss' + g.depth];
  const bp = [b.x, 0.8, b.y];
  const lines = BOSS_LINES[g.depth] || ['Here it comes!'];
  runCut([
    { cam: [g.hero.x, 6, g.hero.y + 6], look: [g.hero.x, 0.4, g.hero.y], dur: 0 },
    { cam: [b.x + 1.5, 2.2, b.y + 4.2], look: bp, dur: 2.2 },
    { fn: () => { const v = views.get(b.id); if (v) v.roarT = 1.2; sfx('sfx_hurt', 0.8); } },
    { card: { big: b.name, small: `${g.depth}F` } },
    { wait: 1.6 },
    { say: (first ? lines : [lines[lines.length - 1]]).map((text) => ({ who: 'Lumi', text })) },
    { camFollow: true, dur: 1.2 },
  ], () => { g.save.seen['boss' + g.depth] = true; persist(); });
}
function bossDefeated(e) {
  if (g.map.stairs && !stairsView) placeStairs();
  setTimeout(playMusicFor, 400);
  sfx('sting_victory', 0.8);
  const last = g.depth >= S.lastFloor(g), arc = S.sideRun(g) && S.sideRun(g).id === 'archive';
  pushDialog([{ who: 'Lumi', text: last && arc ? 'The Keeper is gone. The stairs lead back up into the light. Let\'s go home, Ember!' : last ? "It's down! The great flame is right below us. Take the stairs, Ember!" : `We beat the ${e.name}! Look, the way down just opened up.` }]);
}
function endingCut() {
  runCut([
    { fade: 'out', dur: 1.2 },
    { fn: () => { g.save.cleared = true; g.save.chapterSeen = 3; S.enterTown(g, null); persist(); buildLevel(); playMusicFor(); setTowerLamp(false); }, keep: true },
    { cam: [19.5, 4, 26], look: [19.5, 6.5, 13.5], dur: 0 },
    { fade: 'in', dur: 1.2 },
    { wait: 1.0 },
    { fn: () => { setTowerLamp(true); sfx('sting_victory', 0.8); } },
    { wait: 1.6 },
    { say: [{ who: '', text: 'Deep below the tower, the great flame roared back to life.' }, { who: '', text: 'One by one, the lanterns of Ashvale lit up again.' }] },
    { cam: [13, 9, 27], look: [13, 0, 10], dur: 4 },
    { say: [
      { who: 'Old Orrin', text: "Hoo! I haven't seen the valley this bright in years. Well done, young Ember. Well done, Lumi." },
      { who: 'Lumi', text: 'We make a pretty good team, huh? ...Hey, I bet the Hollow still has a few secrets left.' },
    ] },
    // credits roll over a slow tour of the relit town
    { cam: [6, 5, 20], look: [5, 1, 4], dur: 4 },
    { card: { big: 'Ember & Lumi', small: 'starring' } },
    { wait: 2.6 },
    { cam: [20, 5, 14], look: [19.5, 1, 3], dur: 4 },
    { card: { big: 'Bram · Old Orrin · Tilly', small: 'with' } },
    { wait: 2.6 },
    { card: { big: 'Marlo · Dibble · Wren', small: 'and' } },
    { wait: 2.6 },
    { cam: [12, 7, 22], look: [12.5, 0.5, 9.5], dur: 4 },
    { card: { big: 'Full Stack Assets', small: 'made by' } },
    { wait: 2.6 },
    { card: { big: 'Local Forecast - Elevator', small: 'music by Kevin MacLeod (CC BY 4.0)' } },
    { wait: 2.8 },
    { cam: [19.5, 3.5, 24], look: [19.5, 7, 13.5], dur: 3 },
    { card: { big: 'Thanks for playing', small: 'Ashlantern' } },
    { wait: 2.6 },
    { say: [{ who: 'Lumi', text: "Ember... Orrin says there's a way down past the great flame now. The Endless Deep. Want to see how far it goes?" }] },
    { camFollow: true, dur: 1.2 },
  ], () => openCredits());
}

// ------------------------------------------------------------------ tutorial
function hint(ids, secs = 6) {
  for (const id of ids) {
    const el = $(id);
    if (!el) continue;
    el.classList.add('hint');
    setTimeout(() => el.classList.remove('hint'), secs * 1000);
  }
}
function tutorialTick() {
  const t = g.save.tut;
  if (t.step === 0 && g.mode === 'town' && !g.map.interior) { t.step = 1; persist(); }
  if (!settings.tips || g.mode !== 'dungeon') return;
  const tip = (key, text, ids) => {
    if (t.tips[key]) return false;
    t.tips[key] = true; persist();
    pushDialog([{ who: 'Lumi', text }], () => ids && hint(ids, 6));
    return true;
  };
  const vis = S.visibleEnemies(g).filter((e) => !e.boss);
  if (vis.length && tip('foe', `A ${vis[0].name}! Face it and tap ATTACK, or just walk into it. Every swing takes one turn.`, ['bAtk'])) return;
  if (g.items.some((i) => S.inView(g, i.x, i.y)) && tip('item', 'Something shiny! Walk onto items to pick them up. They go into your BAG.', ['bBag'])) return;
  if (g.map.stairs && S.inView(g, g.map.stairs.x, g.map.stairs.y) && tip('stairs', 'Those glowing steps are the stairs. Stand on them and tap STAIRS to go down.', ['bStairs'])) return;
  if (g.hunger <= 60 && tip('belly', "See the % at the top right? That's your belly. It drops as you walk. Eat a Seed Bun from your BAG before it hits zero.", ['bBag'])) return;
  if (g.hero.hp < g.hero.maxhp * 0.5 && tip('hurt', "You're hurt! Tap LUMI and pick Glow, or drink an Ember Tonic from your BAG. WAIT heals you slowly too.", ['bLumi', 'bBag'])) return;
  if (S.roomOf(g.map, g.hero.x, g.hero.y) < 0 && tip('corridor', 'Long corridor! Turn on DASH to run, or AUTO to explore until something shows up.', ['bDash', 'bAuto'])) return;
  if ((g.map.traps || []).some((t) => t.seen) && tip('trap', 'A trap! Traps hide in rooms until someone steps on them. Once you spot one, walk around it. My Beacon shows them all.', ['bLumi'])) return;
  if (Object.keys(g.hero.st || {}).some((k) => k !== 'kindle') && tip('status', "You've got a status effect, see the tag next to your HP. A Clear Herb from Bram fixes all of them.", ['bBag'])) return;
  if (vis.some((e) => e.kind === 'moth') && tip('moth', "Careful, a Pilfer Moth! It steals items and flies off. Beat it and it drops what it took.", ['bAtk'])) return;
  if (g.save.bag.some((k) => S.ITEMS[k].kind === 'shot' || S.ITEMS[k].kind === 'wand') && tip('aim', 'Stones and wands fly straight ahead, so face the foe first. Tap FACE, then tilt the stick to aim without moving.', ['bFace'])) return;
  if (g.save.bag.some((k) => S.isGear(k)) && tip('gear', 'You found some gear! Open your BAG and pick Equip. Bram can sharpen claws and polish charms in town.', ['bBag'])) return;
  if (g.depth >= 2 && tip('face', 'Pro tip: tap FACE, then tilt the stick to turn without stepping. 8WAY locks the stick to diagonals.', ['bFace', 'b8'])) return;
  if (g.depth >= 3 && tip('beacon', "Lost? Tap LUMI and use Beacon. I'll light up the whole floor on the map.", ['bLumi'])) return;
}
function objective() {
  const t = g.save.tut.step;
  const m = g.map;
  if (g.mode === 'dungeon' && m.boss && g.enemies.some((e) => e.boss)) return { text: `Defeat the ${m.boss.name}` };
  if (!settings.tips || t >= 9) return null;
  if (m.interior) {
    if (t === 1 && m.interior === 'shop') return { text: 'Talk to Bram: face the counter, tap OK', x: 5, y: 3 };
    if (t === 2 && m.interior === 'tower') return { text: 'Step onto the glowing stairwell', x: 5, y: 4.6 };
    return { text: 'Head outside', x: m.def.doorX, y: m.h - 1.3 };
  }
  if (g.mode === 'town') {
    if (t <= 1) return { text: "Visit Bram's shop (blue roof)", x: 5, y: 5.6 };
    if (t === 2) return { text: 'Enter the Lantern Tower', x: 19.5, y: 16.6 };
  }
  if (g.mode === 'dungeon' && t === 3) {
    const seen = m.stairs && g.seen[m.stairs.y * m.w + m.stairs.x];
    return { text: 'Find the stairs down', x: seen ? m.stairs.x : null, y: seen ? m.stairs.y : null };
  }
  return null;
}
function updateMarker(tt) {
  if (!marker) return;
  const o = cut ? null : objective();
  if (!o || o.x == null) { marker.visible = false; return; }
  marker.visible = true;
  marker.position.set(o.x, 0, o.y);
  marker.userData.arrow.position.y = 1.5 + Math.sin(tt * 4) * 0.15;
  marker.userData.arrow.rotation.y += 0.04;
  const s = 1 + Math.sin(tt * 4) * 0.12;
  marker.userData.ring.scale.set(s, s, s);
}
function drawObjective() {
  const o = objective();
  if (!o || g.enemies.some((e) => e.boss && S.inView(g, e.x, e.y))) return;
  const font = 'italic 700 9px "Helvetica Neue", Arial, sans-serif';
  ctx.font = font;
  const w = ctx.measureText(o.text).width + 22;
  const x = 4, y = g.mode === 'dungeon' ? 44 : 44;
  ctx.fillStyle = 'rgba(10,12,30,0.6)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 14, 7); ctx.fill();
  ctx.fillStyle = '#ffe070';
  ctx.beginPath(); ctx.moveTo(x + 6, y + 3.5); ctx.lineTo(x + 12, y + 7); ctx.lineTo(x + 6, y + 10.5); ctx.fill();
  outlined(o.text, x + 15, y + 10, font, '#ffffff', 'left', 2);
}
function drawBossBar() {
  const b = g.enemies.find((e) => e.boss);
  if (!b || !S.inView(g, b.x, b.y)) return;
  const w = 180, x = (320 - w) / 2, y = 50;
  outlined(b.name, 160, y - 3, 'italic 900 10px "Arial Black", Arial, sans-serif', '#ffd0a0', 'center', 2.5);
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - 1, y - 1, w + 2, 7);
  const k = Math.max(0, b.hp) / b.maxhp;
  const gr = ctx.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#ff3a2a'); gr.addColorStop(1, '#ffb040');
  ctx.fillStyle = gr; ctx.fillRect(x, y, w * k, 5);
}

// ------------------------------------------------------------------ main loop
let started = false;
let last = performance.now();
let titleSpin = 0;
// One bad frame must never freeze the game: report it once and keep the loop going.
let frameErrs = 0;
function frame(now) {
  try { frameInner(now); } catch (err) {
    if (frameErrs++ < 3) console.error('frame error', err && err.stack ? err.stack : err);
    window.__lastFrameErr = String(err && err.stack ? err.stack : err);
  }
  requestAnimationFrame(frame);
}
function frameInner(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // timeline callbacks
  if (timeline.length) {
    const due = timeline.filter((t) => t.at <= now);
    timeline = timeline.filter((t) => t.at > now);
    for (const t of due) t.fn();
  }
  if (started && now >= busyUntil && after.length && !timeline.length) runAfter();
  // fades
  if (fade.dir === 1) {
    fade.a = Math.min(1, fade.a + dt / 0.35);
    if (fade.a >= 1) {
      const fn = fade.fn; fade.fn = null;
      timeline = []; after = []; busyUntil = 0;
      if (fn) fn();
      buildLevel(); showCard(); playMusicFor();
      if (g.mode === 'town' && !g.map.interior) setTimeout(checkChapter, 1100);
      fade.dir = -1;
      if (fade.post) { const p = fade.post; fade.post = null; p(); }
    }
  } else if (fade.dir === -1) {
    fade.a = Math.max(0, fade.a - dt / 0.45);
    if (fade.a <= 0) fade.dir = 0;
  }
  if (started && !cut) handleInput(dt);
  if (cut) updateCut(dt);
  if (started && !cut && !ui.length && fade.dir === 0 && now >= busyUntil) tutorialTick();
  const adt = hitStop > 0 ? dt * 0.08 : dt;
  hitStop = Math.max(0, hitStop - dt);
  shakeAmp = Math.max(0, shakeAmp - dt * 0.9);
  animate(adt, now);
  updateFx(adt);
  if (!started) {
    titleSpin += dt * 0.08;
    const c = views.get(0);
    if (c) {
      camera.position.set(c.x + Math.sin(titleSpin) * 9, 6.5, c.z + Math.cos(titleSpin) * 9);
      camera.lookAt(c.x, 1.2, c.z - 2);
    }
  } else if (cut) applyCutCamera();
  else updateCamera(Math.min(1, dt * 9));
  { const hv = views.get(0); if (hv && g.mode === 'dungeon') heroU.value.set(hv.x, 0, hv.z); else heroU.value.set(0, 0, -999); }
  grade.uniforms.time.value = (now % 10000) / 1000;
  grade.uniforms.hurt.value = Math.max(0, grade.uniforms.hurt.value - dt * 2.5);
  composer.render();
  drawHud(now, dt);
}

function start() {
  if (started) return;
  started = true;
  unlockAudio();
  $('title').style.display = 'none';
  if (!g.save.seen.intro) introCut();
  else showCard();
}
$('title').addEventListener('pointerdown', (e) => { e.preventDefault(); start(); });

applyQuality();
resize();
buildLevel();
requestAnimationFrame(frame);
window.__ashlantern = { g, renderer, scene, buildLevel, start, showCard, camera, talk, openFriends, openSaveMenu, openCollections, openBestiary, openAchievements, openCodex, set camOverride(f) { camOverride = f; }, get views() { return views; } };
