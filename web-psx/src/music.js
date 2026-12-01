// Ashlantern's own score, composed and played in code with Web Audio. Every theme is original to this game.
// Each track is a key, a tempo, a chord loop, a set of instruments and a seed for its melody. The melody is
// written once per track from a motif (A A' B A'' with a cadence home), so each track keeps its own tune.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
// chords are scale degrees (0 = tonic); 8 bars a loop
export const TRACKS = {
  spring: { key: 'C', mode: 'major', bpm: 92, chords: [0, 5, 3, 4, 0, 5, 1, 4], lead: 'pluck', pad: 0.5, bass: 'walk', arp: 0, bells: 0.25, seed: 11, octave: 5 },
  summer: { key: 'G', mode: 'major', bpm: 104, chords: [0, 3, 1, 4, 0, 3, 4, 4], lead: 'flute', pad: 0.4, bass: 'pulse', arp: 0.5, hat: 0.4, seed: 23, octave: 5 },
  autumn: { key: 'D', mode: 'dorian', bpm: 84, chords: [0, 6, 5, 6, 0, 3, 6, 4], lead: 'flute', pad: 0.6, bass: 'walk', arp: 0.3, bells: 0.1, seed: 37, octave: 5 },
  winter: { key: 'F', mode: 'major', bpm: 72, chords: [0, 2, 3, 0, 5, 3, 1, 4], lead: 'bell', pad: 0.7, bass: 'long', arp: 0, bells: 0.35, seed: 41, octave: 5 },
  night: { key: 'A', mode: 'minor', bpm: 66, chords: [0, 3, 5, 4, 0, 3, 6, 4], lead: 'box', pad: 0.7, bass: 'long', arp: 0, bells: 0.2, seed: 53, octave: 5, sparse: 0.35 },
  festival: { key: 'D', mode: 'major', bpm: 120, chords: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'flute', pad: 0.3, bass: 'pulse', arp: 0.7, hat: 0.7, kick: 0.6, seed: 67, octave: 5 },
  home: { key: 'Bb', mode: 'major', bpm: 76, chords: [0, 3, 0, 4, 5, 3, 1, 4], lead: 'box', pad: 0.6, bass: 'long', arp: 0, bells: 0.15, seed: 71, octave: 5, sparse: 0.25 },
  stone: { key: 'E', mode: 'minor', bpm: 78, chords: [0, 5, 3, 4, 0, 5, 6, 4], lead: 'pluck', pad: 0.6, bass: 'long', arp: 0.3, bells: 0.1, seed: 83, octave: 4, sparse: 0.2 },
  crystal: { key: 'E', mode: 'lydian', bpm: 70, chords: [0, 1, 0, 1, 5, 4, 1, 4], lead: 'bell', pad: 0.7, bass: 'long', arp: 0.4, bells: 0.4, seed: 97, octave: 5, sparse: 0.3 },
  ember: { key: 'D', mode: 'harmonic', bpm: 96, chords: [0, 5, 3, 4, 0, 5, 3, 4], lead: 'pluck', pad: 0.5, bass: 'drive', arp: 0.4, kick: 0.35, seed: 101, octave: 4 },
  archive: { key: 'C', mode: 'minor', bpm: 80, chords: [0, 5, 2, 6, 0, 3, 4, 4], lead: 'box', pad: 0.55, bass: 'walk', arp: 0.3, bells: 0.15, seed: 113, octave: 5, sparse: 0.2 },
  tide: { key: 'F', mode: 'dorian', bpm: 72, chords: [0, 3, 0, 6, 0, 3, 4, 6], lead: 'flute', pad: 0.7, bass: 'long', arp: 0.6, bells: 0.1, seed: 127, octave: 5, sparse: 0.25 },
  abyss: { key: 'Bb', mode: 'phrygian', bpm: 60, chords: [0, 1, 0, 6, 0, 1, 5, 6], lead: 'bell', pad: 0.8, bass: 'long', arp: 0.2, bells: 0.3, seed: 131, octave: 4, sparse: 0.45 },
  roots: { key: 'G', mode: 'dorian', bpm: 88, chords: [0, 3, 6, 4, 0, 3, 4, 4], lead: 'flute', pad: 0.55, bass: 'walk', arp: 0.35, bells: 0.1, seed: 163, octave: 5, sparse: 0.15 },
  fungus: { key: 'C', mode: 'lydian', bpm: 68, chords: [0, 1, 5, 1, 0, 1, 3, 4], lead: 'bell', pad: 0.75, bass: 'long', arp: 0.55, bells: 0.35, seed: 167, octave: 5, sparse: 0.3 },
  thorn: { key: 'A', mode: 'phrygian', bpm: 100, chords: [0, 1, 0, 6, 0, 1, 5, 4], lead: 'pluck', pad: 0.5, bass: 'drive', arp: 0.4, kick: 0.45, seed: 173, octave: 4 },
  cloud: { key: 'F', mode: 'major', bpm: 82, chords: [0, 4, 5, 3, 0, 1, 3, 4], lead: 'flute', pad: 0.7, bass: 'long', arp: 0.5, bells: 0.3, seed: 179, octave: 5 },
  storm: { key: 'D', mode: 'minor', bpm: 112, chords: [0, 6, 5, 4, 0, 6, 3, 4], lead: 'pluck', pad: 0.55, bass: 'drive', arp: 0.5, hat: 0.5, kick: 0.6, seed: 181, octave: 4 },
  star: { key: 'Ab', mode: 'lydian', bpm: 64, chords: [0, 1, 3, 1, 0, 5, 3, 4], lead: 'bell', pad: 0.85, bass: 'long', arp: 0.45, bells: 0.45, seed: 191, octave: 5, sparse: 0.35 },
  boss: { key: 'E', mode: 'harmonic', bpm: 138, chords: [0, 0, 5, 4, 0, 0, 3, 4], lead: 'pluck', pad: 0.4, bass: 'drive', arp: 0.6, kick: 1, hat: 0.6, seed: 149, octave: 4 },
  title: { key: 'Eb', mode: 'major', bpm: 74, chords: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'bell', pad: 0.7, bass: 'long', arp: 0.3, bells: 0.2, seed: 157, octave: 5 },
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const RHYTHMS = [[4, 4, 4, 4], [2, 2, 4, 8], [6, 2, 4, 4], [4, 2, 2, 8], [8, 4, 4], [4, 4, 8], [3, 3, 2, 8], [2, 2, 2, 2, 8], [8, 8]];

// Write the melody for a track: a list of { step, len, deg } in 16th notes over 8 bars, deg relative to the tonic.
function compose(t) {
  const r = rng(t.seed);
  const tones = (bar) => [t.chords[bar], t.chords[bar] + 2, t.chords[bar] + 4];
  const bar = (b, motif) => {
    const out = []; let step = 0, prev = motif ? motif.start : tones(b)[0] + 7;
    const rhythm = motif ? motif.rhythm : RHYTHMS[Math.floor(r() * RHYTHMS.length)];
    rhythm.forEach((len, i) => {
      let deg;
      if (motif && motif.shape) deg = prev + motif.shape[i % motif.shape.length];
      else if (i === 0) { const ts = tones(b).map((d) => d + 7); deg = ts.reduce((a, c) => (Math.abs(c - prev) < Math.abs(a - prev) ? c : a)); } else deg = prev + [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.floor(r() * 9)];
      deg = Math.max(2, Math.min(14, deg));
      if (!(t.sparse && i > 0 && r() < t.sparse)) out.push({ step: b * 16 + step, len, deg });
      prev = deg; step += len;
    });
    return out;
  };
  const motifOf = (b) => { const rh = RHYTHMS[Math.floor(r() * RHYTHMS.length)]; const shape = rh.map(() => [-1, 1, 2, -2, 0, 1][Math.floor(r() * 6)]); return { rhythm: rh, shape, start: tones(b)[0] + 7 }; };
  const A = motifOf(0), B = motifOf(4);
  const notes = [];
  notes.push(...bar(0, A), ...bar(1, null), ...bar(2, Object.assign({}, A, { start: tones(2)[0] + 7 })), ...bar(3, null));
  notes.push(...bar(4, B), ...bar(5, null), ...bar(6, Object.assign({}, A, { start: tones(6)[0] + 7 })));
  notes.push({ step: 7 * 16, len: 12, deg: 7 }); // home to the tonic at the end of the loop
  return notes;
}

export function createMusic(ctx, out) {
  const master = ctx.createGain(); master.gain.value = 0.5;
  const muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000;
  // a soft room: generated impulse response
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.28;
  muffle.connect(master); muffle.connect(verb); verb.connect(wet); wet.connect(master); master.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  const freq = (t, deg, oct) => {
    const sc = MODES[t.mode];
    const o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7;
    const midi = 12 * (oct + 1 + o) + NOTE[t.key] + sc[i];
    return 440 * Math.pow(2, (midi - 69) / 12);
  };
  const env = (g, t0, a, peak, dec, end) => { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(a + 0.01, dec)); return t0 + end; };
  const voice = {
    pluck(f, t0, dur, v, bus) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t0); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t0 + 0.4); const g = ctx.createGain(); o.connect(lp).connect(g).connect(bus); const end = env(g, t0, 0.005, 0.32 * v, Math.min(1.4, dur + 0.5), Math.min(1.5, dur + 0.6)); o.start(t0); o.stop(end); },
    flute(f, t0, dur, v, bus) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; if (dur > 0.3) { const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2; const la = ctx.createGain(); la.gain.setValueAtTime(0, t0); la.gain.linearRampToValueAtTime(10, t0 + 0.3); lfo.connect(la).connect(o.detune); lfo.start(t0); lfo.stop(t0 + dur + 0.2); } const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2; const g2 = ctx.createGain(); g2.gain.value = 0.12; o2.connect(g2); const g = ctx.createGain(); o.connect(g); g2.connect(g); g.connect(bus); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22 * v, t0 + 0.07); g.gain.setValueAtTime(0.2 * v, t0 + Math.max(0.08, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.18); o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.2); o2.stop(t0 + dur + 0.2); },
    bell(f, t0, dur, v, bus) { const g = ctx.createGain(); g.connect(bus); for (const [m, a] of [[1, 1], [2.76, 0.3], [5.4, 0.1]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const ga = ctx.createGain(); ga.gain.value = a; o.connect(ga).connect(g); o.start(t0); o.stop(t0 + 2.6); } env(g, t0, 0.004, 0.2 * v, 2.5, 2.6); },
    box(f, t0, dur, v, bus) { const g = ctx.createGain(); g.connect(bus); for (const [m, a] of [[1, 1], [4, 0.18]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const ga = ctx.createGain(); ga.gain.value = a; o.connect(ga).connect(g); o.start(t0); o.stop(t0 + 1.4); } env(g, t0, 0.003, 0.24 * v, 1.2, 1.4); },
    pad(fs, t0, dur, v, bus) { const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g).connect(bus); for (const f of fs) for (const dt of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t0); o.stop(t0 + dur + 0.9); } g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05 * v, t0 + 0.5); g.gain.setValueAtTime(0.05 * v, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.85); },
    bass(f, t0, dur, v, bus) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const s = ctx.createOscillator(); s.type = 'sine'; s.frequency.value = f / 2; const g = ctx.createGain(); o.connect(g); s.connect(g); g.connect(bus); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.28 * v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.1); o.start(t0); s.start(t0); o.stop(t0 + dur + 0.12); s.stop(t0 + dur + 0.12); },
    kick(t0, v, bus) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.18); const g = ctx.createGain(); o.connect(g).connect(bus); env(g, t0, 0.003, 0.6 * v, 0.24, 0.26); o.start(t0); o.stop(t0 + 0.27); },
    hat(t0, v, bus) { const s = ctx.createBufferSource(); s.buffer = noise; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = ctx.createGain(); s.connect(hp).connect(g).connect(bus); env(g, t0, 0.002, 0.12 * v, 0.05, 0.06); s.start(t0); s.stop(t0 + 0.07); },
  };

  let cur = null, timer = null;
  function tick() {
    if (!cur) return;
    const ahead = ctx.currentTime + 0.3;
    while (cur.next < ahead) { stepAt(cur, cur.step, cur.next); cur.step = (cur.step + 1) % 128; cur.next += cur.sixteenth; }
  }
  function stepAt(p, step, t0) {
    const t = p.t, bus = p.bus, b = Math.floor(step / 16), s = step % 16, root = t.chords[b], six = p.sixteenth;
    const chord = [root, root + 2, root + 4];
    if (s === 0 && t.pad) voice.pad(chord.map((d) => freq(t, d, t.octave - 1)), t0, six * 16, t.pad, bus);
    // bass
    if (t.bass === 'long' && s === 0) voice.bass(freq(t, root, 2), t0, six * 14, 0.8, bus);
    if (t.bass === 'walk' && (s === 0 || s === 8)) voice.bass(freq(t, s ? root + 4 : root, 2), t0, six * 7, 0.8, bus);
    if (t.bass === 'pulse' && s % 4 === 0) voice.bass(freq(t, s === 8 ? root + 4 : root, 2), t0, six * 3, 0.7, bus);
    if (t.bass === 'drive' && s % 2 === 0) voice.bass(freq(t, root, 2), t0, six * 1.6, s % 8 === 0 ? 0.9 : 0.55, bus);
    // arpeggio
    if (t.arp && s % 2 === 0 && (s % 4 === 0 || p.r() < t.arp)) voice.pluck(freq(t, chord[(s / 2) % 3] + (s >= 8 ? 7 : 0), t.octave), t0, six * 2, 0.35 * t.arp, bus);
    // drums
    if (t.kick && (s === 0 || s === 8 || (t.kick > 0.8 && s === 10))) voice.kick(t0, t.kick, bus);
    if (t.hat && s % 2 === 0 && p.r() < t.hat) voice.hat(t0, s % 4 === 2 ? 1 : 0.6, bus);
    // bells sparkle
    if (t.bells && s % 4 === 2 && p.r() < t.bells * 0.4) voice.bell(freq(t, chord[Math.floor(p.r() * 3)] + 14, t.octave), t0, 1, 0.5, bus);
    // melody (the tune repeats every 8 bars; every other time through, it rests for four bars so it never tires)
    if (p.loops % 4 === 3 && b >= 4) { if (step === 127) p.loops++; return; }
    for (const n of p.melody) if (n.step === step) voice[t.lead](freq(t, n.deg, t.octave - 1), t0, n.len * six, 1, bus);
    if (step === 127) p.loops++;
  }
  function play(id, fade = 1.2) {
    if (cur && cur.id === id) return;
    const t = TRACKS[id]; if (!t) return;
    const now = ctx.currentTime;
    if (cur) { const old = cur; old.bus.gain.setTargetAtTime(0.0001, now, fade / 3); setTimeout(() => { try { old.bus.disconnect(); } catch { /* gone */ } }, fade * 1000 + 600); }
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, now); bus.gain.exponentialRampToValueAtTime(1, now + Math.max(0.01, fade)); bus.connect(muffle);
    cur = { id, t, bus, melody: compose(t), step: 0, next: now + 0.08, sixteenth: 60 / t.bpm / 4, r: rng(t.seed * 7), loops: 0 };
    if (!timer && !(ctx instanceof (globalThis.OfflineAudioContext || function () {}))) timer = setInterval(tick, 60);
  }
  function stop(fade = 0.8) {
    if (!cur) return;
    const old = cur; cur = null;
    old.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3);
    setTimeout(() => { try { old.bus.disconnect(); } catch { /* gone */ } }, fade * 1000 + 600);
  }
  return {
    play, stop,
    get track() { return cur ? cur.id : null; },
    setMuffle(on) { muffle.frequency.setTargetAtTime(on ? 900 : 20000, ctx.currentTime, 0.4); },
    setVolume(v) { master.gain.setTargetAtTime(v, ctx.currentTime, 0.2); },
    // tests: schedule this many seconds at once (for offline rendering)
    prime(sec) { if (!cur) return; while (cur.next < ctx.currentTime + sec) { stepAt(cur, cur.step, cur.next); cur.step = (cur.step + 1) % 128; cur.next += cur.sixteenth; } },
  };
}
