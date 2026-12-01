// Ashlantern: foes, bosses and decor of the Rootmaze and the Skyward Stair. All designs original to this project.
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
const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0, flatShading: !!o.flat }, o.emissive !== undefined ? { emissive: new THREE.Color(o.emissive), emissiveIntensity: o.ei ?? 1 } : {}, o.opacity !== undefined ? { transparent: true, opacity: o.opacity, depthWrite: o.opacity > 0.8 } : {}, o.side ? { side: o.side } : {}));
const glossy = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }, o));
const glow = (color, i = 1.8) => new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: i, roughness: 0.4 });
function eyes(group, r, sep, y, z, color = 0xffffff, glowing = false) {
  for (const s of [-1, 1]) {
    const e = mesh(S(r, 12, 8), glowing ? glow(color, 2.4) : new THREE.MeshBasicMaterial({ color }), s * sep, y, z, 1, 1, 0.6);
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
function tube(points, r, material, seg = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 8), material);
}
function thorns(group, mat, n, r, y, len = 0.08, seed = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + seed, el = Math.sin(i * 1.7 + seed) * 0.9;
    const d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    const t = mesh(new THREE.ConeGeometry(len * 0.22, len, 6), mat, d.x * r, y + d.y * r, d.z * r);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); group.add(t);
  }
}
function leaf(color, w = 0.12, h = 0.22) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(w, h * 0.4, 0, h); sh.quadraticCurveTo(-w, h * 0.4, 0, 0);
  return new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), std(color, { rough: 0.7, side: THREE.DoubleSide }));
}
function cloudMat(color = 0xf4f8ff, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 1, emissive: new THREE.Color(color), emissiveIntensity: 0.12 }, o)); }
function cloud(group, mat, n, r, seed = 1, x = 0, y = 0, z = 0) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.1 + seed, rr = r * (0.55 + ((i * 37 + seed * 11) % 10) / 22);
    group.add(mesh(lumpy(rr, 2, 0.08, seed + i), mat, x + Math.cos(a) * r * 0.7, y + Math.sin(i * 1.3) * r * 0.25, z + Math.sin(a) * r * 0.5));
  }
}

// ------------------------------------------------------------ foes
export const WILD_FOES = ['sprigling', 'rootsnap', 'burrowbug', 'acornard', 'thistlehog', 'glowcap', 'lumoth', 'puffball', 'thornling', 'bramblewolf', 'puffcloud', 'zephyr', 'magpie', 'kitewing', 'hailgolem', 'sparkjelly', 'thundermite', 'nimbusram', 'starling', 'comet'];
export function makeWildFoe(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.3, float = false, shadowR = 0.32;
  const bark = std(0x6a4a2e, { rough: 0.95 }), green = std(0x5a9a3a, { rough: 0.8 });
  if (kind === 'sprigling') {
    body.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.4, 10), bark, 0, 0.0, 0));
    for (let i = 0; i < 3; i++) { const r = tube([[0, -0.15, 0], [Math.cos(i * 2.1) * 0.12, -0.24, Math.sin(i * 2.1) * 0.12], [Math.cos(i * 2.1) * 0.2, -0.3, Math.sin(i * 2.1) * 0.2]], 0.025, bark, 8); body.add(r); }
    for (let i = 0; i < 9; i++) { const l = leaf(i % 2 ? 0x6ab84a : 0x4a9a3a, 0.09, 0.2); l.position.set(0, 0.18, 0); l.rotation.set(-0.6 - (i % 3) * 0.2, i * 0.7, 0); body.add(l); }
    eyes(body, 0.03, 0.05, 0.06, 0.1, 0xfff0a0, true);
    baseY = 0.32;
  } else if (kind === 'rootsnap') {
    const r = std(0x5a3a22, { rough: 0.9 });
    body.add(tube([[-0.3, -0.1, -0.2], [-0.15, -0.05, 0.05], [0.1, -0.1, -0.05], [0.2, 0.05, 0.1], [0.1, 0.18, 0.2]], 0.06, r, 28));
    const head = new THREE.Group(); head.position.set(0.08, 0.22, 0.24); body.add(head);
    head.add(mesh(S(0.1, 14, 10), r, 0, 0, 0, 1, 0.8, 1.3));
    head.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 6), std(0xe8dcb8), 0.04, -0.04, 0.1).rotateX(2.2));
    head.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 6), std(0xe8dcb8), -0.04, -0.04, 0.1).rotateX(2.2));
    eyes(head, 0.025, 0.05, 0.04, 0.08, 0xffa040, true);
    for (let i = 0; i < 4; i++) { const l = leaf(0x7aa84a, 0.05, 0.1); l.position.set(-0.2 + i * 0.12, 0.0, -0.1 + i * 0.05); l.rotation.set(-1, i, 0); body.add(l); }
    baseY = 0.14;
  } else if (kind === 'burrowbug') {
    const shell = glossy(0x2a6a5a, { sheen: 0.6, sheenColor: new THREE.Color(0x8affd0) });
    body.add(mesh(S(0.24, 24, 16), shell, 0, 0.02, -0.02, 1, 0.65, 1.25));
    body.add(mesh(new THREE.BoxGeometry(0.01, 0.12, 0.5), std(0x0a1a14), 0, 0.14, -0.02));
    body.add(mesh(S(0.12, 14, 10), std(0x1a2a24, { rough: 0.5 }), 0, 0.0, 0.28, 1.1, 0.8, 0.9));
    for (const s of [-1, 1]) { const m = mesh(new THREE.ConeGeometry(0.03, 0.14, 6), std(0x1a1a14), s * 0.06, 0.0, 0.42); m.rotation.x = Math.PI / 2; m.rotation.z = s * 0.4; body.add(m); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.2, 5), std(0x1a1a14), s * 0.24, -0.06, -0.15 + k * 0.15); l.rotation.z = s * 1.0; body.add(l); }
    eyes(body, 0.022, 0.06, 0.04, 0.37, 0xd0ff80, true);
    baseY = 0.14;
  } else if (kind === 'acornard') {
    body.add(mesh(S(0.22, 20, 14), std(0xb07a3a, { rough: 0.55 }), 0, -0.04, 0, 1, 1.15, 1));
    const cap = mesh(S(0.24, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x6a4a2a, { rough: 1 }), 0, 0.12, 0); body.add(cap);
    const capG = new THREE.SphereGeometry(0.24, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2); cap.geometry = capG;
    body.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.08, 6), bark, 0, 0.36, 0));
    body.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12, 1, true), std(0x3a2416), 0, 0.0, 0.2).rotateX(Math.PI / 2));
    eyes(body, 0.032, 0.08, 0.08, 0.17);
    for (const s of [-1, 1]) body.add(mesh(S(0.06, 10, 8), std(0xc89050), s * 0.13, -0.02, 0.12));
    baseY = 0.26;
  } else if (kind === 'thistlehog') {
    const fur = std(0x7a5a8a, { rough: 0.9 });
    body.add(mesh(S(0.28, 24, 16), fur, 0, 0, 0, 1.1, 0.85, 1.25));
    thorns(body, std(0xb090d0, { rough: 0.6 }), 40, 0.27, 0.05, 0.16, 3);
    body.add(mesh(S(0.09, 12, 8), std(0x9a7aa0), 0, -0.04, 0.32, 1.2, 0.9, 1.2));
    body.add(mesh(S(0.035, 8, 6), std(0x2a1a2a), 0, -0.03, 0.42));
    for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.025, 0.1, 6), std(0xf0e8d8), s * 0.07, -0.08, 0.38); t.rotation.x = -0.7; body.add(t); }
    eyes(body, 0.025, 0.09, 0.04, 0.33, 0xff6a8a, true);
    for (const [x, z] of [[-0.18, 0.15], [0.18, 0.15], [-0.18, -0.18], [0.18, -0.18]]) body.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), std(0x4a3a4a), x, -0.22, z));
    baseY = 0.3; shadowR = 0.4;
  } else if (kind === 'glowcap') {
    body.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.3, 14), std(0xe0e4d0, { rough: 0.8 }), 0, -0.05, 0));
    const cap = mesh(new THREE.SphereGeometry(0.28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x2a6ab0, { emissive: 0x2a8aff, ei: 0.7, rough: 0.5 }), 0, 0.08, 0, 1, 0.65, 1); body.add(cap);
    for (let i = 0; i < 9; i++) { const a = i * 2.4; const d = mesh(S(0.03, 8, 6), glow(0xaaf4ff, 2.4), Math.cos(a) * 0.17, 0.2 - (i % 3) * 0.02, Math.sin(a) * 0.17); d.userData.noShadow = true; body.add(d); }
    eyes(body, 0.028, 0.05, 0.0, 0.12);
    baseY = 0.2;
  } else if (kind === 'lumoth') {
    body.add(mesh(new THREE.CapsuleGeometry(0.07, 0.2, 6, 12), std(0xe8e0d0, { rough: 1 }), 0, 0, 0).rotateX(Math.PI / 2));
    body.add(mesh(S(0.08, 14, 10), std(0xf0e8d8, { rough: 1 }), 0, 0.02, 0.16));
    for (const s of [-1, 1]) {
      const w = new THREE.Shape(); w.moveTo(0, 0); w.bezierCurveTo(0.2, 0.25, 0.42, 0.18, 0.38, -0.02); w.bezierCurveTo(0.3, -0.2, 0.1, -0.12, 0, 0);
      const wing = mesh(new THREE.ShapeGeometry(w, 10), std(0xa8f0e0, { emissive: 0x40c0b0, ei: 0.6, side: THREE.DoubleSide, opacity: 0.85 }), s * 0.04, 0.03, 0.02);
      wing.scale.x = s; wing.rotation.x = -Math.PI / 2 + 0.3; wing.userData.flap = s; body.add(wing);
      const an = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 4), std(0x8a8070), s * 0.04, 0.1, 0.2); an.rotation.set(0.6, 0, -s * 0.5); body.add(an);
    }
    eyes(body, 0.022, 0.045, 0.04, 0.21, 0x2a2a3a);
    baseY = 0.6; float = true;
  } else if (kind === 'puffball') {
    body.add(mesh(lumpy(0.27, 3, 0.05, 4), std(0xd8c8a0, { rough: 1 }), 0, 0, 0, 1, 0.9, 1));
    for (let i = 0; i < 18; i++) { const a = i * 2.4, el = Math.sin(i * 1.3) * 0.9; body.add(mesh(S(0.025, 6, 4), std(0xa89870), Math.cos(a) * Math.cos(el) * 0.26, Math.sin(el) * 0.23, Math.sin(a) * Math.cos(el) * 0.26)); }
    eyes(body, 0.035, 0.08, 0.04, 0.23);
    body.add(mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI), std(0x3a2a1a), 0, -0.04, 0.25).rotateZ(Math.PI));
    baseY = 0.25;
  } else if (kind === 'thornling') {
    const red = std(0x8a2a24, { rough: 0.7 });
    body.add(mesh(lumpy(0.2, 2, 0.15, 7), red, 0, 0, 0));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; body.add(tube([[0, 0, 0], [Math.cos(a) * 0.2, 0.15 * Math.sin(i), Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32]], 0.03, red, 10)); }
    thorns(body, std(0xffb080, { emissive: 0xff5a20, ei: 0.6 }), 26, 0.22, 0, 0.12, 5);
    const core = mesh(S(0.07, 10, 8), glow(0xff7030, 2.6), 0, 0.02, 0.15); core.userData.noShadow = true; body.add(core);
    baseY = 0.28;
  } else if (kind === 'bramblewolf') {
    const br = std(0x4a2a1a, { rough: 0.9 });
    const torso = tube([[0, 0.05, -0.32], [0, 0.12, -0.1], [0, 0.14, 0.12], [0, 0.2, 0.28]], 0.13, br, 16); body.add(torso);
    const head = new THREE.Group(); head.position.set(0, 0.3, 0.38); body.add(head);
    head.add(mesh(S(0.13, 14, 10), br, 0, 0, 0, 1, 0.9, 1.2));
    head.add(mesh(new THREE.ConeGeometry(0.07, 0.18, 8), br, 0, -0.03, 0.16).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) head.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 6), br, s * 0.07, 0.12, -0.02));
    eyes(head, 0.025, 0.06, 0.03, 0.12, 0x9aff6a, true);
    for (const [x, z] of [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.24], [0.1, -0.24]]) body.add(tube([[x, 0.1, z], [x * 1.3, -0.05, z + 0.03], [x * 1.2, -0.2, z + 0.06]], 0.035, br, 8));
    body.add(tube([[0, 0.08, -0.32], [0, 0.18, -0.5], [0, 0.3, -0.55]], 0.04, br, 10));
    thorns(body, std(0x7aa04a), 24, 0.16, 0.12, 0.1, 9);
    for (let i = 0; i < 6; i++) { const l = leaf(0x4a7a2a, 0.05, 0.12); l.position.set((i % 2 ? 1 : -1) * 0.1, 0.2, -0.2 + i * 0.08); l.rotation.set(-0.4, i, 0.6); body.add(l); }
    baseY = 0.22; shadowR = 0.42;
  } else if (kind === 'puffcloud') {
    cloud(body, cloudMat(0xf0f4ff), 7, 0.22, 2);
    eyes(body, 0.03, 0.07, 0.02, 0.22, 0x2a3a5a);
    body.add(mesh(S(0.03, 8, 6), std(0xf0a0b0), -0.12, -0.03, 0.22, 1.4, 0.7, 0.5));
    body.add(mesh(S(0.03, 8, 6), std(0xf0a0b0), 0.12, -0.03, 0.22, 1.4, 0.7, 0.5));
    baseY = 0.6; float = true;
  } else if (kind === 'zephyr') {
    const wind = std(0xc8f0ff, { emissive: 0x6ac8ff, ei: 0.8, opacity: 0.7 });
    for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.16 - i * 0.04, 0.02, 8, 30, Math.PI * 1.6), wind, 0, i * 0.1 - 0.1, 0); t.rotation.set(Math.PI / 2, 0, i * 1.4); body.add(t); }
    const core = mesh(S(0.08, 12, 8), glow(0xe8fbff, 2.2)); core.userData.noShadow = true; body.add(core);
    eyes(body, 0.02, 0.035, 0.02, 0.07, 0x2a4a6a);
    body.userData.orbit = body.children[0];
    baseY = 0.65; float = true;
  } else if (kind === 'magpie') {
    const blk = std(0x14161c, { rough: 0.5 }), wht = std(0xd8dce4, { rough: 0.6 }), sheen = glossy(0x1a3a6a, { roughness: 0.3 });
    body.add(mesh(S(0.2, 20, 14), blk, 0, 0, 0, 1, 0.95, 1.25));
    body.add(mesh(S(0.14, 14, 10), wht, 0, -0.04, 0.08, 1.1, 0.9, 1));
    body.add(mesh(S(0.13, 16, 12), blk, 0, 0.2, 0.16));
    body.add(mesh(new THREE.ConeGeometry(0.04, 0.14, 8), std(0x2a2a2a), 0, 0.19, 0.32).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) { const w = mesh(S(0.14, 12, 8), sheen, s * 0.18, 0.02, -0.04, 0.35, 0.8, 1.3); body.add(w); }
    body.add(mesh(new THREE.BoxGeometry(0.08, 0.02, 0.4), sheen, 0, 0.02, -0.36).rotateX(-0.3));
    eyes(body, 0.022, 0.07, 0.23, 0.26, 0xffe080, true);
    body.add(mesh(new THREE.OctahedronGeometry(0.04, 0), glossy(0xffd040, { metalness: 0.9 }), 0, 0.12, 0.36));
    baseY = 0.28;
  } else if (kind === 'kitewing') {
    const sail = std(0xd04a3a, { side: THREE.DoubleSide, rough: 0.8 }), sail2 = std(0xf0d040, { side: THREE.DoubleSide, rough: 0.8 });
    const g2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0, -0.32, 0), new THREE.Vector3(-0.28, 0, 0)]);
    g2.setIndex([0, 1, 3, 1, 2, 3]); g2.computeVertexNormals();
    const k = mesh(g2, sail, 0, 0, 0); k.rotation.x = -1.1; body.add(k);
    const k2 = mesh(g2, sail2, 0, 0.005, 0, 0.5, 0.5, 1); k2.rotation.x = -1.1; body.add(k2);
    body.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 4), std(0x6a4a2a), 0, 0.0, 0).rotateX(Math.PI / 2 - 1.1));
    for (let i = 0; i < 4; i++) body.add(mesh(new THREE.TorusGeometry(0.03, 0.01, 4, 8), i % 2 ? sail : sail2, 0, -0.15 - i * 0.06, -0.3 - i * 0.07));
    eyes(body, 0.03, 0.07, 0.06, 0.1, 0xffffff);
    baseY = 0.6; float = true;
  } else if (kind === 'hailgolem') {
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xc8e8ff, roughness: 0.25, transmission: 0.2, thickness: 0.3, clearcoat: 0.6 });
    body.add(mesh(lumpy(0.3, 1, 0.15, 3), ice, 0, 0, 0, 1, 0.9, 0.9));
    body.add(mesh(lumpy(0.17, 1, 0.12, 6), ice, 0, 0.34, 0.04));
    for (const s of [-1, 1]) { body.add(mesh(lumpy(0.11, 1, 0.15, s + 9), ice, s * 0.36, 0.05, 0.04)); body.add(mesh(lumpy(0.1, 1, 0.12, s + 4), ice, s * 0.16, -0.3, 0)); }
    eyes(body, 0.03, 0.06, 0.36, 0.17, 0x6ad8ff, true);
    baseY = 0.38; shadowR = 0.42;
  } else if (kind === 'sparkjelly') {
    const bell = new THREE.MeshPhysicalMaterial({ color: 0xffe880, emissive: new THREE.Color(0xffc020), emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.75, clearcoat: 1 });
    body.add(mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), bell, 0, 0, 0, 1, 0.8, 1));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; body.add(tube([[Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [Math.cos(a) * 0.16, -0.15, Math.sin(a) * 0.14], [Math.cos(a + 0.4) * 0.1, -0.32, Math.sin(a + 0.4) * 0.1]], 0.012, glow(0xfff4a0, 1.6), 8)); }
    eyes(body, 0.025, 0.06, 0.08, 0.17, 0x3a2a10);
    const l = new THREE.PointLight(0xffd040, 1.5, 3, 2); l.position.y = 0.05; body.add(l);
    baseY = 0.7; float = true;
  } else if (kind === 'thundermite') {
    body.add(mesh(lumpy(0.16, 2, 0.12, 2), std(0x2a2a3a, { rough: 0.4, metal: 0.4 }), 0, 0, 0));
    for (let i = 0; i < 5; i++) { const a = i * 1.26; const b = mesh(new THREE.ConeGeometry(0.035, 0.22, 4), glow(0xfff060, 2.2), Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14); b.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); b.userData.noShadow = true; body.add(b); }
    eyes(body, 0.035, 0.06, 0.03, 0.13, 0xfff8b0, true);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const l = mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.16, 5), std(0x1a1a24), s * 0.16, -0.12, -0.05 + k * 0.1); l.rotation.z = s * 0.8; body.add(l); }
    baseY = 0.2;
  } else if (kind === 'nimbusram') {
    const wool = cloudMat(0xb8c0d0), face = std(0x3a3a48, { rough: 0.6 });
    cloud(body, wool, 8, 0.26, 4);
    const head = new THREE.Group(); head.position.set(0, 0.12, 0.3); body.add(head);
    head.add(mesh(S(0.12, 14, 10), face, 0, 0, 0, 0.9, 1, 1.2));
    for (const s of [-1, 1]) {
      const horn = tube([[s * 0.08, 0.08, -0.02], [s * 0.2, 0.14, -0.08], [s * 0.24, 0.02, 0.0], [s * 0.18, -0.06, 0.06], [s * 0.12, -0.02, 0.1]], 0.035, std(0xe8d8a0, { rough: 0.5 }), 16); head.add(horn);
    }
    eyes(head, 0.025, 0.055, 0.03, 0.12, 0xfff060, true);
    for (const [x, z] of [[-0.14, 0.15], [0.14, 0.15], [-0.14, -0.15], [0.14, -0.15]]) body.add(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.22, 8), face, x, -0.26, z));
    baseY = 0.38; shadowR = 0.42;
  } else if (kind === 'starling') {
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.24; if (i) st.lineTo(Math.cos(a) * r, Math.sin(a) * r); else st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const geo = new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); geo.center();
    body.add(mesh(geo, std(0xffe070, { emissive: 0xffb020, ei: 0.9, rough: 0.3 })));
    eyes(body, 0.026, 0.05, 0.03, 0.08, 0x2a1a08);
    body.add(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 10, Math.PI), std(0x3a2008), 0, -0.03, 0.08).rotateZ(Math.PI));
    baseY = 0.6; float = true;
  } else if (kind === 'comet') {
    body.add(mesh(S(0.14, 18, 12), std(0x6a3aa0, { rough: 0.5 }), 0, 0.05, 0));
    for (const s of [-1, 1]) body.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 8), std(0x6a3aa0), s * 0.08, 0.2, 0).rotateZ(-s * 0.3));
    eyes(body, 0.03, 0.05, 0.08, 0.12, 0xfff0a0, true);
    const ball = mesh(S(0.08, 12, 8), glow(0xffa040, 2.6), 0.14, 0.15, 0.12); ball.userData.noShadow = true; body.add(ball);
    for (let i = 0; i < 5; i++) { const t = mesh(S(0.06 - i * 0.01, 8, 6), std(0xffc070, { emissive: 0xff8020, ei: 1.6 - i * 0.25, opacity: 0.8 - i * 0.12 }), -0.02 - i * 0.07, -0.06 - i * 0.03, -0.16 - i * 0.07); t.userData.noShadow = true; body.add(t); }
    baseY = 0.55; float = true;
  }
  body.position.y = baseY;
  root.add(blob(shadowR));
  root.userData = { kind, body, baseY, float };
  return shadows(root);
}

// ------------------------------------------------------------ bosses
export const WILD_BOSSES = ['mossback', 'sporequeen', 'thornheart', 'galekite', 'thunderhorn', 'hollowstar'];
export function makeWildBoss(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0.6, scale = 1.25, float = false;
  if (kind === 'mossback') {
    const shell = glossy(0x2a3a20, { roughness: 0.45 });
    body.add(mesh(new THREE.SphereGeometry(0.75, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 0, -0.05, 1, 0.75, 1.25));
    const moss = std(0x5a9a3a, { rough: 1 });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.2 + (i % 5) * 0.1; body.add(mesh(lumpy(0.14, 1, 0.2, i), moss, Math.cos(a) * r, 0.45 - r * 0.35, Math.sin(a) * r * 1.2 - 0.05, 1, 0.5, 1)); }
    for (let i = 0; i < 8; i++) { const a = i * 0.8; const f = mesh(S(0.04, 8, 6), std([0xff8ab0, 0xfff070, 0xffffff][i % 3]), Math.cos(a) * 0.4, 0.52, Math.sin(a) * 0.5 - 0.05); body.add(f); }
    const head = new THREE.Group(); head.position.set(0, 0.12, 0.85); body.add(head);
    head.add(mesh(S(0.3, 20, 14), std(0x1a2414, { rough: 0.5 }), 0, 0, 0, 1.1, 0.8, 0.9));
    for (const s of [-1, 1]) { head.add(tube([[s * 0.15, 0.05, 0.15], [s * 0.3, 0.1, 0.45], [s * 0.18, 0.08, 0.7]], 0.05, std(0x3a2a1a, { rough: 0.6 }), 12)); }
    head.add(tube([[0, 0.15, 0.1], [0, 0.45, 0.3], [0, 0.6, 0.15]], 0.06, std(0x3a2a1a, { rough: 0.6 }), 12));
    eyes(head, 0.06, 0.15, 0.08, 0.22, 0xc0ff60, true);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.5, 8), std(0x1a2414), s * 0.75, -0.1, -0.5 + k * 0.45); l.rotation.z = s * 0.9; body.add(l); }
    baseY = 0.4;
  } else if (kind === 'sporequeen') {
    body.add(mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.9, 20), std(0xe4dcc8, { rough: 0.9 }), 0, 0.1, 0));
    body.add(mesh(new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std(0x7a2aa0, { emissive: 0x9a3ad0, ei: 0.5, rough: 0.5 }), 0, 0.5, 0, 1, 0.55, 1));
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.2 + (i % 4) * 0.15; const d = mesh(S(0.06, 8, 6), glow(0xf0a0ff, 2.2), Math.cos(a) * r, 0.5 + 0.44 * Math.sqrt(Math.max(0, 1 - (r / 0.85) ** 2)), Math.sin(a) * r); d.userData.noShadow = true; body.add(d); }
    const crown = new THREE.Group(); crown.position.y = 0.98; body.add(crown);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; const c = mesh(new THREE.ConeGeometry(0.06, 0.24, 6), glow(0xffe070, 1.8), Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18); c.userData.noShadow = true; crown.add(c); }
    crown.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), std(0xd8a020, { metal: 0.8, rough: 0.3 })).rotateX(Math.PI / 2));
    eyes(body, 0.07, 0.15, 0.25, 0.3, 0x1a0a20);
    for (const s of [-1, 1]) body.add(tube([[s * 0.3, 0.2, 0.05], [s * 0.6, 0.0, 0.25], [s * 0.7, -0.2, 0.4]], 0.06, std(0xe4dcc8), 12));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; const m = new THREE.Group(); m.position.set(Math.cos(a) * 0.9, -0.38, Math.sin(a) * 0.9); m.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), std(0xe4dcc8))); m.add(mesh(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0x4a8ad0, { emissive: 0x2a8aff, ei: 0.6 }), 0, 0.06, 0)); body.add(m); }
    const l = new THREE.PointLight(0xd080ff, 4, 7, 1.4); l.position.set(0, 1.0, 0.3); body.add(l);
    baseY = 0.45;
  } else if (kind === 'thornheart') {
    const vine = std(0x3a1a14, { rough: 0.8 });
    for (let i = 0; i < 9; i++) { const a = i * 0.7; body.add(tube([[Math.cos(a) * 0.2, -0.5, Math.sin(a) * 0.2], [Math.cos(a + 1) * 0.6, 0, Math.sin(a + 1) * 0.6], [Math.cos(a + 2) * 0.4, 0.5, Math.sin(a + 2) * 0.4], [Math.cos(a + 3) * 0.1, 0.8, Math.sin(a + 3) * 0.1]], 0.06, vine, 24)); }
    const heart = new THREE.Shape(); heart.moveTo(0, -0.3); heart.bezierCurveTo(-0.45, 0, -0.35, 0.35, 0, 0.18); heart.bezierCurveTo(0.35, 0.35, 0.45, 0, 0, -0.3);
    const hg = new THREE.ExtrudeGeometry(heart, { depth: 0.2, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3 }); hg.center();
    const core = mesh(hg, std(0xc02a2a, { emissive: 0xff3020, ei: 1.4, rough: 0.35 }), 0, 0.2, 0.1, 1.2, 1.2, 1.2); core.userData.noShadow = true; body.add(core); body.userData.pulse = core;
    thorns(body, std(0xa06a4a), 60, 0.62, 0.1, 0.18, 2);
    eyes(body, 0.06, 0.16, 0.32, 0.3, 0xffe070, true);
    const l = new THREE.PointLight(0xff4020, 5, 8, 1.4); l.position.set(0, 0.2, 0.6); body.add(l);
    baseY = 0.7; scale = 1.3;
  } else if (kind === 'galekite') {
    const sail = std(0x3a6ad0, { side: THREE.DoubleSide, rough: 0.7 }), stripe = std(0xf0f0e0, { side: THREE.DoubleSide, rough: 0.7 });
    const pts = [[0, 0.9], [0.9, 0], [0, -1.0], [-0.9, 0]];
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    geo.setIndex([0, 1, 3, 1, 2, 3]); geo.computeVertexNormals();
    const k = mesh(geo, sail); k.rotation.x = -1.0; body.add(k);
    const s2 = mesh(geo, stripe, 0, 0.01, 0, 0.3, 1, 1); s2.rotation.x = -1.0; body.add(s2);
    for (const r of [[0, Math.PI / 2 - 1.0], [Math.PI / 2, 0]]) { const sp = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), std(0x6a4a2a), 0, 0, 0); sp.rotation.set(r[1], 0, r[0]); body.add(sp); }
    for (let i = 0; i < 8; i++) { const b = mesh(new THREE.ConeGeometry(0.06, 0.14, 4), i % 2 ? sail : stripe, 0, -0.5 - i * 0.12, -0.75 - i * 0.18); b.rotation.x = -1; body.add(b); }
    eyes(body, 0.09, 0.22, 0.18, 0.18, 0xffffff);
    body.add(mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 16, Math.PI), std(0x14182a), 0, 0.0, 0.32).rotateZ(Math.PI));
    const wind = std(0xd8f4ff, { emissive: 0x8ad0ff, ei: 0.6, opacity: 0.5 });
    const ring = new THREE.Group(); for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(1.1 + i * 0.15, 0.02, 6, 40, Math.PI * 1.2), wind); t.rotation.set(Math.PI / 2, 0, i * 2); ring.add(t); } body.add(ring); body.userData.orbit = ring;
    baseY = 1.0; float = true; scale = 1.1;
  } else if (kind === 'thunderhorn') {
    const wool = cloudMat(0x7a8296), face = std(0x24242e, { rough: 0.55 });
    cloud(body, wool, 12, 0.62, 7, 0, 0.1, 0);
    const head = new THREE.Group(); head.position.set(0, 0.3, 0.72); body.add(head);
    head.add(mesh(S(0.28, 18, 14), face, 0, 0, 0, 0.9, 1, 1.2));
    for (const s of [-1, 1]) head.add(tube([[s * 0.18, 0.18, -0.05], [s * 0.5, 0.35, -0.25], [s * 0.6, 0.05, -0.1], [s * 0.45, -0.15, 0.1], [s * 0.3, -0.05, 0.25]], 0.08, std(0xf0e090, { emissive: 0xffd020, ei: 0.4, rough: 0.4 }), 20));
    eyes(head, 0.05, 0.12, 0.06, 0.28, 0xfff060, true);
    for (let i = 0; i < 4; i++) { const b = mesh(new THREE.ConeGeometry(0.05, 0.4, 4), glow(0xfff070, 2.4), -0.4 + i * 0.27, 0.75, -0.1); b.rotation.z = (i % 2 ? 0.3 : -0.3); b.userData.noShadow = true; body.add(b); }
    for (const [x, z] of [[-0.35, 0.35], [0.35, 0.35], [-0.35, -0.35], [0.35, -0.35]]) body.add(mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.5, 10), face, x, -0.55, z));
    const l = new THREE.PointLight(0xfff060, 3, 7, 1.5); l.position.set(0, 0.9, 0); body.add(l);
    baseY = 0.75; scale = 1.25;
  } else if (kind === 'hollowstar') {
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x08060f, roughness: 0.15, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color(0x6a40c0) });
    body.add(mesh(S(0.6, 40, 28), dark));
    const halo = mesh(new THREE.TorusGeometry(0.85, 0.05, 12, 60), glow(0xffd890, 2.6)); halo.rotation.x = Math.PI / 2 - 0.3; halo.userData.noShadow = true; body.add(halo);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = mesh(new THREE.ConeGeometry(0.12, 0.7, 6), dark, Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0); sp.rotation.z = a - Math.PI / 2; body.add(sp);
      const tip = mesh(S(0.05, 8, 6), glow(0xb090ff, 2.6), Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0); tip.userData.noShadow = true; body.add(tip);
    }
    eyes(body, 0.1, 0.2, 0.1, 0.52, 0xffe8a0, true);
    const ring = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const m = mesh(new THREE.OctahedronGeometry(0.07, 0), glow(0xfff0c0, 2), Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35); m.userData.noShadow = true; ring.add(m); } body.add(ring); body.userData.orbit = ring;
    const l = new THREE.PointLight(0xb090ff, 5, 9, 1.3); l.position.set(0, 0, 0.9); body.add(l);
    baseY = 1.1; float = true; scale = 1.15;
  }
  body.position.y = baseY;
  root.scale.setScalar(scale);
  root.add(blob(0.8));
  root.userData = { kind, body, baseY, boss: true, float };
  return shadows(root);
}

// ------------------------------------------------------------ decor
export function makeMushrooms(seed, color = 0x4a8ad0, glowColor = 0x2a8aff) {
  const g = new THREE.Group();
  const cap = std(color, { emissive: glowColor, ei: 0.6, rough: 0.5 }), stem = std(0xe4dcc8, { rough: 0.9 });
  for (let i = 0; i < 4; i++) {
    const h = 0.16 + ((seed * 7 + i * 13) % 10) / 30, r = 0.08 + ((seed + i * 5) % 6) / 60;
    const x = Math.cos(i * 2.2 + seed) * 0.16, z = Math.sin(i * 2.2 + seed) * 0.16;
    g.add(mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.4, h, 8), stem, x, h / 2, z));
    g.add(mesh(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap, x, h, z, 1, 0.7, 1));
  }
  return shadows(g);
}
export function makeBramble(seed, color = 0x4a2418) {
  const g = new THREE.Group();
  const vine = std(color, { rough: 0.85 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + seed;
    g.add(tube([[0, 0, 0], [Math.cos(a) * 0.2, 0.25, Math.sin(a) * 0.1], [Math.cos(a + 1) * 0.3, 0.45, Math.sin(a + 1) * 0.15], [Math.cos(a + 2) * 0.15, 0.6, Math.sin(a + 2) * 0.1]], 0.025, vine, 12));
  }
  thorns(g, std(0xc08a6a), 20, 0.25, 0.3, 0.08, seed);
  for (let i = 0; i < 3; i++) { const b = mesh(S(0.03, 8, 6), std(0xc02a3a, { rough: 0.3 }), Math.cos(i * 2 + seed) * 0.2, 0.3 + i * 0.1, Math.sin(i * 2 + seed) * 0.12); g.add(b); }
  return shadows(g);
}
export function makeCloudBank(seed, dark = false) {
  const g = new THREE.Group();
  cloud(g, cloudMat(dark ? 0x5a6070 : 0xf4f8ff, { opacity: 0.92, transparent: true }), 6, 0.45, seed, 0, 0.25, 0);
  g.traverse((o) => { if (o.isMesh) o.userData.noShadow = true; });
  return g;
}
export function makeStarShard(seed) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const h = 0.25 + ((seed * 3 + i * 7) % 8) / 16;
    const c = mesh(new THREE.OctahedronGeometry(0.1, 0), std(0xffe8a0, { emissive: 0xffc040, ei: 1.2, rough: 0.2 }), Math.cos(i * 2.1 + seed) * 0.14, h, Math.sin(i * 2.1 + seed) * 0.14, 0.6, 1.6, 0.6);
    c.userData.noShadow = true; g.add(c);
  }
  const l = new THREE.PointLight(0xffd070, 1.2, 3, 2); l.position.y = 0.5; g.add(l);
  return g;
}

// ------------------------------------------------------------ item pickups for the big item round
const NEW_ITEMS = new Set(['twigclaw', 'copperclaw', 'hookclaw', 'goldclaw', 'frostclaw', 'sparkclaw', 'duskclaw', 'mendclaw', 'forkclaw', 'rootclaw', 'glassclaw', 'starclaw',
  'barkcharm', 'shellcharm', 'wardcharm', 'cloudcharm', 'thorncharm', 'mendcharm', 'kilncharm', 'glasscharm', 'starcharm',
  'bindflux', 'keenflux', 'weldflux', 'riseflux', 'emberflux', 'frostflux', 'sparkflux', 'duskflux', 'goldflux', 'mendflux', 'thornflux', 'wardflux', 'cloudflux',
  'bigtonic', 'focusbrew', 'ironbrew', 'brightoil', 'clearbroth', 'frostcone', 'emberpine', 'dizzynut', 'heavystone', 'starshot',
  'blastorb', 'fireorb', 'dizzorb', 'mendorb', 'revealorb', 'twinleaf', 'whetstone', 'polishcloth', 'mapscroll', 'trapchalk', 'lurescroll',
  'clawmemento', 'charmmemento', 'heartmemento', 'emberstone', 'froststone', 'stormstone']);
const GEAR_TINT = { twigclaw: 0x8a6a3a, copperclaw: 0xc8743a, hookclaw: 0x9aa0a8, goldclaw: 0xe8c040, frostclaw: 0x9ad8ff, sparkclaw: 0xffe060, duskclaw: 0x8a6ad0, mendclaw: 0x7ae0a0, forkclaw: 0xb8c0c8, rootclaw: 0x6a8a3a, glassclaw: 0xd8f4ff, starclaw: 0xffe8a0, ironclaw: 0x9aa0a8, emberclaw: 0xff7a30,
  barkcharm: 0x8a6a3a, shellcharm: 0xf0d8c0, wardcharm: 0x6ab0ff, cloudcharm: 0xf0f4ff, thorncharm: 0xb04a3a, mendcharm: 0x7ae0a0, kilncharm: 0xd86a30, glasscharm: 0xd8f4ff, starcharm: 0xffe8a0, leafcharm: 0x6ab84a, stonecharm: 0x9a9088, thriftcharm: 0xe8c060 };
const ADD_TINT = { burn: 0xff6a20, slow: 0x6ad0ff, confuse: 0xffe040, sleep: 0x9a70ff, gold: 0xffc830, heal: 0x60e090, counter: 0xd04a3a, ward: 0x5aa0ff, dodge: 0xf0f4ff };
const FX_TINT = { bind: 0xc0c0c8, keen: 0x60f0ff, weld: 0xff9a40, rise: 0xfff070 };
export function makeItem4(key, def) {
  if (!def || !(NEW_ITEMS.has(key) || def.forged)) return null;
  const g = new THREE.Group();
  const inner = new THREE.Group(); inner.position.y = 0.2; g.add(inner);
  const base = def.base || key, kind = def.kind;
  if (kind === 'claw') {
    const c = GEAR_TINT[base] || 0xb0b0b0;
    const m = glossy(c, { metalness: 0.7, roughness: 0.3 });
    inner.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.08), std(0x5a3a22), 0, -0.04, 0));
    for (let i = -1; i <= 1; i++) { const t = mesh(new THREE.ConeGeometry(0.025, 0.2, 8), m, i * 0.05, 0.07, 0.02); t.rotation.x = 0.4; inner.add(t); }
  } else if (kind === 'amulet') {
    const c = GEAR_TINT[base] || 0xb0b0b0;
    inner.add(mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 24), std(0x5a3a22), 0, 0.06, 0));
    const d = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 20), glossy(c, { metalness: 0.4 }), 0, -0.02, 0.0); d.rotation.x = Math.PI / 2; inner.add(d);
    inner.add(mesh(new THREE.OctahedronGeometry(0.03, 0), glow(c, 1.2), 0, -0.02, 0.02));
  } else if (kind === 'flux') {
    const c = def.add ? ADD_TINT[def.add] : FX_TINT[def.fx] || 0xffffff;
    inner.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.5 }), 0, 0, 0));
    inner.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 14), glow(c, 1.4), 0, -0.025, 0));
    inner.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), std(0x8a6a4a), 0, 0.1, 0));
  } else if (kind === 'brew') {
    const c = { bigtonic: 0xff5a6a, focusbrew: 0xff9a30, ironbrew: 0x8a6a4a, brightoil: 0xffe070, clearbroth: 0xd8f0e0 }[key] || 0xffffff;
    inner.add(mesh(S(0.08, 16, 12), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1, transmission: 0.3, emissive: new THREE.Color(c), emissiveIntensity: 0.3 }), 0, -0.02, 0));
    inner.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.07, 10), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1 }), 0, 0.08, 0));
    inner.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), std(0xa07a4a), 0, 0.13, 0));
  } else if (kind === 'throw' || kind === 'shot') {
    if (key === 'frostcone') inner.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 10), std(0xc8f0ff, { emissive: 0x4ab0ff, ei: 0.4 }), 0, 0, 0));
    else if (key === 'emberpine') { inner.add(mesh(new THREE.ConeGeometry(0.06, 0.15, 8), std(0x6a3a1a, { rough: 0.9, flat: true }), 0, 0, 0)); inner.add(mesh(S(0.03, 8, 6), glow(0xff7a30, 2), 0, -0.04, 0.04)); }
    else if (key === 'dizzynut') { inner.add(mesh(S(0.07, 14, 10), std(0xb08a4a, { rough: 0.6 }), 0, 0, 0, 1, 1.2, 1)); inner.add(mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 16), std(0xffe040), 0, 0.02, 0).rotateX(1.2)); }
    else if (key === 'heavystone') inner.add(mesh(lumpy(0.09, 1, 0.15, 3), std(0x6a6a70, { rough: 0.9, flat: true }), 0, 0, 0));
    else inner.add(mesh(new THREE.OctahedronGeometry(0.08, 0), std(0xffe070, { emissive: 0xffb020, ei: 1.2 }), 0, 0, 0, 0.7, 1.3, 0.7));
  } else if (kind === 'orb') {
    const c = { blastorb: 0xff7040, fireorb: 0xff9a30, dizzorb: 0xffe040, mendorb: 0x70f0a0, revealorb: 0x9ad8ff }[key] || 0xffffff;
    inner.add(mesh(S(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.05, transparent: true, opacity: 0.85, emissive: new THREE.Color(c), emissiveIntensity: 0.7 }), 0, 0, 0));
  } else if (kind === 'scroll') {
    if (key === 'whetstone') inner.add(mesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), std(0x7a7a80, { rough: 0.95 }), 0, -0.03, 0));
    else if (key === 'polishcloth') inner.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), std(0xd84a5a, { rough: 1 }), 0, -0.04, 0).rotateY(0.4));
    else if (key === 'twinleaf') { for (const s of [-1, 1]) { const l = new THREE.Shape(); l.moveTo(0, 0); l.quadraticCurveTo(0.07, 0.07, 0, 0.16); l.quadraticCurveTo(-0.07, 0.07, 0, 0); const m = mesh(new THREE.ShapeGeometry(l, 6), std(0x7af07a, { emissive: 0x30a040, ei: 0.6, side: THREE.DoubleSide }), s * 0.03, -0.06, 0); m.rotation.z = -s * 0.4; inner.add(m); } }
    else {
      const c = { mapscroll: 0xe8dcb8, trapchalk: 0xf4f4f0, lurescroll: 0x2a2a3a }[key] || 0xe8dcb8;
      const r = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), std(c, { rough: 0.9 }), 0, -0.02, 0); r.rotation.z = Math.PI / 2; inner.add(r);
      inner.add(mesh(new THREE.TorusGeometry(0.037, 0.008, 6, 14), std(0xc03a3a), 0, -0.02, 0).rotateY(Math.PI / 2));
    }
  } else if (kind === 'memento') {
    const c = { clawmemento: 0xff9a50, charmmemento: 0x6ab0ff, heartmemento: 0xff6a8a }[key];
    const f = new THREE.Shape(); f.moveTo(0, -0.1); f.quadraticCurveTo(0.08, 0, 0, 0.14); f.quadraticCurveTo(-0.08, 0, 0, -0.1);
    const m = mesh(new THREE.ShapeGeometry(f, 8), std(c, { emissive: c, ei: 1.0, side: THREE.DoubleSide }), 0, 0, 0); m.userData.noShadow = true; inner.add(m);
  } else if (kind === 'stone') {
    const c = { emberstone: 0xff5a20, froststone: 0x6ad8ff, stormstone: 0xfff060 }[key];
    inner.add(mesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshPhysicalMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: 0.8, roughness: 0.1, clearcoat: 1, flatShading: true }), 0, 0, 0));
  } else return null;
  if (def.forged) { const r = mesh(new THREE.TorusGeometry(0.15, 0.006, 6, 28), glow(0x8ac8ff, 1.6), 0, -0.05, 0); r.rotation.x = Math.PI / 2; r.userData.noShadow = true; inner.add(r); }
  g.add(blob(0.16)); g.userData.inner = inner;
  return shadows(g);
}
