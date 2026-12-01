// Ashlantern PSX: renderer, HUD, menus, touch pad and audio. Rules live in sim.js.
import * as THREE from '../vendor/three.module.min.js';
import * as S from './sim.js';
import * as M from './models.js';

// ------------------------------------------------------------------ storage (safe)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const settings = Object.assign({ music: true, sfx: true, retro: false, shadows: true }, store.get('ashlantern_psx_settings', {}));
const saveSettings = () => store.set('ashlantern_psx_settings', settings);
let save = Object.assign(S.newSave(), store.get('ashlantern_psx_save', {}));
save.lumi = Object.assign(S.newSave().lumi, save.lumi || {});
save.seen = Object.assign({ intro: false }, save.seen || {});
const persist = () => store.set('ashlantern_psx_save', g.save);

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

const hemi = new THREE.HemisphereLight(0x8f9bb8, 0x2a2018, 0.6);
const sun = new THREE.DirectionalLight(0xfff0e0, 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
sun.shadow.camera.updateProjectionMatrix();
const rim = new THREE.DirectionalLight(0x86a6ff, 0.5);
scene.add(hemi, sun, sun.target, rim, rim.target);
const lanternLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa850, 0, 6, 1.4); scene.add(l); return l; });

let W = 320, H = 240, hudScale = 1;
function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  stage.classList.toggle('retro', settings.retro);
  renderer.setPixelRatio(settings.retro ? Math.min(1, 320 / w) : dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
  W = 320; H = 320 * h / w; hudScale = hud.width / 320;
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
for (const n of ['stone_atlas', 'wall', 'cap_stone', 'cobble', 'wood', 'dirt', 'crystal_atlas', 'lava_atlas', 'cap_crust', 'cap_moss', 'cliff']) tex[n] = loadTex(n);
for (const n of ['stone_atlas_n', 'wall_n', 'grass_n', 'cobble_n', 'wood_n', 'crystal_atlas_n', 'lava_atlas_n', 'cliff_n', 'cap_stone_n', 'dirt_n']) tex[n] = loadTex(n, false);
tex.towerBrick = loadTex('wall', true); tex.towerBrick.repeat.set(6, 3);
tex.grass = loadTex('grass');

// ------------------------------------------------------------------ audio
const audio = { ctx: null, buf: {}, music: null, track: null, unlocked: false };
const SFX = ['sfx_hit', 'sfx_hurt', 'sfx_faint', 'sfx_step', 'sfx_ui', 'sfx_hunger', 'sting_victory'];
function unlockAudio() {
  if (audio.unlocked) return;
  audio.unlocked = true;
  try {
    audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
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
function playMusicFor() {
  if (!audio.unlocked) return;
  const track = g.mode === 'town' ? 'music_town' : `music_${{ stone: 'lantern_hollow', crystal: 'crystal_depths', ember: 'ember_sanctuary' }[S.areaFor(g.depth).theme]}`;
  if (!settings.music) { if (audio.music) audio.music.pause(); return; }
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
let stairsView = null, lanternSpots = [], particles = null;

function disposeGroup(grp) {
  grp.traverse((o) => { if (o.isInstancedMesh || (o.geometry && o.userData.own)) o.geometry.dispose(); });
}

function buildLevel() {
  scene.remove(level);
  disposeGroup(level);
  level = new THREE.Group();
  scene.add(level);
  views.clear();
  itemViews.clear();
  stairsView = null; lanternSpots = []; particles = null;
  if (g.mode === 'town') buildTown(); else buildDungeon();
  addEntityView(g.hero, M.makeHero());
  addEntityView(g.lumi, M.makeLumi());
  for (const e of g.enemies) addEntityView(e, M.makeEnemy(e.kind));
  syncItems();
  const h = views.get(0);
  camTarget.set(h.x, 0, h.z);
  updateCamera(1);
}

const THEMES = {
  stone: { floor: 'stone_atlas', wall: 'wall', cap: 'cap_stone', floorTint: 0xc9bca8, wallTint: 0xb8a690, capTint: 0x8a8278, fog: 0x0b0a0e, hemiSky: 0x8f9bb8, hemiGround: 0x2a2018, key: 0xffe8cc, dust: 0xffd9a0 },
  crystal: { floor: 'crystal_atlas', wall: 'cliff', cap: 'cap_moss', floorTint: 0xa8b8d8, wallTint: 0x8fa3c4, capTint: 0x6a7a90, fog: 0x070c18, hemiSky: 0x7aa0e0, hemiGround: 0x101828, key: 0xd8e8ff, dust: 0x9fdcff },
  ember: { floor: 'stone_atlas', wall: 'cliff', cap: 'cap_crust', floorTint: 0x9a7a6a, wallTint: 0x8a5a48, capTint: 0x5a3a30, fog: 0x120705, hemiSky: 0xc08070, hemiGround: 0x2a0a04, key: 0xffc8a0, dust: 0xff8a40 },
};

function buildDungeon() {
  const map = g.map;
  const th = THEMES[S.areaFor(g.depth).theme];
  scene.background = new THREE.Color(th.fog);
  scene.fog = new THREE.Fog(th.fog, 12, 26);
  hemi.color.set(th.hemiSky); hemi.groundColor.set(th.hemiGround); hemi.intensity = 0.65;
  sun.color.set(th.key); sun.intensity = 1.5;
  rim.intensity = 0.55;
  renderer.toneMappingExposure = 1.1;
  const floorMat = new THREE.MeshStandardMaterial({ map: tex[th.floor], normalMap: tex[th.floor + '_n'] || null, color: th.floorTint, roughness: 0.92 });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex[th.wall], normalMap: tex[th.wall + '_n'] || null, color: th.wallTint, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ map: tex[th.cap], color: th.capTint, roughness: 0.95 });
  const floors = [], walls = [];
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (S.isFloor(map, x, y)) { floors.push([x, y]); continue; }
    let near = false;
    for (const [dx, dy] of S.DIRS8) if (S.isFloor(map, x + dx, y + dy)) { near = true; break; }
    if (near) walls.push([x, y]);
  }
  const fg = new THREE.PlaneGeometry(1, 1); fg.rotateX(-Math.PI / 2);
  const fm = new THREE.InstancedMesh(fg, floorMat, floors.length);
  const mtx = new THREE.Matrix4();
  floors.forEach(([x, y], i) => { mtx.makeTranslation(x, 0, y); fm.setMatrixAt(i, mtx); });
  fm.receiveShadow = true;
  level.add(fm);
  const WH = 1.35;
  const wg = new THREE.BoxGeometry(1, WH, 1);
  const wm = new THREE.InstancedMesh(wg, [wallMat, wallMat, capMat, capMat, wallMat, wallMat], walls.length);
  walls.forEach(([x, y], i) => { mtx.makeTranslation(x, WH / 2, y); wm.setMatrixAt(i, mtx); });
  wm.castShadow = true; wm.receiveShadow = true;
  level.add(wm);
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
    if (S.areaFor(g.depth).theme === 'crystal') {
      for (let k = 0; k < 2; k++) {
        const cx = rm.x + (k ? rm.w - 1 : 0), cy = rm.y + rng.int(0, rm.h - 1);
        const c = M.makeCrystalCluster(k + rm.id);
        c.position.set(cx + (k ? 0.35 : -0.35), 0, cy);
        level.add(c);
      }
    }
  }
  // stairs
  stairsView = M.makeStairs();
  stairsView.position.set(map.stairs.x, 0, map.stairs.y);
  level.add(stairsView);
  // floating dust or embers
  const n = 220;
  const pg = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 18; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = (Math.random() - 0.5) * 18; }
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  particles = new THREE.Points(pg, new THREE.PointsMaterial({ color: th.dust, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  particles.userData.rise = S.areaFor(g.depth).theme === 'ember' ? 0.5 : 0.06;
  level.add(particles);
}

function buildTown() {
  const map = g.map;
  scene.background = new THREE.Color(0x9cc6ec);
  scene.fog = new THREE.Fog(0xa8cbe8, 26, 60);
  hemi.color.set(0xd8ecff); hemi.groundColor.set(0x5a6a3a); hemi.intensity = 0.95;
  sun.color.set(0xfff1d6); sun.intensity = 2.6;
  rim.intensity = 0.3;
  renderer.toneMappingExposure = 1.0;
  for (const l of lanternLights) l.intensity = 0;
  const gt = tex.grass.clone(); gt.needsUpdate = true; gt.repeat.set(30, 30);
  const gn = tex.grass_n.clone(); gn.needsUpdate = true; gn.repeat.set(30, 30);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: gt, normalMap: gn, color: 0xb8d090, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(map.w / 2, -0.01, map.h / 2);
  ground.receiveShadow = true;
  level.add(ground);
  const pathMat = new THREE.MeshStandardMaterial({ map: tex.cobble, normalMap: tex.cobble_n, color: 0xd8c8b0, roughness: 0.9 });
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  const seen = new Set();
  const paths = map.paths.filter(([x, y]) => { const k = x + ',' + y; if (seen.has(k)) return false; seen.add(k); return true; });
  const pm = new THREE.InstancedMesh(pg, pathMat, paths.length);
  const mtx = new THREE.Matrix4();
  paths.forEach(([x, y], i) => { mtx.makeTranslation(x, 0.004, y); pm.setMatrixAt(i, mtx); });
  pm.receiveShadow = true;
  level.add(pm);
  let seed = 1;
  for (const p of map.props) {
    let o;
    if (p.type === 'house') o = M.makeHouse(p, tex);
    else if (p.type === 'tower') o = M.makeTower(p, tex);
    else if (p.type === 'rock') { o = M.makeRock(seed++, 1.2); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'tree') { o = M.makeTree(seed++); o.position.set(p.x, 0, p.y); }
    else if (p.type === 'well') { o = M.makeWell(); o.position.set(p.x, 0, p.y); }
    if (o) level.add(o);
  }
  // a ring of trees around the plaza, outside the walkable border
  const rr = S.makeRng(9);
  for (let i = -3; i < map.w + 3; i += 1.6) for (const y of [-1.2, -3.2, map.h + 0.4, map.h + 2.4]) {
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
  // storage chest by its door
  const chest = M.makeChest(); chest.position.set(20.4, 0, 6.2); level.add(chest);
  for (const n of map.npcs) {
    const o = M.makeNpc(n.kind);
    const v = makeView(o, n.x, n.y);
    v.npc = n;
    v.yaw = v.targetYaw = 0;
    views.set('npc:' + n.id, v);
  }
}

function makeView(obj, x, y) {
  obj.position.set(x, 0, y);
  level.add(obj);
  return { obj, x, z: y, fx: x, fz: y, tx: x, tz: y, t: 1, dur: 0.14, yaw: 0, targetYaw: 0, lunge: 0, lungeDir: [0, 1], hitT: 0, dieT: 0, born: performance.now() };
}
function addEntityView(ent, obj) {
  const v = makeView(obj, ent.x, ent.y);
  v.ent = ent;
  v.yaw = v.targetYaw = Math.atan2(ent.face[0], ent.face[1]);
  views.set(ent.id, v);
  return v;
}
function syncItems() {
  for (const [it, v] of itemViews) if (!g.items.includes(it)) { level.remove(v.obj); itemViews.delete(it); }
  for (const it of g.items) if (!itemViews.has(it)) {
    const o = M.makeItem(it.item); o.position.set(it.x, 0, it.y); level.add(o);
    itemViews.set(it, { obj: o, phase: Math.random() * 6 });
  }
}

function syncViews(dur) {
  const live = new Set([0, -1, ...g.enemies.map((e) => e.id)]);
  for (const e of g.enemies) if (!views.has(e.id)) { const v = addEntityView(e, M.makeEnemy(e.kind)); v.obj.scale.setScalar(0.01); v.spawnT = 0; }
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
function updateCamera(k) {
  const h = views.get(0);
  if (!h) return;
  camTarget.x += (h.x - camTarget.x) * k;
  camTarget.z += (h.z - camTarget.z) * k;
  const off = g.mode === 'town' ? new THREE.Vector3(0, 8.4, 8.0) : camOffset;
  camera.position.set(camTarget.x + off.x, off.y, camTarget.z + off.z);
  camera.lookAt(camTarget.x, 0.3, camTarget.z + 0.4);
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
      v.lunge = Math.max(0, v.lunge - dt / 0.22);
      const s = Math.sin((1 - v.lunge) * Math.PI) * 0.38;
      ox = v.lungeDir[0] * s; oz = v.lungeDir[1] * s;
    }
    if (v.hitT > 0) { v.hitT = Math.max(0, v.hitT - dt); ox += Math.sin(now * 0.09) * 0.06 * (v.hitT / 0.3); }
    v.obj.position.set(v.x + ox, 0, v.z + oz);
    v.obj.rotation.y = v.yaw;
    const moving = v.t < 1;
    const body = ud.body;
    if (ud.kind === 'hero') {
      const ph = moving ? v.t * Math.PI * 2 : 0;
      body.position.y = ud.baseY + (moving ? Math.abs(Math.sin(ph)) * 0.06 : Math.sin(tt * 2.4) * 0.008);
      body.scale.set(1 + Math.sin(tt * 2.4) * 0.01, 1 - Math.sin(tt * 2.4) * 0.01, 1);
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
    } else if (ud.kind === 'hedgehog' || ud.kind === 'owl') {
      body.position.y = ud.baseY + Math.abs(Math.sin(tt * 2)) * 0.02;
      // NPCs turn to face the hero when close
      const h = views.get(0);
      if (h && Math.hypot(h.x - v.x, h.z - v.z) < 3) v.targetYaw = Math.atan2(h.x - v.x, h.z - v.z); else v.targetYaw = 0;
    } else if (body) {
      const bob = ud.float ? Math.sin(tt * 2 + (id % 7)) * 0.08 : Math.abs(Math.sin(tt * 3 + (id % 5))) * 0.03;
      body.position.y = ud.baseY + bob + (moving ? Math.sin(v.t * Math.PI) * 0.08 : 0);
      body.scale.set(1 + Math.sin(tt * 4 + id) * 0.02, 1 - Math.sin(tt * 4 + id) * 0.02, 1);
      if (body.userData.orbit) body.userData.orbit.rotation.y += dt * 2.5;
      if (ud.float) body.rotation.y += dt * 0.8;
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
          if (v) v.hitT = 0.3;
          if (!e.quiet) popup(e.id, String(e.amount), e.id <= 0 ? '#ff7a6a' : '#ffffff');
          if (!e.quiet) sfx(e.id <= 0 ? 'sfx_hurt' : 'sfx_hit', 0.6);
        });
        break;
      case 'miss': at(Math.max(0, cursor - 0.08), () => popup(e.id, 'Miss', '#c8d0ff')); break;
      case 'heal': at(cursor, () => popup(e.id, '+' + e.amount, '#7aff9a')); break;
      case 'die': at(cursor, () => { const v = views.get(e.id); if (v) v.dieT = 0.0001; }); cursor += 0.12; break;
      case 'down': at(cursor, () => { const v = views.get(-1); if (v) v.obj.visible = false; }); break;
      case 'levelup': at(cursor, () => { popup(0, 'LEVEL UP!', '#ffe070'); sfx('sting_victory', 0.5); }); cursor += 0.3; break;
      case 'bolt': at(cursor, () => { const a = views.get(0), b = views.get(e.to); if (a && b) bolts.push({ a: new THREE.Vector3(a.x, 0.5, a.z), b: new THREE.Vector3(b.x, 0.4, b.z), t0: performance.now() }); }); cursor += 0.22; break;
      case 'skill': at(cursor, () => { const v = views.get(-1); if (v) v.skillT = 0.6; sfx('sfx_ui', 0.6); }); cursor += 0.3; break;
      case 'pickup': at(cursor, () => sfx('sfx_ui', 0.5)); break;
      case 'step': if (g.mode === 'dungeon') sfx('sfx_step', 0.25); break;
      case 'hungry': at(cursor, () => sfx('sfx_hunger', 0.6)); break;
      case 'warp': break;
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
      case 'descend': return fadeTo(() => { S.enterFloor(g, g.depth + 1); persist(); floorIntroLine(); });
      case 'cleared': return cleared();
      case 'onStairs': if (!dashing && !autoOn) stairsPrompt(); else { stopRun(); stairsPrompt(); } return;
      case 'talk': return talk(e.npc);
      case 'trigger': return trigger(e.trig);
    }
  }
}

// ------------------------------------------------------------------ flows
let fade = { a: 0, dir: 0, fn: null, card: null };
let titleCard = null;
function fadeTo(fn, cardOverride) {
  fade = { a: fade.a, dir: 1, fn, card: cardOverride };
  stopRun();
}
function showCard() {
  if (g.mode === 'town') titleCard = { big: 'Ashvale', small: 'Home', t0: performance.now() };
  else titleCard = { big: S.areaFor(g.depth).name, small: `${g.depth}F`, t0: performance.now() };
}

function faint() {
  stopRun();
  sfx('sfx_faint', 0.8);
  setTimeout(() => {
    pushDialog([{ who: '', text: 'Ember fainted...' }, { who: 'Lumi', text: "Hang on, I've got you! Let's get you home." }], () => {
      fadeTo(() => {
        const r = S.faintReset(g);
        persist();
        pushDialog([{ who: 'Lumi', text: `We made it back. We lost ${r.lostItems} item${r.lostItems === 1 ? '' : 's'} and ${r.lostGold} gold down there... next time we'll pack more Seed Buns.` }]);
      });
    });
  }, 500);
}

function cleared() {
  stopRun();
  sfx('sting_victory', 0.8);
  pushDialog([
    { who: 'Lumi', text: 'Ember, look! The deepest lantern is lit again. The whole valley can see it!' },
    { who: 'Lumi', text: "Let's head home. Old Orrin is going to want to hear all about this." },
  ], () => fadeTo(() => { S.enterTown(g, 'Ember Sanctuary cleared!'); persist(); }));
}

function floorIntroLine() {
  const lines = {
    1: 'Hmm, the Hollow is darker than I remember. Stay close, okay?',
    5: 'Whoa... the walls are glowing. These are the Crystal Depths.',
    9: "It's so warm down here. The Ember Sanctuary must be close to the old flame.",
    12: "This is it, the last floor. I can feel the big lantern's heat!",
  };
  if (lines[g.depth]) setTimeout(() => pushDialog([{ who: 'Lumi', text: lines[g.depth] }]), 900);
}

function stairsPrompt() {
  const last = g.depth >= S.LAST_FLOOR;
  pushMenu({
    title: last ? 'Relight the great lantern?' : `Go down to ${g.depth + 1}F?`,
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
];
let orrinTip = 0;
function talk(id) {
  if (id === 'shopkeep') {
    pushDialog([{ who: 'Bram', text: 'Buns, tonics, stones that go zap! Take a look.' }], openShop);
  } else if (id === 'elder') {
    pushDialog([{ who: 'Old Orrin', text: ORRIN_TIPS[orrinTip++ % ORRIN_TIPS.length] }]);
  }
}

function trigger(type) {
  if (type === 'dungeon') {
    const rows = [{ label: 'Enter at 1F', fn: () => { popUi(); enterDungeon(1); } }];
    if (g.save.best >= 5) rows.push({ label: 'Crystal Depths, 5F', fn: () => { popUi(); enterDungeon(5); } });
    if (g.save.best >= 9) rows.push({ label: 'Ember Sanctuary, 9F', fn: () => { popUi(); enterDungeon(9); } });
    rows.push({ label: 'Not yet', fn: () => popUi() });
    pushMenu({ title: 'The Lantern Tower', rows });
  } else if (type === 'storage') openStorage();
}

function enterDungeon(depth) {
  fadeTo(() => { S.enterFloor(g, depth); persist(); floorIntroLine(); });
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
    rows: () => g.save.bag.map((k, i) => ({ label: S.ITEMS[k].name, info: S.ITEMS[k].desc, fn: () => itemMenu(i) })),
    wide: true,
  });
}
function itemMenu(i) {
  const k = g.save.bag[i];
  if (!k) return;
  pushMenu({
    title: S.ITEMS[k].name,
    rows: [
      { label: 'Use', fn: () => { closeAllUi(); act(() => S.useItem(g, i)); persist(); } },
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
      ...S.SKILLS.map((s) => ({ label: s.name, right: `${s.cost} SP`, info: s.desc, disabled: g.save.lumi.sp < s.cost || g.mode === 'town' || g.lumi.down, fn: () => { closeAllUi(); act(() => S.lumiSkill(g, s.id)); } })),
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
    rows: () => S.SHOP_STOCK.map((k) => ({
      label: S.ITEMS[k].name, right: `${S.ITEMS[k].price}G`, info: S.ITEMS[k].desc,
      disabled: g.save.gold < S.ITEMS[k].price || g.save.bag.length >= 20,
      fn: () => { g.save.gold -= S.ITEMS[k].price; g.save.bag.push(k); g.log.push(`Bought ${S.article(S.ITEMS[k].name)}.`); sfx('sfx_ui', 0.6); persist(); },
    })),
    wide: true,
  });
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
      { label: 'Lumi', fn: () => { popUi(); openLumi(); } },
      { label: 'Status', fn: () => { popUi(); openStatus(); } },
      { label: 'Settings', fn: () => { popUi(); openSettings(); } },
      { label: 'Help', fn: () => { popUi(); openHelp(); } },
    ],
  });
}
function openStatus() {
  const s = g.save;
  pushMenu({
    title: 'Status',
    rows: [
      { label: `Ember  Lv ${s.level}`, right: `${s.xp}/${S.xpForLevel(s.level)} XP` },
      { label: 'HP', right: `${g.hero.hp}/${g.hero.maxhp}` },
      { label: 'Attack / Defense', right: `${s.atk} / ${s.def}` },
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
      tog('music', 'Music'), tog('sfx', 'Sound effects'), tog('retro', 'Retro PS1 look'), tog('shadows', 'Soft shadows'),
      { label: 'Start a new save', fn: () => pushMenu({ title: 'Erase your progress?', rows: [
        { label: 'Yes, start over', fn: () => { closeAllUi(); g.save = S.newSave(); persist(); S.enterTown(g, 'A fresh start.'); buildLevel(); showCard(); playMusicFor(); } },
        { label: 'No', fn: () => popUi() },
      ] }) },
    ],
  });
}
function applySettings() {
  renderer.shadowMap.enabled = settings.shadows;
  scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
  resize();
  playMusicFor();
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
const canAct = () => started && !ui.length && performance.now() >= busyUntil && fade.dir === 0;
bind('bOk', () => {
  if (uiOk()) return;
  if (!canAct()) return;
  if (g.mode === 'dungeon' && g.map.stairs.x === g.hero.x && g.map.stairs.y === g.hero.y) return stairsPrompt();
  if (g.mode === 'town') act(() => S.heroAttack(g)); // talk to whoever is in front
  else { const it = g.items.find((i) => i.x === g.hero.x && i.y === g.hero.y); g.log.push(it ? `${S.ITEMS[it.item]?.name || 'Gold'} is underfoot. Your bag is full.` : 'Nothing here.'); }
});
bind('bBack', () => { if (uiBack()) return; stopRun(); });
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
      g.log.push(S.visibleEnemies(g).length ? 'Something is nearby!' : g.hero.x === g.map.stairs.x && g.hero.y === g.map.stairs.y ? 'Here are the stairs.' : 'Nowhere left to explore.');
      return;
    }
    act(() => S.heroMove(g, d[0], d[1]), 0.08);
  }
}

// ------------------------------------------------------------------ HUD drawing
let logShown = 0, msg = null;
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
  // top stats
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
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(30, 24, 120, 3);
  ctx.fillStyle = low ? '#ff5a4a' : '#7aff8a'; ctx.fillRect(30, 24, 120 * Math.max(0, h.hp) / h.maxhp, 3);
  if (g.mode === 'dungeon') {
    const L = g.lumi;
    outlined(`Lumi ${L.down ? '--' : L.hp}   ${g.save.gold}G   ${g.save.lumi.sp}/${g.save.lumi.maxsp}`, 30, 37, MID, '#a8c4ff', 'left', 2.5);
    outlined(`${g.hunger}%`, 316, gy, BIG, g.hunger <= 20 ? '#ffb05a' : grad, 'right');
    drawMinimap();
  } else {
    outlined(`${g.save.gold}G`, 30, 37, MID, '#ffe08a', 'left', 2.5);
  }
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
    gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.4, 'rgba(255,200,60,0.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fill();
  }
  bolts = bolts.filter((b) => now - b.t0 < 220);
  // message bar
  if (g.log.length > logShown) { msg = { lines: g.log.slice(Math.max(logShown, g.log.length - 2)), t0: now }; logShown = g.log.length; if (g.log.length > 200) { g.log.splice(0, 100); logShown = g.log.length; } }
  if (msg && now - msg.t0 < 3800 && !ui.length) {
    const a = Math.min(1, (3800 - (now - msg.t0)) / 400);
    ctx.globalAlpha = a;
    const bh = 6 + msg.lines.length * 12;
    ctx.fillStyle = 'rgba(8,8,12,0.72)'; ctx.fillRect(0, H - bh, 320, bh);
    ctx.font = '600 9.5px Menlo, "DejaVu Sans Mono", monospace'; ctx.textAlign = 'left';
    msg.lines.forEach((l, i) => { ctx.fillStyle = '#e8f0d8'; ctx.fillText(l, 6, H - bh + 13 + i * 12); });
    ctx.globalAlpha = 1;
  }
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
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H / 2 - 26, 320, 46);
      outlined(titleCard.big, 160, H / 2 - 2, 'italic 700 18px Georgia, "Times New Roman", serif', '#ffe2a8', 'center');
      outlined(titleCard.small, 160, H / 2 + 14, '700 11px "Helvetica Neue", Arial, sans-serif', '#ffffff', 'center');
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
  if (g.seen[map.stairs.y * map.w + map.stairs.x]) { ctx.strokeStyle = '#9ff0ff'; ctx.lineWidth = 0.8; ctx.strokeRect(ox + map.stairs.x * s - 0.4, oy + map.stairs.y * s - 0.4, s + 0.8, s + 0.8); }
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
  const x = 10, w = 300, hgt = 70, y = H - hgt - 8;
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
  const rowH = 15, maxRows = Math.max(3, Math.floor((H - 60) / rowH));
  const w = m.wide ? 220 : 170;
  const vis = Math.min(rows.length, maxRows);
  if (m.sel >= m.top + vis) m.top = m.sel - vis + 1;
  if (m.sel < m.top) m.top = m.sel;
  const sel = rows[m.sel];
  const info = (sel && sel.info) || m.info;
  const hgt = 26 + vis * rowH + (info ? 28 : 6);
  const x = (320 - w) / 2, y = Math.max(8, (H - hgt) / 2);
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

// ------------------------------------------------------------------ main loop
let started = false;
let last = performance.now();
let titleSpin = 0;
function frame(now) {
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
      fade.dir = -1;
    }
  } else if (fade.dir === -1) {
    fade.a = Math.max(0, fade.a - dt / 0.45);
    if (fade.a <= 0) fade.dir = 0;
  }
  if (started) handleInput(dt);
  animate(dt, now);
  if (!started) {
    titleSpin += dt * 0.08;
    const c = views.get(0);
    if (c) {
      camera.position.set(c.x + Math.sin(titleSpin) * 9, 6.5, c.z + Math.cos(titleSpin) * 9);
      camera.lookAt(c.x, 1.2, c.z - 2);
    }
  } else updateCamera(Math.min(1, dt * 9));
  renderer.render(scene, camera);
  drawHud(now, dt);
  requestAnimationFrame(frame);
}

function start() {
  if (started) return;
  started = true;
  unlockAudio();
  $('title').style.display = 'none';
  showCard();
  if (!g.save.seen.intro) {
    g.save.seen.intro = true; persist();
    setTimeout(() => pushDialog([
      { who: 'Lumi', text: "Ember! You're awake. The lanterns down in the Hollow went dark again last night." },
      { who: 'Lumi', text: "If nobody relights them, the whole valley goes cold. ...Guess that's us, huh?" },
      { who: 'Lumi', text: "Grab supplies from Bram, then step into the Lantern Tower. I'll light the way!" },
    ]), 700);
  }
}
$('title').addEventListener('pointerdown', (e) => { e.preventDefault(); start(); });

resize();
buildLevel();
requestAnimationFrame(frame);
window.__ashlantern = { g, renderer, scene };
