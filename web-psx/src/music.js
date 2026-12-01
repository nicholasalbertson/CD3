// Ashlantern's own score: an original set of pieces, composed and performed in code with Web Audio.
// No chip or 8-bit voices. Plucked and struck instruments (piano, harp, nylon guitar, pizzicato strings,
// celesta, marimba, drums) are synthesized once per pitch into sample buffers with physical string models
// and modal synthesis, so they ring and decay like the real thing. Held instruments (strings, cello, flute,
// oboe, horn, choir) are played live with shaped waveforms, breath, bowing swells and vibrato. Everything sits
// in a stereo hall. Each piece is written from its own seed: an eight-bar theme in question-and-answer phrases,
// a contrasting bridge and a return, over a chord progression with voice-led accompaniment.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
// Chords are scale degrees (0 = home). "7" adds the seventh, "s" makes it a sus4, "9" adds the ninth.
// Each section (A, B) is eight bars; form is the order they play in. lead plays the A theme, lead2 the B bridge.
export const TRACKS = {
  title: { name: 'Ashlantern', key: 'Eb', mode: 'major', bpm: 72, meter: 4, form: 'ABA', A: ['0', '4', '5', '3', '0', '3', '17', '4s'], B: ['5', '3', '0', '4', '5', '3', '47', '0'], lead: 'horn', lead2: 'strings', acc: 'harp', pad: 'strings', bass: 'cello', perc: 'timpaniSoft', seed: 157, oct: 5 },
  spring: { name: 'Ashvale in Bloom', key: 'D', mode: 'major', bpm: 96, meter: 4, form: 'AABA', A: ['0', '4', '5', '3', '0', '4', '37', '4'], B: ['3', '0', '5', '4', '3', '0', '17', '4s'], lead: 'flute', lead2: 'oboe', acc: 'guitar', pad: 'strings', bass: 'pizz', perc: 'shaker', seed: 11, oct: 5 },
  summer: { name: 'Long Bright Days', key: 'A', mode: 'mixolydian', bpm: 108, meter: 4, form: 'AABA', A: ['0', '6', '3', '0', '0', '6', '3', '4'], B: ['3', '3', '0', '0', '6', '6', '4s', '4'], lead: 'flute', lead2: 'strings', acc: 'marimba', pad: null, bass: 'pizz', perc: 'frame', seed: 23, oct: 5 },
  autumn: { name: 'Harvest Smoke', key: 'E', mode: 'dorian', bpm: 84, meter: 3, form: 'AABA', A: ['0', '3', '6', '0', '0', '3', '4', '0'], B: ['2', '3', '0', '6', '2', '3', '4s', '4'], lead: 'oboe', lead2: 'strings', acc: 'waltzPiano', pad: 'strings', bass: 'cello', perc: null, seed: 37, oct: 5 },
  winter: { name: 'Snow on the Lantern', key: 'F', mode: 'major', bpm: 66, meter: 4, form: 'ABA', A: ['0', '2', '3', '0', '5', '3', '17', '4'], B: ['5', '2', '3', '0', '5', '1', '4s', '4'], lead: 'piano', lead2: 'celesta', acc: 'pianoBroken', pad: 'strings', bass: null, perc: null, seed: 41, oct: 5 },
  night: { name: 'After Dark', key: 'A', mode: 'minor', bpm: 62, meter: 4, form: 'ABA', A: ['0', '5', '2', '6', '0', '5', '3', '4'], B: ['5', '6', '0', '0', '5', '3', '4s', '4'], lead: 'piano', lead2: 'flute', acc: 'pianoBroken', pad: 'strings', bass: null, perc: null, seed: 53, oct: 5 },
  festival: { name: 'Square Dance', key: 'G', mode: 'major', bpm: 128, meter: 4, form: 'AABA', A: ['0', '3', '4', '0', '0', '3', '4', '0'], B: ['3', '0', '4', '0', '3', '0', '1', '4'], lead: 'flute', lead2: 'oboe', acc: 'guitarStrum', pad: null, bass: 'pizz', perc: 'festival', seed: 67, oct: 5 },
  home: { name: 'Hearthside', key: 'Bb', mode: 'major', bpm: 74, meter: 3, form: 'AABA', A: ['0', '3', '0', '4', '0', '3', '4', '0'], B: ['5', '1', '4', '0', '5', '1', '4s', '4'], lead: 'piano', lead2: 'oboe', acc: 'waltzPiano', pad: null, bass: null, perc: null, seed: 71, oct: 5 },
  stone: { name: 'Hollow Stairs', key: 'D', mode: 'dorian', bpm: 80, meter: 4, form: 'AABA', A: ['0', '0', '6', '6', '5', '5', '4', '4'], B: ['3', '6', '0', '0', '3', '6', '4s', '4'], lead: 'oboe', lead2: 'horn', acc: 'pizzOstinato', pad: 'strings', bass: 'cello', perc: 'frame', seed: 83, oct: 5 },
  crystal: { name: 'Glass Depths', key: 'E', mode: 'lydian', bpm: 70, meter: 4, form: 'ABA', A: ['0', '1', '0', '1', '5', '4', '1', '4'], B: ['5', '1', '3', '4', '5', '1', '3', '4s'], lead: 'celesta', lead2: 'flute', acc: 'harp', pad: 'choir', bass: null, perc: null, seed: 97, oct: 5 },
  ember: { name: 'Ember Sanctuary', key: 'D', mode: 'harmonic', bpm: 96, meter: 4, form: 'AABA', A: ['0', '5', '3', '4', '0', '5', '1', '4'], B: ['5', '3', '0', '4', '5', '3', '1', '4'], lead: 'horn', lead2: 'strings', acc: 'pizzOstinato', pad: 'strings', bass: 'cello', perc: 'taikoSoft', seed: 101, oct: 4 },
  archive: { name: 'Ink and Paper', key: 'C', mode: 'minor', bpm: 78, meter: 3, form: 'AABA', A: ['0', '5', '2', '6', '0', '3', '4', '0'], B: ['5', '2', '6', '0', '5', '2', '4s', '4'], lead: 'piano', lead2: 'strings', acc: 'harp', pad: 'strings', bass: 'cello', perc: null, seed: 113, oct: 5 },
  tide: { name: 'Drowned Stacks', key: 'F', mode: 'dorian', bpm: 70, meter: 4, form: 'ABA', A: ['0', '3', '0', '6', '0', '3', '4', '6'], B: ['3', '6', '0', '0', '3', '6', '4', '4s'], lead: 'flute', lead2: 'choir', acc: 'harp', pad: 'strings', bass: 'cello', perc: null, seed: 127, oct: 5 },
  abyss: { name: 'Under the Sea', key: 'Bb', mode: 'phrygian', bpm: 58, meter: 4, form: 'ABA', A: ['0', '1', '0', '6', '0', '1', '5', '6'], B: ['5', '1', '0', '0', '5', '1', '6', '0'], lead: 'choir', lead2: 'celesta', acc: 'pianoSparse', pad: 'strings', bass: 'cello', perc: 'heartbeat', seed: 131, oct: 5 },
  roots: { name: 'Under the Roots', key: 'G', mode: 'dorian', bpm: 88, meter: 4, form: 'AABA', A: ['0', '3', '6', '3', '0', '3', '4', '4'], B: ['6', '3', '0', '0', '6', '3', '4s', '4'], lead: 'oboe', lead2: 'flute', acc: 'guitar', pad: 'strings', bass: 'pizz', perc: 'frame', seed: 163, oct: 5 },
  fungus: { name: 'Glowcap Lullaby', key: 'C', mode: 'lydian', bpm: 64, meter: 3, form: 'ABA', A: ['0', '1', '5', '1', '0', '1', '3', '4'], B: ['5', '1', '3', '0', '5', '1', '4s', '4'], lead: 'celesta', lead2: 'choir', acc: 'harp', pad: 'choir', bass: null, perc: null, seed: 167, oct: 5 },
  thorn: { name: 'Thornheart', key: 'A', mode: 'phrygian', bpm: 104, meter: 4, form: 'AABA', A: ['0', '1', '0', '6', '0', '1', '5', '4'], B: ['5', '1', '0', '6', '5', '1', '4', '4'], lead: 'strings', lead2: 'horn', acc: 'pizzOstinato', pad: 'strings', bass: 'cello', perc: 'taiko', seed: 173, oct: 4 },
  cloud: { name: 'Cloudwalk', key: 'F', mode: 'major', bpm: 84, meter: 3, form: 'AABA', A: ['0', '4', '5', '3', '0', '1', '47', '0'], B: ['3', '0', '1', '4', '3', '0', '4s', '4'], lead: 'flute', lead2: 'strings', acc: 'harp', pad: 'strings', bass: 'cello', perc: null, seed: 179, oct: 5 },
  storm: { name: 'Stormcrown', key: 'D', mode: 'minor', bpm: 116, meter: 4, form: 'AABA', A: ['0', '6', '5', '4', '0', '6', '3', '4'], B: ['5', '3', '6', '4', '5', '3', '1', '4'], lead: 'strings', lead2: 'horn', acc: 'pizzOstinato', pad: 'strings', bass: 'cello', perc: 'taiko', seed: 181, oct: 4 },
  star: { name: 'Starfield', key: 'Ab', mode: 'lydian', bpm: 62, meter: 4, form: 'ABA', A: ['0', '1', '3', '1', '0', '5', '3', '4'], B: ['5', '1', '3', '0', '5', '1', '4s', '4'], lead: 'piano', lead2: 'choir', acc: 'harp', pad: 'choir', bass: 'cello', perc: null, seed: 191, oct: 5 },
  boss: { name: 'The Guardian', key: 'E', mode: 'harmonic', bpm: 132, meter: 4, form: 'AABA', A: ['0', '0', '5', '4', '0', '0', '3', '4'], B: ['5', '3', '0', '4', '5', '3', '1', '4'], lead: 'horn', lead2: 'strings', acc: 'pizzOstinato', pad: 'strings', bass: 'cello', perc: 'boss', seed: 149, oct: 4 },
  finale: { name: 'The Last Lantern', key: 'C', mode: 'minor', bpm: 120, meter: 4, form: 'AABA', A: ['0', '5', '3', '4', '0', '5', '1', '4'], B: ['5', '6', '0', '0', '5', '3', '4s', '4'], lead: 'strings', lead2: 'choir', acc: 'pizzOstinato', pad: 'choir', bass: 'cello', perc: 'boss', seed: 211, oct: 4 },
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const parseChord = (c) => ({ d: Number(c[0]), sev: c.includes('7'), sus: c.includes('s'), nine: c.includes('9') });

// ------------------------------------------------------------------ composition
// Rhythm cells for one bar, in beats. Phrase endings hold a long note.
const CELLS = {
  4: [[1, 1, 1, 1], [1.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [2, 1, 1], [0.5, 0.5, 1, 2], [1, 1, 2], [1.5, 0.5, 2], [0.75, 0.25, 1, 1, 1], [2, 2]],
  3: [[1, 1, 1], [1.5, 0.5, 1], [2, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 1, 1], [1, 2]],
};
const ENDS = { 4: [[2, 2], [1, 3], [4], [1, 1, 2]], 3: [[3], [1, 2]] };
// The melody over the whole form: { beat, len, deg, vel, inst }, deg in scale steps from home.
// Each four-bar phrase follows an arc (where the tune is heading bar by bar). Strong beats land on chord tones
// near the arc; weak beats move by step toward the next one. The opening motif's rhythm returns at the start of
// each phrase, so the tune is recognisable, and the second phrase answers the first and comes home.
const ARCS = [
  [[0, 2, 4, 1], [0, 3, 5, 0]], [[0, 1, 3, 2], [0, 4, 2, 0]], [[2, 4, 3, 1], [2, 5, 3, 0]],
  [[0, -1, 2, 1], [0, 2, 4, 0]], [[4, 3, 2, 1], [4, 5, 2, 0]], [[0, 2, 1, 3], [5, 4, 2, 0]],
];
function compose(t) {
  const r = rng(t.seed), m = t.meter;
  const chordTones = (c) => { const ch = parseChord(c); const tones = [ch.d, ch.d + (ch.sus ? 3 : 2), ch.d + 4]; if (ch.sev) tones.push(ch.d + 6); return tones; };
  const nearestTone = (c, near) => { let best = null; for (const tn of chordTones(c)) for (let o = -14; o <= 21; o += 7) { const d = tn + o; if (best === null || Math.abs(d - near) < Math.abs(best - near)) best = d; } return best; };
  const clamp = (d) => Math.max(1, Math.min(13, d));
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  function section(chords, base, home) {
    const arc = pick(ARCS), motif = pick(CELLS[m]), answer = pick(CELLS[m]);
    const out = []; let prev = base;
    for (let ph = 0; ph < 2; ph++) {
      const anchors = arc[ph].map((x) => base + x);
      // the last anchor of the answer is home (or, in a bridge, the nearest tone of its last chord)
      if (ph === 1) anchors[3] = home ? 7 : nearestTone(chords[7], base);
      for (let bi = 0; bi < 4; bi++) {
        const b = ph * 4 + bi, last = bi === 3;
        const cell = last ? pick(ENDS[m]) : bi === 0 ? motif : bi === 2 ? (ph ? answer : motif) : pick(CELLS[m]);
        const from = anchors[bi], to = last ? anchors[bi] : anchors[bi + 1];
        let beat = 0;
        cell.forEach((len, i) => {
          const target = from + (to - from) * (beat / m);
          const strong = beat === 0 || (m === 4 && beat === 2);
          let d;
          if (last && i === cell.length - 1) d = anchors[3];
          else if (strong) d = nearestTone(chords[b], target);
          else {
            d = Math.round(target);
            if (d === prev && r() < 0.75) d += to >= prev ? 1 : -1; // keep it moving
            if (Math.abs(d - prev) > 2) d = prev + Math.sign(d - prev) * (r() < 0.5 ? 1 : 2); // weak beats move by step
          }
          if (Math.abs(d - prev) > 5) d = prev + Math.sign(d - prev) * 4; // no awkward leaps
          d = clamp(d);
          out.push({ beat: b * m + beat, len, deg: d });
          prev = d; beat += len;
        });
      }
    }
    return out;
  }
  const secs = { A: section(t.A, 7, true), B: section(t.B, 8 + Math.floor(r() * 2), false) };
  const out = []; let off = 0, aCount = 0;
  for (const s of t.form) {
    const lead = s === 'B' ? t.lead2 : t.lead;
    for (const n of secs[s]) {
      // phrase dynamics: swell into the middle of each four-bar phrase, ease at its end
      const ph = (n.beat % (4 * m)) / (4 * m);
      const vel = 0.6 + 0.28 * Math.sin(Math.PI * Math.min(1, ph * 1.15)) + (s === 'A' && aCount > 1 ? 0.06 : 0);
      out.push({ beat: off + n.beat, len: n.len, deg: n.deg, vel, inst: lead });
    }
    if (s === 'A') aCount++;
    off += 8 * m;
  }
  return out;
}

// ------------------------------------------------------------------ sampled instruments (rendered once per pitch)
const SR = 32000;
function karplus(freq, dur, bright, decay) {
  const n = Math.floor(SR * dur), out = new Float32Array(n);
  const delay = SR / freq - 0.5, size = Math.ceil(delay) + 2;
  const hist = new Float32Array(n + size);
  // the pluck: noise shaped by brightness (a soft finger has fewer highs)
  let lp = 0, mean = 0;
  for (let i = 0; i < size; i++) { lp += ((Math.random() * 2 - 1) - lp) * bright; hist[i] = lp; mean += lp; }
  mean /= size; for (let i = 0; i < size; i++) hist[i] -= mean;
  const g = Math.pow(0.001, 1 / (decay * freq)); // loss per period, so the note fades over 'decay' seconds
  let prev = 0;
  for (let i = size; i < n + size; i++) {
    const pos = i - delay, i0 = Math.floor(pos), fr = pos - i0;
    const v = hist[i0] * (1 - fr) + hist[i0 + 1] * fr;
    const y = g * (0.5 * v + 0.5 * prev);
    prev = v; hist[i] = y; out[i - size] = y;
  }
  for (let i = 0; i < 32 && i < n; i++) out[i] *= i / 32;
  return out;
}
// modal synthesis: decaying partials, each a rotating phasor
function modal(freq, dur, partials, attackNoise = 0, noiseLp = 0.2) {
  const n = Math.floor(SR * dur), out = new Float32Array(n);
  for (const [ratio, amp, t60, beat] of partials) {
    const f = freq * ratio; if (f > SR * 0.45) continue;
    const k = Math.pow(0.001, 1 / (t60 * SR));
    for (const det of beat ? [-beat, beat] : [0]) {
      const w = 2 * Math.PI * (f + det) / SR, c = Math.cos(w), s = Math.sin(w);
      let re = 0, im = amp * (beat ? 0.5 : 1);
      for (let i = 0; i < n; i++) { const nr = (re * c - im * s) * k; im = (re * s + im * c) * k; re = nr; out[i] += im; }
    }
  }
  if (attackNoise) { let l = 0; const na = Math.floor(SR * 0.012); for (let i = 0; i < na; i++) { l += ((Math.random() * 2 - 1) - l) * noiseLp; out[i] += l * attackNoise * (1 - i / na); } }
  for (let i = 0; i < 48 && i < n; i++) out[i] *= i / 48;
  return out;
}
function pianoPartials(f) {
  const B = 0.00035 * Math.pow(f / 261, 0.6), T = Math.max(0.9, Math.min(6, 3.6 * Math.pow(261 / f, 0.55)));
  const p = [];
  for (let k = 1; k <= 12; k++) {
    const ratio = k * Math.sqrt(1 + B * k * k); // piano strings are stiff, so overtones run a little sharp
    const amp = (1 / Math.pow(k, 1.25)) * Math.exp(-k * f / 9000);
    p.push([ratio, amp * 0.55, T / (1 + 0.45 * (k - 1)), 0.06 * k]);
  }
  p.push([1, 0.25, T * 0.18, 0], [2.002, 0.12, T * 0.12, 0]); // the quick first decay over the long ring
  return p;
}
const SAMPLE_DEFS = {
  piano: (f) => modal(f, f < 200 ? 3.5 : f < 600 ? 2.6 : 1.8, pianoPartials(f), 0.18, 0.35),
  harp: (f) => karplus(f, f < 300 ? 2.6 : 2.0, 0.55, f < 300 ? 2.4 : 1.8),
  guitar: (f) => karplus(f, 2.0, 0.35, f < 200 ? 2.2 : 1.5),
  pizz: (f) => karplus(f, 0.9, 0.22, 0.5),
  celesta: (f) => modal(f, 2.0, [[1, 0.7, 1.5, 0.04], [3.0, 0.08, 0.6, 0], [4.03, 0.14, 0.35, 0], [9.8, 0.03, 0.08, 0]], 0.05, 0.6),
  marimba: (f) => modal(f, 1.2, [[1, 0.8, 0.8, 0], [3.93, 0.22, 0.22, 0], [9.2, 0.05, 0.05, 0]], 0.06, 0.25),
};
function drumSample(kind) {
  const n = Math.floor(SR * (kind === 'timp' ? 2.2 : kind === 'taiko' ? 1.3 : 0.6)), out = new Float32Array(n);
  let l = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (kind === 'frame') { ph += 2 * Math.PI * (95 + 60 * Math.exp(-t * 40)) / SR; l += ((Math.random() * 2 - 1) - l) * 0.08; out[i] = (Math.sin(ph) * 0.8 + l * 0.6) * Math.exp(-t * 9); }
    else if (kind === 'taiko') { ph += 2 * Math.PI * (58 + 50 * Math.exp(-t * 25)) / SR; l += ((Math.random() * 2 - 1) - l) * 0.05; out[i] = (Math.sin(ph) + l * 0.9 * Math.exp(-t * 30)) * Math.exp(-t * 4); }
    else if (kind === 'timp') { ph += 2 * Math.PI * 87 / SR; l += ((Math.random() * 2 - 1) - l) * 0.04; out[i] = (Math.sin(ph) + 0.5 * Math.sin(ph * 1.504) + 0.3 * Math.sin(ph * 1.742)) * 0.6 * Math.exp(-t * 1.6) + l * 0.4 * Math.exp(-t * 12); }
    else if (kind === 'shaker') { const x = Math.random() * 2 - 1; l += (x - l) * 0.6; out[i] = (x - l) * 0.5 * Math.exp(-t * 38) * Math.min(1, t * 400); }
    else if (kind === 'heart') { ph += 2 * Math.PI * 50 / SR; out[i] = Math.sin(ph) * Math.exp(-t * 14) * Math.min(1, t * 300); }
  }
  for (let i = 0; i < 24 && i < n; i++) out[i] *= i / 24;
  return out;
}

const HELD = new Set(['strings', 'cello', 'flute', 'oboe', 'horn', 'choir']);
const LEVEL = { piano: 0.42, harp: 0.3, guitar: 0.3, pizz: 0.34, celesta: 0.24, marimba: 0.3 };
// each instrument's place on the stage: pan, and how much goes to the hall
const STAGE = { pad: [-0.1, 0.55], piano: [0, 0.35], harp: [-0.25, 0.45], guitar: [0.2, 0.3], pizz: [0.25, 0.35], celesta: [0.15, 0.5], marimba: [-0.15, 0.3], strings: [-0.15, 0.5], cello: [0.2, 0.4], flute: [0.1, 0.4], oboe: [-0.1, 0.35], horn: [-0.2, 0.5], choir: [0, 0.6], drums: [0, 0.25] };

// ---- turn a piece into a list of timed events, in beats
export function arrange(t) {
  const r = rng(t.seed * 31 + 7), m = t.meter, sc = MODES[t.mode], tonic = NOTE[t.key];
  const midiOf = (deg, oct) => { const o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7; return 12 * (oct + 1 + o) + tonic + sc[i]; };
  const ev = [];
  for (const n of compose(t)) ev.push({ beat: n.beat, inst: n.inst, midi: midiOf(n.deg, t.oct - 1), dur: n.len, vel: n.vel });
  // voice-led chords: each chord keeps close to the one before, around middle C
  let voicing = [60, 64, 67];
  const voice = (c) => {
    const ch = parseChord(c);
    const degs = [ch.d, ch.d + (ch.sus ? 3 : 2), ch.d + 4]; if (ch.sev) degs.push(ch.d + 6); if (ch.nine) degs.push(ch.d + 8);
    const center = voicing.reduce((a, b) => a + b, 0) / voicing.length;
    const v = degs.map((d) => { const pc = midiOf(d, 4) % 12; let best = 0; for (let x = 50; x <= 74; x++) if (x % 12 === pc && (!best || Math.abs(x - center) < Math.abs(best - center))) best = x; return best; }).sort((a, b) => a - b);
    voicing = v;
    return { v, root: midiOf(ch.d, 2) };
  };
  let bar0 = 0;
  for (const s of t.form) {
    for (let b = 0; b < 8; b++) {
      const { v, root } = voice(t[s][b]);
      const at = (bar0 + b) * m, fifth = root + 7, sv = s === 'B' ? 0.95 : 0.85;
      const hum = () => (r() - 0.5) * 0.03; // a player's small timing drift
      const arp = [...v, v[0] + 12, v[1] + 12];
      if (t.pad) ev.push({ beat: at, inst: t.pad, chord: v, dur: m - 0.05, vel: 0.55 * sv });
      if (t.bass === 'cello') ev.push({ beat: at, inst: 'cello', midi: root, dur: m - 0.1, vel: 0.7 });
      if (t.bass === 'pizz') ev.push({ beat: at, inst: 'pizz', midi: root, dur: 1, vel: 0.85 }, { beat: at + (m === 3 ? 1 : 2), inst: 'pizz', midi: b % 2 ? fifth - 12 : fifth, dur: 1, vel: 0.6 });
      switch (t.acc) {
        case 'harp': { const seq = [0, 1, 2, 3, 4, 3, 2, 1]; for (let k = 0; k < m * 2; k++) ev.push({ beat: at + k * 0.5 + hum(), inst: 'harp', midi: k === 0 ? root + 12 : arp[seq[k % 8]], dur: 1.5, vel: (k % 2 ? 0.45 : 0.6) * sv }); break; }
        case 'guitar': { const pat = [-1, 2, 1, 3, 0, 2, 1, 3]; for (let k = 0; k < m * 2; k++) { const p = pat[k % 8]; ev.push({ beat: at + k * 0.5 + hum(), inst: 'guitar', midi: p < 0 ? root + 12 : arp[p] - 12, dur: 1.2, vel: (p < 0 ? 0.7 : 0.45) * sv }); } break; }
        case 'guitarStrum': { for (let k = 0; k < m; k++) { const down = k % 2 === 0; v.forEach((x, j) => ev.push({ beat: at + k + (down ? j : v.length - j) * 0.018, inst: 'guitar', midi: x - 12, dur: 0.6, vel: (k === 0 ? 0.6 : 0.42) * sv })); ev.push({ beat: at + k + 0.5, inst: 'guitar', midi: v[v.length - 1] - 12, dur: 0.3, vel: 0.25 }); } break; }
        case 'pianoBroken': { const seq = [0, 2, 1, 2]; ev.push({ beat: at, inst: 'piano', midi: root + 12, dur: m, vel: 0.55 * sv }); for (let k = 1; k < m * 2; k++) ev.push({ beat: at + k * 0.5 + hum(), inst: 'piano', midi: v[seq[k % 4]], dur: 0.9, vel: 0.36 * sv }); break; }
        case 'pianoSparse': { ev.push({ beat: at, inst: 'piano', midi: root + 12, dur: m, vel: 0.5 }); if (b % 2) v.forEach((x) => ev.push({ beat: at + 2 + hum(), inst: 'piano', midi: x + 12, dur: 2, vel: 0.28 })); break; }
        case 'waltzPiano': { ev.push({ beat: at, inst: 'piano', midi: root + 12, dur: 1, vel: 0.55 * sv }); for (const k of [1, 2]) v.forEach((x) => ev.push({ beat: at + k + hum(), inst: 'piano', midi: x, dur: 0.8, vel: 0.3 * sv })); break; }
        case 'pizzOstinato': { const seq = [0, 2, 1, 2, 0, 2, 1, 3]; for (let k = 0; k < m * 2; k++) ev.push({ beat: at + k * 0.5, inst: 'pizz', midi: k === 0 ? root + 12 : arp[seq[k % 8]] - 12, dur: 0.5, vel: (k % 2 ? 0.45 : 0.7) * sv }); break; }
        case 'marimba': { const seq = [0, 2, 1, 3, 2, 1, 0, 2]; for (let k = 0; k < m * 2; k++) if (k !== 3) ev.push({ beat: at + k * 0.5 + hum(), inst: 'marimba', midi: arp[seq[k % 8]], dur: 0.5, vel: (k % 2 ? 0.45 : 0.65) * sv }); break; }
        default: break;
      }
      // now and then a high celesta note above gentle pieces
      if ((t.lead === 'celesta' || t.acc === 'harp') && r() < 0.3) ev.push({ beat: at + (r() < 0.5 ? 1.5 : 2.5) % m, inst: 'celesta', midi: v[Math.floor(r() * v.length)] + 24, dur: 1, vel: 0.35 });
      const P = t.perc;
      if (P === 'shaker') for (let k = 0; k < m * 2; k++) ev.push({ beat: at + k * 0.5, drum: 'shaker', vel: k % 2 ? 1 : 0.55 });
      if (P === 'frame') { ev.push({ beat: at, drum: 'frame', vel: 1 }); if (m === 4) ev.push({ beat: at + 2, drum: 'frame', vel: 0.6 }); if (b % 2) ev.push({ beat: at + m - 0.5, drum: 'frame', vel: 0.45 }); }
      if (P === 'festival') { ev.push({ beat: at, drum: 'frame', vel: 1 }, { beat: at + 2, drum: 'frame', vel: 0.8 }); for (let k = 0; k < 8; k++) ev.push({ beat: at + k * 0.5, drum: 'shaker', vel: k % 2 ? 1 : 0.6 }); }
      if (P === 'taikoSoft' && b % 2 === 0) ev.push({ beat: at, drum: 'taiko', vel: 0.55 });
      if (P === 'taiko') ev.push({ beat: at, drum: 'taiko', vel: 0.9 }, { beat: at + 2.5, drum: 'taiko', vel: 0.5 }, { beat: at + 3, drum: 'frame', vel: 0.6 });
      if (P === 'boss') ev.push({ beat: at, drum: 'taiko', vel: 1 }, { beat: at + 1.5, drum: 'taiko', vel: 0.55 }, { beat: at + 2, drum: 'timp', vel: 0.7 }, { beat: at + 3, drum: 'frame', vel: 0.7 }, { beat: at + 3.5, drum: 'frame', vel: 0.5 });
      if (P === 'timpaniSoft' && (b === 0 || b === 4)) ev.push({ beat: at, drum: 'timp', vel: 0.6 });
      if (P === 'heartbeat') ev.push({ beat: at, drum: 'heart', vel: 0.9 }, { beat: at + 0.4, drum: 'heart', vel: 0.6 });
    }
    bar0 += 8;
  }
  ev.sort((a, b) => a.beat - b.beat);
  // the sample buffers this piece needs, so they can be made ahead of time
  const keys = new Set();
  for (const e of ev) if (e.drum) keys.add('drum:' + e.drum); else if (!HELD.has(e.inst)) keys.add(e.inst + ':' + e.midi);
  return { events: ev, beats: bar0 * m, keys: [...keys] };
}


export function createMusic(ctx, out) {
  const master = ctx.createGain(); master.gain.value = 0.6;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.3; comp.knee.value = 10;
  const muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000;
  const dry = ctx.createGain();
  // a stereo hall: early reflections, then a tail that darkens as it fades
  const verb = ctx.createConvolver();
  {
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / len; const a = 0.5 + 0.45 * t; lp = lp * a + (Math.random() * 2 - 1) * (1 - a); d[i] = lp * Math.pow(1 - t, 2.2) * 2; }
      for (const [ms, g] of [[11, 0.5], [17, 0.4], [23, 0.3], [31, 0.25], [41, 0.2], [53, 0.15]]) { const k = Math.floor((ms + c * 3) * ctx.sampleRate / 1000); if (k < len) d[k] += g * (c ? -1 : 1); }
    }
    verb.buffer = ir;
  }
  const wet = ctx.createGain(); wet.gain.value = 0.3;
  dry.connect(muffle); verb.connect(wet).connect(muffle); muffle.connect(comp).connect(master).connect(out);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const wave = (amps) => { const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1); amps.forEach((a, i) => { im[i + 1] = a; }); return ctx.createPeriodicWave(re, im); };
  const W = {
    strings: wave(Array.from({ length: 24 }, (_, i) => (1 / Math.pow(i + 1, 1.05)) * (1 + 0.6 * Math.exp(-((i - 3) ** 2) / 6)))),
    flute: wave([1, 0.32, 0.12, 0.06, 0.03, 0.015]),
    oboe: wave([0.5, 0.9, 1, 0.75, 0.55, 0.42, 0.3, 0.2, 0.14, 0.1, 0.07, 0.05]),
    horn: wave(Array.from({ length: 14 }, (_, i) => 1 / Math.pow(i + 1, 1.6))),
    choir: wave(Array.from({ length: 30 }, (_, i) => 1 / (i + 1))),
  };

  const cache = new Map();
  function sample(key) {
    let b = cache.get(key);
    if (!b) {
      const [inst, arg] = key.split(':');
      const data = inst === 'drum' ? drumSample(arg) : SAMPLE_DEFS[inst](440 * Math.pow(2, (Number(arg) - 69) / 12));
      let pk = 0; for (let i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i]));
      const norm = pk > 0 ? 0.9 / pk : 1;
      b = ctx.createBuffer(1, data.length, SR);
      const d = b.getChannelData(0); for (let i = 0; i < data.length; i++) d[i] = data[i] * norm;
      cache.set(key, b);
    }
    return b;
  }

  function channel(bus, name) {
    if (bus.ch[name]) return bus.ch[name];
    const [pan, send] = STAGE[name] || [0, 0.3];
    const g = ctx.createGain(); let node = g;
    if (name === 'choir') {
      // the vowel "ah": three formant bands, shared by every choir note
      const sum = ctx.createGain();
      for (const [ff, q, gn] of [[730, 6, 1], [1090, 7, 0.55], [2440, 8, 0.25]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const bg = ctx.createGain(); bg.gain.value = gn * 3.2; g.connect(bp).connect(bg).connect(sum); }
      node = sum;
    } else if (name === 'oboe') {
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1300; pk.gain.value = 5; pk.Q.value = 1.2; g.connect(pk); node = pk;
    } else if (name === 'pad') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.4; g.connect(lp); node = lp;
    }
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    const s = ctx.createGain(); s.gain.value = send;
    node.connect(bus.dry); node.connect(s).connect(bus.send);
    bus.ch[name] = g;
    return g;
  }
  function playSample(ch, inst, midi, t0, dur, vel) {
    const src = ctx.createBufferSource(); src.buffer = sample(inst + ':' + midi);
    const g = ctx.createGain(), lvl = (LEVEL[inst] || 0.4) * vel;
    // softer notes are darker, like a real instrument
    if (inst === 'piano') { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800 + 9000 * vel * vel; lp.Q.value = 0.3; src.connect(lp).connect(g); } else src.connect(g);
    g.connect(ch);
    g.gain.setValueAtTime(lvl, t0);
    let end = t0 + src.buffer.duration;
    if (inst === 'piano' && dur + 0.4 < src.buffer.duration) { g.gain.setValueAtTime(lvl, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur + 0.4); end = t0 + dur + 0.42; }
    src.start(t0); src.stop(end);
  }
  function playPad(ch, inst, freq, t0, dur, vel) {
    const g = ctx.createGain(); g.connect(ch);
    const att = inst === 'choir' ? 0.5 : 0.4, rel = 0.7, peak = (inst === 'choir' ? 0.07 : 0.06) * vel, stopAt = t0 + dur + rel + 0.1;
    for (const dt of inst === 'choir' ? [-8, 9] : [-7, 7]) { const o = ctx.createOscillator(); o.setPeriodicWave(W[inst === 'choir' ? 'choir' : 'strings']); o.frequency.value = freq; o.detune.value = dt; o.connect(g); o.start(t0); o.stop(stopAt); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + att);
    g.gain.setValueAtTime(peak * 0.9, t0 + dur); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + rel);
  }
  function playHeld(ch, inst, freq, t0, dur, vel) {
    const g = ctx.createGain(); g.connect(ch);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    let att = 0.12, rel = 0.35, peak = 0.12 * vel;
    if (inst === 'strings' || inst === 'cello') { att = Math.min(0.45, 0.1 + dur * 0.12); rel = 0.5; } else if (inst === 'choir') { att = 0.35; rel = 0.6; } else if (inst === 'flute') { att = 0.07; rel = 0.22; } else if (inst === 'oboe') { att = 0.06; rel = 0.18; } else if (inst === 'horn') { att = 0.14; rel = 0.4; }
    const stopAt = t0 + Math.max(att + 0.02, dur) + rel + 0.1;
    const vib = ctx.createOscillator(); vib.frequency.value = inst === 'flute' ? 5.0 : inst === 'oboe' ? 5.4 : 5.6;
    const vibAmt = ctx.createGain(); vibAmt.gain.setValueAtTime(0, t0);
    vibAmt.gain.linearRampToValueAtTime(inst === 'horn' ? 3 : inst === 'choir' ? 5 : dur < 0.4 ? 2 : 8, t0 + Math.min(0.5, dur * 0.6 + 0.05)); // vibrato blooms after the attack
    vib.connect(vibAmt); vib.start(t0); vib.stop(stopAt);
    const addOsc = (w, detune, gain, dest) => { const o = ctx.createOscillator(); o.setPeriodicWave(w); o.frequency.value = freq; o.detune.value = detune; vibAmt.connect(o.detune); const og = ctx.createGain(); og.gain.value = gain; o.connect(og).connect(dest); o.start(t0); o.stop(stopAt); };
    if (inst === 'strings' || inst === 'cello') {
      peak = (inst === 'cello' ? 0.11 : 0.085) * vel;
      lp.frequency.setValueAtTime(Math.min(5200, freq * 3), t0); lp.frequency.linearRampToValueAtTime(Math.min(7000, freq * 6 + 800 * vel), t0 + att);
      for (const dt of inst === 'cello' ? [-5, 5] : [-9, 0, 8]) addOsc(W.strings, dt, 0.5, lp);
      lp.connect(g);
    } else if (inst === 'flute') {
      peak = 0.16 * vel; lp.frequency.value = Math.min(9000, freq * 7);
      addOsc(W.flute, 0, 1, lp); lp.connect(g);
      const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 2; bp.Q.value = 3;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.05 * vel, t0 + 0.04); ng.gain.exponentialRampToValueAtTime(0.01 * vel, t0 + 0.2);
      n.connect(bp).connect(ng).connect(g); n.start(t0, Math.random() * 0.5); n.stop(stopAt);
    } else if (inst === 'oboe') {
      peak = 0.075 * vel; lp.frequency.value = Math.min(6000, freq * 8);
      addOsc(W.oboe, 0, 1, lp); lp.connect(g);
    } else if (inst === 'horn') {
      peak = 0.13 * vel;
      lp.frequency.setValueAtTime(500, t0); lp.frequency.linearRampToValueAtTime(900 + 900 * vel, t0 + 0.18);
      for (const dt of [-4, 4]) addOsc(W.horn, dt, 0.6, lp);
      lp.connect(g);
    } else if (inst === 'choir') {
      peak = 0.1 * vel;
      for (const dt of [-10, 0, 11]) addOsc(W.choir, dt, 0.33, g);
    }
    const hold = t0 + Math.max(att + 0.02, dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + att);
    g.gain.setValueAtTime(Math.max(0.0002, peak * 0.92), hold); g.gain.exponentialRampToValueAtTime(0.0001, hold + rel);
  }
  function note(bus, inst, midi, t0, dur, vel) {
    const ch = channel(bus, inst);
    if (HELD.has(inst)) playHeld(ch, inst, 440 * Math.pow(2, (midi - 69) / 12), t0, dur, vel);
    else playSample(ch, inst, midi, t0, dur, vel);
  }
  function drum(bus, kind, t0, vel) {
    const src = ctx.createBufferSource(); src.buffer = sample('drum:' + kind);
    const g = ctx.createGain(); g.gain.value = { frame: 0.3, taiko: 0.5, timp: 0.4, shaker: 0.12, heart: 0.35 }[kind] * vel;
    src.connect(g).connect(channel(bus, 'drums')); src.start(t0);
  }

  let cur = null, timer = null;
  function schedule(upTo) {
    while (cur) {
      const e = cur.events[cur.i];
      const t0 = cur.start + (cur.loop * cur.beats + e.beat) * cur.spb;
      if (t0 > upTo) break;
      if (t0 >= ctx.currentTime - 0.05) {
        if (e.drum) drum(cur.bus, e.drum, t0, e.vel);
        else if (e.chord) { const ch = channel(cur.bus, e.inst === 'choir' ? 'choir' : 'pad'); for (const x of e.chord) playPad(ch, e.inst, 440 * Math.pow(2, (x - 69) / 12), t0, e.dur * cur.spb, e.vel); }
        else note(cur.bus, e.inst, e.midi, t0, e.dur * cur.spb, e.vel);
      }
      cur.i++;
      if (cur.i >= cur.events.length) { cur.i = 0; cur.loop++; }
    }
  }
  function tick() {
    if (!cur) return;
    // make one upcoming sample each tick, so no single frame pays for them all
    if (cur.warm.length) sample(cur.warm.pop());
    schedule(ctx.currentTime + 0.35);
  }
  function fadeOut(old, fade) {
    const now = ctx.currentTime;
    old.bus.out.gain.cancelScheduledValues(now); old.bus.out.gain.setTargetAtTime(0.0001, now, fade / 3);
    old.bus.wet.gain.cancelScheduledValues(now); old.bus.wet.gain.setTargetAtTime(0.0001, now, fade / 3);
    setTimeout(() => { try { old.bus.out.disconnect(); old.bus.wet.disconnect(); } catch { /* gone */ } }, fade * 1000 + 3000);
  }
  function play(id, fade = 1.2) {
    if (cur && cur.id === id) return;
    const t = TRACKS[id]; if (!t) return;
    const now = ctx.currentTime;
    if (cur) fadeOut(cur, fade);
    // a bus per piece, so two pieces can cross-fade: its dry path and its hall send each fade
    const busOut = ctx.createGain(), busWet = ctx.createGain();
    for (const gn of [busOut, busWet]) { gn.gain.setValueAtTime(0.0001, now); gn.gain.exponentialRampToValueAtTime(1, now + Math.max(0.01, fade)); }
    const bdry = ctx.createGain(), bsend = ctx.createGain();
    bdry.connect(busOut).connect(dry); bsend.connect(busWet).connect(verb);
    const bus = { out: busOut, wet: busWet, dry: bdry, send: bsend, ch: {} };
    const { events, beats, keys } = arrange(t);
    const startAt = now + 0.12;
    cur = { id, t, bus, events, beats, i: 0, loop: 0, start: startAt, spb: 60 / t.bpm, warm: keys.reverse() };
    if (!timer && !(ctx instanceof (globalThis.OfflineAudioContext || function () {}))) timer = setInterval(tick, 80);
    tick();
  }
  function stop(fade = 0.8) {
    if (!cur) return;
    const old = cur; cur = null;
    fadeOut(old, fade);
  }
  return {
    play, stop,
    get track() { return cur ? cur.id : null; },
    setMuffle(on) { muffle.frequency.setTargetAtTime(on ? 900 : 20000, ctx.currentTime, 0.4); },
    setVolume(v) { master.gain.setTargetAtTime(v, ctx.currentTime, 0.2); },
    // tests: schedule this many seconds at once (for offline rendering)
    prime(sec) { if (cur) schedule(ctx.currentTime + sec); },
  };
}
