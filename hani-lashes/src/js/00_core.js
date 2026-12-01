// ===================== 00 CORE: assets, utils, store, rng, caps, fonts =====================
'use strict';
const B64 = {
  heebo400: "__FONT_HEEBO_400__", heebo700: "__FONT_HEEBO_700__", heebo900: "__FONT_HEEBO_900__",
  frank900: "__FONT_FRANK_900__", suez400: "__FONT_SUEZ_400__", gv400: "__FONT_GREATVIBES_400__",
  logo: "__LOGO_WEBP__",
};
const W1080 = 1080, H1920 = 1920, FPS = 30;
const COLORS = { cream: '#FBF2ED', blush: '#E2A8A0', rose: '#BE6E70', gold: '#CDA86E', ink: '#181210' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const Ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
// integral of inOutCubic from 0..x (x in 0..1)
const inOutCubicIntegral = (x) => (x < 0.5 ? x * x * x * x : x + Math.pow(2 - 2 * x, 4) / 16 - 0.5);
const median = (arr) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const mean = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);
function once(target, ev, ms) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (done) return; done = true; target.removeEventListener(ev, h); if (t) clearTimeout(t); resolve(v); };
    const h = () => fin(true);
    target.addEventListener(ev, h);
    const t = ms ? setTimeout(() => fin(false), ms) : null;
  });
}
function b64ToArrayBuffer(b64) {
  const bin = atob(b64); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
function abortErr() { const e = new Error('aborted'); e.code = 'E-ABORT'; e.name = 'AbortError'; return e; }
function codedErr(code, msg) { const e = new Error(msg || code); e.code = code; return e; }
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// ---------- options (UI + test hook share them) ----------
const OPTS = {
  seed: null, recipe: 'auto', mood: 'auto', facts: '', handle: '', ai: true,
  resolution: null, audioCodec: 'auto', strictGuard: false, stubStorageThrow: false,
  sourcePath: 'auto',     // export source acquisition: auto | playback | seek
  testSeekDelayMs: 0,     // test hook only: artificial delay added to every export-time seek
  benchEncoder: false,    // test hook only: run the latency-mode benchmark outside WebKit too
  logAllFrames: false,    // test hook only: draw log for every frame
  buildOnly: false,       // test hook only: stop after the storyboard (no music, no export)
};
const TESTMODE = { active: false };

// ---------- logging ----------
const Log = {
  warnings: [],
  warn(code, detail) { this.warnings.push(detail ? `${code}: ${detail}` : code); if (this.warnings.length > 400) this.warnings.shift(); },
  err(code, e) { try { console.error(`[${code}]`, e); } catch (_) {} },
};

// ---------- tuning ----------
const TUNING = {
  blurHard: 25, blurFracSamples: 0.7, blurRel: 0.12, blurRelAbs: 80,
  darkMean: 38, darkStd: 12,
  skinHardDrop: 0.22, skinSoft: 0.45,
  shortVideo: 0.6,
  shotMotion: 45, shotMotionRel: 3,
  eyeCatchMin: 3, eyeItemMaxCatch: 5,
  toolCatch: 100,        // median catch above this = specular glints of rings/tweezers, not a catchlight (testdata: process 90–230, eyes ≤ 60)
  lashDensityLo: 0.01, lashDensitySpan: 0.07,
  dupMAD: 6,
};

// ---------- Store (localStorage with in-memory fallback) ----------
const Store = {
  mem: {},
  get(k, def) {
    try {
      if (OPTS.stubStorageThrow) throw new Error('stub');
      const v = window.localStorage.getItem(k);
      if (v == null) return k in this.mem ? this.mem[k] : def;
      return JSON.parse(v);
    } catch (_) { return k in this.mem ? this.mem[k] : def; }
  },
  set(k, v) {
    this.mem[k] = v;
    try { if (OPTS.stubStorageThrow) throw new Error('stub'); window.localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  },
  del(k) {
    delete this.mem[k];
    try { if (OPTS.stubStorageThrow) throw new Error('stub'); window.localStorage.removeItem(k); } catch (_) {}
  },
};
const KEY_HISTORY = 'hani.history.v2', KEY_SETTINGS = 'hani.settings.v2', KEY_HINT = 'hani.hint.v2', KEY_TIP4K = 'hani.tip4k.v1';

// ---------- RNG ----------
function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RNG = {
  make: (seed) => mulberry32(seed),
  derive: (seed, k) => mulberry32(((seed ^ Math.imul(0x9E3779B9 | 0, k)) >>> 0)),
  pick(rng, arr, weights) {
    if (!arr.length) return undefined;
    if (!weights) return arr[Math.floor(rng() * arr.length) % arr.length];
    const tot = weights.reduce((s, w) => s + Math.max(0, w), 0);
    if (tot <= 0) return arr[Math.floor(rng() * arr.length) % arr.length];
    let x = rng() * tot;
    for (let i = 0; i < arr.length; i++) { x -= Math.max(0, weights[i]); if (x < 0) return arr[i]; }
    return arr[arr.length - 1];
  },
  shuffle(rng, arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  seedFrom(historyCount) { return ((Date.now() >>> 0) ^ Math.imul(historyCount + 1, 2654435761)) >>> 0; },
};

// ---------- Caps ----------
const Caps = {
  _c: null, _video: {},
  async detect() {
    if (this._c) return this._c;
    const ua = navigator.userAgent;
    const isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const c = {
      secure: !!window.isSecureContext,
      webcodecs: !!window.isSecureContext && 'VideoEncoder' in window && 'VideoFrame' in window,
      muxer: !!(window.Mp4Muxer && window.Mp4Muxer.Muxer),
      isIOS,
      isWebKit: isIOS || (/Safari\//.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua)),
      deviceMemory: navigator.deviceMemory ?? null,
      hasClaude: !!(window.claude && typeof window.claude.use === 'function'),
    };
    c.video1080 = c.webcodecs ? await this.probeVideo(1080) : null;
    c.video720 = c.webcodecs ? await this.probeVideo(720) : null;
    c.aac = await this.probeAAC();
    this._c = c;
    return c;
  },
  async probeVideo(res) {
    if (this._video[res] !== undefined) return this._video[res];
    const hws = ['no-preference', 'prefer-software', 'prefer-hardware'];
    const W = res === 1080 ? 1080 : 720, H = res === 1080 ? 1920 : 1280;
    const bitrate = res === 1080 ? 10_000_000 : 6_000_000;
    const codecs = res === 1080 ? ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'] : ['avc1.64001f', 'avc1.42e01f'];
    const base = { width: W, height: H, bitrate, framerate: 30, avc: { format: 'avc' } };
    let found = null;
    outer: for (const withMode of [true, false]) {
      for (const codec of codecs) for (const hw of hws) {
        const cfg = { ...base, codec, hardwareAcceleration: hw };
        if (withMode) cfg.bitrateMode = 'variable';
        try { const r = await VideoEncoder.isConfigSupported(cfg); if (r && r.supported) { found = r.config || cfg; break outer; } } catch (_) {}
      }
    }
    this._video[res] = found;
    return found;
  },
  async probeAAC() {
    if (!('AudioEncoder' in window)) return null;
    for (const sr of [48000, 44100]) {
      const cfg = { codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: 2, bitrate: 160000 };
      try { const r = await AudioEncoder.isConfigSupported(cfg); if (r && r.supported) return r.config || cfg; } catch (_) {}
    }
    return null;
  },
  async audioFor(mode) {
    const c = await this.detect();
    if (mode === 'none') return null;
    if (mode === 'opus') {
      if (!('AudioEncoder' in window)) return null;
      const cfg = { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
      try { const r = await AudioEncoder.isConfigSupported(cfg); if (r && r.supported) return r.config || cfg; } catch (_) {}
      return null;
    }
    return c.aac;
  },
};

// ---------- Fonts & logo ----------
const Assets = { fontsOk: false, logo: null, logoBlob: null, logoUrl: null };
async function loadAssets() {
  const FONTS = [['Heebo', 400, B64.heebo400], ['Heebo', 700, B64.heebo700], ['Heebo', 900, B64.heebo900],
    ['Frank Ruhl Libre', 900, B64.frank900], ['Suez One', 400, B64.suez400], ['Great Vibes', 400, B64.gv400]];
  try {
    for (const [fam, w, b64] of FONTS) {
      const f = new FontFace(fam, b64ToArrayBuffer(b64), { weight: String(w), style: 'normal' });
      await f.load(); document.fonts.add(f);
    }
    Assets.fontsOk = true;
  } catch (e) { Log.err('E-FONT', e); Log.warn('E-FONT'); }
  try {
    Assets.logoBlob = new Blob([b64ToArrayBuffer(B64.logo)], { type: 'image/webp' });
    Assets.logo = await createImageBitmap(Assets.logoBlob);
    Assets.logoUrl = URL.createObjectURL(Assets.logoBlob);
  } catch (e) { Log.err('E-LOGO', e); }
}
