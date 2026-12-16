// Versioned dual-slot local saves. Pure helpers; no DOM required for tests.
import * as S from './sim.js';

export const SAVE_FORMAT = 2;
export const BUILD_ID = 'ashlantern-private-phase1';
export const PRIMARY_KEY = 'ashlantern_psx_envelope_a';
export const BACKUP_KEY = 'ashlantern_psx_envelope_b';
export const LEGACY_KEY = 'ashlantern_psx_save';
export const MAX_BYTES = 750000;

function stableStringify(value) {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function digest(obj) {
  const s = stableStringify(obj);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function normalizeProfile(raw) {
  const base = S.newSave();
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = Object.assign({}, base, src);
  out.lumi = Object.assign({}, base.lumi, src.lumi || {});
  out.seen = Object.assign({ intro: false }, src.seen || {});
  out.tut = Object.assign({ step: out.seen.intro ? 9 : 0, tips: {} }, src.tut || {});
  out.tut.tips = Object.assign({}, out.tut.tips || {});
  out.story = Object.assign({ warden: false, choice: null, crystal: null }, src.story || {});
  out.bag = Array.isArray(src.bag) ? src.bag.filter((k) => S.ITEMS[k]) : base.bag.slice();
  out.storage = Array.isArray(src.storage) ? src.storage.filter((k) => S.ITEMS[k]) : [];
  out.metals = Object.assign({ cinder: 0, prism: 0, kiln: 0 }, src.metals || {});
  out.gear = Object.assign({ weapon: null, coat: null, hungerWard: 0 }, src.gear || {});
  out.lumi = Object.assign({}, base.lumi, src.lumi || {});
  out.lumi.order = out.lumi.order || 'follow';
  out.lumi.link = Math.max(0, Math.min(100, out.lumi.link | 0));
  out.outdoor = Object.assign({ discoveries: {}, quest: null, shortcut: false }, src.outdoor || {});
  out.outdoor.discoveries = Object.assign({}, out.outdoor.discoveries || {});
  out.galleryBest = Math.max(0, src.galleryBest | 0);
  out.gold = Math.max(0, Number.isFinite(src.gold) ? src.gold | 0 : base.gold);
  out.level = Math.max(1, Number.isFinite(src.level) ? src.level | 0 : 1);
  out.best = Math.max(0, Number.isFinite(src.best) ? src.best | 0 : 0);
  return out;
}

export function wrapEnvelope(profile, run, generation, buildId = BUILD_ID) {
  const body = {
    format: SAVE_FORMAT,
    generation: generation >>> 0,
    buildId,
    profile: normalizeProfile(profile),
    run: run || null,
  };
  body.digest = digest({ format: body.format, generation: body.generation, buildId: body.buildId, profile: body.profile, run: body.run });
  return body;
}

export function validateEnvelope(env) {
  if (!env || typeof env !== 'object') return { ok: false, reason: 'missing' };
  if (!Number.isFinite(env.format)) return { ok: false, reason: 'no-format' };
  if (env.format > SAVE_FORMAT) return { ok: false, reason: 'future-format' };
  if (env.format < 1) return { ok: false, reason: 'bad-format' };
  if (!Number.isFinite(env.generation)) return { ok: false, reason: 'no-generation' };
  if (!env.profile || typeof env.profile !== 'object') return { ok: false, reason: 'no-profile' };
  const bag = env.profile.bag;
  if (bag && (!Array.isArray(bag) || bag.some((k) => !S.ITEMS[k]))) return { ok: false, reason: 'bad-bag' };
  if (env.run) {
    const chk = S.validateRunSnapshot(env.run);
    if (!chk.ok) return chk;
  }
  const expect = digest({
    format: env.format,
    generation: env.generation >>> 0,
    buildId: env.buildId || '',
    profile: env.profile,
    run: env.run || null,
  });
  if (env.digest !== expect) return { ok: false, reason: 'digest-mismatch' };
  return { ok: true };
}

export function migrateLegacyProfile(raw) {
  return wrapEnvelope(normalizeProfile(raw), null, 1);
}

export function pickNewest(a, b) {
  const va = validateEnvelope(a);
  const vb = validateEnvelope(b);
  if (va.ok && vb.ok) return (a.generation >= b.generation) ? { env: a, slot: 'a' } : { env: b, slot: 'b' };
  if (va.ok) return { env: a, slot: 'a' };
  if (vb.ok) return { env: b, slot: 'b' };
  return { env: null, slot: null, reason: va.reason || vb.reason || 'none' };
}

export function createSaveStore(storage) {
  let lastError = null;
  const read = (k) => {
    try {
      const v = storage.getItem(k);
      return v ? JSON.parse(v) : null;
    } catch (e) {
      lastError = e;
      return null;
    }
  };
  const write = (k, obj) => {
    const text = JSON.stringify(obj);
    if (text.length > MAX_BYTES) {
      lastError = new Error('quota-size');
      return false;
    }
    try {
      storage.setItem(k, text);
      const back = storage.getItem(k);
      if (!back) { lastError = new Error('write-missing'); return false; }
      const parsed = JSON.parse(back);
      if (validateEnvelope(parsed).ok !== true || parsed.digest !== obj.digest) {
        lastError = new Error('write-verify');
        return false;
      }
      return true;
    } catch (e) {
      lastError = e;
      return false;
    }
  };

  return {
    lastError: () => lastError,
    load() {
      lastError = null;
      const a = read(PRIMARY_KEY);
      const b = read(BACKUP_KEY);
      let picked = pickNewest(a, b);
      if (!picked.env) {
        const legacy = read(LEGACY_KEY);
        if (legacy && typeof legacy === 'object' && !legacy.format) {
          picked = { env: migrateLegacyProfile(legacy), slot: 'legacy' };
        }
      }
      return picked;
    },
    commit(profile, run, prevGeneration = 0) {
      lastError = null;
      const generation = (prevGeneration >>> 0) + 1;
      const env = wrapEnvelope(profile, run, generation);
      const a = read(PRIMARY_KEY);
      const b = read(BACKUP_KEY);
      const newest = pickNewest(a, b).env;
      // Write the alternate slot so we never clobber both in one commit.
      const usePrimary = !(newest && newest === a);
      const key = usePrimary ? PRIMARY_KEY : BACKUP_KEY;
      if (!write(key, env)) return { ok: false, error: lastError, generation: prevGeneration };
      return { ok: true, env, key, generation };
    },
    exportText(env) {
      return JSON.stringify(env);
    },
    importText(text) {
      let obj;
      try { obj = JSON.parse(text); } catch (e) { return { ok: false, reason: 'json' }; }
      if (text.length > MAX_BYTES) return { ok: false, reason: 'too-large' };
      const v = validateEnvelope(obj);
      if (!v.ok) return v;
      return { ok: true, env: obj };
    },
  };
}
