// Ashlantern PSX: every character, enemy, item and prop is modelled here in code.
// All designs are original to this project.
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0, flatShading: !!o.flat });
  if (o.emissive !== undefined) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.opacity > 0.8; }
  matCache.set(key, m);
  return m;
}

const S = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
function mesh(geo, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
function shadows(g) {
  g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function eye(r = 0.045) {
  const g = new THREE.Group();
  g.add(mesh(S(r, 16, 12), mat(0x14110f, { rough: 0.15 })));
  g.add(mesh(S(r * 0.34, 8, 6), mat(0xffffff, { rough: 0.1, emissive: 0xffffff, ei: 0.6 }), r * 0.35, r * 0.4, r * 0.75));
  return g;
}
function blobShadow(r) {
  const tex = blobShadow.tex || (blobShadow.tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })());
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.userData.noShadow = true; m.renderOrder = 1;
  return m;
}

// ------------------------------------------------------------ Ember: soot finch with a rust scarf
export function makeHero() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.34;
  root.add(body);
  const soot = mat(0x4b4c57, { rough: 0.9 });
  const sootDark = mat(0x34353e, { rough: 0.9 });
  const ember = mat(0xe2652b, { rough: 0.8 });
  const cream = mat(0xf3e2c6, { rough: 0.85 });
  const slate = mat(0x5d7394, { rough: 0.8 });
  body.add(mesh(S(0.3), soot, 0, 0, 0, 1, 0.95, 1.05));
  body.add(mesh(S(0.25), soot, 0, 0.24, 0.04, 1, 0.95, 1));
  body.add(mesh(S(0.22), ember, 0, -0.01, 0.195, 1.05, 0.95, 0.66));
  body.add(mesh(S(0.15), cream, 0, -0.13, 0.235, 1.05, 0.7, 0.6));
  // face
  const face = new THREE.Group();
  face.position.set(0, 0.27, 0.225);
  body.add(face);
  for (const s of [-1, 1]) {
    const ring = mesh(S(0.062, 14, 10), cream, s * 0.105, 0.02, 0.02, 1, 1, 0.5);
    ring.rotation.y = s * 0.45;
    face.add(ring);
    const e = eye(0.046); e.position.set(s * 0.108, 0.022, 0.03); face.add(e);
    face.add(mesh(S(0.035, 12, 8), mat(0xf08a7a, { rough: 0.9 }), s * 0.15, -0.055, 0.012, 1, 0.6, 0.5));
  }
  const beakTop = mesh(new THREE.ConeGeometry(0.055, 0.12, 14), mat(0x2b2420, { rough: 0.35 }), 0, -0.035, 0.08);
  beakTop.rotation.x = Math.PI / 2;
  const beakBot = mesh(new THREE.ConeGeometry(0.042, 0.08, 12), mat(0x3a302a, { rough: 0.4 }), 0, -0.06, 0.06);
  beakBot.rotation.x = Math.PI / 2 + 0.25;
  face.add(beakTop, beakBot);
  // crest: three copper feathers swept back
  const copper = mat(0xc9572a, { rough: 0.7 });
  [-0.06, 0, 0.06].forEach((x, i) => {
    const f = mesh(new THREE.ConeGeometry(0.035, 0.2 - Math.abs(x) * 0.8, 10), copper, x, 0.47, -0.02 - i * 0.0);
    f.rotation.x = -0.75; f.rotation.z = -x * 4;
    body.add(f);
  });
  // wings pivot at the shoulder so they can flap
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(s * 0.26, 0.06, -0.02);
    const w = mesh(S(0.17, 20, 14), slate, s * 0.04, -0.07, -0.02, 0.38, 0.85, 1.1);
    w.rotation.z = s * 0.25;
    piv.add(w);
    const tip = mesh(S(0.1, 14, 10), sootDark, s * 0.05, -0.17, -0.1, 0.3, 0.6, 0.9);
    piv.add(tip);
    body.add(piv);
    wings.push(piv);
  }
  // tail
  const tail = new THREE.Group();
  tail.position.set(0, -0.02, -0.28);
  [-0.06, 0.06].forEach((x) => {
    const t = mesh(new THREE.ConeGeometry(0.07, 0.24, 10), sootDark, x, 0.04, -0.08, 1, 1, 0.4);
    t.rotation.x = -2.0; t.rotation.z = x * 3;
    tail.add(t);
  });
  body.add(tail);
  // scarf
  const scarf = mat(0xa8322a, { rough: 0.95 });
  const band = mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 28), scarf, 0, 0.13, 0.03, 1, 1, 1.05);
  band.rotation.x = Math.PI / 2 + 0.15;
  body.add(band);
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.1, 0.12, -0.17);
  const st = mesh(new THREE.BoxGeometry(0.08, 0.2, 0.025), scarf, 0, -0.08, 0);
  st.rotation.z = 0.2;
  scarfTail.add(st);
  scarfTail.add(mesh(new THREE.BoxGeometry(0.08, 0.025, 0.03), mat(0xe8c05a, { rough: 0.6 }), 0.02, -0.17, 0));
  body.add(scarfTail);
  // legs
  const legMat = mat(0xb06a32, { rough: 0.6 });
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.1, 0.12, 0.02);
    leg.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8), legMat, 0, -0.06, 0));
    for (const a of [-0.45, 0, 0.45]) {
      const toe = mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 8), legMat, Math.sin(a) * 0.04, -0.12, 0.035 + Math.cos(a) * 0.01);
      toe.rotation.x = Math.PI / 2; toe.rotation.z = a;
      leg.add(toe);
    }
    root.add(leg);
    legs.push(leg);
  }
  root.add(blobShadow(0.36));
  root.userData = { kind: 'hero', body, wings, legs, tail, scarfTail, beakBot, baseY: 0.34 };
  return shadows(root);
}

// ------------------------------------------------------------ Lumi: paper-lantern spirit
export function makeLumi() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.62;
  root.add(body);
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = -0.2 + t * 0.4;
    const r = 0.11 + Math.sin(t * Math.PI) * 0.12;
    prof.push(new THREE.Vector2(r, y));
  }
  const paper = new THREE.MeshStandardMaterial({ color: 0xfff1d2, roughness: 0.55, emissive: new THREE.Color(0xffa64a), emissiveIntensity: 0.85, side: THREE.DoubleSide });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), paper);
  body.add(shell);
  const rib = mat(0xc49a5e, { rough: 0.6 });
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const r = 0.11 + Math.sin(t * Math.PI) * 0.12;
    const ring = mesh(new THREE.TorusGeometry(r + 0.004, 0.006, 6, 36), rib, 0, -0.2 + t * 0.4, 0);
    ring.rotation.x = Math.PI / 2;
    body.add(ring);
  }
  const wood = mat(0x5b3a22, { rough: 0.7 });
  body.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 24), wood, 0, 0.22, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 24), wood, 0, -0.22, 0));
  const handle = mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20, Math.PI), wood, 0, 0.245, 0);
  body.add(handle);
  // face on the paper
  const face = new THREE.Group();
  face.position.set(0, 0.02, 0.226);
  for (const s of [-1, 1]) {
    face.add(mesh(S(0.026, 12, 8), mat(0x2a1a10, { rough: 0.3 }), s * 0.065, 0.02, 0, 1, 1.35, 0.4));
    face.add(mesh(S(0.022, 10, 8), mat(0xff8a6a, { rough: 0.9, emissive: 0xff6040, ei: 0.3 }), s * 0.11, -0.03, -0.01, 1.2, 0.7, 0.4));
  }
  const smile = mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 14, Math.PI), mat(0x2a1a10), 0, -0.025, 0.002);
  smile.rotation.z = Math.PI;
  face.add(smile);
  body.add(face);
  // tassel and a little flame tail
  const tassel = new THREE.Group();
  tassel.position.y = -0.25;
  tassel.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 6), mat(0xa8322a), 0, -0.04, 0));
  tassel.add(mesh(new THREE.ConeGeometry(0.03, 0.08, 10), mat(0xa8322a, { rough: 0.9 }), 0, -0.11, 0));
  body.add(tassel);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc35a, transparent: true, opacity: 0.9 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 12), flameMat);
  flame.position.y = 0.33;
  flame.userData.noShadow = true;
  body.add(flame);
  const core = new THREE.Mesh(S(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
  core.position.y = 0.3; core.userData.noShadow = true;
  body.add(core);
  const light = new THREE.PointLight(0xffb05a, 5, 8, 1.3);
  light.position.y = 0.1;
  body.add(light);
  root.add(blobShadow(0.24));
  shadows(root);
  shell.castShadow = false;
  root.userData = { kind: 'lumi', body, flame, light, tassel, baseY: 0.62 };
  return root;
}

// ------------------------------------------------------------ enemies
function coalTexture() {
  if (coalTexture.t) return coalTexture.t;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#26211f'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 14; i++) {
    x.strokeStyle = `rgba(255,${90 + Math.random() * 80 | 0},30,${0.6 + Math.random() * 0.4})`;
    x.lineWidth = 1 + Math.random() * 2.5;
    x.beginPath();
    let px = Math.random() * 128, py = Math.random() * 128;
    x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (Math.random() - 0.5) * 40; py += (Math.random() - 0.5) * 40; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  coalTexture.t = t;
  return t;
}

function lumpy(r, detail, amt, seed) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 9 + seed) * Math.cos(v.y * 7 + seed * 2) * Math.sin(v.z * 8 + seed * 3);
    v.multiplyScalar(1 + n * amt);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function glowEyes(group, y, z, sep, color = 0xffb03a, r = 0.04) {
  const m = new THREE.MeshBasicMaterial({ color });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(S(r, 12, 8), m);
    e.position.set(s * sep, y, z);
    e.scale.set(1, 0.7, 0.6);
    e.userData.noShadow = true;
    group.add(e);
  }
}

export function makeEnemy(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let baseY = 0, float = false, shadowR = 0.34;
  if (kind === 'cinderling') {
    const m = new THREE.MeshStandardMaterial({ map: coalTexture(), emissiveMap: coalTexture(), emissive: new THREE.Color(0xff7a2a), emissiveIntensity: 1.4, roughness: 0.95 });
    body.add(mesh(lumpy(0.27, 3, 0.12, 1.7), m, 0, 0, 0, 1, 0.9, 1));
    body.add(mesh(lumpy(0.12, 2, 0.15, 3.1), m, 0.12, 0.2, -0.05));
    glowEyes(body, 0.05, 0.27, 0.09, 0xffd060);
    for (const s of [-1, 1]) body.add(mesh(new THREE.CapsuleGeometry(0.035, 0.08, 4, 8), mat(0x1c1816), s * 0.13, -0.22, 0.03));
    baseY = 0.3;
  } else if (kind === 'bramble') {
    const green = mat(0x3f6b2e, { rough: 0.8 });
    body.add(mesh(S(0.26, 24, 18), green, 0, 0, 0, 1, 1.15, 1));
    const thorn = mat(0xd8c89a, { rough: 0.5 });
    const dirs = new THREE.IcosahedronGeometry(1, 1).attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < dirs.count; i += 2) {
      v.fromBufferAttribute(dirs, i).normalize();
      if (v.y < -0.5 || (v.z > 0.6 && Math.abs(v.y) < 0.4)) continue;
      const t = mesh(new THREE.ConeGeometry(0.025, 0.12, 6), thorn, v.x * 0.27, v.y * 0.3, v.z * 0.27);
      t.lookAt(v.x * 2, v.y * 2, v.z * 2); t.rotateX(Math.PI / 2);
      body.add(t);
    }
    const leaf = mesh(S(0.1, 12, 8), mat(0x6ea33f), 0.05, 0.34, 0, 1.6, 0.25, 0.7);
    leaf.rotation.z = 0.5;
    body.add(leaf);
    const mouth = mesh(S(0.08, 14, 10), mat(0x2a120e), 0, -0.04, 0.22, 1.3, 0.5, 0.5);
    body.add(mouth);
    glowEyes(body, 0.1, 0.25, 0.09, 0xfff2a0, 0.035);
    baseY = 0.3;
  } else if (kind === 'mite') {
    const brick = mat(0xa34a2c, { rough: 0.85 });
    const shell = mesh(S(0.24, 20, 14), brick, 0, 0, 0, 1.1, 0.6, 1.25);
    body.add(shell);
    body.add(mesh(S(0.13, 16, 12), mat(0x6a2a1a), 0, 0.02, 0.26, 1, 0.8, 0.8));
    for (let k = -1; k <= 1; k++) for (const s of [-1, 1]) {
      const leg = mesh(new THREE.CapsuleGeometry(0.02, 0.18, 4, 6), mat(0x3a1a12), s * 0.27, -0.08, k * 0.14);
      leg.rotation.z = s * 1.0;
      body.add(leg);
    }
    glowEyes(body, 0.07, 0.37, 0.05, 0xffe08a, 0.03);
    baseY = 0.2;
  } else if (kind === 'glint' || kind === 'shardling') {
    const crystal = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, metalness: 0.1, emissive: new THREE.Color(0x3a8fff), emissiveIntensity: 0.6, transparent: true, opacity: 0.88, flatShading: true });
    if (kind === 'glint') {
      const c = mesh(new THREE.OctahedronGeometry(0.22, 0), crystal, 0, 0, 0, 0.8, 1.3, 0.8);
      body.add(c);
      const orb = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const s = mesh(new THREE.TetrahedronGeometry(0.06), crystal, Math.cos(i * 2.1) * 0.32, 0, Math.sin(i * 2.1) * 0.32);
        orb.add(s);
      }
      body.add(orb);
      body.userData.orbit = orb;
      glowEyes(body, 0.04, 0.16, 0.06, 0xffffff, 0.03);
      baseY = 0.6; float = true; shadowR = 0.25;
    } else {
      body.add(mesh(S(0.2, 18, 12), mat(0x4a5a78, { rough: 0.7 }), 0, 0, 0, 1.2, 0.6, 1));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sh = mesh(new THREE.ConeGeometry(0.06, 0.32, 6), crystal, Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.1 - 0.04);
        sh.rotation.z = Math.cos(a) * 0.5; sh.rotation.x = Math.sin(a) * 0.5;
        body.add(sh);
      }
      for (const s of [-1, 1]) {
        const claw = mesh(new THREE.ConeGeometry(0.06, 0.2, 6), crystal, s * 0.22, -0.02, 0.18);
        claw.rotation.x = Math.PI / 2;
        body.add(claw);
      }
      glowEyes(body, 0.06, 0.2, 0.07, 0xc8f0ff, 0.032);
      baseY = 0.18;
    }
  } else if (kind === 'ashhorn') {
    const hide = mat(0x4a3b33, { rough: 0.95 });
    body.add(mesh(S(0.34, 24, 18), hide, 0, 0, -0.05, 1, 0.85, 1.25));
    body.add(mesh(S(0.2, 20, 14), hide, 0, 0.08, 0.35, 1, 0.9, 1));
    const mane = new THREE.MeshStandardMaterial({ color: 0x3a1c12, emissive: new THREE.Color(0xff5a1a), emissiveIntensity: 0.8, roughness: 0.9, flatShading: true });
    body.add(mesh(lumpy(0.22, 2, 0.25, 5), mane, 0, 0.22, 0.12, 1.2, 0.8, 1));
    const horn = mat(0xe8dcc0, { rough: 0.4 });
    for (const s of [-1, 1]) {
      const h = mesh(new THREE.ConeGeometry(0.05, 0.3, 10), horn, s * 0.2, 0.2, 0.36);
      h.rotation.z = -s * 1.0; h.rotation.x = 0.4;
      body.add(h);
      body.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.25, 10), hide, s * 0.17, -0.3, 0.2));
      body.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.25, 10), hide, s * 0.17, -0.3, -0.3));
    }
    glowEyes(body, 0.1, 0.535, 0.09, 0xff6a2a, 0.03);
    baseY = 0.42; shadowR = 0.5;
  }
  body.position.y = baseY;
  root.add(blobShadow(shadowR));
  root.userData = { kind, body, baseY, float };
  return shadows(root);
}

// ------------------------------------------------------------ NPCs in town
export function makeNpc(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  if (kind === 'hedgehog') {
    body.position.y = 0.3;
    body.add(mesh(S(0.28), mat(0xd8b48a), 0, 0, 0.04, 1, 0.95, 0.9));
    const quill = mat(0x5a4030, { rough: 0.9 });
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * 1.2 + 0.3;
      const v = new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), -Math.abs(Math.sin(a) * Math.sin(b)) - 0.2).normalize();
      const q = mesh(new THREE.ConeGeometry(0.03, 0.18, 6), quill, v.x * 0.27, v.y * 0.27, v.z * 0.27);
      q.lookAt(v.x * 3, v.y * 3, v.z * 3); q.rotateX(Math.PI / 2);
      body.add(q);
    }
    body.add(mesh(S(0.05, 12, 8), mat(0x2a1a14, { rough: 0.2 }), 0, -0.02, 0.32));
    for (const s of [-1, 1]) { const e = eye(0.035); e.position.set(s * 0.09, 0.07, 0.25); body.add(e); }
    const apron = mesh(S(0.2, 20, 12), mat(0x3d5fb0), 0, -0.1, 0.12, 1.1, 0.8, 0.7);
    body.add(apron);
  } else {
    // owl elder
    body.position.y = 0.38;
    const feather = mat(0x8a7058, { rough: 0.9 });
    body.add(mesh(S(0.3), feather, 0, 0, 0, 1, 1.2, 0.95));
    body.add(mesh(S(0.2), mat(0xe8dcc4), 0, -0.05, 0.16, 1, 1.2, 0.6));
    for (const s of [-1, 1]) {
      body.add(mesh(S(0.1, 16, 12), mat(0xf4ecd8), s * 0.11, 0.18, 0.2, 1, 1, 0.5));
      const e = eye(0.055); e.position.set(s * 0.11, 0.18, 0.25); body.add(e);
      const tuft = mesh(new THREE.ConeGeometry(0.05, 0.16, 8), feather, s * 0.18, 0.38, 0);
      tuft.rotation.z = -s * 0.4;
      body.add(tuft);
    }
    const beak = mesh(new THREE.ConeGeometry(0.04, 0.1, 10), mat(0xd8a040, { rough: 0.4 }), 0, 0.08, 0.3);
    beak.rotation.x = Math.PI / 2 + 0.6;
    body.add(beak);
    const specs = mat(0xc8a040, { metal: 0.8, rough: 0.3 });
    for (const s of [-1, 1]) {
      const r = mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20), specs, s * 0.11, 0.18, 0.28);
      body.add(r);
    }
    const staff = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.8, 8), mat(0x5a3a22), 0.3, -0.05, 0.05);
    staff.rotation.z = -0.1;
    body.add(staff);
  }
  root.add(blobShadow(0.34));
  root.userData = { kind, body, baseY: body.position.y };
  return shadows(root);
}

// ------------------------------------------------------------ items on the floor
export function makeItem(key) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = 0.2;
  g.add(inner);
  const glass = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, emissive: new THREE.Color(e), emissiveIntensity: 0.7 });
  switch (key) {
    case 'bun':
      inner.add(mesh(S(0.13, 20, 14), mat(0xc0813e, { rough: 0.6 }), 0, 0, 0, 1, 0.7, 1));
      for (let i = 0; i < 9; i++) inner.add(mesh(S(0.012, 6, 4), mat(0xf3e6c0), Math.cos(i) * 0.08, 0.07, Math.sin(i * 1.7) * 0.08, 1.5, 0.6, 1));
      break;
    case 'loaf':
      inner.add(mesh(new THREE.CapsuleGeometry(0.09, 0.16, 6, 14), mat(0xd9a04a, { rough: 0.55 }), 0, 0, 0, 1, 0.8, 1).rotateZ(Math.PI / 2));
      inner.add(mesh(S(0.05, 10, 8), mat(0xffc040, { emissive: 0xc07000, ei: 0.4, rough: 0.2 }), 0, 0.08, 0, 1.4, 0.4, 1));
      break;
    case 'tonic': case 'elixir': {
      const big = key === 'elixir';
      const c = big ? 0xffd04a : 0xff5a3a;
      inner.add(mesh(S(big ? 0.12 : 0.1, 18, 14), glass(c, c)));
      inner.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.09, 12), glass(0xffffff, 0x404040), 0, big ? 0.15 : 0.13, 0));
      inner.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), mat(0x7a5030), 0, big ? 0.21 : 0.19, 0));
      break;
    }
    case 'spark':
      inner.add(mesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: new THREE.Color(0xffb000), emissiveIntensity: 1.2, flatShading: true, roughness: 0.3 })));
      break;
    case 'feather': {
      const f = mesh(S(0.14, 16, 8), mat(0xe8f0ff, { emissive: 0x6080ff, ei: 0.3 }), 0, 0, 0, 0.35, 0.08, 1);
      f.rotation.y = 0.6; f.rotation.z = 0.4;
      inner.add(f);
      break;
    }
    case 'charm':
      inner.add(mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 24), mat(0xe08aa8, { metal: 0.5, rough: 0.3, emissive: 0x802040, ei: 0.4 })));
      inner.add(mesh(new THREE.OctahedronGeometry(0.05), mat(0xffe0f0, { emissive: 0xff70a0, ei: 0.8 })));
      break;
    case 'oil':
      inner.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 16), mat(0x6a8a4a, { rough: 0.4 })));
      inner.add(mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), mat(0x6a8a4a), 0.09, 0.03, 0).rotateY(Math.PI / 2));
      break;
    case 'gold': {
      const gm = mat(0xffc93a, { metal: 0.9, rough: 0.25 });
      for (let i = 0; i < 5; i++) inner.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 18), gm, (i % 2) * 0.05 - 0.02, -0.08 + i * 0.022, (i % 3) * 0.02));
      break;
    }
  }
  g.add(blobShadow(0.16));
  g.userData = { inner, kind: 'item' };
  return shadows(g);
}

// ------------------------------------------------------------ stairs down
export function makeStairs() {
  const g = new THREE.Group();
  const stone = mat(0x7a7064, { rough: 0.9 });
  const pit = mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshBasicMaterial({ color: 0x030303 }), 0, 0.02, 0);
  pit.rotation.x = -Math.PI / 2;
  g.add(pit);
  // steps fade into the dark, nearest step brightest, to read as going down
  const shades = [0x9c9082, 0x6c6258, 0x433d36, 0x24211d];
  shades.forEach((c, i) => {
    const st = mesh(new THREE.PlaneGeometry(0.72, 0.15), mat(c, { rough: 0.9 }), 0, 0.026, 0.3 - i * 0.19);
    st.rotation.x = -Math.PI / 2;
    g.add(st);
    const lip = mesh(new THREE.BoxGeometry(0.72, 0.02, 0.025), mat(new THREE.Color(c).multiplyScalar(1.25).getHex()), 0, 0.03, 0.37 - i * 0.19);
    g.add(lip);
  });
  for (const [x, z, w, d] of [[0, 0.45, 1, 0.1], [0, -0.45, 1, 0.1], [0.45, 0, 0.1, 0.8], [-0.45, 0, 0.1, 0.8]]) g.add(mesh(new THREE.BoxGeometry(w, 0.08, d), stone, x, 0.04, z));
  const rune = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 8, 56), new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.8 }));
  rune.rotation.x = Math.PI / 2; rune.position.y = 0.05; rune.userData.noShadow = true;
  g.add(rune);
  g.userData = { rune };
  g.traverse((o) => { if (o.isMesh && o !== rune) o.receiveShadow = true; });
  return g;
}

// ------------------------------------------------------------ town props
export function makeHouse(p, tex) {
  const g = new THREE.Group();
  const w = p.w - 0.15, d = p.h - 0.15, hgt = 1.6;
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wood, normalMap: tex.wood_n, color: 0xe8d4b8, roughness: 0.85 });
  const walls = mesh(new THREE.BoxGeometry(w, hgt, d), wallMat, 0, hgt / 2, 0);
  g.add(walls);
  // frame beams
  const beam = mat(0x4a2f1d, { rough: 0.8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.14, hgt, 0.14), beam, sx * w / 2, hgt / 2, sz * d / 2));
  g.add(mesh(new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1), beam, 0, hgt, 0));
  // gable roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-w / 2 - 0.35, 0); roofShape.lineTo(0, 1.05); roofShape.lineTo(w / 2 + 0.35, 0); roofShape.lineTo(-w / 2 - 0.35, 0);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.5, bevelEnabled: false });
  roofGeo.translate(0, 0, -(d + 0.5) / 2);
  const roof = mesh(roofGeo, mat(p.roof, { rough: 0.7 }), 0, hgt + 0.05, 0);
  g.add(roof);
  // roof tiles as ridges
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) {
      const t = i / 5;
      const ridge = mesh(new THREE.BoxGeometry(0.05, 0.04, d + 0.52), mat(new THREE.Color(p.roof).multiplyScalar(0.75).getHex()), s * (w / 2 + 0.35) * (1 - t), hgt + 0.08 + t * 1.05, 0);
      g.add(ridge);
    }
  }
  // door and windows on the south face (toward the camera)
  const door = mesh(new THREE.BoxGeometry(0.5, 0.85, 0.06), mat(0x5a3820, { rough: 0.7 }), 0, 0.43, d / 2 + 0.02);
  g.add(door);
  g.add(mesh(S(0.03, 8, 6), mat(0xd8b040, { metal: 0.9, rough: 0.3 }), 0.16, 0.45, d / 2 + 0.07));
  const glow = new THREE.MeshStandardMaterial({ color: 0xffd89a, emissive: new THREE.Color(0xffa040), emissiveIntensity: 0.9 });
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.36, 0.05), glow, s * (w / 2 - 0.6), 0.95, d / 2 + 0.01));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), beam, s * (w / 2 - 0.6), 0.75, d / 2 + 0.04));
    g.add(mesh(new THREE.BoxGeometry(0.04, 0.36, 0.07), beam, s * (w / 2 - 0.6), 0.95, d / 2 + 0.03));
  }
  // chimney
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), mat(0x7a6a5a, { rough: 0.9 }), w / 2 - 0.5, hgt + 0.8, -d / 4));
  // sign
  if (p.label) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#6a4428'; x.fillRect(0, 0, 256, 64);
    x.strokeStyle = '#3a2214'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 58);
    x.fillStyle = '#fbe9c8'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(p.label, 128, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sign = mesh(new THREE.PlaneGeometry(1.1, 0.28), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), 0, 1.35, d / 2 + 0.09);
    g.add(sign);
  }
  g.position.set(p.x + p.w / 2 - 0.5, 0, p.y + p.h / 2 - 0.5);
  return shadows(g);
}

export function makeTower(p, tex) {
  const g = new THREE.Group();
  const r = Math.min(p.w, p.h) / 2 - 0.1;
  const brick = new THREE.MeshStandardMaterial({ map: tex.towerBrick, normalMap: tex.wall_n, color: 0xc8b8a0, roughness: 0.9 });
  const body = mesh(new THREE.CylinderGeometry(r * 0.92, r, 4.2, 40, 1, true), brick, 0, 2.1, 0);
  g.add(body);
  g.add(mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.1, 40), mat(0x3a3028), 0, 4.2, 0));
  // stone bands
  const band = mat(0x8c7c68, { rough: 0.85 });
  for (const y of [0.15, 2.2, 4.1]) g.add(mesh(new THREE.TorusGeometry(r * (1 - y * 0.02), 0.08, 8, 48), band, 0, y, 0).rotateX(Math.PI / 2));
  // conical slate roof and lantern top
  const roof = mesh(new THREE.ConeGeometry(r * 1.15, 2.4, 40), mat(0x34465e, { rough: 0.6 }), 0, 5.4, 0);
  g.add(roof);
  const lanternGlow = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: new THREE.Color(0xffa030), emissiveIntensity: 1.6 });
  const topGlow = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: new THREE.Color(0xffa030), emissiveIntensity: 1.8 });
  const topLamp = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), topGlow, 0, 6.8, 0);
  g.add(topLamp);
  g.add(mesh(new THREE.ConeGeometry(0.36, 0.4, 8), mat(0x2a2a30, { metal: 0.6, rough: 0.4 }), 0, 7.25, 0));
  const tl = new THREE.PointLight(0xffb050, 6, 10, 1.4); tl.position.set(0, 6.8, 0); g.add(tl);
  g.userData.lamp = { light: tl, mat: topGlow };
  // arched doorway facing south
  const arch = new THREE.Shape();
  arch.moveTo(-0.7, 0); arch.lineTo(-0.7, 1.4); arch.absarc(0, 1.4, 0.7, Math.PI, 0, true); arch.lineTo(0.7, 0); arch.lineTo(-0.7, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 16);
  const dark = mesh(archGeo, new THREE.MeshBasicMaterial({ color: 0x050405 }), 0, 0, r - 0.02);
  g.add(dark);
  const frame = mat(0xc9a040, { rough: 0.5, metal: 0.3 });
  const archLine = new THREE.Shape();
  archLine.moveTo(-0.85, 0); archLine.lineTo(-0.85, 1.4); archLine.absarc(0, 1.4, 0.85, Math.PI, 0, true); archLine.lineTo(0.85, 0);
  archLine.lineTo(0.7, 0); archLine.lineTo(0.7, 1.4); archLine.absarc(0, 1.4, 0.7, 0, Math.PI, false); archLine.lineTo(-0.7, 0); archLine.lineTo(-0.85, 0);
  const fr = mesh(new THREE.ExtrudeGeometry(archLine, { depth: 0.2, bevelEnabled: false, curveSegments: 16 }), frame, 0, 0, r - 0.1);
  g.add(fr);
  // windows up the tower
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + i * 1.5;
    const wdw = mesh(new THREE.BoxGeometry(0.3, 0.5, 0.1), lanternGlow, Math.sin(a) * (r - 0.05), 2.6 + (i % 2) * 0.6, Math.cos(a) * (r - 0.05));
    wdw.rotation.y = a;
    g.add(wdw);
  }
  // door lamps
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), lanternGlow, s * 1.05, 1.5, r + 0.05));
  }
  g.position.set(p.x + p.w / 2 - 0.5, 0, p.y + p.h / 2 - 0.5);
  return shadows(g);
}

// Trees: bark trunk with branches, and a crown of hundreds of leaf cards that catch light like real foliage
// and sway in the wind. Four shapes are built once and shared, so a whole forest stays cheap.
export const foliageTime = { value: 0 };
export const foliageSeason = { col: { value: new THREE.Color(1, 1, 1) }, mix: { value: 0 } };
function mergeGeos(list) {
  const pos = [], nrm = [], uv = [], col = [];
  for (const { geo, m, color } of list) {
    const g2 = geo.index ? geo.toNonIndexed() : geo;
    g2.applyMatrix4(m);
    const P = g2.attributes.position, N = g2.attributes.normal, U = g2.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      const c = typeof color === 'function' ? color(P.getX(i), P.getY(i), P.getZ(i)) : color; col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
let treeKit = null;
function makeTreeKit() {
  // leaf texture: a spray of small leaves on a clear background
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 34; i++) {
    const lx = 30 + rnd() * 196, ly = 30 + rnd() * 196, a = rnd() * Math.PI * 2, L = 22 + rnd() * 18, W = L * 0.42;
    x.save(); x.translate(lx, ly); x.rotate(a);
    const h = 92 + rnd() * 26, l = 26 + rnd() * 16;
    x.fillStyle = `hsl(${h},${42 + rnd() * 20}%,${l}%)`;
    x.beginPath(); x.moveTo(-L / 2, 0); x.quadraticCurveTo(0, -W, L / 2, 0); x.quadraticCurveTo(0, W, -L / 2, 0); x.fill();
    x.strokeStyle = `hsla(${h},40%,${l + 18}%,0.7)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-L / 2, 0); x.lineTo(L / 2, 0); x.stroke();
    x.restore();
  }
  const leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  // bark texture: vertical furrows
  const bc = document.createElement('canvas'); bc.width = 64; bc.height = 128; const bx = bc.getContext('2d');
  bx.fillStyle = '#5a4030'; bx.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 70; i++) { bx.fillStyle = `rgba(${20 + rnd() * 40},${14 + rnd() * 26},${10 + rnd() * 16},${0.35 + rnd() * 0.4})`; bx.fillRect(rnd() * 64, rnd() * 128, 1.5 + rnd() * 3, 10 + rnd() * 40); }
  for (let i = 0; i < 40; i++) { bx.fillStyle = `rgba(150,130,110,${0.15 + rnd() * 0.2})`; bx.fillRect(rnd() * 64, rnd() * 128, 1, 6 + rnd() * 20); }
  const barkTex = new THREE.CanvasTexture(bc); barkTex.colorSpace = THREE.SRGBColorSpace; barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75, vertexColors: true });
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = foliageTime; sh.uniforms.uSeasonCol = foliageSeason.col; sh.uniforms.uSeasonMix = foliageSeason.mix;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSeasonCol; uniform float uSeasonMix;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, uSeasonCol * lum * 2.4, uSeasonMix); }');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
      vec3 wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #endif
      float sway = max(0.0, position.y - 0.9);
      transformed.x += sin(uTime * 1.3 + wp.x * 0.7 + position.y * 2.0) * 0.035 * sway;
      transformed.z += cos(uTime * 1.1 + wp.z * 0.6 + position.x * 3.0) * 0.025 * sway;`);
  };
  leafMat.customProgramCacheKey = () => 'leafsway';
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95, vertexColors: true });
  const shapes = [];
  for (let v = 0; v < 4; v++) {
    sd = 101 + v * 977;
    const wood = [], leaves = [];
    const trunkH = 1.0 + rnd() * 0.35;
    const tg = new THREE.CylinderGeometry(0.07, 0.15, trunkH, 9, 4); tg.translate(0, trunkH / 2, 0);
    // a gentle bend in the trunk
    const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.sin(y * 2 + v) * 0.04); }
    tg.computeVertexNormals();
    const tuv = tg.attributes.uv; for (let i = 0; i < tuv.count; i++) tuv.setY(i, tuv.getY(i) * 2);
    wood.push({ geo: tg, m: new THREE.Matrix4(), color: (px, py) => new THREE.Color(0.6 + py * 0.25, 0.6 + py * 0.25, 0.6 + py * 0.25) });
    const crowns = [];
    const nC = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < nC; k++) {
      const a = (k / nC) * Math.PI * 2 + rnd(), r = k === 0 ? 0 : 0.28 + rnd() * 0.2;
      crowns.push({ x: Math.cos(a) * r, y: trunkH + 0.35 + rnd() * 0.5 + (k === 0 ? 0.35 : 0), z: Math.sin(a) * r, rx: 0.5 + rnd() * 0.25, ry: 0.42 + rnd() * 0.2 });
    }
    for (const cr of crowns.slice(1)) {
      const len = Math.hypot(cr.x, cr.y - trunkH * 0.75, cr.z);
      const bg = new THREE.CylinderGeometry(0.025, 0.05, len, 6); bg.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(cr.x, cr.y - trunkH * 0.75, cr.z).normalize());
      wood.push({ geo: bg, m: new THREE.Matrix4().compose(new THREE.Vector3(0, trunkH * 0.75, 0), q, new THREE.Vector3(1, 1, 1)), color: new THREE.Color(0.75, 0.75, 0.75) });
    }
    const card = new THREE.PlaneGeometry(1, 1);
    const top = Math.max(...crowns.map((c2) => c2.y + c2.ry)), cx0 = 0, cy0 = trunkH + 0.6;
    for (const cr of crowns) {
      const n = Math.round(60 * cr.rx * cr.ry / 0.25);
      for (let i = 0; i < n; i++) {
        // points biased toward the crown's surface
        let dx, dy, dz; do { dx = rnd() * 2 - 1; dy = rnd() * 2 - 1; dz = rnd() * 2 - 1; } while (dx * dx + dy * dy + dz * dz > 1);
        const k2 = 0.55 + 0.45 * Math.cbrt(rnd());
        const L = Math.hypot(dx, dy, dz) || 1; dx = dx / L * k2; dy = dy / L * k2; dz = dz / L * k2;
        const px = cr.x + dx * cr.rx, py = cr.y + dy * cr.ry, pz = cr.z + dz * cr.rx;
        const sz = 0.36 + rnd() * 0.22;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
        const m = new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sz, sz, sz));
        // light the card as part of a rounded crown, not as a flat plane
        const out = new THREE.Vector3(px - cx0, (py - cy0) * 0.8 + 0.25, pz).normalize();
        const geo = card.clone();
        const nr = geo.attributes.normal; for (let j = 0; j < nr.count; j++) nr.setXYZ(j, out.x, out.y, out.z);
        const shade = 0.55 + 0.45 * Math.min(1, Math.max(0, (py - (cr.y - cr.ry)) / (2 * cr.ry))) * (0.7 + 0.3 * k2);
        const hue = 0.85 + rnd() * 0.3;
        leaves.push({ geo, m, color: new THREE.Color(shade * hue, shade * (0.95 + rnd() * 0.1), shade * 0.85) });
      }
    }
    shapes.push({ wood: mergeGeos(wood), leaves: mergeGeos(leaves), top });
  }
  return { shapes, leafMat, barkMat };
}
export function makeTree(seed = 1) {
  if (!treeKit) treeKit = makeTreeKit();
  const sh = treeKit.shapes[Math.abs(seed) % 4];
  const g = new THREE.Group();
  const w = new THREE.Mesh(sh.wood, treeKit.barkMat); w.castShadow = true; w.receiveShadow = true;
  const l = new THREE.Mesh(sh.leaves, treeKit.leafMat); l.castShadow = true; l.receiveShadow = true;
  g.add(w, l);
  g.rotation.y = (seed * 1.7) % 6.28;
  g.userData.tree = true;
  return g;
}

export function makeRock(seed = 1, s = 1) {
  const r = mesh(lumpy(0.4 * s, 1, 0.18, seed), mat(0x8a8c92, { rough: 0.9, flat: true }), 0, 0.22 * s, 0, 1.1, 0.7, 1);
  return shadows(new THREE.Group().add(r));
}

export function makeWell() {
  const g = new THREE.Group();
  const stone = mat(0x9a9488, { rough: 0.9 });
  g.add(mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.6, 24, 1, true), stone, 0, 0.3, 0));
  g.add(mesh(new THREE.TorusGeometry(0.8, 0.1, 8, 28), stone, 0, 0.6, 0).rotateX(Math.PI / 2));
  const water = mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshStandardMaterial({ color: 0x2a5a7a, roughness: 0.05, metalness: 0.2 }), 0, 0.35, 0);
  water.rotation.x = -Math.PI / 2;
  g.add(water);
  const wood = mat(0x5a3a22);
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), wood, s * 0.75, 1.0, 0));
  const roof = mesh(new THREE.ConeGeometry(1.1, 0.6, 4), mat(0x8a3a2a, { rough: 0.7 }), 0, 1.9, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), wood, 0, 1.4, 0).rotateZ(Math.PI / 2));
  g.position.set(0.5, 0, 0.5);
  return shadows(new THREE.Group().add(g));
}

export function makeChest() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4), mat(0x7a4a28, { rough: 0.7 }), 0, 0.18, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI), mat(0x8a5a30, { rough: 0.7 }), 0, 0.35, 0).rotateZ(Math.PI / 2));
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), mat(0xd8b040, { metal: 0.9, rough: 0.3 }), 0, 0.33, 0.21));
  return shadows(g);
}

export function makeWallLantern() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), mat(0x2a2420, { metal: 0.6, rough: 0.5 }), 0, 0.95, 0.1));
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: new THREE.Color(0xff9a30), emissiveIntensity: 1.8 }), 0, 0.86, 0.2));
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.08, 8), mat(0x2a2420, { metal: 0.6 }), 0, 0.98, 0.2));
  return g;
}

export function makeCrystalCluster(seed = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x8fd0ff, emissive: new THREE.Color(0x2a7aff), emissiveIntensity: 0.9, roughness: 0.1, flatShading: true, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 4; i++) {
    const h = 0.25 + ((seed * (i + 3)) % 7) * 0.05;
    const c = mesh(new THREE.ConeGeometry(0.07, h, 6), m, (i - 1.5) * 0.08, h / 2, (i % 2) * 0.06);
    c.rotation.z = (i - 1.5) * 0.25;
    g.add(c);
  }
  return g;
}
