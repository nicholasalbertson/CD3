// Ashlantern: interiors, villagers, bosses and scenery detail. All designs original to this project.
import * as THREE from 'three';
import { mat } from './models.js';

const S = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
function mesh(geo, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
export function shadows(g, cast = true) {
  g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = cast; o.receiveShadow = true; } });
  return g;
}
const glowMat = (c = 0xffd89a, e = 0xffa040, i = 1.4) => new THREE.MeshStandardMaterial({ color: c, emissive: new THREE.Color(e), emissiveIntensity: i });
function eye(r) {
  const g = new THREE.Group();
  g.add(mesh(S(r, 14, 10), mat(0x14110f, { rough: 0.15 })));
  g.add(mesh(S(r * 0.34, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), r * 0.35, r * 0.4, r * 0.75));
  return g;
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

// ------------------------------------------------------------ villagers
export function makeVillager(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  if (kind === 'frog') {
    body.position.y = 0.22;
    const skin = mat(0x6fb04a, { rough: 0.5 });
    body.add(mesh(S(0.24), skin, 0, 0, 0, 1.1, 0.85, 1));
    body.add(mesh(S(0.17), mat(0xe8f0c0, { rough: 0.6 }), 0, -0.05, 0.12, 1.1, 0.8, 0.6));
    for (const s of [-1, 1]) {
      body.add(mesh(S(0.08), skin, s * 0.11, 0.2, 0.06));
      const e = eye(0.05); e.position.set(s * 0.11, 0.22, 0.12); body.add(e);
      body.add(mesh(S(0.06), skin, s * 0.2, -0.17, 0.1, 1.3, 0.4, 1.6));
    }
    const mouth = mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 16, Math.PI), mat(0x2a3a1a), 0, 0.04, 0.2);
    mouth.rotation.z = Math.PI; body.add(mouth);
    const hat = mesh(new THREE.ConeGeometry(0.16, 0.12, 20), mat(0xd8b060, { rough: 0.9 }), 0, 0.33, 0); body.add(hat);
    body.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.015, 24), mat(0xd8b060, { rough: 0.9 }), 0, 0.28, 0));
  } else if (kind === 'rabbit') {
    body.position.y = 0.3;
    const fur = mat(0xc8b8a8, { rough: 0.95 });
    body.add(mesh(S(0.25), fur, 0, 0, 0, 1, 1.15, 0.95));
    body.add(mesh(S(0.15), mat(0xf4ece0), 0, -0.06, 0.12, 1, 1.2, 0.6));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.CapsuleGeometry(0.05, 0.28, 6, 12), fur, s * 0.09, 0.42, -0.02);
      ear.rotation.z = -s * 0.2; body.add(ear);
      body.add(mesh(new THREE.CapsuleGeometry(0.025, 0.2, 4, 8), mat(0xf0b0b0), s * 0.09, 0.42, 0.02).rotateZ(-s * 0.2));
      const e = eye(0.038); e.position.set(s * 0.09, 0.12, 0.2); body.add(e);
    }
    body.add(mesh(S(0.025, 8, 6), mat(0xe08a9a), 0, 0.06, 0.24));
    body.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 20), mat(0x6a8ac0, { rough: 0.9 }), 0, -0.14, 0));
    const hoe = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 6), mat(0x6a4a2a), 0.28, 0.0, 0.05); hoe.rotation.z = -0.15; body.add(hoe);
    body.add(mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), mat(0x8a8a90, { metal: 0.7, rough: 0.4 }), 0.34, 0.4, 0.05));
  } else if (kind === 'mole') {
    body.position.y = 0.24;
    const fur = mat(0x5a4a4a, { rough: 0.95 });
    body.add(mesh(S(0.26), fur, 0, 0, 0, 1.05, 0.95, 1));
    body.add(mesh(S(0.08), mat(0xf0a0a8), 0, 0.02, 0.27, 1, 0.8, 1));
    for (const s of [-1, 1]) {
      const e = eye(0.028); e.position.set(s * 0.08, 0.1, 0.22); body.add(e);
      const paw = mesh(S(0.07), mat(0xf0c0b0), s * 0.2, -0.08, 0.16, 1.2, 0.5, 1); body.add(paw);
      for (let c = -1; c <= 1; c++) body.add(mesh(new THREE.ConeGeometry(0.012, 0.05, 5), mat(0xf4ece0), s * 0.2 + c * 0.025, -0.1, 0.24).rotateX(Math.PI / 2));
    }
    body.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.14, 20), mat(0x8a6a3a, { rough: 0.9 }), 0, -0.12, 0));
    const lampHat = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 16), mat(0xd8a030, { rough: 0.6 }), 0, 0.27, 0); body.add(lampHat);
    body.add(mesh(S(0.04, 10, 8), glowMat(0xfff0c0, 0xffb040, 1.6), 0, 0.29, 0.14));
  } else if (kind === 'duck') {
    body.position.y = 0.26;
    const feath = mat(0xf4f0e6, { rough: 0.8 });
    body.add(mesh(S(0.25), feath, 0, 0, -0.02, 1, 0.95, 1.15));
    body.add(mesh(S(0.15), feath, 0, 0.24, 0.08));
    const bill = mesh(S(0.07), mat(0xf0a030, { rough: 0.5 }), 0, 0.2, 0.24, 1.2, 0.45, 1.3); body.add(bill);
    for (const s of [-1, 1]) {
      const e = eye(0.03); e.position.set(s * 0.07, 0.28, 0.19); body.add(e);
      body.add(mesh(S(0.12), feath, s * 0.22, 0.0, -0.04, 0.4, 0.8, 1.1));
    }
    body.add(mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 20), mat(0x3a6ac0, { rough: 0.8 }), 0, 0.13, 0.05).rotateX(Math.PI / 2));
    const glasses = mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 16), mat(0x2a2a30, { metal: 0.6 }), 0.06, 0.28, 0.21); body.add(glasses);
    body.add(glasses.clone().translateX(-0.12));
  }
  root.add(blob(0.3));
  root.userData = { kind, body, baseY: body.position.y };
  return shadows(root);
}

// ------------------------------------------------------------ chapter decor for town
export function makeStall() {
  const g = new THREE.Group();
  const wood = mat(0x8a5a32, { rough: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.7, 0.7), wood, 0.5, 0.35, 0));
  g.add(mesh(new THREE.BoxGeometry(1.9, 0.06, 0.8), mat(0x6a4224), 0.5, 0.72, 0));
  for (const x of [-0.35, 1.35]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 8), wood, x, 1.2, 0.3));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(0.34, 0.04, 0.95), mat(i % 2 ? 0xf0e0c0 : 0x3a8ad8, { rough: 0.9 }), -0.35 + i * 0.34 + 0.17, 1.86 - (i % 2) * 0.001, 0.15).rotateX(-0.25));
  for (let i = 0; i < 4; i++) { const c = new THREE.Color().setHSL(0.55 + i * 0.1, 0.7, 0.6); g.add(mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.1 }), -0.1 + i * 0.4, 0.82, 0.05)); }
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 6), mat(0x6a4a2a), 1.2, 0.9, -0.15).rotateZ(0.6));
  return shadows(g);
}
export function makeBoard() {
  const g = new THREE.Group();
  const wood = mat(0x7a5230, { rough: 0.85 });
  for (const x of [-0.42, 0.42]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 8), wood, x, 0.7, 0));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.7, 0.06), mat(0xa07a4a, { rough: 0.9 }), 0, 1.0, 0.02));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.08, 0.14), wood, 0, 1.4, 0.02));
  const notes = [0xf4ecd8, 0xf0e0a0, 0xe8f0f8, 0xf4d8d0];
  for (let i = 0; i < 5; i++) { const n = mesh(new THREE.PlaneGeometry(0.2, 0.24), mat(notes[i % 4], { rough: 1 }), -0.32 + i * 0.16, 0.95 + (i % 2) * 0.12, 0.056); n.rotation.z = (i - 2) * 0.06; g.add(n); }
  return shadows(g);
}
export function makeBunting(x0, y0, x1, y1, colors, h = 2.2) {
  const g = new THREE.Group();
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(4, Math.round(len * 2.4));
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, h - Math.sin(t * Math.PI) * 0.45, y0 + (y1 - y0) * t)); }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a3030 })));
  const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.1, 0, 0), new THREE.Vector3(0.1, 0, 0), new THREE.Vector3(0, -0.22, 0)]);
  tri.computeVertexNormals();
  const ang = Math.atan2(x1 - x0, y1 - y0) + Math.PI / 2;
  for (let i = 1; i < n; i++) {
    const f = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide, roughness: 0.8, emissive: new THREE.Color(colors[i % colors.length]), emissiveIntensity: 0.15 }));
    f.position.copy(pts[i]); f.rotation.y = ang; f.userData.sway = i; g.add(f);
  }
  return g;
}

// ------------------------------------------------------------ bosses
export function makeBoss(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.6, scale = 1;
  if (kind === 'warden') {
    const coal = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.95, emissive: new THREE.Color(0xff5a10), emissiveIntensity: 0.25, flatShading: true });
    body.add(mesh(lumpy(0.5, 2, 0.12, 2.2), coal, 0, 0, 0, 1, 1.1, 0.9));
    body.add(mesh(lumpy(0.3, 2, 0.1, 4.1), coal, 0, 0.62, 0.05));
    for (const s of [-1, 1]) {
      body.add(mesh(lumpy(0.2, 1, 0.15, s + 3), coal, s * 0.62, 0.1, 0.05, 1, 1.5, 1));
      body.add(mesh(lumpy(0.17, 1, 0.15, s + 5), coal, s * 0.66, -0.32, 0.12));
    }
    const eyes = new THREE.MeshBasicMaterial({ color: 0xffd060 });
    for (const s of [-1, 1]) body.add(mesh(S(0.06, 10, 8), eyes, s * 0.11, 0.66, 0.31, 1.3, 0.7, 0.5));
    // lantern crown
    const crown = new THREE.Group(); crown.position.y = 0.98;
    crown.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 8), mat(0x3a3028, { metal: 0.6, rough: 0.4 })));
    crown.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 8), glowMat(0xffe0a0, 0xff9a30, 2.2), 0, 0.16, 0));
    crown.add(mesh(new THREE.ConeGeometry(0.17, 0.16, 8), mat(0x3a3028, { metal: 0.6 }), 0, 0.36, 0));
    body.add(crown);
    const l = new THREE.PointLight(0xff9a40, 4, 6, 1.3); l.position.y = 1.15; body.add(l);
    baseY = 0.62; scale = 1.15;
  } else if (kind === 'sentinel') {
    const crystal = new THREE.MeshStandardMaterial({ color: 0xa8dcff, roughness: 0.08, metalness: 0.1, emissive: new THREE.Color(0x3080ff), emissiveIntensity: 0.7, flatShading: true, transparent: true, opacity: 0.9 });
    const armor = mat(0x3a4660, { metal: 0.6, rough: 0.35 });
    body.add(mesh(new THREE.OctahedronGeometry(0.42, 0), crystal, 0, 0, 0, 0.8, 1.3, 0.7));
    body.add(mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.3, 8), armor, 0, 0.08, 0));
    body.add(mesh(new THREE.OctahedronGeometry(0.2, 0), crystal, 0, 0.66, 0, 0.9, 1.2, 0.9));
    body.add(mesh(new THREE.BoxGeometry(0.24, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0.66, 0.15));
    const orbit = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      orbit.add(mesh(new THREE.OctahedronGeometry(0.1, 0), crystal, Math.cos(a) * 0.75, Math.sin(i * 2) * 0.15, Math.sin(a) * 0.75, 0.6, 1.3, 0.6));
    }
    body.add(orbit); body.userData.orbit = orbit;
    for (const s of [-1, 1]) {
      const blade = mesh(new THREE.ConeGeometry(0.08, 0.7, 6), crystal, s * 0.5, -0.05, 0.1); blade.rotation.x = Math.PI * 0.85; body.add(blade);
      body.add(mesh(S(0.14, 12, 8), armor, s * 0.4, 0.2, 0, 1, 0.8, 1));
    }
    const l = new THREE.PointLight(0x6ab8ff, 4, 6, 1.3); l.position.y = 0.4; body.add(l);
    baseY = 1.0; root.userData.float = true; scale = 1.15;
  } else if (kind === 'emberking') {
    const hide = mat(0x3a2a24, { rough: 0.95 });
    const mane = new THREE.MeshStandardMaterial({ color: 0x4a1a0a, emissive: new THREE.Color(0xff5010), emissiveIntensity: 1.3, roughness: 0.9, flatShading: true });
    body.add(mesh(S(0.55, 28, 20), hide, 0, 0, -0.1, 1, 0.85, 1.3));
    body.add(mesh(S(0.32, 24, 18), hide, 0, 0.12, 0.62, 1, 0.9, 1));
    body.add(mesh(lumpy(0.4, 2, 0.28, 7), mane, 0, 0.35, 0.25, 1.3, 0.9, 1.1));
    body.add(mesh(lumpy(0.25, 2, 0.3, 9), mane, 0, 0.42, -0.35, 1, 0.6, 1));
    const horn = mat(0xf0e4cc, { rough: 0.35 });
    for (const s of [-1, 1]) {
      const h1 = mesh(new THREE.ConeGeometry(0.09, 0.55, 12), horn, s * 0.33, 0.35, 0.62); h1.rotation.z = -s * 1.1; h1.rotation.x = 0.5; body.add(h1);
      for (const z of [0.35, -0.5]) body.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.4, 10), hide, s * 0.3, -0.5, z));
    }
    const eyes = new THREE.MeshBasicMaterial({ color: 0xffa030 });
    for (const s of [-1, 1]) body.add(mesh(S(0.05, 10, 8), eyes, s * 0.15, 0.2, 0.9, 1.2, 0.7, 0.5));
    const l = new THREE.PointLight(0xff6020, 5, 7, 1.3); l.position.y = 0.6; body.add(l);
    baseY = 0.7; scale = 1.2;
  }
  body.position.y = baseY;
  root.scale.setScalar(scale);
  root.add(blob(0.7));
  root.userData = Object.assign(root.userData, { kind, body, baseY, boss: true });
  return shadows(root);
}

// ------------------------------------------------------------ interior shell and furniture
export function makeInterior(map, tex) {
  const g = new THREE.Group();
  const def = map.def;
  const W = map.w, H = map.h;
  const k = def.floor === 'wood' ? 'wood' : 'cobble', sc = tex.hdScale || 1;
  const rep = (t) => { if (!t) return null; const c = t.clone(); c.needsUpdate = true; c.repeat.set((W - 2) / sc, (H - 2) / sc); return c; };
  const floor = mesh(new THREE.PlaneGeometry(W - 2, H - 2), new THREE.MeshStandardMaterial({ map: rep(tex[k]), normalMap: rep(tex[k + '_n']), roughnessMap: rep(tex[k + '_r']), color: def.floor === 'wood' ? 0xe8c8a0 : 0xd8d0c4, roughness: 1 }), (W - 1) / 2, 0, (H - 1) / 2);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // walls: back and sides tall, front low so the camera sees in
  const wallM = new THREE.MeshStandardMaterial({ color: def.wall, roughness: 0.9 });
  const trim = mat(0x5a3a22, { rough: 0.8 });
  const wh = 2.4;
  const back = mesh(new THREE.BoxGeometry(W - 1, wh, 0.3), wallM, (W - 1) / 2, wh / 2, 0.35);
  g.add(back);
  for (const x of [0.35, W - 1.35]) g.add(mesh(new THREE.BoxGeometry(0.3, wh, H - 1), wallM, x, wh / 2, (H - 1) / 2));
  g.add(mesh(new THREE.BoxGeometry(W - 1, 0.12, 0.34), trim, (W - 1) / 2, 0.06, 0.37));
  g.add(mesh(new THREE.BoxGeometry(W - 1, 0.1, 0.34), trim, (W - 1) / 2, wh - 0.05, 0.37));
  for (let x = 1; x < W - 1; x += 2) g.add(mesh(new THREE.BoxGeometry(0.12, wh, 0.06), trim, x + 0.5, wh / 2, 0.52));
  // low front wall with a gap at the door
  const fz = H - 1 - 0.35;
  for (let x = 0; x < W; x++) {
    if (x === def.doorX) continue;
    g.add(mesh(new THREE.BoxGeometry(1, 0.45, 0.3), wallM, x, 0.22, fz + 0.2));
  }
  const mat2 = mat(0x7a5030, { rough: 0.7 });
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.95 }), def.doorX, 0.02, H - 1.2));
  // ceiling beams suggested above the back
  for (let x = 1; x < W - 1; x += 2) g.add(mesh(new THREE.BoxGeometry(0.14, 0.14, H - 1.5), trim, x + 0.5, wh, (H - 1) / 2 - 0.2));
  // hanging lanterns
  const lights = [];
  for (let i = 0; i < 2; i++) {
    const x = 2 + i * (W - 5), z = (H - 1) / 2 - 0.5;
    g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 4), mat(0x2a2420), x, wh - 0.3, z));
    g.add(mesh(new THREE.SphereGeometry(0.13, 16, 12), glowMat(0xfff0c0, 0xffa040, 1.8), x, wh - 0.7, z));
    const l = new THREE.PointLight(0xffb060, 4.5, 7, 1.2); l.position.set(x, wh - 0.85, z); l.castShadow = i === 0;
    if (l.castShadow) { l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; }
    g.add(l); lights.push(l);
  }
  for (const f of map.furn) {
    const o = makeFurniture(f.type, tex);
    if (!o) continue;
    o.position.set(f.x + (f.w - 1) / 2, 0, f.y + (f.h - 1) / 2);
    if (f.wallDeco) o.position.z = 0.55;
    if (o.userData.stretch) o.scale.set(f.w, 1, f.h);
    g.add(o);
  }
  g.userData.lights = lights;
  return shadows(g);
}

export function makeFurniture(type, tex) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0xa87a50, roughness: 0.75 });
  const darkWood = mat(0x5a3a22, { rough: 0.75 });
  switch (type) {
    case 'bed': {
      g.add(mesh(new THREE.BoxGeometry(1.8, 0.35, 0.95), wood, 0, 0.2, 0));
      g.add(mesh(new THREE.BoxGeometry(1.7, 0.14, 0.88), mat(0xf4ecdc, { rough: 0.95 }), 0, 0.42, 0));
      g.add(mesh(new THREE.BoxGeometry(1.1, 0.12, 0.9), mat(0x3a6ab0, { rough: 0.95 }), 0.3, 0.48, 0));
      g.add(mesh(new THREE.CapsuleGeometry(0.12, 0.35, 6, 12), mat(0xffffff, { rough: 0.95 }), -0.65, 0.55, 0).rotateX(Math.PI / 2));
      g.add(mesh(new THREE.BoxGeometry(0.1, 0.8, 0.95), wood, -0.92, 0.4, 0));
      break;
    }
    case 'table':
      g.add(mesh(new THREE.BoxGeometry(1.7, 0.08, 0.8), wood, 0, 0.7, 0));
      for (const [x, z] of [[-0.75, -0.32], [0.75, -0.32], [-0.75, 0.32], [0.75, 0.32]]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), darkWood, x, 0.35, z));
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.06, 16), mat(0xe8e0d0, { rough: 0.3 }), -0.4, 0.77, 0));
      g.add(mesh(new THREE.SphereGeometry(0.08, 12, 8), mat(0xc0813e), -0.4, 0.82, 0, 1, 0.6, 1));
      g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), glowMat(0xfff0c0, 0xffa040, 1.5), 0.4, 0.84, 0));
      break;
    case 'stool':
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), wood, 0, 0.42, 0));
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), darkWood, Math.cos(i * 2.1) * 0.13, 0.21, Math.sin(i * 2.1) * 0.13));
      break;
    case 'shelf': case 'bookcase': {
      const tall = type === 'bookcase';
      const w = tall ? 0.9 : 2.0;
      g.add(mesh(new THREE.BoxGeometry(w, tall ? 1.9 : 1.6, 0.4), darkWood, 0, tall ? 0.95 : 0.8, -0.2));
      const rows = tall ? 4 : 3;
      for (let r = 0; r < rows; r++) {
        const y = 0.3 + r * (tall ? 0.42 : 0.45);
        g.add(mesh(new THREE.BoxGeometry(w - 0.1, 0.04, 0.38), wood, 0, y, -0.15));
        for (let k = 0; k < (tall ? 6 : 5); k++) {
          const c = [0x8a2a2a, 0x2a5a8a, 0x3a7a3a, 0xc0a040, 0x6a3a8a, 0xe08a40][(k + r) % 6];
          if (tall) g.add(mesh(new THREE.BoxGeometry(0.09, 0.3, 0.26), mat(c, { rough: 0.8 }), -w / 2 + 0.15 + k * 0.12, y + 0.17, -0.13));
          else if ((k + r) % 2) g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12), glowMat(c, c, 0.3), -w / 2 + 0.25 + k * 0.38, y + 0.14, -0.12));
          else g.add(mesh(new THREE.SphereGeometry(0.1, 12, 8), mat(0xc0813e), -w / 2 + 0.25 + k * 0.38, y + 0.12, -0.12, 1, 0.7, 1));
        }
      }
      break;
    }
    case 'plant':
      g.add(mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.3, 14), mat(0xb0603a, { rough: 0.8 }), 0, 0.15, 0));
      for (let i = 0; i < 7; i++) {
        const leaf = mesh(new THREE.SphereGeometry(0.12, 10, 6), mat(0x4a8a3a, { rough: 0.7 }), Math.cos(i) * 0.12, 0.45 + (i % 3) * 0.1, Math.sin(i) * 0.12, 0.5, 1.4, 0.3);
        leaf.rotation.z = Math.cos(i) * 0.6; leaf.rotation.x = Math.sin(i) * 0.6; g.add(leaf);
      }
      break;
    case 'rug': {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#8a2a2a'; x.fillRect(0, 0, 128, 128);
      x.strokeStyle = '#e8c070'; x.lineWidth = 6; x.strokeRect(8, 8, 112, 112);
      x.strokeStyle = '#2a4a7a'; x.lineWidth = 4; x.strokeRect(20, 20, 88, 88);
      x.fillStyle = '#e8c070'; x.beginPath(); x.moveTo(64, 36); x.lineTo(92, 64); x.lineTo(64, 92); x.lineTo(36, 64); x.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const r = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), 0, 0.01, 0);
      r.rotation.x = -Math.PI / 2; r.userData.rug = true; g.add(r);
      g.userData.stretch = true;
      break;
    }
    case 'stove':
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.7, 0.7), mat(0x2a2a2e, { metal: 0.5, rough: 0.5 }), 0, 0.35, 0));
      g.add(mesh(new THREE.BoxGeometry(0.4, 0.22, 0.05), glowMat(0xff8a3a, 0xff5010, 2), 0, 0.3, 0.36));
      g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10), mat(0x2a2a2e, { metal: 0.5 }), 0.2, 1.4, -0.2));
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.15, 14), mat(0x8a8a90, { metal: 0.8, rough: 0.3 }), -0.15, 0.78, 0));
      break;
    case 'window': {
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.9, 0.06), glowMat(0xbfe0ff, 0x6aa0e0, 0.8), 0, 1.4, 0));
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.08, 0.12), mat(0x5a3a22), 0, 0.92, 0.04));
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.9, 0.1), mat(0x5a3a22), 0, 1.4, 0.03));
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.05, 0.1), mat(0x5a3a22), 0, 1.4, 0.03));
      break;
    }
    case 'counter':
      g.add(mesh(new THREE.BoxGeometry(1.0, 0.85, 0.7), wood, 0, 0.42, 0));
      g.add(mesh(new THREE.BoxGeometry(1.04, 0.06, 0.78), darkWood, 0, 0.87, 0));
      break;
    case 'barrel':
      g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 18), wood, 0, 0.35, 0, 1, 1, 1));
      g.add(mesh(new THREE.SphereGeometry(0.33, 18, 10), wood, 0, 0.35, 0, 1, 0.9, 1));
      for (const y of [0.12, 0.58]) g.add(mesh(new THREE.TorusGeometry(0.31, 0.02, 6, 20), mat(0x4a4a50, { metal: 0.7, rough: 0.4 }), 0, y, 0).rotateX(Math.PI / 2));
      break;
    case 'crate':
      g.add(mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), wood, 0, 0.3, 0));
      for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.74, 0.08, 0.04), darkWood, 0, 0.3 + s * 0.2, 0.36));
      g.add(mesh(new THREE.BoxGeometry(0.08, 0.6, 0.04), darkWood, 0, 0.3, 0.37).rotateZ(0.7));
      break;
    case 'chest':
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.45, 0.55), wood, 0, 0.23, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.8, 16, 1, false, 0, Math.PI), wood, 0, 0.45, 0).rotateZ(Math.PI / 2));
      for (const x of [-0.3, 0.3]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.5, 0.58), mat(0xc9a040, { metal: 0.8, rough: 0.3 }), x, 0.32, 0));
      g.add(mesh(new THREE.BoxGeometry(0.12, 0.14, 0.05), mat(0xe8c050, { metal: 0.9, rough: 0.2 }), 0, 0.42, 0.29));
      break;
    case 'fireplace': {
      g.add(mesh(new THREE.BoxGeometry(2.6, 1.6, 0.6), mat(0x8a8078, { rough: 0.95, flat: true }), 0, 0.8, -0.1));
      g.add(mesh(new THREE.BoxGeometry(1.3, 0.8, 0.3), new THREE.MeshBasicMaterial({ color: 0x120804 }), 0, 0.42, 0.08));
      g.add(mesh(new THREE.ConeGeometry(0.22, 0.45, 10), glowMat(0xffc060, 0xff6010, 2.5), 0, 0.3, 0.1));
      g.add(mesh(new THREE.ConeGeometry(0.15, 0.32, 10), glowMat(0xfff0a0, 0xffa020, 2.5), 0.22, 0.24, 0.12));
      g.add(mesh(new THREE.BoxGeometry(2.8, 0.12, 0.75), darkWood, 0, 1.12, 0));
      const l = new THREE.PointLight(0xff7a30, 3, 5, 1.4); l.position.set(0, 0.5, 0.6); g.add(l);
      g.userData.flicker = l;
      break;
    }
    case 'armchair':
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.4, 0.75), mat(0x6a2a3a, { rough: 0.95 }), 0, 0.3, 0));
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.7, 0.18), mat(0x6a2a3a, { rough: 0.95 }), 0, 0.65, -0.3));
      for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.14, 0.5, 0.7), mat(0x5a2030, { rough: 0.95 }), s * 0.38, 0.45, 0));
      break;
    case 'stairwell': {
      g.add(mesh(new THREE.CylinderGeometry(1.35, 1.4, 0.12, 40), mat(0x8a8070, { rough: 0.9 }), 0, 0.06, 0));
      g.add(mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: 0x020203 }), 0, 0.125, 0).rotateX(-Math.PI / 2));
      for (let i = 0; i < 10; i++) {
        const a = i * 0.55;
        const st = mesh(new THREE.BoxGeometry(0.5, 0.06, 0.28), mat(new THREE.Color(0x9a8e80).multiplyScalar(1 - i * 0.09).getHex()), Math.cos(a) * 0.8, 0.13 - i * 0.002, Math.sin(a) * 0.8);
        st.rotation.y = -a; g.add(st);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: 0x6fd8ff }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.14; ring.userData.noShadow = true; g.add(ring);
      g.userData.ring = ring;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), mat(0xc9a040, { metal: 0.8, rough: 0.3 }), Math.cos(a) * 1.38, 0.3, Math.sin(a) * 1.38));
      }
      g.add(mesh(new THREE.TorusGeometry(1.38, 0.03, 6, 48), mat(0xc9a040, { metal: 0.8, rough: 0.3 }), 0, 0.55, 0).rotateX(Math.PI / 2));
      break;
    }
    case 'pillar':
      g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 2.4, 16), mat(0xb8a890, { rough: 0.9 }), 0, 1.2, 0));
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.16, 0.8), mat(0x9a8a74), 0, 0.08, 0));
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.16, 0.8), mat(0x9a8a74), 0, 2.32, 0));
      g.add(mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat(0xfff0c0, 0xffa040, 1.8), 0, 1.5, 0.33));
      break;
    case 'banner': {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#7a1a1a'; x.fillRect(0, 0, 64, 128);
      x.fillStyle = '#e8c070'; x.beginPath(); x.arc(32, 50, 16, 0, 7); x.fill();
      x.fillStyle = '#7a1a1a'; x.fillRect(26, 40, 12, 22); x.fillStyle = '#ffe8a0'; x.fillRect(29, 44, 6, 14);
      x.fillStyle = '#e8c070'; x.fillRect(0, 0, 64, 6);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      g.add(mesh(new THREE.PlaneGeometry(0.6, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide }), 0, 1.5, 0.05));
      break;
    }
    default: return null;
  }
  return g;
}

// ------------------------------------------------------------ town detail
export function makeLampPost() {
  const g = new THREE.Group();
  const iron = mat(0x2a2a30, { metal: 0.7, rough: 0.4 });
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.8, 10), iron, 0, 0.9, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), iron, 0, 0.05, 0));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), glowMat(0xfff0c0, 0xffa040, 2.0), 0, 1.92, 0));
  g.add(mesh(new THREE.ConeGeometry(0.2, 0.16, 4), iron, 0, 2.14, 0).rotateY(Math.PI / 4));
  return shadows(g);
}
export function makeBench() {
  const g = new THREE.Group();
  const wood = mat(0x8a5a32, { rough: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.06, 0.35), wood, 0, 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.3, 0.05), wood, 0, 0.62, -0.16));
  for (const x of [-0.5, 0.5]) g.add(mesh(new THREE.BoxGeometry(0.06, 0.4, 0.35), mat(0x2a2a30, { metal: 0.6 }), x, 0.2, 0));
  return shadows(g);
}
export function makeSignpost(text) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), mat(0x5a3a22), 0, 0.65, 0));
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#7a5030'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#fbe9c8'; x.font = 'bold 30px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.24, 0.05), [mat(0x7a5030), mat(0x7a5030), mat(0x7a5030), mat(0x7a5030), new THREE.MeshStandardMaterial({ map: t }), mat(0x7a5030)], 0.25, 1.1, 0));
  return shadows(g);
}

// instanced flowers and grass tufts scattered over the town
export function makeFlora(map, rng) {
  const g = new THREE.Group();
  const blocked = (x, y) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= map.w || iy >= map.h) return false;
    if (map.tiles[iy * map.w + ix] === 0 && ix > 0 && iy > 0 && ix < map.w - 1 && iy < map.h - 1) return true;
    return map.paths.some(([px, py]) => px === ix && py === iy);
  };
  const blade = new THREE.ConeGeometry(0.03, 0.22, 3); blade.translate(0, 0.11, 0);
  const tufts = [];
  for (let i = 0; i < 2600; i++) {
    const x = -4 + rng() * (map.w + 8), y = -4 + rng() * (map.h + 8);
    if (blocked(x, y)) continue;
    tufts.push([x, y]);
  }
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0x6aa040, roughness: 0.9 }), tufts.length * 3);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let k = 0;
  for (const [x, y] of tufts) for (let b = 0; b < 3; b++) {
    e.set((rng() - 0.5) * 0.6, rng() * 6, (rng() - 0.5) * 0.6); q.setFromEuler(e);
    const s = 0.6 + rng() * 0.8; sc.set(s, s * (0.8 + rng() * 0.6), s);
    p.set(x + (rng() - 0.5) * 0.15, 0, y + (rng() - 0.5) * 0.15);
    m.compose(p, q, sc); grass.setMatrixAt(k, m);
    grass.setColorAt(k, col.setHSL(0.24 + rng() * 0.06, 0.45, 0.32 + rng() * 0.12)); k++;
  }
  grass.receiveShadow = true;
  g.add(grass);
  const petal = new THREE.SphereGeometry(0.05, 8, 6);
  const flowers = [];
  for (let i = 0; i < 360; i++) {
    const x = 1 + rng() * (map.w - 2), y = 1 + rng() * (map.h - 2);
    if (blocked(x, y)) continue;
    flowers.push([x, y]);
  }
  const fl = new THREE.InstancedMesh(petal, new THREE.MeshStandardMaterial({ roughness: 0.6 }), flowers.length);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), mat(0x4a7a30), flowers.length);
  const palette = [0xff6a8a, 0xffd04a, 0xffffff, 0xb08aff, 0xff8a3a, 0x6ac0ff];
  flowers.forEach(([x, y], i) => {
    const h = 0.14 + rng() * 0.1;
    m.compose(p.set(x, h, y), q.identity(), sc.set(1, 0.7, 1)); fl.setMatrixAt(i, m);
    fl.setColorAt(i, col.set(palette[Math.floor(rng() * palette.length)]));
    m.compose(p.set(x, h / 2, y), q.identity(), sc.set(1, h / 0.2, 1)); stem.setMatrixAt(i, m);
  });
  g.add(fl, stem);
  g.userData.grass = grass; g.userData.flowers = [fl, stem];
  return g;
}

export function makeHills() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x5a8a48, roughness: 1 });
  const far = new THREE.MeshStandardMaterial({ color: 0x7a96aa, roughness: 1, fog: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 34 + (i % 3) * 6;
    const h = mesh(lumpy(6 + (i % 4) * 2, 4, 0.08, i), i % 2 ? far : m, 13 + Math.cos(a) * r, -2, 10 + Math.sin(a) * r, 1.6, 0.7, 1.2);
    g.add(h);
  }
  return g;
}

export function makeSky(top = 0x5a8ad0, bottom = 0xffd8a8) {
  const geo = new THREE.SphereGeometry(90, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vp; void main(){ float t = clamp(vp.y*1.6+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, t),1.0); }',
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.noShadow = true;
  return m;
}

export function makeClouds(rng) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: new THREE.Color(0xffe8d8), emissiveIntensity: 0.35, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 5; k++) c.add(mesh(new THREE.IcosahedronGeometry(1 + rng() * 1.2, 1), m, k * 1.4 - 2.8, rng() * 0.6, rng() * 0.8));
    c.position.set(-20 + rng() * 60, 14 + rng() * 6, -30 + rng() * 25);
    c.scale.setScalar(0.8 + rng() * 0.8);
    g.add(c);
  }
  return g;
}

export function makeChimneySmoke() {
  const n = 40;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = 0; pos[i * 3 + 1] = (i / n) * 3; pos[i * 3 + 2] = 0; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd8d4d0, size: 0.35, transparent: true, opacity: 0.35, depthWrite: false }));
  p.userData.smoke = true;
  return p;
}

// ------------------------------------------------------------ dungeon decor
export function makePillar(theme) {
  const g = new THREE.Group();
  const c = { crystal: 0x7a8aa8, ember: 0x6a4a3a, archive: 0x6a4a34, tide: 0x4a6a6a, abyss: 0x3a3258, roots: 0x5a4a2a, fungus: 0x3a4a6a, thorn: 0x4a2a20, cloud: 0xe8eef8, storm: 0x5a6070, star: 0x2a2a58 }[theme] || 0xa89a84;
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.3, 1.9, 12), mat(c, { rough: 0.9 }), 0, 0.95, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), mat(new THREE.Color(c).multiplyScalar(0.8).getHex()), 0, 0.07, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), mat(new THREE.Color(c).multiplyScalar(0.8).getHex()), 0, 1.86, 0));
  return shadows(g);
}
export function makeRubble(seed, theme) {
  const g = new THREE.Group();
  const c = { crystal: 0x6a7890, ember: 0x4a3028, archive: 0x5a4030, tide: 0x3a5a5a, abyss: 0x2a2448, roots: 0x4a4a2a, fungus: 0x2a3a5a, thorn: 0x3a1a14, cloud: 0xd8e4f4, storm: 0x40485a, star: 0x20204a }[theme] || 0x8a8070;
  for (let i = 0; i < 5; i++) {
    const s = 0.08 + ((seed * (i + 1) * 7) % 10) / 70;
    g.add(mesh(lumpy(s, 0, 0.2, seed + i), mat(c, { rough: 0.95, flat: true }), Math.cos(i * 2.4 + seed) * 0.25, s * 0.6, Math.sin(i * 2.4 + seed) * 0.25));
  }
  return shadows(g);
}
export function makeRoots(seed) {
  const g = new THREE.Group();
  const m = mat(0x4a3424, { rough: 0.95 });
  for (let i = 0; i < 4; i++) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3((i - 1.5) * 0.2, 1.3, -0.45),
      new THREE.Vector3((i - 1.5) * 0.25 + Math.sin(seed + i) * 0.1, 0.8, -0.38),
      new THREE.Vector3((i - 1.5) * 0.3, 0.3, -0.3 + ((seed + i) % 3) * 0.05),
      new THREE.Vector3((i - 1.5) * 0.35 + Math.cos(seed * i) * 0.15, 0.02, -0.1),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.03 + (i % 2) * 0.015, 6), m));
  }
  return shadows(g);
}
export function makeDecal(texture, size, tint = 0xffffff, emissive = false) {
  const m = new THREE.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, color: tint, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  if (emissive) { m.emissive = new THREE.Color(tint); m.emissiveMap = texture; m.emissiveIntensity = 1.5; }
  const d = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  d.rotation.x = -Math.PI / 2; d.position.y = 0.006; d.receiveShadow = true; d.userData.noShadow = true;
  return d;
}

// ------------------------------------------------------------ objective marker
export function makeMarker() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffe070, transparent: true, opacity: 0.9 });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 4), m);
  arrow.rotation.x = Math.PI; arrow.position.y = 1.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 40), m);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.04;
  g.add(arrow, ring);
  g.userData = { arrow, ring };
  return g;
}

// ------------------------------------------------------------ trickster foes
export function makeTrickster(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.3, float = false;
  if (kind === 'moth') {
    const fuzz = mat(0x8a7a9a, { rough: 0.95 });
    body.add(mesh(S(0.15), fuzz, 0, 0, 0, 1, 1, 1.3));
    body.add(mesh(S(0.11), fuzz, 0, 0.06, 0.18));
    for (const s of [-1, 1]) {
      const e = eye(0.04); e.position.set(s * 0.055, 0.09, 0.27); body.add(e);
      const ant = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 4), mat(0x3a3040), s * 0.05, 0.22, 0.2); ant.rotation.z = -s * 0.4; ant.rotation.x = 0.4; body.add(ant);
      body.add(mesh(S(0.02, 8, 6), mat(0xe0c060, { emissive: 0xa08020, ei: 0.5 }), s * 0.09, 0.3, 0.25));
      const wing = new THREE.Group(); wing.position.set(s * 0.1, 0.05, 0);
      const wm = new THREE.MeshStandardMaterial({ color: 0xd8c8f0, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
      const w = mesh(new THREE.CircleGeometry(0.22, 18), wm, s * 0.18, 0.05, 0); w.rotation.y = s * Math.PI / 2; w.scale.set(1, 0.75, 1); wing.add(w);
      wing.add(mesh(S(0.05, 10, 8), mat(0x6a4a9a, { rough: 0.6 }), s * 0.2, 0.08, 0.01, 0.2, 1, 1));
      body.add(wing);
      body.userData['wing' + (s > 0 ? 'R' : 'L')] = wing;
    }
    // a little sack for loot
    body.add(mesh(S(0.07, 12, 8), mat(0xb08a5a, { rough: 0.9 }), 0, -0.14, -0.05, 1, 1.1, 1));
    baseY = 0.55; float = true;
  } else if (kind === 'puff') {
    const cap = mat(0xb04a6a, { rough: 0.7 });
    body.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 16), mat(0xf0e0c8, { rough: 0.9 }), 0, -0.05, 0));
    body.add(mesh(new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, 0.05, 0, 1, 0.75, 1));
    for (let i = 0; i < 7; i++) body.add(mesh(S(0.035, 8, 6), mat(0xfff0e0), Math.cos(i * 0.9) * 0.16, 0.18 + (i % 2) * 0.03, Math.sin(i * 0.9) * 0.16, 1, 0.5, 1));
    for (const s of [-1, 1]) { const e = eye(0.035); e.position.set(s * 0.06, 0.0, 0.12); body.add(e); }
    body.add(mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), mat(0x3a1a20), 0, -0.07, 0.13));
    baseY = 0.17;
  } else if (kind === 'wax') {
    const wax = new THREE.MeshStandardMaterial({ color: 0xf0d890, roughness: 0.35, transparent: true, opacity: 0.92, emissive: new THREE.Color(0xc08a20), emissiveIntensity: 0.25 });
    body.add(mesh(lumpy(0.26, 3, 0.06, 4.4), wax, 0, 0, 0, 1.1, 0.75, 1.1));
    const wick = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 6), mat(0x2a2020), 0, 0.22, 0); body.add(wick);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffc050 }));
    fl.position.y = 0.31; fl.userData.noShadow = true; body.add(fl);
    for (const s of [-1, 1]) { const e = eye(0.04); e.position.set(s * 0.09, 0.04, 0.24); body.add(e); }
    for (let i = 0; i < 4; i++) body.add(mesh(S(0.04, 8, 6), wax, Math.cos(i * 1.6) * 0.24, -0.12, Math.sin(i * 1.6) * 0.24, 1, 1.6, 1));
    baseY = 0.2;
  }
  body.position.y = baseY;
  root.add(blob(0.28));
  root.userData = { kind, body, baseY, float };
  return shadows(root);
}

// ------------------------------------------------------------ new items and gear
export function makeItem2(key) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = 0.2;
  g.add(inner);
  const orb = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85, emissive: new THREE.Color(c), emissiveIntensity: 0.6 });
  const wandColor = { gustwand: 0x8ad8ff, dozewand: 0xb08aff, mirewand: 0x6ae0a0, blazewand: 0xff6a30, swapwand: 0xf0a0ff }[String(key).replace(/\d+$/, '')];
  if (wandColor) {
    const stick = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.32, 8), mat(0x6a4a2a, { rough: 0.7 }), 0, 0, 0);
    stick.rotation.z = 0.9; inner.add(stick);
    inner.add(mesh(new THREE.OctahedronGeometry(0.045, 0), orb(wandColor), -0.13, 0.09, 0));
    g.userData.inner = inner;
    return shadows(g);
  }
  switch (key) {
    case 'pebble':
      for (let i = 0; i < 3; i++) inner.add(mesh(new THREE.DodecahedronGeometry(0.045 - i * 0.008, 0), mat(0x8a8478, { rough: 0.95 }), (i - 1) * 0.06, -0.03 + (i === 1 ? 0.03 : 0), (i % 2) * 0.03));
      break;
    case 'ironspike': {
      const c = mesh(new THREE.ConeGeometry(0.025, 0.26, 8), mat(0xa8acb8, { metal: 0.9, rough: 0.3 }), 0, 0, 0);
      c.rotation.z = 1.2; inner.add(c);
      break;
    }
    case 'cureherb':
      for (let i = 0; i < 5; i++) { const l = mesh(S(0.06, 10, 6), mat(0x6ac04a), Math.cos(i * 1.25) * 0.06, 0.02 + i * 0.01, Math.sin(i * 1.25) * 0.06, 0.6, 0.15, 1.6); l.rotation.y = i * 1.25; inner.add(l); }
      inner.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 4), mat(0x3a7a2a), 0, -0.04, 0));
      break;
    case 'sleepseed': case 'blastseed': {
      const c = key === 'sleepseed' ? 0x9a7ad8 : 0xe05a2a;
      inner.add(mesh(S(0.08, 14, 10), mat(c, { rough: 0.5, emissive: c, ei: 0.3 }), 0, 0, 0, 0.8, 1.2, 0.8));
      inner.add(mesh(new THREE.ConeGeometry(0.02, 0.06, 6), mat(0x4a7a2a), 0, 0.11, 0));
      break;
    }
    case 'sleeporb': case 'sloworb':
      inner.add(mesh(S(0.11, 20, 14), orb(key === 'sleeporb' ? 0xb08aff : 0x6ae0c0)));
      inner.add(mesh(S(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 0));
      break;
    case 'revive': {
      const m = new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: new THREE.Color(0xff8a20), emissiveIntensity: 1.2, roughness: 0.3 });
      inner.add(mesh(new THREE.OctahedronGeometry(0.09, 1), m, 0, 0, 0, 0.8, 1.3, 0.8));
      inner.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }), 0, 0.14, 0));
      break;
    }
    case 'ironclaw': case 'emberclaw': {
      const m = key === 'ironclaw' ? mat(0xb8bcc8, { metal: 0.9, rough: 0.3 }) : new THREE.MeshStandardMaterial({ color: 0xe0703a, metalness: 0.6, roughness: 0.3, emissive: new THREE.Color(0xff4010), emissiveIntensity: 0.5 });
      inner.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.08), mat(0x5a3a22), 0, -0.04, 0));
      for (let i = -1; i <= 1; i++) { const c = mesh(new THREE.ConeGeometry(0.025, 0.18, 8), m, i * 0.05, 0.06, 0.02); c.rotation.x = 0.35; inner.add(c); }
      break;
    }
    case 'leafcharm': case 'stonecharm': case 'thriftcharm': {
      const c = { leafcharm: 0x5ac04a, stonecharm: 0x8a8e9a, thriftcharm: 0xe0b040 }[key];
      inner.add(mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 24), mat(0xc9a040, { metal: 0.8, rough: 0.3 }), 0, 0.08, 0));
      inner.add(mesh(new THREE.OctahedronGeometry(0.06, 0), mat(c, { rough: 0.3, emissive: c, ei: 0.3, flat: true }), 0, -0.02, 0, 1, 1.3, 0.5));
      break;
    }
    default: return null;
  }
  g.add(blob(0.16));
  g.userData = { inner, kind: 'item' };
  return shadows(g);
}

// ------------------------------------------------------------ traps
export function makeTrap(type) {
  const g = new THREE.Group();
  const plate = mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 20), mat(0x4a4440, { rough: 0.8, metal: 0.3 }), 0, 0.015, 0);
  g.add(plate);
  const col = { spike: 0xd0d0d8, doze: 0xb08aff, warp: 0x6ab0ff, grumble: 0xc08a40, tar: 0x2a2a2a }[type] || 0xffffff;
  if (type === 'spike') {
    for (let i = 0; i < 7; i++) { const a = i * 0.9; g.add(mesh(new THREE.ConeGeometry(0.03, 0.12, 6), mat(col, { metal: 0.9, rough: 0.3 }), Math.cos(a) * 0.18 * (i % 2 ? 1 : 0.5), 0.08, Math.sin(a) * 0.18 * (i % 2 ? 1 : 0.5))); }
  } else {
    const sym = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: col }), 0, 0.035, 0);
    sym.rotation.x = Math.PI / 2; sym.userData.noShadow = true; g.add(sym);
    const dot = mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: col }), 0, 0.036, 0);
    dot.rotation.x = -Math.PI / 2; g.add(dot);
  }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}
