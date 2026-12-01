// Ashlantern: the Sunken Archive's foes and bosses. All designs original to this project.
import * as THREE from 'three';

const S = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
function mesh(geo, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
function shadows(g) {
  g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0 }, o.emissive !== undefined ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: o.ei ?? 1 } : {}, o.opacity !== undefined ? { transparent: true, opacity: o.opacity, depthWrite: o.opacity > 0.8 } : {}, o.side ? { side: o.side } : {}));
const glossy = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }, o));
const glow = (color, i = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: i, roughness: 0.4 });
function eyes(group, r, sep, y, z, color = 0xffffff, glowing = false) {
  for (const s of [-1, 1]) {
    const e = mesh(S(r, 12, 8), glowing ? glow(color, 2.2) : new THREE.MeshBasicMaterial({ color }), s * sep, y, z, 1, 1, 0.6);
    e.userData.noShadow = true; group.add(e);
    if (!glowing) group.add(mesh(S(r * 0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0x0a0a12 }), s * sep, y, z + r * 0.45));
  }
}
function blob(r) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.userData.noShadow = true;
  return m;
}
function lumpy(r, detail, amt, seed) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 9 + seed) * Math.cos(v.y * 7 + seed * 2) * Math.sin(v.z * 8 + seed * 3);
    v.multiplyScalar(1 + n * amt); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function tube(points, r, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 8), material);
}
let pageTex = null;
function paperTexture() {
  if (pageTex) return pageTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#efe4c8'; x.fillRect(0, 0, 64, 96);
  x.fillStyle = 'rgba(60,40,30,0.55)';
  for (let y = 10; y < 90; y += 7) x.fillRect(6, y, 30 + ((y * 13) % 22), 2);
  x.strokeStyle = 'rgba(120,90,60,0.5)'; x.strokeRect(1, 1, 62, 94);
  pageTex = new THREE.CanvasTexture(c); pageTex.colorSpace = THREE.SRGBColorSpace;
  return pageTex;
}

// ------------------------------------------------------------ foes
export function makeArchiveFoe(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.3, float = false, shadowR = 0.32;
  if (kind === 'inkling') {
    const ink = glossy(0x14142a, { sheen: 0.4, sheenColor: new THREE.Color(0x4a4aa0) });
    body.add(mesh(lumpy(0.27, 3, 0.07, 2.2), ink, 0, 0, 0, 1.1, 0.8, 1.1));
    for (let i = 0; i < 5; i++) { const a = i * 1.25; body.add(mesh(S(0.06, 10, 8), ink, Math.cos(a) * 0.24, -0.16, Math.sin(a) * 0.24, 1, 1.8, 1)); }
    eyes(body, 0.05, 0.09, 0.07, 0.24);
    baseY = 0.22;
  } else if (kind === 'pagewisp') {
    const paper = new THREE.MeshStandardMaterial({ map: paperTexture(), side: THREE.DoubleSide, roughness: 0.9 });
    for (let i = 0; i < 7; i++) {
      const pg = new THREE.PlaneGeometry(0.22, 0.3, 4, 1);
      const pp = pg.attributes.position; for (let k = 0; k < pp.count; k++) pp.setZ(k, Math.sin(pp.getX(k) * 9) * 0.03);
      pg.computeVertexNormals();
      const m = mesh(pg, paper, Math.cos(i * 0.9) * 0.12, Math.sin(i * 1.7) * 0.08, Math.sin(i * 0.9) * 0.12);
      m.rotation.set(Math.sin(i) * 0.6, i * 0.9, Math.cos(i) * 0.4); body.add(m);
    }
    const core = mesh(S(0.07, 12, 8), glow(0xffd27a, 2.4)); core.userData.noShadow = true; body.add(core);
    baseY = 0.6; float = true;
  } else if (kind === 'bookmite') {
    const cover = std(0x6a2a24, { rough: 0.6 }), page = std(0xe8dcc0, { rough: 0.9 }), leg = std(0x2a1a14);
    for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.22, 0.04, 0.36), cover, s * 0.11, 0.12, 0); c.rotation.z = s * 0.35; body.add(c); }
    body.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.32), page, 0, 0.02, 0));
    body.add(mesh(S(0.09, 12, 8), std(0x3a1a14), 0, 0.02, 0.2, 1.2, 0.8, 1));
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.18, 5), leg, s * 0.19, -0.06, -0.1 + k * 0.1); l.rotation.z = s * 0.9; body.add(l); }
    for (const s of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 4), leg, s * 0.04, 0.09, 0.3); a.rotation.x = 1.0; a.rotation.z = -s * 0.4; body.add(a); }
    eyes(body, 0.022, 0.045, 0.05, 0.27, 0xffe080, true);
    baseY = 0.14;
  } else if (kind === 'quillknight') {
    const armor = new THREE.MeshPhysicalMaterial({ color: 0x3a4250, metalness: 0.85, roughness: 0.3, clearcoat: 0.5 });
    body.add(mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 14), armor, 0, 0, 0));
    body.add(mesh(S(0.15, 18, 12), armor, 0, 0.3, 0));
    const visor = mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), glow(0x7ab8ff, 2), 0, 0.31, 0.13); visor.userData.noShadow = true; body.add(visor);
    const plume = mesh(new THREE.ConeGeometry(0.04, 0.32, 8), std(0x1a1a3a, { rough: 0.9 }), 0, 0.5, -0.06); plume.rotation.x = -0.7; body.add(plume);
    const lance = mesh(new THREE.ConeGeometry(0.035, 0.7, 10), std(0xe8e0d0, { rough: 0.5 }), 0.22, 0.05, 0.2); lance.rotation.x = 1.25; body.add(lance);
    body.add(mesh(S(0.03, 8, 6), std(0x0a0a1a, { rough: 0.2 }), 0.22, -0.05, 0.53));
    const shield = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 18), armor, -0.2, 0.02, 0.08); shield.rotation.z = Math.PI / 2; shield.rotation.y = 0.5; body.add(shield);
    baseY = 0.32;
  } else if (kind === 'driftlamp') {
    const bell = new THREE.MeshPhysicalMaterial({ color: 0x9ad8ff, transmission: 0.6, roughness: 0.15, thickness: 0.3, transparent: true, opacity: 0.75, emissive: new THREE.Color(0x2a80c0), emissiveIntensity: 0.5 });
    body.add(mesh(new THREE.SphereGeometry(0.26, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), bell, 0, 0, 0, 1, 0.9, 1));
    const core = mesh(S(0.08, 12, 8), glow(0xc8f0ff, 2.6), 0, 0.06, 0); core.userData.noShadow = true; body.add(core);
    const tm = std(0x8ac8f0, { opacity: 0.7, emissive: 0x2a6aa0, ei: 0.4 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; body.add(tube([[Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], [Math.cos(a) * 0.2, -0.18, Math.sin(a) * 0.2], [Math.cos(a + 0.4) * 0.16, -0.36, Math.sin(a + 0.4) * 0.16], [Math.cos(a) * 0.12, -0.5, Math.sin(a) * 0.12]], 0.012, tm)); }
    const l = new THREE.PointLight(0x7ac8ff, 1.6, 3.5, 1.5); l.position.y = 0.05; body.add(l);
    baseY = 0.75; float = true;
  } else if (kind === 'barnacle') {
    const rock = std(0x5a6a62, { rough: 0.95 }), shell = std(0xd8d0c0, { rough: 0.8 });
    body.add(mesh(lumpy(0.34, 2, 0.12, 5), rock, 0, 0, 0, 1.1, 1, 0.95));
    body.add(mesh(lumpy(0.2, 2, 0.1, 9), rock, 0, 0.38, 0.04));
    for (const s of [-1, 1]) body.add(mesh(lumpy(0.15, 1, 0.14, s + 7), rock, s * 0.42, 0.0, 0.08, 1, 1.5, 1));
    for (let i = 0; i < 12; i++) { const a = i * 2.39, h = -0.1 + (i % 4) * 0.12; const c = mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.07, 8), shell, Math.cos(a) * 0.33, h, Math.sin(a) * 0.3); c.lookAt(Math.cos(a) * 2, h, Math.sin(a) * 2); c.rotateX(Math.PI / 2); body.add(c); }
    for (let i = 0; i < 5; i++) body.add(mesh(S(0.05, 8, 6), std(0x4a8a5a, { rough: 1 }), Math.cos(i * 1.3) * 0.2, 0.25, Math.sin(i * 1.3) * 0.2, 1, 0.4, 1));
    eyes(body, 0.035, 0.07, 0.4, 0.17, 0xffd060, true);
    baseY = 0.36; shadowR = 0.45;
  } else if (kind === 'eelstring') {
    const skin = glossy(0x2a4a5a, { sheen: 0.6, sheenColor: new THREE.Color(0x7affd8) });
    const pts = []; for (let i = 0; i <= 8; i++) pts.push([Math.sin(i * 0.9) * 0.18, i * 0.06, -0.3 + i * 0.07]);
    body.add(tube(pts, 0.06, skin));
    const head = mesh(S(0.1, 16, 12), skin, pts[8][0], pts[8][1], pts[8][2] + 0.05, 1, 0.8, 1.4); body.add(head);
    eyes(body, 0.025, 0.05, pts[8][1] + 0.04, pts[8][2] + 0.14, 0x9affe0, true);
    for (let i = 1; i < 8; i++) { const d = mesh(S(0.018, 6, 4), glow(0x7affd8, 1.8), pts[i][0], pts[i][1] + 0.06, pts[i][2]); d.userData.noShadow = true; body.add(d); }
    baseY = 0.12; float = true;
  } else if (kind === 'gloomfin') {
    const skin = glossy(0x1a1430);
    body.add(mesh(S(0.24, 20, 14), skin, 0, 0, 0, 0.8, 0.9, 1.25));
    const tail = mesh(new THREE.ConeGeometry(0.16, 0.22, 4), skin, 0, 0, -0.34); tail.rotation.x = -Math.PI / 2; tail.scale.set(0.3, 1, 1); body.add(tail);
    const fin = mesh(new THREE.ConeGeometry(0.1, 0.2, 4), skin, 0, 0.22, -0.05); fin.scale.set(0.2, 1, 1); body.add(fin);
    body.add(tube([[0, 0.18, 0.18], [0, 0.34, 0.26], [0, 0.32, 0.42]], 0.008, skin));
    const lure = mesh(S(0.045, 10, 8), glow(0x9a7aff, 3), 0, 0.3, 0.44); lure.userData.noShadow = true; body.add(lure);
    const l = new THREE.PointLight(0x9a7aff, 1.4, 3, 1.5); l.position.set(0, 0.3, 0.44); body.add(l);
    const mouth = mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), std(0xd8d0e0), 0, -0.04, 0.27); mouth.rotation.z = Math.PI; body.add(mouth);
    eyes(body, 0.03, 0.12, 0.06, 0.22, 0xd8c8ff, true);
    baseY = 0.6; float = true;
  } else if (kind === 'mirrorshade') {
    const mirror = new THREE.MeshPhysicalMaterial({ color: 0xc8d0e8, metalness: 1, roughness: 0.05, clearcoat: 1, iridescence: 0.6 });
    body.add(mesh(new THREE.OctahedronGeometry(0.24, 0), mirror, 0, 0, 0, 0.7, 1.4, 0.5));
    body.add(mesh(new THREE.OctahedronGeometry(0.12, 0), mirror, 0, 0.42, 0));
    for (const s of [-1, 1]) { const a = mesh(new THREE.OctahedronGeometry(0.08, 0), mirror, s * 0.24, 0.05, 0, 0.5, 2, 0.5); a.rotation.z = s * 0.3; body.add(a); }
    eyes(body, 0.02, 0.04, 0.43, 0.08, 0xffffff, true);
    baseY = 0.55; float = true;
  } else if (kind === 'hollowchoir') {
    const mask = std(0xe8e0d0, { rough: 0.5 }), dark = new THREE.MeshBasicMaterial({ color: 0x0a0a14 });
    const ring = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, m = new THREE.Group();
      m.position.set(Math.cos(a) * 0.2, Math.sin(i * 2) * 0.06, Math.sin(a) * 0.2);
      m.add(mesh(S(0.13, 16, 12), mask, 0, 0, 0, 1, 1.2, 0.55));
      for (const s of [-1, 1]) m.add(mesh(S(0.028, 8, 6), dark, s * 0.045, 0.03, 0.07, 1, 1.4, 0.4));
      m.add(mesh(S(0.03, 8, 6), dark, 0, -0.06, 0.07, 1, 1.6, 0.4));
      m.lookAt(Math.cos(a) * 2, 0, Math.sin(a) * 2);
      ring.add(m);
    }
    body.add(ring); body.userData.orbit = ring;
    const core = mesh(S(0.06, 10, 8), glow(0xff9ad8, 2.4)); core.userData.noShadow = true; body.add(core);
    baseY = 0.65; float = true;
  }
  body.position.y = baseY;
  root.add(blob(shadowR));
  root.userData = { kind, body, baseY, float };
  return shadows(root);
}

// ------------------------------------------------------------ bosses
export function makeArchiveBoss(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.6, scale = 1.2, float = false;
  if (kind === 'inkmother') {
    const ink = glossy(0x1a1030, { sheen: 0.5, sheenColor: new THREE.Color(0x6a4ac0) });
    body.add(mesh(S(0.5, 32, 22), ink, 0, 0.3, -0.05, 1, 1.15, 1));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      body.add(tube([[c * 0.3, -0.05, s * 0.3], [c * 0.6, -0.25, s * 0.6], [c * 0.85, -0.35, s * 0.8], [c * 1.0, -0.2 + (i % 2) * 0.1, s * 0.95]], 0.07 - (i % 2) * 0.015, ink));
    }
    eyes(body, 0.09, 0.2, 0.36, 0.4, 0xffd060, true);
    for (let i = 0; i < 6; i++) { const d = mesh(S(0.03, 8, 6), glow(0xb88aff, 2), Math.cos(i) * 0.4, 0.55 + (i % 3) * 0.1, Math.sin(i) * 0.35); d.userData.noShadow = true; body.add(d); }
    const l = new THREE.PointLight(0xb88aff, 4, 7, 1.3); l.position.y = 0.9; body.add(l);
    baseY = 0.4;
  } else if (kind === 'colossus') {
    const rock = std(0x4a5a58, { rough: 0.95 }), shell = std(0xe0d8c8, { rough: 0.8 }), coral = std(0xff7a6a, { rough: 0.7, emissive: 0xff4a3a, ei: 0.25 });
    body.add(mesh(lumpy(0.55, 3, 0.1, 3), rock, 0, 0, 0, 1.15, 1.05, 0.95));
    body.add(mesh(lumpy(0.32, 2, 0.1, 8), rock, 0, 0.7, 0.05));
    for (const s of [-1, 1]) { body.add(mesh(lumpy(0.24, 2, 0.12, s + 4), rock, s * 0.75, 0.15, 0.08, 1, 1.6, 1)); body.add(mesh(lumpy(0.2, 1, 0.12, s + 6), rock, s * 0.8, -0.35, 0.15)); }
    for (let i = 0; i < 26; i++) { const a = i * 2.39, h = -0.3 + (i % 6) * 0.13; const c = mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.1, 8), shell, Math.cos(a) * 0.55, h, Math.sin(a) * 0.5); c.lookAt(Math.cos(a) * 3, h, Math.sin(a) * 3); c.rotateX(Math.PI / 2); body.add(c); }
    for (let i = 0; i < 5; i++) { const b = mesh(new THREE.ConeGeometry(0.05, 0.35, 6), coral, -0.2 + i * 0.1, 1.0 + (i % 2) * 0.06, 0); b.rotation.z = (i - 2) * 0.3; body.add(b); }
    eyes(body, 0.06, 0.12, 0.75, 0.27, 0x7affe0, true);
    const l = new THREE.PointLight(0x7affe0, 3, 6, 1.4); l.position.set(0, 0.8, 0.6); body.add(l);
    baseY = 0.6; scale = 1.3;
  } else if (kind === 'keeper') {
    const robe = std(0x1a2438, { rough: 0.85 }), trim = std(0xc8a050, { metal: 0.8, rough: 0.3 });
    body.add(mesh(new THREE.ConeGeometry(0.45, 1.3, 24, 1, true), robe, 0, 0.1, 0));
    body.add(mesh(new THREE.TorusGeometry(0.44, 0.025, 8, 32), trim, 0, -0.52, 0).rotateX(Math.PI / 2));
    const hood = mesh(S(0.26, 20, 14), robe, 0, 0.78, 0, 1, 1.15, 1); body.add(hood);
    body.add(mesh(S(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0x05060c }), 0, 0.76, 0.1, 1, 1.1, 0.8));
    eyes(body, 0.035, 0.07, 0.8, 0.26, 0x9ad8ff, true);
    for (const s of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.07, 0.4, 6, 10), robe, s * 0.38, 0.3, 0.1); a.rotation.z = s * 0.5; body.add(a); }
    const staff = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8), trim, 0.55, 0.3, 0.2); body.add(staff);
    const lamp = mesh(S(0.12, 16, 12), glow(0x9ad8ff, 3), 0.55, 1.15, 0.2); lamp.userData.noShadow = true; body.add(lamp);
    body.add(mesh(new THREE.TorusGeometry(0.14, 0.015, 6, 20), trim, 0.55, 1.15, 0.2));
    const l = new THREE.PointLight(0x9ad8ff, 5, 8, 1.3); l.position.set(0.55, 1.15, 0.2); body.add(l);
    baseY = 0.75; float = true; scale = 1.25;
  }
  body.position.y = baseY;
  root.scale.setScalar(scale);
  root.add(blob(0.75));
  root.userData = { kind, body, baseY, boss: true, float };
  return shadows(root);
}

// ------------------------------------------------------------ garden, crops and town projects
const CROP_LOOK = { emberroot: [0xff6a2a, 0x4a8a3a], glowberry: [0x7ad8ff, 0x3a7a3a], frostmint: [0xc8f0ff, 0x5aa08a], sunbloom: [0xffd040, 0x4a8a3a], moonpod: [0xd8d0ff, 0x4a6a5a] };
// state: { empty, crop, growth, days, ready, watered, wilted }
export function makePlot(state) {
  const g = new THREE.Group();
  const soil = std(state.watered ? 0x3a2618 : 0x6a4a30, { rough: 1 });
  const bed = mesh(new THREE.BoxGeometry(0.86, 0.12, 0.86), soil, 0, 0.06, 0); bed.receiveShadow = true; g.add(bed);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.8, 0.04, 0.08), std(state.watered ? 0x2a1a10 : 0x5a3a24, { rough: 1 }), 0, 0.13, -0.28 + i * 0.28));
  const rim = std(0x7a5232, { rough: 0.9 });
  for (const [x, z, w, d] of [[0, 0.45, 0.94, 0.06], [0, -0.45, 0.94, 0.06], [0.45, 0, 0.06, 0.94], [-0.45, 0, 0.06, 0.94]]) g.add(mesh(new THREE.BoxGeometry(w, 0.16, d), rim, x, 0.08, z));
  if (state.empty) return shadows(g);
  const [fruit, leafC] = CROP_LOOK[state.crop] || [0xffffff, 0x4a8a3a];
  const leaf = std(state.wilted ? 0x7a6a3a : leafC, { rough: 0.7 });
  const k = state.wilted ? 0.6 : Math.min(1, (state.growth + 1) / (state.days + 1));
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group(); p.position.set(-0.26 + i * 0.26, 0.13, 0);
    const n = 2 + Math.round(k * 4);
    for (let j = 0; j < n; j++) { const l = mesh(S(0.07, 8, 6), leaf, Math.cos(j * 2.4) * 0.05 * k, 0.05 + k * 0.12 + j * 0.02, Math.sin(j * 2.4) * 0.05 * k, 0.5, 1.4 * (0.5 + k), 0.25); l.rotation.z = Math.cos(j * 2.4) * 0.7; l.rotation.x = Math.sin(j * 2.4) * 0.7; if (state.wilted) l.rotation.z += 1.2; p.add(l); }
    if (state.ready) { const f = mesh(S(0.06, 10, 8), state.crop === 'sunbloom' ? glow(fruit, 0.5) : std(fruit, { rough: 0.4 }), 0, 0.3, 0.03); p.add(f); if (state.crop === 'sunbloom') for (let q = 0; q < 6; q++) p.add(mesh(S(0.04, 8, 6), std(0xffe060), Math.cos(q) * 0.07, 0.3, Math.sin(q) * 0.07 + 0.03, 1, 0.4, 1)); }
    g.add(p);
  }
  if (state.ready) { const sp = mesh(S(0.05, 8, 6), glow(0xffe8a0, 2), 0, 0.6, 0); sp.userData.noShadow = true; sp.userData.twinkle = true; g.add(sp); }
  return shadows(g);
}
export function makeScarecrow() {
  const g = new THREE.Group();
  const wood = std(0x6a4a2a, { rough: 0.9 }), cloth = std(0x8a3a2a, { rough: 0.95 }), straw = std(0xd8b860, { rough: 1 });
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.5, 6), wood, 0, 0.75, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), wood, 0, 1.1, 0).rotateZ(Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.5, 10), cloth, 0, 1.0, 0));
  g.add(mesh(S(0.14, 14, 10), std(0xe8d8b0), 0, 1.42, 0));
  g.add(mesh(new THREE.ConeGeometry(0.24, 0.22, 14), straw, 0, 1.6, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.05, 0.16, 6), straw, s * 0.48, 1.08, 0).rotateZ(s * Math.PI / 2));
  for (const s of [-1, 1]) g.add(mesh(S(0.02, 6, 4), std(0x1a1a1a), s * 0.05, 1.45, 0.13));
  return shadows(g);
}
export function makeLookout() {
  const g = new THREE.Group();
  const stone = std(0xd8d0c0, { rough: 0.85 }), red = std(0xb03a2a, { rough: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.44, 2.4, 16), stone, 0, 1.2, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.4 - i * 0.03, 0.41 - i * 0.03, 0.2, 16), red, 0, 0.5 + i * 0.75, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.4, 12, 1, true), std(0xc8e8ff, { opacity: 0.5 }), 0, 2.6, 0));
  const lamp = mesh(S(0.14, 12, 8), glow(0xfff0b0, 2.2), 0, 2.6, 0); lamp.userData.noShadow = true; g.add(lamp);
  g.add(mesh(new THREE.ConeGeometry(0.38, 0.4, 16), red, 0, 3.0, 0));
  return shadows(g);
}
export function makeFountain() {
  const g = new THREE.Group();
  const stone = std(0xc8c0b0, { rough: 0.8 });
  g.add(mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.4, 28), stone, 0.5, 0.2, 0.5));
  const water = new THREE.MeshPhysicalMaterial({ color: 0x5aa8d8, roughness: 0.05, transmission: 0.3, clearcoat: 1 });
  const pool = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 28), water, 0.5, 0.38, 0.5); g.add(pool);
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 12), stone, 0.5, 0.65, 0.5));
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.12, 20), stone, 0.5, 1.1, 0.5));
  const spout = mesh(new THREE.ConeGeometry(0.12, 0.4, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8ecff, transparent: true, opacity: 0.55, emissive: new THREE.Color(0x4a8ab0), emissiveIntensity: 0.3 }), 0.5, 1.35, 0.5);
  spout.rotation.x = Math.PI; spout.userData.noShadow = true; g.add(spout);
  return shadows(g);
}

// ------------------------------------------------------------ items: seeds, crops, dishes, materials
export function makeItem3(key) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); inner.position.y = 0.2; g.add(inner);
  if (key.startsWith('seed_')) {
    const crop = key.slice(5), [c] = CROP_LOOK[crop] || [0xffffff];
    inner.add(mesh(S(0.09, 12, 8), std(0xc8a878, { rough: 0.95 }), 0, 0, 0, 1, 1.1, 1));
    inner.add(mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.05, 8), std(0xa88858), 0, 0.1, 0));
    inner.add(mesh(S(0.035, 8, 6), std(c, { rough: 0.5 }), 0, 0.01, 0.08, 1, 1, 0.3));
  } else if (CROP_LOOK[key]) {
    const [c, l] = CROP_LOOK[key];
    if (key === 'emberroot') { const r = mesh(new THREE.ConeGeometry(0.06, 0.22, 10), std(c, { rough: 0.6 }), 0, 0, 0); r.rotation.z = Math.PI; inner.add(r); }
    else inner.add(mesh(S(0.08, 14, 10), key === 'glowberry' || key === 'sunbloom' ? glow(c, 0.6) : std(c, { rough: 0.4 }), 0, 0, 0, key === 'moonpod' ? 0.7 : 1, 1, 1));
    for (const s of [-1, 1]) inner.add(mesh(S(0.04, 8, 6), std(l), s * 0.03, 0.1, 0, 0.5, 1.4, 0.25));
  } else if (['emberstew', 'berrytart', 'minttea', 'sunsalad', 'moonsoup', 'heartypie'].includes(key)) {
    const col = { emberstew: 0xc05a2a, berrytart: 0x5ab0e0, minttea: 0x9ae0c0, sunsalad: 0xf0c040, moonsoup: 0xd0c8f0, heartypie: 0xd89a50 }[key];
    if (key === 'minttea') { inner.add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 14), std(0xf0ece4, { rough: 0.3 }))); inner.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.01, 14), std(col, { rough: 0.1 }), 0, 0.045, 0)); }
    else if (key === 'heartypie' || key === 'berrytart') { inner.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.06, 18), std(0xd8a060, { rough: 0.7 }))); inner.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 18), std(col, { rough: 0.4 }), 0, 0.035, 0)); }
    else { inner.add(mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xf0ece4, { rough: 0.3, side: THREE.DoubleSide }))); inner.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18), std(col, { rough: 0.3 }), 0, -0.02, 0)); }
    const steam = mesh(S(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }), 0, 0.12, 0, 1, 2, 1); steam.userData.noShadow = true; inner.add(steam);
  } else if (key === 'oldtimber') {
    for (let i = 0; i < 3; i++) inner.add(mesh(new THREE.BoxGeometry(0.28, 0.05, 0.06), std(0x6a4a2a, { rough: 0.9 }), 0, -0.04 + i * 0.05, (i - 1) * 0.07));
  } else if (key === 'lanternglass') {
    inner.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.02), new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, transmission: 0.7, roughness: 0.05, emissive: new THREE.Color(0x6ab0ff), emissiveIntensity: 0.4 })));
  } else return null;
  g.add(blob(0.16));
  g.userData = { inner, kind: 'item' };
  return shadows(g);
}

// ------------------------------------------------------------ six newer villagers of Ashvale
export const VILLAGER3_KINDS = ['otter', 'fox', 'badger', 'squirrel', 'turtle', 'bat'];
export function makeVillager3(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const nose = (c = 0x2a1a1a) => std(c, { rough: 0.35 });
  if (kind === 'otter') {
    // Juniper: a river otter in a knitted scarf, with a little fishing rod.
    body.position.y = 0.3;
    const fur = std(0x7a5236, { rough: 0.9 }), pale = std(0xe8d4b8, { rough: 0.9 });
    body.add(mesh(new THREE.CapsuleGeometry(0.17, 0.22, 8, 18), fur, 0, -0.02, 0));
    body.add(mesh(S(0.13), pale, 0, 0.0, 0.1, 1, 1.4, 0.6));
    body.add(mesh(S(0.16), fur, 0, 0.27, 0.02, 1.05, 0.92, 1));
    body.add(mesh(S(0.1), pale, 0, 0.22, 0.12, 1.1, 0.75, 0.8));
    body.add(mesh(S(0.03, 10, 8), nose(), 0, 0.26, 0.21, 1.3, 0.8, 1));
    eyes(body, 0.026, 0.07, 0.32, 0.15, 0x1a1410);
    for (const s of [-1, 1]) {
      body.add(mesh(S(0.04), fur, s * 0.12, 0.38, -0.01));
      for (let w = 0; w < 3; w++) { const wh = mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.12, 4), std(0xf0e8e0), s * 0.1, 0.23 + w * 0.012, 0.18); wh.rotation.z = s * (1.35 + w * 0.12); body.add(wh); }
      body.add(mesh(S(0.05), fur, s * 0.16, -0.05, 0.1, 0.7, 1, 0.7));
    }
    const tail = mesh(new THREE.ConeGeometry(0.07, 0.4, 14), fur, 0, -0.2, -0.24); tail.rotation.x = -1.9; body.add(tail);
    body.add(mesh(new THREE.TorusGeometry(0.13, 0.04, 10, 24), std(0x3a8a7a, { rough: 0.95 }), 0, 0.15, 0.02).rotateX(Math.PI / 2));
    body.add(mesh(new THREE.BoxGeometry(0.07, 0.16, 0.03), std(0x3a8a7a, { rough: 0.95 }), 0.08, 0.06, 0.14).rotateZ(0.15));
    const rod = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.9, 6), std(0x8a6a3a), 0.22, 0.25, 0.08); rod.rotation.z = -0.5; rod.rotation.x = 0.3; body.add(rod);
    body.add(mesh(S(0.025, 8, 6), std(0xd04030, { rough: 0.4 }), 0.48, 0.3, 0.26));
  } else if (kind === 'fox') {
    // Sable: a wandering fox fiddler in a travel cloak.
    body.position.y = 0.3;
    const fur = std(0xc8642a, { rough: 0.9 }), white = std(0xf4ece0, { rough: 0.9 }), dark = std(0x2a1a14, { rough: 0.9 });
    body.add(mesh(S(0.2), fur, 0, 0, 0, 1, 1.15, 0.95));
    body.add(mesh(S(0.12), white, 0, 0.02, 0.1, 1, 1.3, 0.6));
    const head = new THREE.Group(); head.position.set(0, 0.3, 0.02); body.add(head);
    head.add(mesh(S(0.15), fur, 0, 0, 0, 1.1, 0.95, 1));
    head.add(mesh(new THREE.ConeGeometry(0.08, 0.17, 16), white, 0, -0.03, 0.17).rotateX(Math.PI / 2));
    head.add(mesh(S(0.025, 10, 8), nose(), 0, -0.03, 0.26));
    eyes(head, 0.025, 0.065, 0.03, 0.12, 0xe8c040);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.06, 0.15, 12), fur, s * 0.09, 0.15, -0.01); ear.rotation.z = -s * 0.25; head.add(ear);
      head.add(mesh(new THREE.ConeGeometry(0.035, 0.08, 10), dark, s * 0.095, 0.2, 0.0).rotateZ(-s * 0.25));
    }
    const tail = new THREE.Group(); tail.position.set(0, -0.1, -0.18); body.add(tail);
    tail.add(mesh(S(0.1), fur, 0, 0.08, -0.08, 0.9, 1.6, 0.9).rotateX(-0.6));
    tail.add(mesh(S(0.06), white, 0, 0.24, -0.18));
    const cloak = mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.32, 20, 1, true, Math.PI * 0.6, Math.PI * 1.8), std(0x4a3a6a, { rough: 0.95, side: THREE.DoubleSide }), 0, -0.02, 0); body.add(cloak);
    // fiddle and bow
    const fid = new THREE.Group(); fid.position.set(-0.12, 0.12, 0.16); fid.rotation.set(0.2, 0.3, 0.9); body.add(fid);
    fid.add(mesh(S(0.06), glossy(0x8a3a1a), 0, 0, 0, 0.9, 1.3, 0.35));
    fid.add(mesh(new THREE.BoxGeometry(0.02, 0.18, 0.015), std(0x1a1010), 0, 0.14, 0.01));
    const bow = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 4), std(0xd8c8a0), 0.18, 0.18, 0.18); bow.rotation.z = 1.1; body.add(bow);
  } else if (kind === 'badger') {
    // Hattie: the badger baker, flour on her apron.
    body.position.y = 0.28;
    const grey = std(0x6a6a70, { rough: 0.92 }), white = std(0xaaa69e, { rough: 0.9 }), black = std(0x1e1e22, { rough: 0.9 });
    body.add(mesh(S(0.27), grey, 0, 0, 0, 1.1, 0.95, 1));
    const apron = mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.3, 22, 1, true, -0.9, 1.8), std(0xb0a898, { rough: 0.95, side: THREE.DoubleSide }), 0, -0.04, 0.01); body.add(apron);
    for (let i = 0; i < 6; i++) body.add(mesh(S(0.012, 6, 4), std(0xffffff), Math.sin(i * 2.3) * 0.1, -0.02 + Math.cos(i * 1.7) * 0.08, 0.25));
    const head = new THREE.Group(); head.position.set(0, 0.24, 0.08); body.add(head);
    head.add(mesh(S(0.15), white, 0, 0, 0, 1, 0.9, 1.15));
    for (const s of [-1, 1]) head.add(mesh(S(0.08), black, s * 0.06, 0.06, 0.03, 0.34, 0.75, 1.5));
    head.add(mesh(S(0.03, 10, 8), nose(), 0, -0.02, 0.17));
    eyes(head, 0.024, 0.062, 0.045, 0.148, 0x1a1410);
    for (const s of [-1, 1]) head.add(mesh(S(0.04), black, s * 0.11, 0.1, -0.04, 1, 0.7, 0.6));
    head.add(mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.12, 18), std(0xb4b0a8, { rough: 0.6 }), 0, 0.15, -0.02));
    head.add(mesh(S(0.11, 16, 10), std(0xb4b0a8, { rough: 0.6 }), 0, 0.22, -0.02, 1, 0.6, 1));
    body.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), std(0xa07a4a), 0.24, 0.0, 0.12).rotateZ(1.4));
  } else if (kind === 'squirrel') {
    // Nutmeg: a red squirrel who keeps the library, spectacles on her nose.
    body.position.y = 0.26;
    const fur = std(0xb0582a, { rough: 0.9 }), cream = std(0xf0e0c4, { rough: 0.9 });
    body.add(mesh(S(0.19), fur, 0, 0, 0, 1, 1.15, 0.95));
    body.add(mesh(S(0.11), cream, 0, 0.0, 0.1, 1, 1.3, 0.6));
    const head = new THREE.Group(); head.position.set(0, 0.27, 0.03); body.add(head);
    head.add(mesh(S(0.13), fur));
    head.add(mesh(S(0.07), cream, 0, -0.04, 0.09, 1.1, 0.8, 0.8));
    head.add(mesh(S(0.022, 10, 8), nose(0x3a2020), 0, -0.01, 0.15));
    eyes(head, 0.026, 0.06, 0.03, 0.1, 0x1a1410);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.04, 0.12, 10), fur, s * 0.08, 0.14, -0.02); ear.rotation.z = -s * 0.2; head.add(ear);
      head.add(mesh(new THREE.ConeGeometry(0.012, 0.06, 6), fur, s * 0.085, 0.22, -0.02));
      head.add(mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), std(0xc8a040, { metal: 0.8, rough: 0.3 }), s * 0.06, 0.03, 0.135));
    }
    const tail = new THREE.Group(); tail.position.set(0, -0.12, -0.16); body.add(tail);
    tail.add(tube([[0, 0, 0], [0, 0.18, -0.12], [0, 0.42, -0.08], [0, 0.52, 0.04]], 0.09, fur));
    tail.add(mesh(S(0.1), fur, 0, 0.52, 0.04));
    const book = mesh(new THREE.BoxGeometry(0.14, 0.18, 0.05), std(0x3a5a8a, { rough: 0.8 }), 0, 0.06, 0.2); book.rotation.x = -0.3; body.add(book);
    body.add(mesh(new THREE.BoxGeometry(0.13, 0.17, 0.045), std(0xa89c80, { rough: 1 }), 0.006, 0.06, 0.205).rotateX(-0.3));
  } else if (kind === 'turtle') {
    // Gus: an old tortoise who tends the bathhouse fires, towel over his shoulder.
    body.position.y = 0.2;
    const skin = std(0x8a9a5a, { rough: 0.7 });
    const shell = new THREE.Group(); body.add(shell);
    shell.add(mesh(new THREE.SphereGeometry(0.28, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), glossy(0x5a6a3a, { roughness: 0.45 }), 0, -0.02, -0.04, 1, 0.9, 1.05));
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2, r = i === 6 ? 0 : 0.16;
      const sc = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 6), std(0x7a8a4a, { rough: 0.45 }), Math.cos(a) * r, i === 6 ? 0.24 : 0.17, Math.sin(a) * r - 0.04);
      sc.lookAt(sc.position.clone().multiplyScalar(3).add(new THREE.Vector3(0, 0, 0))); sc.rotateX(Math.PI / 2); shell.add(sc);
    }
    shell.add(mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 32), std(0xc8b878, { rough: 0.6 }), 0, -0.02, -0.04).rotateX(Math.PI / 2));
    body.add(mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 12), skin, 0, 0.04, 0.26).rotateX(1.1));
    const head = new THREE.Group(); head.position.set(0, 0.12, 0.33); body.add(head);
    head.add(mesh(S(0.1), skin, 0, 0, 0, 1, 0.9, 1.15));
    eyes(head, 0.02, 0.055, 0.03, 0.08, 0x1a1410);
    for (const s of [-1, 1]) head.add(mesh(new THREE.TorusGeometry(0.025, 0.003, 6, 12), std(0x2a2a2a, { metal: 0.6 }), s * 0.055, 0.03, 0.105));
    head.add(mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 14, Math.PI), std(0x3a3020), 0, -0.035, 0.08).rotateZ(Math.PI));
    for (const [x, z] of [[-0.2, 0.14], [0.2, 0.14], [-0.2, -0.2], [0.2, -0.2]]) body.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10), skin, x, -0.12, z));
    body.add(mesh(new THREE.BoxGeometry(0.1, 0.03, 0.32), std(0xa898b8, { rough: 0.95 }), 0.16, 0.2, 0.02).rotateZ(-0.5));
  } else if (kind === 'bat') {
    // Vesper: a fruit bat stargazer who keeps night hours, lantern in hand.
    body.position.y = 0.32;
    const fur = std(0x4a3a3a, { rough: 0.92 }), face = std(0x8a5a3a, { rough: 0.85 });
    body.add(mesh(S(0.17), fur, 0, 0, 0, 1, 1.2, 0.95));
    const head = new THREE.Group(); head.position.set(0, 0.26, 0.02); body.add(head);
    head.add(mesh(S(0.13), face));
    head.add(mesh(S(0.05), face, 0, -0.03, 0.11, 1.1, 0.8, 1));
    head.add(mesh(S(0.02, 8, 6), nose(), 0, -0.01, 0.16));
    eyes(head, 0.032, 0.06, 0.03, 0.1, 0x2a1a10);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.06, 0.18, 12), fur, s * 0.09, 0.15, -0.01); ear.rotation.z = -s * 0.35; head.add(ear);
      head.add(mesh(new THREE.ConeGeometry(0.035, 0.12, 10), std(0xd08a8a, { rough: 0.6 }), s * 0.092, 0.15, 0.012).rotateZ(-s * 0.35));
      // folded wings
      const w = new THREE.Shape(); w.moveTo(0, 0.12); w.quadraticCurveTo(0.2, 0.05, 0.24, -0.2); w.lineTo(0.16, -0.12); w.lineTo(0.1, -0.22); w.lineTo(0.04, -0.12); w.lineTo(0, -0.2); w.closePath();
      const wing = mesh(new THREE.ShapeGeometry(w), std(0x3a2a30, { rough: 0.6, side: THREE.DoubleSide }), s * 0.12, 0.02, -0.02); wing.scale.x = s; wing.rotation.y = s * -0.6; body.add(wing);
    }
    const lantern = new THREE.Group(); lantern.position.set(0.17, -0.05, 0.13); body.add(lantern);
    lantern.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), glow(0xffd890, 1.8)));
    lantern.add(mesh(new THREE.ConeGeometry(0.05, 0.04, 8), std(0x2a2a2a, { metal: 0.6 }), 0, 0.055, 0));
    lantern.add(mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 10), std(0x2a2a2a, { metal: 0.6 }), 0, 0.09, 0));
    body.add(mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 20), std(0x2a3a7a, { rough: 0.9 }), 0, 0.15, 0).rotateX(Math.PI / 2));
    for (let i = 0; i < 4; i++) body.add(mesh(new THREE.OctahedronGeometry(0.012, 0), glow(0xfff4c0, 1.2), Math.cos(i * 1.6) * 0.11, 0.15, Math.sin(i * 1.6) * 0.11 + 0.02));
  }
  root.add(blob(0.3));
  root.userData = { kind, body, baseY: body.position.y };
  return shadows(root);
}
