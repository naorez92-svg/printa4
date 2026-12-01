// ===================== 50 RECIPES, LAYOUT, STORYBOARD =====================
const RECIPE_HE = { pov: 'POV', ba_reveal: 'לפני ← אחרי', countdown: '3 סיבות', calm_process: 'תהליך רגוע' };
const MOOD_HE = { luxury_lofi: 'יוקרתי רגוע', pop_glam: 'פופ זוהר', afro_house: 'אפרו האוס', silent: 'בלי מוזיקה' };
const SLOT_PURPOSE = {
  p1: ['while lashes are being applied', 5, 'process'], p2: ['more application, calm precision', 5, 'process'],
  detail: ['extreme detail of the lash line', 5, 'detail'], r1: ['the moment the result appears', 5, 'result'],
  hero: ['the final best shot', 5, 'hero'], reason3: ['reason #3 to love lash extensions (no digits)', 4, 'reasons'],
  reason2: ['reason #2 to love lash extensions (no digits)', 4, 'reasons'], reason1: ['the top reason to love lash extensions (no digits)', 4, 'reasons'],
};
const RECIPES = {
  pov: {
    moods: { pop_glam: 3, afro_house: 2, luxury_lofi: 1 }, angles: ['pov', 'stop_scroll', 'no_filter', 'wake_up'], tsets: ['snappy', 'glam'], style: 'beat',
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'p1', dur: 2.0, want: ['process'], hookable: true, speed: [1.6, 1.0], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'flash' },
      { key: 'detail', dur: 1.0, want: ['detail', 'process'], fx: [{ type: 'punchIn', mode: 'hold', peak: 1.35 }], tIn: 'whip' },
      { key: 'p2', dur: 2.0, want: ['process'], optional: true, speed: [1.5, 1.5], text: { src: 'p2', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'cut' },
      { key: 'r1', dur: 3.0, want: ['result'], fx: [{ type: 'punchIn', mode: 'accent', peak: 1.3 }, { type: 'shake' }], text: { src: 'r1', zone: 'top', anim: 'pop' }, tIn: 'flash' },
      { key: 'ba', dur: 2.5, kind: 'ba', optional: true, scaleIn: 0.94, tIn: 'zoomThrough' },
      { key: 'hero', dur: 2.0, want: ['result', 'after'], best: true, fx: [{ type: 'kenBurns', from: 1, to: 1.05 }], text: { src: 'hero', zone: 'bottom', anim: 'pop' }, tIn: 'cut' },
      { key: 'end', dur: 2.0, kind: 'endcard', tIn: 'flash' },
    ],
  },
  ba_reveal: {
    moods: { luxury_lofi: 3, pop_glam: 2 }, angles: ['ba_shock', 'no_filter', 'confidence'], tsets: ['soft', 'glam'], style: 'beat',
    slots: [
      { key: 'hook', dur: 1.5, want: ['before'], fx: [{ type: 'kenBurns', from: 1, to: 1.06 }], label: 'before', text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'mont', dur: 2.5, kind: 'montage', want: ['process'], speed: [1.5, 1.5], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip|crossfade' },
      { key: 'reveal', dur: 3.0, want: ['after', 'result'], scaleIn: 0.92, label: 'after', text: { src: 'r1', zone: 'top', anim: 'pop' }, tIn: 'flash' },
      { key: 'ba', dur: 3.0, kind: 'ba', baMode: 'reveal', tIn: 'crossfade' },
      { key: 'hero', dur: 3.0, want: ['result', 'after'], best: true, fx: [{ type: 'kenBurns', from: 1, to: 1.05 }], text: { src: 'hero', zone: 'bottom', anim: 'pop' }, tIn: 'crossfade' },
      { key: 'end', dur: 2.0, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
  countdown: {
    moods: { afro_house: 3, pop_glam: 2 }, angles: ['wake_up', 'confidence', 'stop_scroll'], tsets: ['snappy', 'glam'], style: 'beat', progressBar: true, fixedHook: true,
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'reason3', dur: 3.0, want: ['process'], speed: [1.4, 1.4], big: '3', text: { src: 'reason3', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip' },
      { key: 'reason2', dur: 3.0, want: ['detail', 'result'], fx: [{ type: 'punchIn', mode: 'accent', peak: 1.3 }], big: '2', text: { src: 'reason2', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip' },
      { key: 'reason1', dur: 3.5, want: ['result', 'after'], best: true, fx: [{ type: 'kenBurns', from: 1, to: 1.05 }], big: '1', text: { src: 'reason1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'flash' },
      { key: 'ba', dur: 2.5, kind: 'ba', optional: true, orHero: true, tIn: 'zoomThrough' },
      { key: 'end', dur: 2.0, kind: 'endcard', tIn: 'flash' },
    ],
  },
  calm_process: {
    moods: { luxury_lofi: 1 }, angles: ['calm', 'craft', 'gift'], tsets: ['soft'], style: 'calm',
    slots: [
      { key: 'hook', dur: 2.0, want: ['process'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'typewriter' }, tIn: 'cut' },
      { key: 'p1', dur: 2.5, want: ['process'], speed: [1.0, 1.0], text: { src: 'p1', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'p2', dur: 2.0, want: ['process'], speed: [1.0, 1.0], tIn: 'crossfade' },
      { key: 'detail', dur: 1.5, want: ['detail', 'process'], fx: [{ type: 'punchIn', mode: 'hold', peak: 1.3 }], text: { src: 'detail', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'r1', dur: 3.0, want: ['result', 'after'], fx: [{ type: 'kenBurns', from: 1, to: 1.05 }], text: { src: 'r1', zone: 'top', anim: 'fade' }, tIn: 'dipToCream' },
      { key: 'hero', dur: 2.5, want: ['result', 'after'], best: true, fx: [{ type: 'kenBurns', from: 1.05, to: 1.0 }], text: { src: 'hero', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'end', dur: 2.0, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
};
function copySlotsFor(recipeId) {
  const out = [];
  for (const sl of RECIPES[recipeId].slots) {
    if (!sl.text || sl.text.src === 'hook') continue;
    const k = sl.text.src; if (out.some((o) => o.key === k)) continue;
    const [purpose, maxWords, bank] = SLOT_PURPOSE[k];
    out.push({ key: k, purpose, maxWords, bank });
  }
  return out;
}

// ---------------- Layout ----------------
const SAFE = { x0: 60, x1: 940, y0: 220, y1: 1540, cx: 520, maxW: 780 };
const Layout = {
  layoutFor(w, h) {
    const a = w / h;
    const sc = Math.max(1080 / w, 1920 / h);
    const cropX = 1 - (1080 / sc) / w, cropY = 1 - (1920 / sc) / h;
    if (a <= 0.62 && cropX <= 0.06 + 1e-9 && cropY <= 0.06 + 1e-9) {
      const sw = 1080 / sc, sh = 1920 / sc;
      return { mode: 'full', rect: { x: 0, y: 0, w: 1080, h: 1920 }, crop: { x: r3((w - sw) / 2 / w), y: r3((h - sh) / 2 / h), w: r3(sw / w), h: r3(sh / h) } };
    }
    const cw = Math.min(960, 1240 * a), ch = cw / a;
    return { mode: 'card', rect: { x: r2(540 - cw / 2), y: r2(880 - ch / 2), w: r2(cw), h: r2(ch) }, crop: null };
  },
  baLayout(bItem, aItem, kind) {
    const aB = bItem.w / bItem.h, aA = aItem.w / aItem.h;
    if (kind === 'ba_wipe') return { kind, before: this.layoutFor(bItem.w, bItem.h).rect, after: this.layoutFor(aItem.w, aItem.h).rect };
    if (kind === 'ba_stack') {
      let w = 1000; let hB = w / aB, hA = w / aA;
      const tot = hB + hA + 16;
      if (tot > 1900) { const k = 1900 / tot; w *= k; hB *= k; hA *= k; }
      const y0 = (1920 - (hB + hA + 16)) / 2;
      return { kind, before: { x: r2(540 - w / 2), y: r2(y0), w: r2(w), h: r2(hB) }, after: { x: r2(540 - w / 2), y: r2(y0 + hB + 16), w: r2(w), h: r2(hA) } };
    }
    let w = 500; let hB = w / aB, hA = w / aA;
    const mh = Math.max(hB, hA);
    if (mh > 1240) { const k = 1240 / mh; w *= k; hB *= k; hA *= k; }
    return { kind: 'ba_side', before: { x: r2(540 + 10), y: r2(880 - hB / 2), w: r2(w), h: r2(hB) }, after: { x: r2(540 - 10 - w), y: r2(880 - hA / 2), w: r2(w), h: r2(hA) } };
  },
  baKindFor(bItem, aItem, rng, mode) {
    const aB = bItem.w / bItem.h, aA = aItem.w / aItem.h;
    const equal = Math.abs(aB - aA) / aA < 0.02;
    const def = aB >= 1 && aA >= 1 ? 'ba_stack' : 'ba_side';
    if (!equal) return def;
    if (mode === 'reveal') return aA < 1 ? 'ba_wipe' : def; // portrait pairs wipe; landscape pairs stack (fills 9:16 better)
    return rng() < 0.5 ? 'ba_wipe' : def;
  },
  zMax(srcWpx, dwOut) { return Math.min(1.5, 1.25 * srcWpx / Math.max(1, dwOut)); },
  textZones(rect) {
    const top = rect && rect.y - 220 >= 190 ? { y: (220 + rect.y) / 2, scrim: null } : { y: 340, scrim: 'top' };
    const bottom = rect && 1540 - (rect.y + rect.h) >= 190 ? { y: (rect.y + rect.h + 1540) / 2, scrim: null } : { y: 1400, scrim: 'bottom' };
    return { top, bottom, mid: { y: 880, scrim: null } };
  },
};

// ---------------- Text layout (measure only; drawing is in 60_render) ----------------
const TEXT_STYLES = {
  hook: { font: (s) => `900 ${s}px Heebo`, size: 84, lh: 1.12, pill: null },
  beat: { font: (s) => `900 ${s}px Heebo`, size: 62, lh: 1.12, pill: { fill: 'rgba(24,18,16,.55)', r: 28, px: 28, py: 18 } },
  calm: { font: (s) => `900 ${s}px "Frank Ruhl Libre"`, size: 60, lh: 1.15, pill: { fill: 'rgba(251,242,237,.92)', r: 28, px: 28, py: 18 } },
  calmHook: { font: (s) => `900 ${s}px "Frank Ruhl Libre"`, size: 72, lh: 1.15, pill: { fill: 'rgba(251,242,237,.92)', r: 32, px: 32, py: 20 } },
  big: { font: (s) => `400 ${s}px "Suez One"`, size: 260, lh: 1.0, pill: null },
  cta: { font: (s) => `900 ${s}px Heebo`, size: 54, lh: 1.1, pill: { fill: COLORS.rose, r: 60, px: 40, py: 0, fixedW: 720, fixedH: 120 } },
  label: { font: (s) => `700 ${s}px Heebo`, size: 40, lh: 1.1, pill: { fill: 'rgba(251,242,237,.92)', r: 30, px: 26, py: 10 } },
  handle: { font: (s) => `700 ${s}px Heebo`, size: 44, lh: 1.1, pill: null, ltr: true },
  wordmark: { font: (s) => `700 ${s}px Heebo`, size: 38, lh: 1.1, pill: null, ltr: true, spacing: 12 },
  num: { font: (s) => `900 ${s}px Heebo`, size: 58, lh: 1.0, pill: { fill: COLORS.gold, r: 50, px: 0, py: 0, fixedW: 100, fixedH: 100 }, ltr: true },
};
let measureCtx = null;
function mctx() { if (!measureCtx) { const c = document.createElement('canvas'); c.width = c.height = 4; measureCtx = c.getContext('2d'); } return measureCtx; }
function bidiFix(line) { const m = line.match(/^[A-Za-z]+[:!?]?/); return m ? m[0] + '‎' + line.slice(m[0].length) : line; }
const TextLayout = {
  measure(str, font, style) {
    const x = mctx(); x.font = font; x.direction = style && style.ltr ? 'ltr' : 'rtl';
    if ('letterSpacing' in x) x.letterSpacing = style && style.spacing ? style.spacing + 'px' : '0px';
    return x.measureText(style && style.ltr ? str : bidiFix(str)).width;
  },
  // returns {lines, size, w, h, lineH, textW}
  layout(text, styleId, maxW) {
    const st = TEXT_STYLES[styleId];
    let given = Array.isArray(text) ? text.map((l) => Copy.norm(l)).filter(Boolean) : String(text).split('\n').map((l) => Copy.norm(l)).filter(Boolean);
    let size = st.size, lines = given;
    const wrap = (sz) => {
      const font = st.font(sz);
      if (given.length >= 2) return given.slice(0, 2);
      const words = Copy.words(given.join(' '));
      if (this.measure(words.join(' '), font, st) <= maxW || words.length < 2) return [words.join(' ')];
      // greedy fill: first line as long as fits
      let best = null;
      for (let k = words.length - 1; k >= 1; k--) {
        const l1 = words.slice(0, k).join(' '), l2 = words.slice(k).join(' ');
        if (this.measure(l1, font, st) <= maxW) { best = [l1, l2]; break; }
      }
      return best || [words.slice(0, 1).join(' '), words.slice(1).join(' ')];
    };
    for (let i = 0; i <= 6; i++) {
      size = Math.round(st.size * Math.max(0.7, 1 - 0.06 * i));
      lines = wrap(size);
      const font = st.font(size);
      if (lines.every((l) => this.measure(l, font, st) <= maxW)) break;
    }
    const font = st.font(size);
    const textW = Math.max(...lines.map((l) => this.measure(l, font, st)));
    const lineH = size * st.lh;
    let w = textW, h = lines.length * lineH;
    if (st.pill) {
      if (st.pill.fixedW) { w = Math.max(st.pill.fixedW, textW + 2 * st.pill.px); h = Math.max(st.pill.fixedH, h); }
      else { w = textW + 2 * st.pill.px; h = h + 2 * st.pill.py; }
    }
    return { lines, size, w: r2(w), h: r2(h), lineH: r2(lineH), textW: r2(textW) };
  },
};

// ---------------- Storyboard ----------------
const Storyboard = {
  usableSegs(A) { return A.segments.filter((s) => !s.dropped && s.q >= 0.25 && A.items.find((i) => i.id === s.itemId).status === 'ok'); },
  sampleQ(s) {
    const sharpN = clamp((Math.log10(Math.max(1e-3, s.lapVar)) - Math.log10(25)) / (Math.log10(800) - Math.log10(25)), 0, 1);
    const expoN = clamp(1 - Math.abs(s.mean - 140) / 110, 0, 1) - 2 * Math.max(0, s.clip - 0.08);
    return 0.45 * sharpN + 0.2 * expoN + 0.15 * clamp(s.std / 50, 0, 1) + 0.2 * clamp(1 - Math.max(0, s.motion - 12) / 40, 0, 1);
  },
  // good run (seconds) of a video segment: contiguous good samples within the segment's shot
  runFor(A, seg, isResult) {
    const it = A.items.find((i) => i.id === seg.itemId);
    const ia = A.perItem[it.id];
    const smp = ia.samples;
    const c = (seg.start + seg.end) / 2;
    const shot = ia.shots.find((s) => c >= s.start - 1e-6 && c <= s.end + 1e-6) || ia.shots[0];
    const eyeItem = ia.eyeItem;
    const eyeBad = (s) => isResult && eyeItem && s.c3 < TUNING.eyeCatchMin;
    const inShot = (s) => s.t >= shot.start - 1e-6 && s.t <= shot.end + 1e-6;
    const good = smp.map((s) => inShot(s) && s.lapVar >= 0.35 * ia.med.lapVar && !eyeBad(s));
    const runs = [];
    let k = 0;
    while (k < smp.length) {
      if (!good[k]) { k++; continue; }
      let j = k; while (j + 1 < smp.length && good[j + 1]) j++;
      const prevBad = k > 0 && inShot(smp[k - 1]); const nextBad = j < smp.length - 1 && inShot(smp[j + 1]);
      // conservative edges: next to a closed-eye sample keep one full sample of margin (blinks hide between samples)
      let a = prevBad ? smp[k].t : shot.start; let b = nextBad ? smp[j].t : Math.min(shot.end, it.anaDur || it.duration);
      if (prevBad && eyeBad(smp[k - 1]) && j > k) a = smp[k + 1].t;
      if (nextBad && eyeBad(smp[j + 1]) && j > k) b = Math.min(b, smp[j - 1].t);
      if (b - a > 0.05) runs.push({ a: Math.max(a, shot.start), b, k0: k, k1: j });
      k = j + 1;
    }
    if (!runs.length) return { a: seg.start, b: seg.end, k0: seg.smp[0], k1: seg.smp[1], weak: true };
    // the run with the largest overlap with the segment (else the longest)
    const ov = (r) => Math.max(0, Math.min(r.b, seg.end) - Math.max(r.a, seg.start));
    runs.sort((x, y) => ov(y) - ov(x) || (y.b - y.a) - (x.b - x.a));
    return runs[0];
  },
  framing(sl) { return (sl.fx || []).some((f) => f.type === 'punchIn') ? 'punch' : (sl.speed && (sl.speed[0] !== 1 || sl.speed[1] !== 1)) ? 'speed' + sl.speed.join('-') : 'full'; },

  build(A, recipeId, P) {
    // P: {rng, copy, mood, tset, plan, angle, seed, W, H, facts, handle}
    const R = RECIPES[recipeId];
    const rng = P.rng;
    const items = Object.fromEntries(A.items.map((i) => [i.id, i]));
    const usable = this.usableSegs(A);
    const isVid = (s) => items[s.itemId].kind === 'video';
    const capOf = (s, isResult) => (isVid(s) ? (() => { const r = this.runFor(A, s, isResult); return Math.max(0.2, r.b - r.a); })() : Infinity);
    // ---- 1. slot filling (nominal times) ----
    const uses = {}; // segId -> [{t0, framing}]
    const plan = [];
    let tN = 0, prevItem = null;
    const canUse = (s, t0, framing) => {
      const key = s.twin || s.id;
      const u = uses[key] || [];
      if (u.length >= 2) return false;
      if (u.length === 1 && (Math.abs(u[0].t0 - t0) < 4 || u[0].framing === framing)) return false;
      return true;
    };
    const itemUses = {}; // itemId -> times used (segments of one clip overlap, so repeats are counted per file)
    const markUse = (s, t0, framing) => { const key = s.twin || s.id; (uses[key] = uses[key] || []).push({ t0, framing }); itemUses[s.itemId] = (itemUses[s.itemId] || 0) + 1; };
    const pickFor = (sl, cats, t0, opts = {}) => {
      const framing = this.framing(sl);
      for (const pass of [0, 1]) {
        let c = usable.filter((s) => cats.includes(s.cat) && canUse(s, t0, framing) && (pass === 1 || s.itemId !== prevItem) && !(opts.exclude || []).includes(s.itemId));
        if (opts.videoOnly) c = c.filter(isVid);
        if (!c.length) continue;
        const isRes = (x) => ['result', 'after'].includes(x.cat);
        // footage that can fill the slot (≥ its minimum duration at speed ≥ 0.75) beats footage that would freeze
        const fits = (x) => (capOf(x, isRes(x)) / 0.75 >= 0.6 * sl.dur - 1e-6 ? 1 : 0);
        const rank = (x) => cats.indexOf(x.cat);
        c.sort((a, b) => {
          const df = fits(b) - fits(a); if (df) return df;
          // a file not shown yet beats showing the same file again
          const dn = (itemUses[a.itemId] || 0) - (itemUses[b.itemId] || 0); if (dn) return dn;
          // footage the user explicitly marked (לפני/אחרי) goes in first
          const du = (b.catSource === 'user' ? 1 : 0) - (a.catSource === 'user' ? 1 : 0); if (du) return du;
          const dr = rank(a) - rank(b); if (dr) return dr;
          if (sl.hookable) { const d = (b.hookable ? 1 : 0) - (a.hookable ? 1 : 0); if (d) return d; }
          if (sl.best) return b.score - a.score;
          const ca = Math.min(capOf(a, isRes(a)), sl.dur), cb = Math.min(capOf(b, isRes(b)), sl.dur);
          return (b.score + 0.15 * cb / sl.dur) - (a.score + 0.15 * ca / sl.dur);
        });
        return c[0];
      }
      return null;
    };
    const BORROW = ['result', 'after', 'detail', 'process'];
    for (const sl of R.slots) {
      const t0 = tN;
      if (sl.kind === 'endcard') { plan.push({ sl, kind: 'endcard', t0, dur: sl.dur }); tN += sl.dur; continue; }
      if (sl.kind === 'ba') {
        const bef = usable.filter((s) => s.cat === 'before').sort((a, b) => (isVid(a) - isVid(b)) || b.score - a.score)[0];
        const aft = usable.filter((s) => s.cat === 'after').sort((a, b) => (isVid(a) - isVid(b)) || b.score - a.score)[0]
          || usable.filter((s) => s.cat === 'result').sort((a, b) => b.score - a.score)[0];
        if (bef && aft) {
          const kind = Layout.baKindFor(items[bef.itemId], items[aft.itemId], rng, sl.baMode);
          plan.push({ sl, kind, t0, dur: sl.dur, segs: [bef, aft] }); tN += sl.dur; prevItem = aft.itemId; continue;
        }
        if (sl.orHero) {
          const s = pickFor({ ...sl, best: true }, ['result', 'after'], t0);
          if (s) { markUse(s, t0, 'kb'); plan.push({ sl: { ...sl, fx: [{ type: 'kenBurns', from: 1, to: 1.05 }], text: null, want: ['result'] }, kind: isVid(s) ? 'clip' : 'still', t0, dur: sl.dur, segs: [s] }); tN += sl.dur; prevItem = s.itemId; continue; }
        }
        if (sl.optional) continue;
        continue;
      }
      if (sl.kind === 'montage') {
        const got = [];
        for (let i = 0; i < 3; i++) {
          // each montage cut shows a different file; a third cut never repeats footage seen a second earlier
          const ex = { exclude: got.map((g) => g.itemId), videoOnly: true };
          const s = pickFor(sl, ['process'], t0, ex) || pickFor(sl, ['process', 'detail'], t0, ex) || (got.length < 2 ? pickFor(sl, ['process', 'detail'], t0, { videoOnly: true }) : null);
          if (!s) break; markUse(s, t0 + i * 0.01 + 5 * i, this.framing(sl) + i); got.push(s);
        }
        if (!got.length) { if (sl.optional) continue; }
        else { plan.push({ sl, kind: 'montage', t0, dur: sl.dur, segs: got }); tN += sl.dur; prevItem = got[got.length - 1].itemId; continue; }
      }
      let s = pickFor(sl, sl.want, t0);
      if (!s && !sl.optional) s = pickFor(sl, BORROW, t0);
      if (!s) continue;
      markUse(s, t0, this.framing(sl));
      plan.push({ sl, kind: isVid(s) ? 'clip' : 'still', t0, dur: sl.dur, segs: [s] });
      tN += sl.dur; prevItem = s.itemId;
    }
    // ---- 2. capacities ----
    for (const p of plan) {
      p.isResult = ['result', 'after'].includes((p.segs && p.segs[0] && p.segs[0].cat) || '') || (p.sl.want || [])[0] === 'result';
      if (p.kind === 'clip') {
        const s = p.segs[0];
        p.run = this.runFor(A, s, ['result', 'after'].includes(s.cat));
        const sp = p.sl.speed || [1, 1];
        const avg = (sp[0] + sp[1]) / 2;
        // output seconds the run can feed when the speed curve is scaled down until its slowest point is 0.75
        const minScale = 0.75 / Math.min(sp[0], sp[1]);
        p.cap = (p.run.b - p.run.a) / (avg * Math.min(1, minScale));
      } else if (p.kind === 'montage') {
        p.runs = p.segs.map((s) => this.runFor(A, s, false));
        const sp = p.sl.speed || [1, 1]; const avg = (sp[0] + sp[1]) / 2;
        p.cap = Math.min(...p.runs.map((r) => r.b - r.a)) * p.segs.length / (avg * Math.min(1, 0.75 / Math.min(sp[0], sp[1])));
      } else p.cap = Infinity;
    }
    // ---- 3. target T ----
    const T = clamp(Math.round(0.9 * A.usableVideoSec + 2.0 * A.stills + 2.0), 15, 30);
    // ---- 4. snapping on the music grid, with fit-to-T ----
    const durs = plan.map((p) => p.dur);
    let layout = null, grid = null;
    const doSnap = () => {
      const hook = plan[0];
      const hookEnd = r3(Math.max(Math.min(durs[0], hook.cap), Math.min(1.2, durs[0])));
      grid = Music.grid(P.plan, hookEnd, 40);
      const half = grid.bpm < 100;
      const pts = [];
      for (const b of grid.beats) { pts.push(b); if (half) pts.push(r3(b + grid.beatLen / 2)); }
      const out = [{ t0: 0, t1: hookEnd }];
      let t = hookEnd;
      for (let i = 1; i < plan.length; i++) {
        const p = plan[i];
        if (p.kind === 'endcard') { out.push({ t0: t, t1: r3(t + 2.0) }); t = r3(t + 2.0); continue; }
        const d = durs[i];
        const minD = 0.6 * p.dur, maxD = Math.min(1.6 * p.dur, Math.max(minD, p.cap));
        const lo = t + minD, hi = t + Math.max(minD, maxD);
        const target = clamp(t + d, lo, hi);
        const nextIsEnd = plan[i + 1] && plan[i + 1].kind === 'endcard';
        let cand = (nextIsEnd ? grid.downbeats : pts).filter((x) => x >= lo - 1e-6 && x <= hi + 1e-6);
        if (!cand.length && nextIsEnd) cand = pts.filter((x) => x >= lo - 1e-6 && x <= hi + 1e-6);
        let t1 = cand.length ? cand.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a)) : target;
        t1 = r3(t1);
        out.push({ t0: t, t1 }); t = t1;
      }
      return out;
    };
    layout = doSnap();
    const total = () => layout[layout.length - 1].t1;
    const goal = Math.max(15, T);
    // extend hero/result slots (then any) toward the goal
    const prio = ['hero', 'r1', 'reveal', 'reason1', 'ba', 'reason2', 'p1', 'mont', 'p2', 'reason3', 'detail'];
    for (let guard = 0; guard < 40 && total() < goal - 0.05; guard++) {
      let grown = false;
      for (const key of prio) {
        const i = plan.findIndex((p) => p.sl.key === key);
        if (i <= 0) continue;
        const p = plan[i];
        const maxD = Math.min(1.6 * p.dur, Math.max(0.6 * p.dur, p.cap));
        const cur = layout[i].t1 - layout[i].t0;
        if (cur + grid.beatLen * 0.5 <= maxD + 1e-6) { durs[i] = cur + grid.beatLen; const before = total(); layout = doSnap(); if (total() > before + 1e-6) { grown = true; break; } }
      }
      if (!grown) break;
    }
    while (total() > 30 + 1e-6) {
      const i = [...plan.keys()].reverse().find((k) => plan[k].sl.optional);
      if (i == null) break;
      plan.splice(i, 1); durs.splice(i, 1); layout = doSnap();
    }
    // ---- 5. beats ----
    const W = P.W, scaleOut = P.W / 1080;
    const beats = [];
    const usedWin = {}; // itemId -> [[srcStart, srcEnd]] already placed
    const tsetW = TSETS[P.tset];
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i], { t0, t1 } = layout[i];
      const f0 = Math.round(t0 * FPS), f1 = Math.round(t1 * FPS);
      let tIn = 'cut';
      if (i > 0) {
        const want = p.sl.tIn.split('|');
        const inSet = want.filter((t) => t in tsetW);
        if (inSet.length) tIn = RNG.pick(rng, inSet);
        else if (want.includes('cut')) tIn = 'cut';
        else tIn = RNG.pick(rng, Object.keys(tsetW), Object.values(tsetW));
      }
      const beat = { key: p.sl.key, kind: p.kind === 'ba' ? 'ba_stack' : p.kind, t0, t1, f0, f1, layout: 'card', sources: [], fx: [], tIn, tDur: TDUR[tIn] || 0, texts: [] };
      const D = t1 - t0;
      if (p.kind === 'endcard') { beat.layout = 'end'; beat.kind = 'endcard'; }
      else if (p.kind === 'ba_stack' || p.kind === 'ba_side' || p.kind === 'ba_wipe') {
        beat.kind = p.kind; beat.layout = 'ba';
        const [bs, as] = p.segs;
        const L = Layout.baLayout(items[bs.itemId], items[as.itemId], p.kind);
        beat.sources = [bs, as].map((s, k) => {
          const it = items[s.itemId]; const r = k === 0 ? L.before : L.after;
          const tt = isVid(s) ? (A.perItem[s.itemId].samples[s.mid ?? s.smp[0]] || { t: s.start }).t : 0;
          return { itemId: s.itemId, segId: s.id, srcStart: tt, srcEnd: tt, speed: { from: 0, to: 0 }, rect: r, mode: 'card', role: k === 0 ? 'before' : 'after', zMax: r3(Layout.zMax(it.w, r.w * scaleOut)), freeze: isVid(s) };
        });
        beat.labels = { before: { x: L.before.x + 24, y: Math.max(230, L.before.y + 24) }, after: { x: L.after.x + 24, y: Math.max(230, L.after.y + 24) } };
        if (p.kind === 'ba_wipe') beat.wipe = { f0: f0, f1: f0 + Math.round(1.6 * FPS) };
        if (p.sl.scaleIn) beat.fx.push({ type: 'scaleIn', target: 'after', from: p.sl.scaleIn, f0, f1: f0 + 8 });
      } else {
        const srcs = p.kind === 'montage' ? p.segs : [p.segs[0]];
        const nSub = srcs.length;
        srcs.forEach((s, k) => {
          const it = items[s.itemId];
          const lay = Layout.layoutFor(it.w, it.h);
          const sf0 = p.kind === 'montage' ? f0 + Math.round((f1 - f0) * k / nSub) : f0;
          const sf1 = p.kind === 'montage' ? f0 + Math.round((f1 - f0) * (k + 1) / nSub) : f1;
          const Dk = (sf1 - sf0) / FPS;
          const ref = { itemId: s.itemId, segId: s.id, srcStart: 0, srcEnd: 0, speed: { from: 1, to: 1 }, rect: lay.rect, mode: lay.mode, crop: lay.crop,
            zMax: r3(Layout.zMax(lay.mode === 'full' ? it.w * lay.crop.w : it.w, lay.rect.w * scaleOut)), focus: s.focus || null };
          if (p.kind === 'montage') { ref.f0 = sf0; ref.f1 = sf1; }
          if (isVid(s)) {
            const run = p.kind === 'montage' ? p.runs[k] : p.run;
            const sp = p.sl.speed || [1, 1];
            let from = sp[0], to = sp[1];
            const need = Dk * (from + to) / 2;
            const runLen = run.b - run.a;
            let hold = 0;
            if (need > runLen) {
              let kk = runLen / need;
              if (Math.min(from, to) * kk < 0.75) kk = 0.75 / Math.min(from, to);
              from = r3(from * kk); to = r3(to * kk);
              const need2 = Dk * (from + to) / 2;
              if (need2 > runLen + 1e-3) hold = Math.round((need2 - runLen) / ((from + to) / 2) * FPS);
            }
            const len = Math.min(runLen, Dk * (from + to) / 2);
            // place window to maximise mean sample q (prefer ending on an open-eye sample for result slots)
            const smp = A.perItem[s.itemId].samples;
            let best = run.a, bestV = -1e9;
            for (let a = run.a; a + len <= run.b + 1e-6; a += 1 / FPS) {
              const inside = smp.filter((q) => q.t >= a - 1e-6 && q.t <= a + len + 1e-6);
              if (!inside.length) continue;
              let v = mean(inside.map((q) => this.sampleQ(q)));
              if (p.isResult && inside[inside.length - 1].c3 >= TUNING.eyeCatchMin) v += 0.05;
              const c = (s.start + s.end) / 2; v -= 0.02 * Math.abs(a + len / 2 - c);
              // avoid re-showing the same moment of a file that an earlier beat already used
              for (const [ua, ub] of usedWin[s.itemId] || []) v -= 0.5 * Math.max(0, Math.min(ub, a + len) - Math.max(ua, a)) / Math.max(1e-3, len);
              if (v > bestV) { bestV = v; best = a; }
            }
            ref.srcStart = r3(best); ref.srcEnd = r3(Math.min(run.b, best + len));
            (usedWin[s.itemId] = usedWin[s.itemId] || []).push([ref.srcStart, ref.srcEnd]);
            ref.speed = { from, to };
            if (hold > 3) Log.warn('hold_frames', `${beat.key}:${hold}`);
            if (hold) ref.hold = hold;
          }
          beat.sources.push(ref);
        });
        beat.layout = beat.sources[0].mode;
        // fx
        for (const fx of p.sl.fx || []) {
          if (fx.type === 'punchIn' && fx.mode === 'slow') beat.fx.push({ type: 'punchIn', mode: 'slow', from: fx.from, to: fx.to, f0, f1 });
          else if (fx.type === 'punchIn' && fx.mode === 'hold') {
            const holdF = Math.min(Math.round(0.8 * FPS), Math.max(0, f1 - f0 - 12));
            beat.fx.push({ type: 'punchIn', mode: 'hold', peak: fx.peak, f0, inF: 6, holdF, outF: 6 });
          } else if (fx.type === 'punchIn' && fx.mode === 'accent') {
            const b2 = grid.beats.filter((b) => b > t0 + 0.05)[1] ?? (t0 + D / 2);
            const pf0 = Math.min(Math.round(b2 * FPS), f1 - 20);
            beat.fx.push({ type: 'punchIn', mode: 'accent', peak: fx.peak, f0: pf0, inF: 6, holdF: Math.round(0.6 * FPS) - 12, outF: 6 });
          } else if (fx.type === 'kenBurns') beat.fx.push({ type: 'kenBurns', from: fx.from, to: fx.to, f0, f1 });
          else if (fx.type === 'shake') {
            const dbs = grid.downbeats.filter((b) => b > t0 + 0.1 && b < t1 - 0.2).map((b) => Math.round(b * FPS));
            beat.fx.push({ type: 'shake', frames: dbs, dir: r3(rng() * Math.PI * 2) });
          }
        }
        // a photo on screen for seconds with no motion reads as a frozen video: give it a gentle Ken Burns (≤4 %)
        if (p.kind === 'still' && !beat.fx.some((x) => x.type === 'kenBurns' || x.type === 'punchIn')) beat.fx.push({ type: 'kenBurns', from: 1, to: 1.04, f0, f1 });
        if (p.sl.scaleIn) beat.fx.push({ type: 'scaleIn', target: 'main', from: p.sl.scaleIn, f0, f1: f0 + 8 });
        if (p.sl.big) beat.fx.push({ type: 'shake', frames: [f0 + 2], dir: r3(rng() * Math.PI * 2) });
        if (p.sl.label) beat.labels = { [p.sl.label]: { x: beat.sources[0].rect.x + 24, y: Math.max(230, beat.sources[0].rect.y + 24) } };
      }
      beat.texts = [];
      beat._sl = p.sl;
      beats.push(beat);
    }
    // ---- 6. texts ----
    const style = R.style === 'calm' ? 'calm' : 'beat';
    const copy = P.copy;
    const minOn = (str) => Math.max(1.0, 0.35 + 0.06 * str.length);
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i], sl = b._sl;
      const mainRect = b.layout === 'ba' ? null : (b.sources[0] && b.sources[0].mode === 'card' ? b.sources[0].rect : b.sources[0] ? { x: 0, y: 0, w: 1080, h: 1920 } : null);
      const zones = Layout.textZones(mainRect && b.sources[0].mode === 'card' ? mainRect : null);
      if (b.labels) {
        for (const role of Object.keys(b.labels)) {
          const str = role === 'before' ? copy.labels.before : copy.labels.after;
          const L = TextLayout.layout(str, 'label', 400);
          b.texts.push({ role: 'label', which: role, text: str, zone: 'abs', x: r2(b.labels[role].x + L.w / 2), y: r2(b.labels[role].y + L.h / 2), maxW: 400, style: 'label', anim: 'fade', f0: b.f0 + (role === 'after' && b.kind !== 'clip' && b.kind !== 'still' ? 0 : 0), f1: b.f1, lay: L });
        }
      }
      if (b.kind === 'endcard') {
        const L = TextLayout.layout(END_CTA, 'cta', 640);
        b.texts.push({ role: 'cta', text: END_CTA, zone: 'abs', x: 540, y: 1180, maxW: 640, style: 'cta', anim: 'none', f0: b.f0 + 10, f1: b.f1, lay: L });
        let wy = 1300;
        if (P.handle) {
          const isPhone = /^\+?[\d-]{7,}$/.test(P.handle);
          const hs = isPhone ? P.handle : '@' + P.handle.replace(/^@+/, '');
          const LH = TextLayout.layout(hs, 'handle', 700);
          b.texts.push({ role: 'handle', text: hs, zone: 'abs', x: 540, y: 1300, maxW: 700, style: 'handle', anim: 'none', f0: b.f0 + 16, f1: b.f1, lay: LH });
          wy = 1390;
        }
        const LW = TextLayout.layout('HANI LASHES', 'wordmark', 700);
        b.texts.push({ role: 'chip', text: 'HANI LASHES', zone: 'abs', x: 540, y: wy, maxW: 700, style: 'wordmark', anim: 'none', f0: b.f0 + 18, f1: b.f1, lay: LW });
        continue;
      }
      if (sl.big) {
        const L = TextLayout.layout(sl.big, 'big', 600);
        b.texts.push({ role: 'big', text: sl.big, zone: 'mid', x: 540, y: 880, maxW: 600, style: 'big', anim: 'pop', f0: b.f0, f1: Math.min(b.f1, b.f0 + Math.round(0.6 * FPS)), lay: L, app: true });
      }
      if (!sl.text) continue;
      const isHook = sl.text.src === 'hook';
      const str = isHook ? copy.hook : copy.beats[sl.text.src];
      if (!str || (Array.isArray(str) && !str.length)) continue;
      const stId = isHook ? (style === 'calm' ? 'calmHook' : 'hook') : style;
      const L = TextLayout.layout(str, stId, SAFE.maxW);
      const plain = Array.isArray(str) ? str.join(' ') : str;
      let zoneName = sl.text.zone;
      // focus rule on result/after beats
      const src0 = b.sources[0];
      const isRes = b.layout !== 'ba' && src0 && ['result', 'after'].includes((A.segments.find((s) => s.id === src0.segId) || {}).cat);
      const blockRect = (zn) => { const z = zones[zn]; let y = clamp(z.y, SAFE.y0 + L.h / 2, SAFE.y1 - L.h / 2); return { x: SAFE.cx - L.w / 2, y: y - L.h / 2, w: L.w, h: L.h, cy: y, scrim: z.scrim }; };
      if (isRes && src0.focus) {
        const fr = { x: src0.rect.x + src0.focus.x * src0.rect.w, y: src0.rect.y + src0.focus.y * src0.rect.h, w: src0.focus.w * src0.rect.w, h: src0.focus.h * src0.rect.h };
        if (src0.mode === 'full' && src0.crop) { fr.x = (src0.focus.x - src0.crop.x) / src0.crop.w * 1080; fr.y = (src0.focus.y - src0.crop.y) / src0.crop.h * 1920; fr.w = src0.focus.w / src0.crop.w * 1080; fr.h = src0.focus.h / src0.crop.h * 1920; }
        const ovl = (r) => { const ix = Math.max(0, Math.min(r.x + r.w, fr.x + fr.w) - Math.max(r.x, fr.x)); const iy = Math.max(0, Math.min(r.y + r.h, fr.y + fr.h) - Math.max(r.y, fr.y)); return ix * iy / Math.max(1, fr.w * fr.h); };
        const other = zoneName === 'top' ? 'bottom' : 'top';
        const o1 = ovl(blockRect(zoneName)), o2 = ovl(blockRect(other));
        if (o1 > 0.15) { if (o2 <= 0.15) zoneName = other; else { if (o2 < o1) zoneName = other; Log.warn('text_focus_overlap', b.key); } }
      }
      const br = blockRect(zoneName);
      let tf0 = isHook ? 0 : b.f0 + 2;
      let tf1 = isHook ? Math.max(b.f1 - 4, Math.round(1.8 * FPS)) : b.f1 - 4;
      const need = Math.round(minOn(plain) * FPS);
      if (tf1 - tf0 < need) {
        const nxt = beats[i + 1];
        if (nxt && nxt.kind !== 'endcard' && !(nxt._sl.text && nxt._sl.text.zone === zoneName)) tf1 = Math.min(nxt.f1 - 4, tf0 + need);
        if (tf1 - tf0 < need) { Log.warn('text_dropped_short', b.key); continue; }
      }
      const tb = { role: isHook ? 'hook' : 'beat', text: plain, lines: L.lines, zone: zoneName, x: SAFE.cx, y: r2(br.cy), maxW: SAFE.maxW, style: stId, anim: sl.text.anim, f0: tf0, f1: tf1, lay: L, scrim: br.scrim };
      b.texts.push(tb);
      if (sl.big && !isHook) {
        // countdown: a gold numbered circle stays beside the reason pill (RTL: to its right) for as long as the reason is on screen
        const LN = TextLayout.layout(sl.big, 'num', 100), D = LN.w, gap = 14;
        let nx = tb.x + L.w / 2 + gap + D / 2, ny = tb.y;
        const over = nx + D / 2 - SAFE.x1;
        if (over > 0) {
          const room = tb.x - L.w / 2 - SAFE.x0;
          if (room >= over) { tb.x = r2(tb.x - over); nx -= over; } else { nx = tb.x; ny = tb.y - L.h / 2 - gap - D / 2; }
        }
        b.texts.push({ role: 'num', text: sl.big, zone: 'abs', x: r2(nx), y: r2(ny), maxW: 100, style: 'num', anim: 'fade', f0: tf0, f1: tf1, lay: LN });
      }
    }
    for (const b of beats) delete b._sl;
    const frames = beats[beats.length - 1].f1;
    const sb = {
      version: 2, seed: P.seed, recipe: recipeId, mood: P.mood, tset: P.tset, angle: P.angle, fps: 30, W: P.W, H: P.H,
      duration: r3(frames / FPS), frames, beats, grid, copy, target: T, progressBar: !!R.progressBar,
    };
    return sb;
  },
};
