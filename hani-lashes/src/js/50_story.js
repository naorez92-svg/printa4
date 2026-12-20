// ===================== 50 RECIPES, LAYOUT, STORYBOARD =====================
const RECIPE_HE = {
  makeover: 'המהפך', pov: 'POV', ba_reveal: 'לפני ← אחרי', countdown: '3 סיבות', calm_process: 'תהליך רגוע',
  this_or_that: 'זה או זה', myth_truth: 'מיתוס או אמת', beat_sync: 'קצב על הביט', speed_ramp: 'תהליך על מהיר', cinematic: 'קלוז־אפ סינמטי',
};
// why a style the user picked could not be made from her footage
const REQ_HE = {
  makeover: 'ל"המהפך" צריך צילום לפני וצילום אחרי של אותה לקוחה – בחרתי סגנון אחר',
  ba_reveal: 'לסגנון הזה צריך תמונת לפני ואחרי – בחרתי סגנון אחר',
  this_or_that: 'ל"זה או זה" צריך לפחות שתי תוצאות שונות – בחרתי סגנון אחר',
  calm_process: 'לסגנון הזה צריך לפחות שני סרטוני תהליך – בחרתי סגנון אחר',
  speed_ramp: 'לסגנון הזה צריך סרטוני תהליך ותוצאה – בחרתי סגנון אחר',
  beat_sync: 'לסגנון הזה צריך כמה סרטונים – בחרתי סגנון אחר',
  countdown: 'ל"3 סיבות" צריך לפחות 3 קטעים שונים, כולל תוצאה – בחרתי סגנון אחר',
  pov: 'לסגנון POV צריך סרטון תהליך וסרטון תוצאה – בחרתי סגנון אחר',
  myth_truth: 'ל"מיתוס או אמת" צריך סרטון תהליך וסרטון תוצאה – בחרתי סגנון אחר',
  cinematic: 'לקלוז־אפ הסינמטי צריך סרטון תהליך וסרטון תוצאה – בחרתי סגנון אחר',
};
const MOOD_HE = { luxury_lofi: 'יוקרתי רגוע', pop_glam: 'פופ זוהר', afro_house: 'אפרו האוס', silent: 'בלי מוזיקה' };
// [purpose for the AI, max words per line, bank key, bank only (never AI-written)]
const SLOT_PURPOSE = {
  p1: ['while lashes are being applied', 5, 'process'], p2: ['more application, calm precision', 5, 'process'],
  detail: ['extreme detail of the lash line', 5, 'detail'], lash: ['slow close-up of the finished lash line, eyes closed', 4, 'lash'], r1: ['the moment the result appears', 5, 'result'],
  hero: ['the final best shot', 5, 'hero'], reason3: ['reason #3 to love lash extensions (no digits)', 4, 'reasons'],
  reason2: ['reason #2 to love lash extensions (no digits)', 4, 'reasons'], reason1: ['the top reason to love lash extensions (no digits)', 4, 'reasons'],
  speed: ['over a fast-forwarded process montage', 4, 'speed'], slow: ['slow-motion reveal of the result', 4, 'slow'],
  cine1: ['short elegant cinematic title over the process', 4, 'cine'], cine2: ['short elegant cinematic title over the result', 4, 'cine'],
  words: ['exactly three single words, one per music beat, e.g. "דיוק. שקט. מבט."', 3, 'words'],
  comment: ['a question or prompt that invites comments/tags/saves (no digits)', 5, 'comment'],
  myth: ['myth card', 5, 'myth', true], truth: ['truth card', 5, 'truth', true],
};
// cover kicker chip above/on the hook (app-made); null = brand wordmark
const KICKER = { this_or_that: 'זה או זה', myth_truth: 'מיתוס או אמת', speed_ramp: 'מאחורי הקלעים' };
// text-animation packs: slot animation → pack animation (empty = the slot's own)
const TPACKS = {
  classic: {}, kinetic: { pop: 'splitSlide', wipeRTL: 'letters' }, marker: { wipeRTL: 'marker' },
  soft: { pop: 'blurIn', wipeRTL: 'blurIn', fade: 'blurIn' }, calm: {}, cine: { pop: 'blurIn', wipeRTL: 'blurIn', fade: 'blurIn', typewriter: 'blurIn' },
};
// pacing: no footage shot under MIN_SHOT (beat-cut montages excepted), slow motion down to MIN_SPEED, reels MIN_REEL..MAX_REEL
const MIN_SHOT = 2.0, MIN_SPEED = 0.6, MIN_REEL = 12, MAX_REEL = 22;
const KB = (from, to) => ({ type: 'kenBurns', from, to });
const SHIMMER = { type: 'shimmer' };
const RECIPES = {
  // same-face before/after (the default for such material): the before face with a curiosity hook → the lash line up
  // close (slow push-in) → the eyes opening in slow motion → before|after split aligned on the eyes → the hero → logo
  makeover: {
    moods: { luxury_lofi: 3, pop_glam: 1 }, angles: ['makeover'], tsets: ['soft'], tpacks: ['soft', 'classic'], style: 'beat', progressBar: true, plan: 'makeover',
    slots: [
      { key: 'hook', dur: 2.0, want: ['before'], label: 'before', fx: [KB(1, 1.04)], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'lash', dur: 3.5, minDur: 3.0, want: ['after'], label: 'after', lash: true, speed: [0.6, 0.6], fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.6 }, SHIMMER], text: { src: 'lash', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'open', dur: 2.5, want: ['after'], optional: true, reveal: true, label: 'after', speed: [0.6, 0.6], fx: [KB(1, 1.05)], text: { src: 'slow', zone: 'top', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'ba', dur: 3.0, kind: 'ba', baMode: 'eyes', optional: true, tIn: 'push' },
      { key: 'hero', dur: 3.0, minDur: 3.0, want: ['after', 'result'], best: true, fx: [KB(1, 1.05), SHIMMER], text: { src: 'hero', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
  pov: {
    moods: { pop_glam: 3, afro_house: 2, luxury_lofi: 1 }, angles: ['pov', 'stop_scroll', 'no_filter', 'wake_up', 'morning_chaos', 'need_this'], tsets: ['snappy', 'glam', 'kinetic'], tpacks: ['classic', 'kinetic', 'marker'], style: 'beat',
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'p1', dur: 2.0, want: ['process'], hookable: true, speed: [1.6, 1.0], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'flash' },
      { key: 'detail', dur: 2.0, want: ['detail', 'process'], fx: [{ type: 'punchIn', mode: 'hold', peak: 1.35 }], tIn: 'whip|push' },
      { key: 'p2', dur: 2.0, want: ['process'], optional: true, speed: [1.5, 1.5], text: { src: 'p2', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'cut|push' },
      { key: 'r1', dur: 3.0, want: ['result'], fx: [{ type: 'punchIn', mode: 'accent', peak: 1.3 }, { type: 'shake' }], text: { src: 'r1', zone: 'top', anim: 'pop' }, tIn: 'flash' },
      { key: 'ba', dur: 2.5, kind: 'ba', optional: true, scaleIn: 0.94, tIn: 'zoomThrough' },
      { key: 'hero', dur: 2.0, want: ['result', 'after'], best: true, fx: [KB(1, 1.05), SHIMMER], text: { src: 'hero', zone: 'bottom', anim: 'pop' }, tIn: 'cut' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'flash' },
    ],
  },
  ba_reveal: {
    moods: { luxury_lofi: 3, pop_glam: 2 }, angles: ['ba_shock', 'no_filter', 'confidence'], tsets: ['soft', 'glam'], tpacks: ['classic', 'marker', 'soft'], style: 'beat',
    slots: [
      { key: 'hook', dur: 2.0, want: ['before'], fx: [KB(1, 1.06)], label: 'before', text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'mont', dur: 2.5, kind: 'montage', want: ['process'], speed: [1.5, 1.5], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip|crossfade' },
      { key: 'reveal', dur: 3.0, want: ['after', 'result'], scaleIn: 0.92, label: 'after', fx: [SHIMMER], text: { src: 'r1', zone: 'top', anim: 'pop' }, tIn: 'flash|crossfade' },
      { key: 'ba', dur: 3.0, kind: 'ba', baMode: 'reveal', tIn: 'crossfade' },
      { key: 'hero', dur: 3.0, want: ['result', 'after'], best: true, fx: [KB(1, 1.05)], text: { src: 'hero', zone: 'bottom', anim: 'pop' }, tIn: 'crossfade' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
  countdown: {
    moods: { afro_house: 3, pop_glam: 2 }, angles: ['wake_up', 'confidence', 'stop_scroll', 'low_maint'], tsets: ['snappy', 'glam', 'kinetic'], tpacks: ['classic', 'kinetic'], style: 'beat', progressBar: true, fixedHook: true,
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'reason3', dur: 3.0, want: ['process'], speed: [1.4, 1.4], big: '3', text: { src: 'reason3', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip' },
      { key: 'reason2', dur: 3.0, want: ['detail', 'result'], fx: [{ type: 'punchIn', mode: 'accent', peak: 1.3 }], big: '2', text: { src: 'reason2', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip|push' },
      { key: 'reason1', dur: 3.5, want: ['result', 'after'], best: true, fx: [KB(1, 1.05), SHIMMER], big: '1', text: { src: 'reason1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'flash' },
      { key: 'ba', dur: 2.5, kind: 'ba', optional: true, orHero: true, tIn: 'zoomThrough' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'flash' },
    ],
  },
  calm_process: {
    moods: { luxury_lofi: 1 }, angles: ['calm', 'craft', 'gift', 'asmr', 'me_time'], tsets: ['soft', 'cine'], tpacks: ['calm', 'soft'], style: 'calm',
    slots: [
      { key: 'hook', dur: 2.0, want: ['process'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.12 }], text: { src: 'hook', zone: 'top', anim: 'typewriter' }, tIn: 'cut' },
      { key: 'p1', dur: 2.5, want: ['process'], speed: [1.0, 1.0], text: { src: 'p1', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'p2', dur: 2.0, want: ['process'], speed: [1.0, 1.0], tIn: 'crossfade' },
      { key: 'detail', dur: 2.0, want: ['detail', 'process'], fx: [{ type: 'punchIn', mode: 'hold', peak: 1.3 }], text: { src: 'detail', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'r1', dur: 3.0, want: ['result', 'after'], fx: [KB(1, 1.05)], text: { src: 'r1', zone: 'top', anim: 'fade' }, tIn: 'dipToCream' },
      { key: 'hero', dur: 2.5, want: ['result', 'after'], best: true, fx: [KB(1.05, 1.0), SHIMMER], text: { src: 'hero', zone: 'bottom', anim: 'fade' }, tIn: 'crossfade' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
  // two real results, numbered 1 / 2, viewers vote in the comments
  this_or_that: {
    moods: { pop_glam: 2, afro_house: 2, luxury_lofi: 1 }, angles: ['this_or_that'], tsets: ['snappy', 'kinetic'], tpacks: ['classic', 'kinetic', 'marker'], style: 'beat',
    slots: [
      { key: 'hook', dur: 2.4, kind: 'pair', badges: true, fx: [KB(1, 1.04)], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'opt1', dur: 2.2, bind: 0, badge: '1', fx: [{ type: 'punchIn', mode: 'accent', peak: 1.2 }, SHIMMER], tIn: 'whip' },
      { key: 'opt2', dur: 2.2, bind: 1, badge: '2', fx: [{ type: 'punchIn', mode: 'accent', peak: 1.2 }, SHIMMER], tIn: 'whip|push' },
      { key: 'p1', dur: 2.0, want: ['process'], optional: true, speed: [1.4, 1.4], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'push|flash' },
      { key: 'vote', dur: 3.4, kind: 'pair', badges: true, fx: [KB(1, 1.04)], commentFixed: TOT_CTA, tIn: 'flash' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'flash' },
    ],
  },
  // myth card flips away to the footage, the truth card flips in over the result
  myth_truth: {
    moods: { pop_glam: 2, luxury_lofi: 2 }, angles: ['myth', 'did_you_know'], tsets: ['soft', 'glam', 'kinetic'], tpacks: ['classic', 'marker', 'soft'], style: 'beat', progressDots: true,
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.1 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'myth', dur: 3.0, want: ['process'], speed: [1.2, 1.2], card: 'myth', text: { src: 'myth', zone: 'mid', anim: 'flip', lock: true }, tIn: 'push|whip' },
      { key: 'truth', dur: 3.0, want: ['result', 'after'], best: true, fx: [KB(1, 1.05), SHIMMER], card: 'truth', text: { src: 'truth', zone: 'bottom', anim: 'flip', lock: true }, tIn: 'flash' },
      { key: 'p1', dur: 2.0, want: ['process', 'detail'], optional: true, speed: [1.4, 1.4], text: { src: 'p1', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip|push' },
      { key: 'hero', dur: 2.6, want: ['result', 'after'], fx: [KB(1, 1.05)], comment: { zone: 'top' }, tIn: 'crossfade|flash' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'flash' },
    ],
  },
  // fast cuts on every music beat, one word per beat, soft flashes and pulses
  beat_sync: {
    moods: { pop_glam: 3, afro_house: 3 }, angles: ['stop_scroll', 'event', 'seasonal', 'confidence', 'need_this'], tsets: ['snappy', 'kinetic'], tpacks: ['classic', 'kinetic'], style: 'beat',
    slots: [
      { key: 'hook', dur: 2.0, want: ['result', 'after'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.1 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'rapid', dur: 4.0, kind: 'rapid', want: ['process', 'detail'], words: true, text: { src: 'words', zone: 'bottom', anim: 'pop', lock: true }, tIn: 'flash' },
      { key: 'r1', dur: 2.5, want: ['result'], fx: [{ type: 'punchIn', mode: 'accent', peak: 1.25 }, { type: 'shake' }, SHIMMER], text: { src: 'r1', zone: 'top', anim: 'pop' }, tIn: 'flash' },
      { key: 'rapid2', dur: 3.0, kind: 'rapid', want: ['result', 'after', 'detail'], optional: true, tIn: 'whip|push' },
      { key: 'hero', dur: 2.2, want: ['result', 'after'], best: true, fx: [KB(1, 1.05)], comment: { zone: 'top' }, tIn: 'flash' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'flash' },
    ],
  },
  // the process fast-forwarded, then the result lands in slow motion
  speed_ramp: {
    moods: { pop_glam: 2, afro_house: 2 }, angles: ['low_maint', 'craft', 'asmr', 'morning_chaos', 'stop_scroll'], tsets: ['snappy', 'glam', 'kinetic'], tpacks: ['classic', 'kinetic', 'marker'], style: 'beat', progressDots: true,
    slots: [
      { key: 'hook', dur: 2.0, want: ['process'], hookable: true, fx: [{ type: 'punchIn', mode: 'slow', from: 1, to: 1.1 }], text: { src: 'hook', zone: 'top', anim: 'pop' }, tIn: 'cut' },
      { key: 'ramp', dur: 4.2, kind: 'montage', want: ['process'], speed: [2.4, 1.6], ff: true, text: { src: 'speed', zone: 'bottom', anim: 'wipeRTL' }, tIn: 'whip|push' },
      { key: 'slow', dur: 3.2, want: ['result', 'after'], speed: [1.0, 0.75], fx: [KB(1, 1.05), SHIMMER], text: { src: 'slow', zone: 'top', anim: 'fade' }, tIn: 'flash' },
      { key: 'ba', dur: 2.5, kind: 'ba', optional: true, orHero: true, tIn: 'zoomThrough' },
      { key: 'hero', dur: 2.0, want: ['result', 'after'], best: true, optional: true, fx: [KB(1, 1.05)], text: { src: 'hero', zone: 'bottom', anim: 'pop' }, tIn: 'crossfade' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
  // letterbox bars, slow push-ins, serif titles on the bars, soft transitions
  cinematic: {
    moods: { luxury_lofi: 1 }, angles: ['me_time', 'confidence', 'gift', 'calm', 'seasonal', 'event'], tsets: ['cine'], tpacks: ['cine'], style: 'cine', letterbox: true,
    slots: [
      { key: 'hook', dur: 2.6, want: ['result', 'after'], hookable: true, fx: [KB(1, 1.05)], text: { src: 'hook', zone: 'top', anim: 'blurIn' }, tIn: 'cut' },
      { key: 'p1', dur: 3.0, want: ['process'], speed: [0.85, 0.85], fx: [KB(1, 1.05)], text: { src: 'cine1', zone: 'bottom', anim: 'blurIn' }, tIn: 'crossfade|iris' },
      { key: 'detail', dur: 2.2, want: ['detail', 'process'], speed: [0.8, 0.8], fx: [KB(1, 1.05)], tIn: 'iris|crossfade' },
      { key: 'r1', dur: 3.0, want: ['result', 'after'], fx: [KB(1, 1.05), SHIMMER], text: { src: 'cine2', zone: 'top', anim: 'blurIn' }, tIn: 'dipToCream|iris' },
      { key: 'hero', dur: 3.0, want: ['result', 'after'], best: true, fx: [KB(1.05, 1.0)], text: { src: 'hero', zone: 'bottom', anim: 'blurIn' }, tIn: 'crossfade' },
      { key: 'end', dur: 1.5, kind: 'endcard', tIn: 'crossfade' },
    ],
  },
};
function copySlotsFor(recipeId) {
  const out = [];
  const add = (k) => {
    if (out.some((o) => o.key === k)) return;
    const [purpose, maxWords, bank, bankOnly] = SLOT_PURPOSE[k];
    out.push({ key: k, purpose, maxWords, bank, ...(bankOnly ? { bankOnly: true } : {}) });
  };
  for (const sl of RECIPES[recipeId].slots) {
    if (sl.comment) add('comment');
    if (!sl.text || sl.text.src === 'hook') continue;
    add(sl.text.src);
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
    // portrait footage fills the screen; a taller-than-9:16 clip (screen recording, newer phones) loses at most
    // a thin band top and bottom (≤ 10% each) – never the sides, where the eye usually is
    if (a <= 0.62 && cropX <= 0.06 + 1e-9 && cropY <= 0.20 + 1e-9) {
      const sw = 1080 / sc, sh = 1920 / sc;
      return { mode: 'full', rect: { x: 0, y: 0, w: 1080, h: 1920 }, crop: { x: r3((w - sw) / 2 / w), y: r3((h - sh) / 2 / h), w: r3(sw / w), h: r3(sh / h) } };
    }
    const cw = Math.min(1040, 1300 * a), ch = cw / a; // bigger card: the footage, not the blurred backdrop, is the star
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
  // two results for "this or that": stacked or side by side (whichever shows them bigger), inside y 470..1530
  pairLayout(i1, i2) {
    const a1 = i1.w / i1.h, a2 = i2.w / i2.h, X0 = 60, W = 960, Y0 = 470, H = 1060, G = 20;
    const ws = Math.min(W, (H - G) / (1 / a1 + 1 / a2)), areaS = ws * ws * (1 / a1 + 1 / a2);
    const hs = Math.min(H, (W - G) / (a1 + a2)), areaD = hs * hs * (a1 + a2);
    if (areaS >= areaD) {
      const h1 = ws / a1, h2 = ws / a2, y0 = Y0 + (H - (h1 + h2 + G)) / 2;
      return { kind: 'stack', rects: [{ x: r2(540 - ws / 2), y: r2(y0), w: r2(ws), h: r2(h1) }, { x: r2(540 - ws / 2), y: r2(y0 + h1 + G), w: r2(ws), h: r2(h2) }] };
    }
    const w1 = hs * a1, w2 = hs * a2, x0 = X0 + (W - (w1 + w2 + G)) / 2, cy = Y0 + H / 2;
    // RTL: option 1 on the right
    return { kind: 'side', rects: [{ x: r2(x0 + w2 + G), y: r2(cy - hs / 2), w: r2(w1), h: r2(hs) }, { x: r2(x0), y: r2(cy - hs / 2), w: r2(w2), h: r2(hs) }] };
  },
  // largest zoom a source carries: at most ~1.6 source pixels per output pixel (soft or small footage: 1 = no zoom), ≤ 2
  zMax(srcWpx, dwOut) { return clamp(1.6 * srcWpx / Math.max(1, dwOut), 1, 2); },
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
  badge: { font: (s) => `900 ${s}px Heebo`, size: 70, lh: 1.0, pill: { fill: COLORS.gold, r: 64, px: 0, py: 0, fixedW: 128, fixedH: 128 }, ltr: true },
  badgeBig: { font: (s) => `900 ${s}px Heebo`, size: 100, lh: 1.0, pill: { fill: COLORS.gold, r: 90, px: 0, py: 0, fixedW: 180, fixedH: 180 }, ltr: true },
  comment: { font: (s) => `900 ${s}px Heebo`, size: 52, lh: 1.12, pill: { fill: 'rgba(251,242,237,.96)', r: 44, px: 36, py: 20 } },
  word: { font: (s) => `900 ${s}px Heebo`, size: 124, lh: 1.05, pill: null },
  card: { font: (s) => `900 ${s}px Heebo`, size: 66, lh: 1.14, pill: { fill: 'rgba(251,242,237,.97)', r: 40, px: 56, py: 52 } },
  tagMyth: { font: (s) => `700 ${s}px Heebo`, size: 42, lh: 1.1, pill: { fill: COLORS.rose, r: 30, px: 30, py: 10 } },
  tagTruth: { font: (s) => `700 ${s}px Heebo`, size: 42, lh: 1.1, pill: { fill: COLORS.gold, r: 30, px: 30, py: 10 } },
  kicker: { font: (s) => `700 ${s}px Heebo`, size: 38, lh: 1.1, pill: { fill: COLORS.rose, r: 28, px: 28, py: 10 } },
  kickerLtr: { font: (s) => `700 ${s}px Heebo`, size: 32, lh: 1.1, pill: { fill: 'rgba(24,18,16,.72)', r: 26, px: 28, py: 12 }, ltr: true, spacing: 8 },
  cine: { font: (s) => `900 ${s}px "Frank Ruhl Libre"`, size: 62, lh: 1.18, pill: null },
  cineHook: { font: (s) => `900 ${s}px "Frank Ruhl Libre"`, size: 78, lh: 1.16, pill: null },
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
  // narrative class of a segment: B before, U unknown still (may be a before), P process, R result/after
  // forText: a before/after guessed from upload order alone keeps its place in the story but gets no claims on screen
  shotClass(A, s, forText) {
    if (!s) return 'U';
    if (forText && s.catGuess && s.catSource !== 'user' && s.catSource !== 'ai') return 'U';
    const it = A.items.find((i) => i.id === s.itemId) || {};
    const ld = (A.perItem[s.itemId] || {}).lashDensity || 0;
    if (s.cat === 'before') return 'B';
    if (s.cat === 'after' || s.cat === 'result') return 'R';
    if (it.kind === 'image') {
      // a photo is "process" only when it really shows an application (closed eye); otherwise we cannot tell it from a before photo
      if (s.cat === 'process') return s.ai && ['process', 'hook_application'].includes(s.ai.raw) && s.ai.eye_open === false ? 'P' : 'U';
      // a "detail" photo (lash density saturates on real photos; the AI cannot tell a natural eye from a finished one
      // in an extreme close-up) is never trusted as a result
      void ld; return 'U';
    }
    if (s.cat === 'process') return 'P';
    if (s.cat === 'detail') {
      if (s.twin) return 'P';
      return A.segments.some((x) => x.itemId === s.itemId && !x.twin && (x.cat === 'result' || x.cat === 'after')) ? 'R' : 'P';
    }
    return 'U';
  },
  hasResult(A) { return this.usableSegs(A).some((s) => this.shotClass(A, s) === 'R'); },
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
  // two real results from two different files (best-scored first)
  pickPair(A) {
    const items = Object.fromEntries(A.items.map((i) => [i.id, i]));
    const best = {};
    for (const s of this.usableSegs(A)) {
      if (s.twin || !['result', 'after'].includes(s.cat) || (s.catGuess && s.catSource !== 'user' && s.catSource !== 'ai')) continue;
      if (!best[s.itemId] || s.score > best[s.itemId].score) best[s.itemId] = s;
    }
    const c = Object.values(best).sort((a, b) => b.score - a.score);
    if (c.length < 2) return null;
    void items;
    return [c[0], c[1]];
  },
  // segments for a beat-cut montage, interleaved so neighbouring cuts come from different files
  rapidPool(A, cats) {
    const items = Object.fromEntries(A.items.map((i) => [i.id, i]));
    const segs = this.usableSegs(A).filter((s) => cats.includes(s.cat) && !s.twin && !['B', 'U'].includes(this.shotClass(A, s))).sort((a, b) => b.score - a.score);
    const by = {};
    for (const s of segs) (by[s.itemId] = by[s.itemId] || []).push(s);
    const keys = Object.keys(by).sort((a, b) => (items[b].kind === 'video') - (items[a].kind === 'video') || by[b][0].score - by[a][0].score);
    const out = [];
    for (let k = 0; out.length < 12; k++) { let any = false; for (const id of keys) if (by[id][k]) { out.push(by[id][k]); any = true; } if (!any) break; }
    return out;
  },
  // the sharpest open-eye moment of a clip (for frozen frames)
  bestFrameT(A, s) {
    const run = this.runFor(A, s, true), smp = A.perItem[s.itemId].samples;
    let best = null, bv = -1e9;
    for (const q of smp) { if (q.t < run.a - 1e-6 || q.t > run.b + 1e-6) continue; const v = this.sampleQ(q) + (q.c3 >= TUNING.eyeCatchMin ? 0.2 : 0); if (v > bv) { bv = v; best = q.t; } }
    return best != null ? best : (smp[s.mid ?? s.smp[0]] || { t: s.start }).t;
  },
  planClasses(A, p) {
    if (!p || p.kind === 'endcard') return [];
    if (p.kind === 'pair') return ['R'];
    if (/^ba_/.test(p.kind)) return ['BA'];
    return [...new Set((p.segs || []).map((s) => this.shotClass(A, s)))];
  },
  // the footage the viewer is left with before the logo is the finished look (a before|after wipe ends on the after)
  endsOnResult(A, p) { const k = this.planClasses(A, p); return p.kind === 'ba_wipe' || (k.length > 0 && k.every((x) => x === 'R')); },
  // narrative repair on the slot plan: before → (process) → result, the reel ends on the result, no file more than
  // twice, no photo twice in a row. Shots are replaced by a fitting one where the material allows, else dropped
  // (a shorter reel rather than a wrong story).
  repairPlan(A, plan, ctx) {
    const cls = (p) => this.planClasses(A, p);
    const single = (p) => p && (p.kind === 'clip' || p.kind === 'still');
    const maxU = ctx.maxUses || 2;
    const counts = (skip) => { const c = {}; plan.forEach((p, k) => { if (k === skip || p.kind === 'endcard' || p.kind === 'pair' || (ctx.baFree && /^ba_/.test(p.kind))) return; for (const id of new Set(p.segs.map((x) => x.itemId))) c[id] = (c[id] || 0) + 1; }); return c; };
    const alt = (i, okCls) => {
      const p = plan[i]; if (!single(p)) return null;
      const c = counts(i), cur = p.segs[0];
      const nb = new Set([plan[i - 1], plan[i + 1]].filter((q) => q && q.segs && q.kind !== 'pair').flatMap((q) => q.segs.map((x) => x.itemId)));
      const want = p.sl.want || [];
      const cand = ctx.usable.filter((x) => [...want, ...ctx.BORROW].includes(x.cat) && okCls.includes(this.shotClass(A, x)) && (c[x.itemId] || 0) < maxU && !(nb.has(x.itemId) && !ctx.isVid(x)) && x.id !== cur.id && !(x.twin && x.twin === cur.id));
      cand.sort((a, b) => (want.includes(b.cat) - want.includes(a.cat)) || ((c[a.itemId] || 0) - (c[b.itemId] || 0)) || ((b.catSource === 'user') - (a.catSource === 'user')) || b.score - a.score);
      return cand[0] || null;
    };
    const fix = (i, okCls, why) => {
      const x = alt(i, okCls);
      if (x) { plan[i] = { ...plan[i], kind: ctx.isVid(x) ? 'clip' : 'still', segs: [x] }; Log.warn('story_replace', `${plan[i].sl.key}:${why}`); }
      else { Log.warn('story_drop', `${plan[i].sl.key}:${why}`); plan.splice(i, 1); }
    };
    for (let guard = 0; guard < 40; guard++) {
      // (3) no file more than twice (split / pair layouts of "this or that" excepted)
      const c = counts(-1);
      const over = Object.keys(c).find((id) => c[id] > maxU);
      if (over) {
        const m = plan.findIndex((p) => (p.kind === 'rapid' || p.kind === 'montage') && p.segs.some((x) => x.itemId === over) && p.segs.filter((x) => x.itemId !== over).length >= (p.kind === 'rapid' ? 2 : 1));
        if (m >= 0) { plan[m] = { ...plan[m], segs: plan[m].segs.filter((x) => x.itemId !== over) }; continue; }
        const j = [...plan.keys()].reverse().find((k) => k > 0 && plan[k].kind !== 'endcard' && plan[k].kind !== 'pair' && plan[k].segs.some((x) => x.itemId === over));
        if (j == null) break;
        fix(j, cls(plan[j]).length === 1 && !['BA'].includes(cls(plan[j])[0]) ? cls(plan[j]) : ['R'], 'repeat'); continue;
      }
      // a photo never twice in a row
      const dup = [...plan.keys()].find((k) => k > 0 && single(plan[k]) && single(plan[k - 1]) && plan[k].segs[0].itemId === plan[k - 1].segs[0].itemId && !ctx.isVid(plan[k].segs[0]));
      if (dup != null) { fix(dup, cls(plan[dup]), 'photo_twice_in_a_row'); continue; }
      // (1)+(4) before → process → result: after the opening hook (which may tease the result) no before/unknown shot
      // follows the process or the result
      let seen = plan[0] && cls(plan[0]).includes('P'), bad = -1;
      for (let k = 1; k < plan.length; k++) {
        const kc = cls(plan[k]);
        if (seen && kc.some((x) => x === 'B' || x === 'U')) { bad = k; break; }
        if (kc.some((x) => x === 'P' || x === 'R')) seen = true;
      }
      if (bad >= 0) { fix(bad, ['P', 'R'], 'before_after_result'); continue; }
      // (2) the last footage beat before the end card is the result
      if (ctx.hasR) {
        let li = -1; plan.forEach((p, k) => { if (p.kind !== 'endcard') li = k; });
        if (li > 0 && (plan[li].kind === 'ba_stack' || plan[li].kind === 'ba_side')) {
          // a closing split becomes a wipe (it ends on the after) when both photos share a frame
          const [bi, ai] = plan[li].segs.map((x) => A.items.find((i) => i.id === x.itemId));
          if (Math.abs(bi.w / bi.h - ai.w / ai.h) / (ai.w / ai.h) < 0.02) { plan[li] = { ...plan[li], kind: 'ba_wipe' }; continue; }
        }
        if (li > 0 && !this.endsOnResult(A, plan[li])) { fix(li, ['R'], 'end_not_result'); continue; }
      }
      break;
    }
  },
  // "המהפך": before (hook) → lash close-up → eyes opening → split → hero. Fills `plan`; false when the material lacks a pair
  planMakeover(A, R, plan, ctx) {
    const { usable, isVid } = ctx;
    const E = (id) => (A.perItem[id] || {}).eyes || null;
    const slot = (k) => R.slots.find((x) => x.key === k);
    const B = usable.filter((s) => !s.twin && s.cat === 'before' && this.shotClass(A, s) === 'B');
    const Rs = usable.filter((s) => !s.twin && ['after', 'result'].includes(s.cat) && this.shotClass(A, s) === 'R');
    if (!B.length || !Rs.length) return false;
    const len = (s) => (isVid(s) ? (() => { const r = this.runFor(A, s, false); return r.b - r.a; })() : 1.2);
    const hookS = [...B].sort((a, b) => (isVid(b) - isVid(a)) || (Math.min(len(b), 2.4) - Math.min(len(a), 2.4)) || b.score - a.score)[0];
    // the lash close-up: densest lash band, closed eyes first (a lash shot is about the lashes, not the gaze)
    const lv = (s) => (lashN(s.eyesLash) ?? 0.5) + 0.25 * (1 - (s.eyesOpen ?? 0.5)) + 0.4 * s.score;
    const lashS = [...Rs].sort((a, b) => lv(b) - lv(a))[0];
    const opens = Rs.filter((s) => isVid(s) && E(s.itemId) && E(s.itemId).openT != null);
    const revS = opens.find((s) => s.itemId === lashS.itemId) || opens[0] || null;
    const used = new Set([lashS.itemId, revS && revS.itemId]);
    // hero: the best after file not shown yet (open eyes first); else the open-eye end of the reveal / lash clip, held
    const hv = (s) => s.score + 0.2 * (s.eyesOpen ?? 0.5) + 0.3 * (lashN(s.eyesLash) ?? 0);
    let heroS = Rs.filter((s) => !used.has(s.itemId)).sort((a, b) => hv(b) - hv(a))[0] || null, heroFreeze = null;
    if (!heroS) {
      const src = revS || lashS, e = E(src.itemId);
      heroS = src;
      if (isVid(src)) heroFreeze = e && e.openBestT != null ? e.openBestT : e && e.bestT != null ? e.bestT : this.bestFrameT(A, src);
    }
    // split: the before and the after at comparable moments (open eyes on both sides when the after has them)
    const befBA = [...B].sort((a, b) => ((E(b.itemId) ? 1 : 0) - (E(a.itemId) ? 1 : 0)) || b.score - a.score)[0];
    const aftBA = revS || lashS;
    const tOf = (s, preferOpen) => { if (!isVid(s)) return 0; const e = E(s.itemId); if (e && preferOpen && e.openBestT != null) return e.openBestT; if (e && e.bestT != null) return e.bestT; return this.bestFrameT(A, s); };
    let t = 0;
    const push = (key, kind, segs, extra = {}) => { const sl = slot(key); plan.push({ sl, kind, t0: t, dur: sl.dur, segs, ...extra }); t += sl.dur; };
    push('hook', isVid(hookS) ? 'clip' : 'still', [hookS]);
    push('lash', isVid(lashS) ? 'clip' : 'still', [lashS], { lash: true });
    if (revS) push('open', 'clip', [revS], { reveal: true });
    // the after side shows the densest lash frame when the hero already holds the open-eye one (no frame twice)
    if (befBA.itemId !== aftBA.itemId) push('ba', 'ba_side', [befBA, aftBA], { eyes: true, baT: [tOf(befBA, true), tOf(aftBA, !(heroFreeze != null && heroS.itemId === aftBA.itemId))] });
    push('hero', isVid(heroS) ? 'clip' : 'still', [heroS], heroFreeze != null ? { freezeT: heroFreeze } : {});
    push('end', 'endcard', []);
    delete plan[plan.length - 1].segs;
    return true;
  },
  // before|after split: the same eye size on both sides (zoom within each source's faithful limit), the eyes on one line
  alignEyes(A, srcs, items) {
    const info = srcs.map((ref) => {
      const it = items[ref.itemId], e = EyePass.at(A, ref.itemId, ref.srcStart);
      return e ? { ref, it, e, d: Math.max(1e-3, e.eyeDist) * ref.rect.w } : null;
    });
    if (info.some((x) => !x)) return false;
    const lo = Math.max(...info.map((x) => x.d)), hi = Math.min(...info.map((x) => x.d * x.ref.zMax));
    const D = hi >= lo ? hi : lo;
    const pos = [];
    for (const x of info) {
      const z = r3(clamp(D / x.d, 1, x.ref.zMax));
      const W = x.it.w, H = x.it.h, ex = x.e.eyesC.x * W, ey = x.e.eyesC.y * H, sw = W / z, sh = H / z;
      const sx = clamp(ex - sw / 2, 0, W - sw), sy = clamp(ey - sh / 2, 0, H - sh);
      x.ref.focus = { x: r3(clamp(x.e.eyesC.x - 0.005, 0, 0.99)), y: r3(clamp(x.e.eyesC.y - 0.005, 0, 0.99)), w: 0.01, h: 0.01 };
      if (z > 1.0001) x.ref.align = { z };
      pos.push({ x, ey: (ey - sy) / sh * x.ref.rect.h });
    }
    // the eyes on one line: move the framed photos up/down (inside the safe area), never the pixels
    const Y = mean(pos.map((q) => q.x.ref.rect.y + q.ey));
    for (const q of pos) { const r = q.x.ref.rect; r.y = r2(clamp(Y - q.ey, 200, 1720 - r.h)); }
    return true;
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
        let c = usable.filter((s) => cats.includes(s.cat) && canUse(s, t0, framing) && (pass === 1 || s.itemId !== prevItem) && !(opts.exclude || []).includes(s.itemId)
          // no file more than twice; a photo never twice in a row
          && (itemUses[s.itemId] || 0) < 2 && !(s.itemId === prevItem && !isVid(s)));
        // story order: before / unknown photos only where a before is wanted (or as the opening shot), and never once
        // the process or the result has been shown; result slots take only real results while the material has any
        c = c.filter((s) => {
          const k = this.shotClass(A, s);
          // (with no real result in the material, unknown photos may carry the reel – with neutral lines only)
          if (k === 'B' || k === 'U') return !seenPR && ((sl.want || []).includes('before') || (plan.length === 0 && k === 'B') || (k === 'U' && !hasR));
          if (opts.onlyR && k !== 'R') return false;
          return true;
        });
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
    const hasR = this.hasResult(A);
    const resultSlot = (sl) => (sl.want || []).length > 0 && sl.want.every((c) => c === 'result' || c === 'after');
    let pairSegs;
    let seenPR = false; // the process or the result is already on screen (after the opening hook)
    const clsOfPlan = (p) => this.planClasses(A, p);
    const noteSeen = () => { const p = plan[plan.length - 1]; if (!p || p.kind === 'endcard') return; const k = clsOfPlan(p); if (plan.length > 1 ? k.some((x) => x === 'P' || x === 'R') : k.includes('P')) seenPR = true; };
    const mk = R.plan === 'makeover' && this.planMakeover(A, R, plan, { usable, isVid });
    if (R.plan === 'makeover' && !mk) Log.warn('makeover_unfilled', 'no before+after pair');
    for (const sl of (R.plan === 'makeover' ? [] : R.slots)) {
      noteSeen();
      const t0 = tN;
      if (sl.kind === 'endcard') { plan.push({ sl, kind: 'endcard', t0, dur: sl.dur }); tN += sl.dur; continue; }
      if (sl.kind === 'pair' || sl.bind != null) {
        if (pairSegs === undefined) pairSegs = this.pickPair(A);
        if (!pairSegs) continue;
        if (sl.kind === 'pair') { plan.push({ sl, kind: 'pair', t0, dur: sl.dur, segs: pairSegs }); tN += sl.dur; prevItem = pairSegs[1].itemId; continue; }
        const s = pairSegs[sl.bind];
        markUse(s, t0, this.framing(sl) + sl.bind);
        plan.push({ sl, kind: isVid(s) ? 'clip' : 'still', t0, dur: sl.dur, segs: [s] }); tN += sl.dur; prevItem = s.itemId; continue;
      }
      if (sl.kind === 'rapid') {
        let pool = this.rapidPool(A, sl.want);
        if (pool.length < 3) pool = this.rapidPool(A, BORROW);
        if (pool.length < 2) continue;
        plan.push({ sl, kind: 'rapid', t0, dur: sl.dur, segs: pool }); tN += sl.dur; prevItem = pool[pool.length - 1].itemId; continue;
      }
      if (sl.kind === 'ba') {
        const bef = usable.filter((s) => s.cat === 'before').sort((a, b) => (isVid(a) - isVid(b)) || b.score - a.score)[0];
        const aft = usable.filter((s) => s.cat === 'after').sort((a, b) => (isVid(a) - isVid(b)) || b.score - a.score)[0]
          || usable.filter((s) => s.cat === 'result').sort((a, b) => b.score - a.score)[0];
        if (bef && aft) {
          const kind = Layout.baKindFor(items[bef.itemId], items[aft.itemId], rng, sl.baMode);
          plan.push({ sl, kind, t0, dur: sl.dur, segs: [bef, aft] }); tN += sl.dur; prevItem = aft.itemId;
          itemUses[bef.itemId] = (itemUses[bef.itemId] || 0) + 1; itemUses[aft.itemId] = (itemUses[aft.itemId] || 0) + 1; continue;
        }
        // the hero slot follows from the same pool: with a single result file this would show it twice in a row
        const resFiles = new Set(usable.filter((s) => ['result', 'after'].includes(s.cat)).map((s) => s.itemId)).size;
        if (sl.orHero && resFiles >= 2) {
          const s = pickFor({ ...sl, best: true }, ['result', 'after'], t0, { exclude: [prevItem] });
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
        // no application footage: skip the montage rather than fill it with a before/after photo
        if (!got.length) continue;
        else { plan.push({ sl, kind: 'montage', t0, dur: sl.dur, segs: got }); tN += sl.dur; prevItem = got[got.length - 1].itemId; continue; }
      }
      let s = null;
      // the opening shot she chose as the cover (same story class as the natural opening: checked by the caller)
      if (P.cover && plan.length === 0 && sl.text && sl.text.src === 'hook') {
        const cs = usable.find((x) => x.id === P.cover.segId);
        if (cs) s = cs; else Log.warn('cover_missing', P.cover.segId);
      }
      if (!s) s = pickFor(sl, sl.want, t0);
      if (!s && !sl.optional) s = pickFor(sl, BORROW, t0, { onlyR: hasR && resultSlot(sl) });
      if (!s) continue;
      markUse(s, t0, this.framing(sl));
      plan.push({ sl, kind: isVid(s) ? 'clip' : 'still', t0, dur: sl.dur, segs: [s] });
      tN += sl.dur; prevItem = s.itemId;
    }
    this.repairPlan(A, plan, { usable, isVid, hasR, BORROW, maxUses: R.plan === 'makeover' ? 3 : 2, baFree: R.plan === 'makeover' });
    // ---- 2. capacities ----
    for (const p of plan) {
      p.isResult = ['result', 'after'].includes((p.segs && p.segs[0] && p.segs[0].cat) || '') || (p.sl.want || [])[0] === 'result';
      if (p.kind === 'clip' && p.freezeT != null) { p.run = { a: p.freezeT, b: p.freezeT }; p.cap = Infinity; continue; }
      if (p.kind === 'clip') {
        const s = p.segs[0];
        p.run = this.runFor(A, s, ['result', 'after'].includes(s.cat));
        const ey = (A.perItem[s.itemId] || {}).eyes;
        // the eye-opening moment: a short window around it, played slowly
        if (p.reveal && ey && ey.openT != null) p.run = { a: r3(Math.max(0, ey.openFrom - 0.45)), b: r3(Math.min(items[s.itemId].anaDur || items[s.itemId].duration, (ey.openTo ?? ey.openT) + 0.7)), k0: 0, k1: 0 };
        // the lash close-up keeps to the closed-eye part when the opening has its own beat
        else if (p.lash && ey && ey.openT != null && plan.some((q) => q.reveal && q.segs[0].itemId === s.itemId) && ey.openFrom - p.run.a >= 0.3) p.run = { ...p.run, b: r3(Math.min(p.run.b, ey.openFrom + 0.04)) };
        if (P.cover && p === plan[0] && s.id === P.cover.segId) {
          const ct = P.cover.t;
          if (ct >= p.run.a - 1e-3 && ct <= p.run.b - 0.2) { p.run = { ...p.run, a: Math.max(p.run.a, ct) }; p.coverT = ct; }
          else Log.warn('cover_t_outside_run', `${ct}`);
        }
        const sp = p.sl.speed || [1, 1];
        const avg = (sp[0] + sp[1]) / 2;
        // output seconds the run can feed when the speed curve is scaled down until its slowest point is 0.75
        const minScale = MIN_SPEED / Math.min(sp[0], sp[1]);
        p.cap = (p.run.b - p.run.a) / (avg * Math.min(1, minScale));
      } else if (p.kind === 'montage') {
        p.runs = p.segs.map((s) => this.runFor(A, s, false));
        const sp = p.sl.speed || [1, 1]; const avg = (sp[0] + sp[1]) / 2;
        p.cap = Math.min(...p.runs.map((r) => r.b - r.a)) * p.segs.length / (avg * Math.min(1, MIN_SPEED / Math.min(sp[0], sp[1])));
      } else if (p.kind === 'rapid') {
        p.runs = p.segs.map((s) => (isVid(s) ? this.runFor(A, s, ['result', 'after'].includes(s.cat)) : null));
        p.cap = Infinity;
      } else p.cap = Infinity;
    }
    // ---- 3. target T ----
    // little material → a shorter reel instead of looping one clip (≥ 8 s)
    const onePhoto = A.usableVideoSec < 0.5 && A.stills <= 1;
    const T = onePhoto ? 8 : clamp(Math.round(1.1 * A.usableVideoSec + 2.5 * A.stills + 4), MIN_REEL + 3, MAX_REEL);
    // ---- 4. snapping on the music grid, with fit-to-T ----
    const durs = plan.map((p) => p.dur);
    let layout = null, grid = null;
    const doSnap = () => {
      const hook = plan[0];
      const hookEnd = r3(Math.max(Math.min(durs[0], stretch ? stretch * hook.dur : hook.cap), Math.min(MIN_SHOT, durs[0])));
      grid = Music.grid(P.plan, hookEnd, 40);
      const half = grid.bpm < 100;
      const pts = [];
      for (const b of grid.beats) { pts.push(b); if (half) pts.push(r3(b + grid.beatLen / 2)); }
      const out = [{ t0: 0, t1: hookEnd }];
      let t = hookEnd;
      for (let i = 1; i < plan.length; i++) {
        const p = plan[i];
        if (p.kind === 'endcard') { out.push({ t0: t, t1: r3(t + p.dur) }); t = r3(t + p.dur); continue; }
        const d = durs[i];
        const minD = p.kind === 'rapid' ? 0.6 * p.dur : Math.max(MIN_SHOT, p.sl.minDur || 0, 0.6 * p.dur), maxD = Math.max(minD, stretch ? stretch * p.dur : Math.min(1.6 * p.dur, p.cap));
        const lo = t + minD, hi = t + Math.max(minD, maxD);
        const target = clamp(t + d, lo, hi);
        const nextIsEnd = plan[i + 1] && plan[i + 1].kind === 'endcard';
        let cand = (nextIsEnd ? grid.downbeats : pts).filter((x) => x >= lo - 1e-6 && x <= hi + 1e-6);
        // the logo lands on a downbeat unless that would cut the last shot far from its planned length
        if (nextIsEnd && (!cand.length || Math.min(...cand.map((x) => Math.abs(x - target))) > grid.beatLen + 1e-6)) cand = pts.filter((x) => x >= lo - 1e-6 && x <= hi + 1e-6);
        let t1 = cand.length ? cand.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a)) : target;
        t1 = r3(t1);
        out.push({ t0: t, t1 }); t = t1;
      }
      return out;
    };
    let stretch = 0;
    layout = doSnap();
    const total = () => layout[layout.length - 1].t1;
    const goal = T; // ≥ 15 with normal material, shorter (≥ 8) when there is very little
    // extend hero/result slots (then any) toward the goal
    const prio = ['hero', 'lash', 'open', 'r1', 'reveal', 'reason1', 'truth', 'slow', 'vote', 'ba', 'reason2', 'p1', 'mont', 'ramp', 'rapid', 'myth', 'opt1', 'opt2', 'p2', 'reason3', 'detail', 'rapid2', 'hook'];
    for (let guard = 0; guard < 90 && total() < goal - 0.05; guard++) {
      let grown = false;
      for (const key of prio) {
        const i = plan.findIndex((p) => p.sl.key === key);
        if (i < 0 || (i === 0 && plan[0].kind !== 'still' && !stretch)) continue; // a single photo may hold longer as the hook (any hook when stretching)
        const p = plan[i];
        const maxD = stretch ? stretch * p.dur : Math.min(1.6 * p.dur, Math.max(0.6 * p.dur, p.cap));
        const cur = layout[i].t1 - layout[i].t0;
        // the shot before the logo snaps to downbeats: grow it by a bar
        const step = plan[i + 1] && plan[i + 1].kind === 'endcard' ? 4 * grid.beatLen : grid.beatLen;
        if (cur + grid.beatLen * 0.5 <= maxD + 1e-6) { durs[i] = Math.min(Math.max(maxD, cur + grid.beatLen), cur + step); const before = total(); layout = doSnap(); if (total() > before + 1e-6) { grown = true; break; } }
      }
      // too little footage for the minimum reel: held frames (under the slow push-ins) fill up to 1.6×, then 2.2× a slot
      if (!grown) { if ((stretch || 0) < 3 && !onePhoto && total() < MIN_REEL + 0.25) { stretch = stretch === 1.6 ? 2.2 : stretch ? 3 : 1.6; layout = doSnap(); continue; } break; }
    }
    while (total() > MAX_REEL + 1e-6) {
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
          const tt = p.baT && p.baT[k] != null ? p.baT[k] : isVid(s) ? (A.perItem[s.itemId].samples[s.mid ?? s.smp[0]] || { t: s.start }).t : 0;
          return { itemId: s.itemId, segId: s.id, srcStart: tt, srcEnd: tt, speed: { from: 0, to: 0 }, rect: { ...r }, mode: 'card', role: k === 0 ? 'before' : 'after', zMax: r3(Layout.zMax(it.w, r.w * scaleOut)), freeze: isVid(s) };
        });
        if (p.eyes) this.alignEyes(A, beat.sources, items);
        beat.labels = { before: { x: beat.sources[0].rect.x + 24, y: Math.max(230, beat.sources[0].rect.y + 24) }, after: { x: beat.sources[1].rect.x + 24, y: Math.max(230, beat.sources[1].rect.y + 24) } };
        if (p.kind === 'ba_wipe') beat.wipe = { f0: f0, f1: f0 + Math.round(1.6 * FPS) };
        // the same gentle push-in on both photos, so a split screen does not read as a frozen video
        else beat.fx.push({ type: 'kenBurns', from: 1, to: 1.04, f0, f1 });
        if (p.sl.scaleIn) beat.fx.push({ type: 'scaleIn', target: 'after', from: p.sl.scaleIn, f0, f1: f0 + 8 });
      } else if (p.kind === 'pair') {
        beat.kind = 'pair'; beat.layout = 'ba';
        const L = Layout.pairLayout(items[p.segs[0].itemId], items[p.segs[1].itemId]);
        beat.pair = L.kind;
        beat.sources = p.segs.map((s, k) => {
          const it = items[s.itemId], r = L.rects[k];
          const tt = isVid(s) ? this.bestFrameT(A, s) : 0;
          return { itemId: s.itemId, segId: s.id, srcStart: tt, srcEnd: tt, speed: { from: 0, to: 0 }, rect: r, mode: 'card', role: 'opt' + (k + 1), zMax: r3(Layout.zMax(it.w, r.w * scaleOut)), freeze: isVid(s), focus: s.focus || null };
        });
        for (const fx of p.sl.fx || []) if (fx.type === 'kenBurns') beat.fx.push({ type: 'kenBurns', from: fx.from, to: fx.to, f0, f1 });
        beat.fx.push({ type: 'scaleIn', target: 'opt2', from: 0.9, f0: f0 + 3, f1: f0 + 11 });
      } else if (p.kind === 'rapid') {
        // one cut per music beat (at least 9 frames each)
        const cuts = [f0];
        for (const bt of grid.beats) { const fr = Math.round(bt * FPS); if (fr - cuts[cuts.length - 1] >= 9 && f1 - fr >= 9) cuts.push(fr); }
        const occ = {};
        for (let k = 0; k < cuts.length; k++) {
          const ri = k % p.segs.length, s = p.segs[ri], it = items[s.itemId];
          const lay = Layout.layoutFor(it.w, it.h);
          const sf0 = cuts[k], sf1 = k + 1 < cuts.length ? cuts[k + 1] : f1, Dk = (sf1 - sf0) / FPS;
          const ref = { itemId: s.itemId, segId: s.id, srcStart: 0, srcEnd: 0, speed: { from: 1, to: 1 }, rect: lay.rect, mode: lay.mode, crop: lay.crop,
            zMax: r3(Layout.zMax(lay.mode === 'full' ? it.w * lay.crop.w : it.w, lay.rect.w * scaleOut)), focus: s.focus || null, f0: sf0, f1: sf1 };
          if (isVid(s)) {
            const run = p.runs[ri], runLen = run.b - run.a;
            const sp = Dk > runLen ? Math.max(MIN_SPEED, runLen / Dk) : 1;
            const len = Math.min(runLen, Dk * sp);
            const j = occ[s.id] = (occ[s.id] ?? -1) + 1;
            // a later visit of the same clip shows a different moment of it
            const pos = [0.5, 0.1, 0.9, 0.3, 0.7][j % 5];
            ref.srcStart = r3(run.a + Math.max(0, runLen - len) * pos); ref.srcEnd = r3(Math.min(run.b, ref.srcStart + len));
            ref.speed = { from: r3(sp), to: r3(sp) };
            if (Dk * sp > runLen + 1e-3) { const hold = Math.round((Dk * sp - runLen) / sp * FPS); if (hold) ref.hold = hold; }
          }
          beat.sources.push(ref);
        }
        beat.layout = beat.sources[0].mode;
        beat.cuts = cuts;
        beat.fx.push({ type: 'pulse', frames: cuts });
        beat.flashes = cuts.filter((_, k) => k % 2 === 1);
      } else {
        const srcs = p.kind === 'montage' ? p.segs.slice(0, Math.max(1, Math.floor(D / MIN_SHOT + 1e-6))) : [p.segs[0]];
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
          if (isVid(s) && p.freezeT != null) { ref.srcStart = ref.srcEnd = r3(p.freezeT); ref.speed = { from: 0, to: 0 }; ref.freeze = true; }
          else if (isVid(s)) {
            const run = p.kind === 'montage' ? p.runs[k] : p.run;
            const sp = p.sl.speed || [1, 1];
            let from = sp[0], to = sp[1];
            const need = Dk * (from + to) / 2;
            const runLen = run.b - run.a;
            let hold = 0;
            if (need > runLen) {
              let kk = runLen / need;
              if (Math.min(from, to) * kk < MIN_SPEED) kk = MIN_SPEED / Math.min(from, to);
              from = r3(from * kk); to = r3(to * kk);
              const need2 = Dk * (from + to) / 2;
              if (need2 > runLen + 1e-3) hold = Math.round((need2 - runLen) / ((from + to) / 2) * FPS);
            }
            const len = Math.min(runLen, Dk * (from + to) / 2);
            // place window to maximise mean sample q (prefer ending on an open-eye sample for result slots)
            const smp = A.perItem[s.itemId].samples;
            let best = run.a, bestV = -1e9;
            for (let a = run.a; a + len <= run.b + 1e-6 && !(i === 0 && p.coverT != null && a > run.a); a += 1 / FPS) {
              const inside = smp.filter((q) => q.t >= a - 1e-6 && q.t <= a + len + 1e-6);
              if (!inside.length) continue;
              let v = mean(inside.map((q) => this.sampleQ(q)));
              if (p.isResult && inside[inside.length - 1].c3 >= TUNING.eyeCatchMin) v += 0.05;
              const c = (s.start + s.end) / 2; v -= 0.02 * Math.abs(a + len / 2 - c);
              // avoid re-showing the same moment of a file that an earlier beat already used
              for (const [ua, ub] of usedWin[s.itemId] || []) v -= 0.5 * Math.max(0, Math.min(ub, a + len) - Math.max(ua, a)) / Math.max(1e-3, len);
              if (v > bestV) { bestV = v; best = a; }
            }
            if (i === 0 && p.coverT != null) best = run.a;
            ref.srcStart = r3(best); ref.srcEnd = r3(Math.min(run.b, best + len));
            (usedWin[s.itemId] = usedWin[s.itemId] || []).push([ref.srcStart, ref.srcEnd]);
            ref.speed = { from, to };
            if (hold > 3) Log.warn('hold_frames', `${beat.key}:${hold}`);
            if (hold) ref.hold = hold;
          }
          beat.sources.push(ref);
        });
        beat.layout = beat.sources[0].mode;
        // eyes: the push-in / Ken Burns heads for the lash line (lash beat) or the eyes, measured on the frame shown
        const ref0 = beat.sources[0], s0 = srcs[0];
        if (p.kind !== 'montage' && A.perItem[s0.itemId] && A.perItem[s0.itemId].eyes) {
          const tm = ref0.freeze ? ref0.srcStart : (ref0.srcStart + ref0.srcEnd) / 2;
          const er = EyePass.at(A, s0.itemId, tm);
          if (er) {
            const c = p.lash ? { x: er.line.x + er.line.w / 2, y: er.line.y + er.line.h * 0.9 } : er.eyesC;
            ref0.focus = { x: r3(clamp(c.x - 0.05, 0, 0.9)), y: r3(clamp(c.y - 0.05, 0, 0.9)), w: 0.1, h: 0.1 };
            ref0.eyes = { line: er.line, eyesC: er.eyesC, t: er.t };
          }
        }
        // fx
        for (const fx of p.sl.fx || []) {
          if (fx.type === 'punchIn' && fx.mode === 'slow') {
            // faithful zoom: never beyond what the source resolution carries (soft footage gets the 6 % drift only)
            const to = Math.min(fx.to, ref0.zMax || 1);
            if (to >= 1.08) beat.fx.push({ type: 'punchIn', mode: 'slow', from: fx.from, to: r3(to), f0, f1 });
            else beat.fx.push({ type: 'kenBurns', from: 1, to: 1.06, f0, f1 });
          }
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
        if (p.kind === 'still' && !beat.fx.some((x) => x.type === 'kenBurns' || (x.type === 'punchIn' && x.mode !== 'accent'))) beat.fx.push({ type: 'kenBurns', from: 1, to: 1.04, f0, f1 });
        if (p.sl.scaleIn) beat.fx.push({ type: 'scaleIn', target: 'main', from: p.sl.scaleIn, f0, f1: f0 + 8 });
        if (p.sl.big) beat.fx.push({ type: 'shake', frames: [f0 + 2], dir: r3(rng() * Math.PI * 2) });
        if (p.sl.label) beat.labels = { [p.sl.label]: { x: beat.sources[0].rect.x + 24, y: Math.max(230, beat.sources[0].rect.y + 24) } };
        if (p.sl.ff) beat.fx.push({ type: 'ff' });
      }
      // the cover (frame 0) is held still for a moment: the footage waits, the zoom starts after it
      if (i === 0 && P.coverHold && (p.kind === 'clip' || p.kind === 'still') && beat.sources.length === 1 && f1 - f0 >= P.coverHold + 20) {
        const lead = P.coverHold;
        if (p.kind === 'clip') beat.sources[0].lead = lead;
        for (const x of beat.fx) if ((x.type === 'punchIn' && x.mode === 'slow') || x.type === 'kenBurns') x.f0 = Math.min(x.f1 - 1, x.f0 + lead);
        beat.coverHold = lead;
      }
      // light sweep along the gold frame (the hook gets one already under way on frame 0: the cover)
      if (p.kind !== 'endcard' && (i === 0 || (p.sl.fx || []).some((x) => x.type === 'shimmer'))) beat.fx.push({ type: 'shimmer', f0: i === 0 ? f0 - 9 : f0 + 4, dur: 28 });
      beat.texts = [];
      beat._sl = p.sl;
      beats.push(beat);
    }
    { let flashes = 0;
      for (const b of beats) {
        if (b.tIn === 'flash') { if (flashes) { b.tIn = b.kind === 'endcard' || /^ba_/.test(b.kind) ? 'crossfade' : 'push'; b.tDur = TDUR[b.tIn]; } else flashes++; }
        if (b.flashes && b.flashes.length) { if (flashes) b.flashes = []; else { b.flashes = b.flashes.slice(0, 1); flashes++; } }
      } }
    for (const b of beats) for (const x of b.sources) { const g = A.segments.find((q) => q.id === x.segId); x.cls = this.shotClass(A, g, true); x.ocls = this.shotClass(A, g); }
    // ---- 6. texts ----
    // every line carries a kind and only goes over shots it is true of (Narrative.fits); otherwise a fitting
    // line replaces it, or the beat stays silent
    const usedTexts = new Set();
    const NEUTRAL_HOOK_ANGLES = ['stop_scroll', 'ba_shock', 'gift', 'me_time', 'event', 'asmr', 'low_maint'];
    { // the hook must be true of the opening shot (a result-praise hook never sits over a before photo)
      const b0 = beats[0];
      const hf1 = Math.max(b0.f1 - 4, Math.round(1.8 * FPS));
      const cl = Narrative.classesIn(beats, 0, hf1);
      if (b0._sl.text && b0._sl.text.src === 'hook' && !P.copy.hookLocked && !Copy.fits(P.copy.hookKind || Copy.hookKind(P.copy.hook, P.angle), cl)) {
        const tiers = [
          (P.copy.hookAlts || []).map((h) => [h.hook, h.kind]),
          Copy.angleHooks(P.angle).map((h) => [h, Copy.hookKind(h, P.angle)]),
          // over a before shot the before/after teasers read best
          (cl.includes('B') ? ['ba_shock', 'stop_scroll'] : ['stop_scroll']).flatMap((a) => Copy.angleHooks(a).map((h) => [h, Copy.hookKind(h, a)])),
          NEUTRAL_HOOK_ANGLES.flatMap((a) => Copy.angleHooks(a).map((h) => [h, Copy.hookKind(h, a)])),
        ];
        let pickH = null;
        // short enough to be read over the opening shot (a long hook would be dropped as too short on screen)
        const readable = (h) => Math.round(Math.max(1.0, 0.35 + 0.06 * Copy.norm(h.join(' ')).length) * FPS) <= hf1;
        for (const t of tiers) { const ok = t.filter(([h, k]) => Copy.fits(k, cl) && Copy.normHook(h) !== Copy.normHook(P.copy.hook)); const ok2 = ok.filter(([h]) => readable(h)); if (ok.length) { pickH = RNG.pick(rng, ok2.length ? ok2 : ok); break; } }
        if (pickH) { Log.warn('hook_swapped_for_shot', Copy.normHook(P.copy.hook)); Copy.swapHook(P.copy, pickH[0]); P.copy.hookKind = pickH[1]; }
      }
      usedTexts.add(Copy.normHook(P.copy.hook));
    }
    { // myth/truth come as a pair: if the truth line does not fit its shot, switch to a pair whose answer does
      const tb = beats.find((b) => b._sl.card === 'truth');
      if (tb && P.copy.beats.truth) {
        const cl = Narrative.classesIn(beats, tb.f0, tb.f1);
        if (!Copy.fits(Copy.kindOf(P.copy.beats.truth), cl)) {
          const ok = BANK.myths.filter((m) => Copy.fits(Copy.kindOf(m.a), cl));
          if (ok.length) { const m = RNG.pick(rng, ok); P.copy.beats.myth = m.q; P.copy.beats.truth = m.a; P.copy.cardTags = [m.tq, m.ta]; P.copy.kinds.myth = 'question'; P.copy.kinds.truth = Copy.kindOf(m.a); }
        }
      }
    }
    const ALT_POOLS = { B: ['before', 'tease'], P: ['process', 'tease'], R: ['result', 'hero', 'tease'] };
    const lineFor = (src, str, kind, cl) => {
      if (str && Copy.fits(kind, cl)) return [str, kind];
      const purpose = SLOT_PURPOSE[src];
      const maxW = purpose ? purpose[1] : 5;
      const own = purpose && !purpose[3] ? [purpose[2]] : [];
      const byCls = cl.length === 1 && ALT_POOLS[cl[0]] ? ALT_POOLS[cl[0]] : ['tease'];
      for (const pool of [...own, ...byCls]) {
        const ok = (BANK[pool] || []).filter((t) => typeof t === 'string' && Copy.fits(Copy.kindOf(t, pool), cl) && !usedTexts.has(Copy.normHook(t)) &&
          t.split('\n').every((l) => Copy.words(l).length <= maxW));
        if (ok.length) { const t = RNG.pick(rng, ok); return [t, Copy.kindOf(t, pool)]; }
      }
      return [null, null];
    };
    const style = R.style === 'calm' ? 'calm' : R.style === 'cine' ? 'cine' : 'beat';
    const hookStyle = style === 'calm' ? 'calmHook' : style === 'cine' ? 'cineHook' : 'hook';
    const tpack = TPACKS[P.tpack] || {};
    const copy = P.copy;
    const minOn = (str) => Math.max(1.0, 0.35 + 0.06 * str.length);
    const beatFrames = (b) => grid.beats.map((x) => Math.round(x * FPS)).filter((x) => x >= b.f0 && x < b.f1);
    const clampY = (y, h) => clamp(y, SAFE.y0 + h / 2, SAFE.y1 - h / 2);
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i], sl = b._sl;
      const mainRect = b.layout === 'ba' ? null : (b.sources[0] && b.sources[0].mode === 'card' ? b.sources[0].rect : b.sources[0] ? { x: 0, y: 0, w: 1080, h: 1920 } : null);
      const zones = Layout.textZones(mainRect && b.sources[0].mode === 'card' ? mainRect : null);
      if (b.kind === 'pair') {
        const top = Math.min(...b.sources.map((x) => x.rect.y)), bot = Math.max(...b.sources.map((x) => x.rect.y + x.rect.h));
        if (top - 220 >= 190) zones.top = { y: (220 + top) / 2, scrim: null };
        if (1540 - bot >= 150) zones.bottom = { y: (bot + 1540) / 2, scrim: null };
      }
      if (b.labels) {
        for (const role of Object.keys(b.labels)) {
          // the corner label must match what is on screen: לפני only on a before shot, אחרי only on a result/after
          const srcFor = b.layout === 'ba' ? b.sources.find((x) => x.role === role) : b.sources[0];
          if (!srcFor || srcFor.cls !== (role === 'before' ? 'B' : 'R')) { Log.warn('label_dropped', `${b.key}:${role}`); continue; }
          const str = role === 'before' ? copy.labels.before : copy.labels.after;
          const L = TextLayout.layout(str, 'label', 400);
          b.texts.push({ role: 'label', which: role, text: str, zone: 'abs', x: r2(b.labels[role].x + L.w / 2), y: r2(b.labels[role].y + L.h / 2), maxW: 400, style: 'label', anim: 'fade', f0: b.f0, f1: b.f1, lay: L });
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
      // app-made number badges (this-or-that): on the frame corner, right side first (RTL)
      if (sl.badges || sl.badge) {
        const list = sl.badges ? b.sources.map((x, k) => [String(k + 1), x.rect, 'badge']) : [[sl.badge, b.sources[0].rect, 'badgeBig']];
        for (const [txt, r, st] of list) {
          const L = TextLayout.layout(txt, st, 200), R0 = L.w / 2;
          const x = clamp(r.x + r.w - R0 * 0.55, 60 + R0, 1020 - R0), y = Math.max(200 + R0, r.y + R0 * 0.55);
          b.texts.push({ role: 'badge', text: txt, zone: 'abs', x: r2(x), y: r2(y), maxW: 200, style: st, anim: 'pop', f0: i === 0 ? 0 : b.f0 + 2, f1: b.f1, lay: L, app: true, pulse: beatFrames(b) });
        }
      }
      if (sl.big) {
        const L = TextLayout.layout(sl.big, 'big', 600);
        b.texts.push({ role: 'big', text: sl.big, zone: 'mid', x: 540, y: 880, maxW: 600, style: 'big', anim: 'pop', f0: b.f0, f1: Math.min(b.f1, b.f0 + Math.round(0.6 * FPS)), lay: L, app: true });
      }
      // comment-bait pill (bank) or the fixed this-or-that prompt
      if (sl.comment || sl.commentFixed) {
        const str = sl.commentFixed || copy.beats.comment;
        if (str) {
          const L = TextLayout.layout(str, 'comment', SAFE.maxW - 40);
          const z = zones[(sl.comment && sl.comment.zone) || 'top'];
          b.texts.push({ role: 'comment', text: Copy.norm(str), lines: L.lines, zone: 'abs', x: SAFE.cx, y: r2(clampY(z.y, L.h)), maxW: SAFE.maxW - 40, style: 'comment', anim: 'pop', f0: b.f0 + 4, f1: b.f1 - 2, lay: L, scrim: z.scrim, pulse: beatFrames(b), app: !!sl.commentFixed, kind: 'cta' });
        }
      }
      // one word per music cut
      if (sl.words && b.cuts && copy.beats.words) {
        const [wline, wkind] = lineFor('words', copy.beats.words, (copy.kinds && copy.kinds.words) || Copy.kindOf(copy.beats.words, 'words'), Narrative.classesIn(beats, b.f0, b.f1));
        if (!wline) { Log.warn('text_silent_no_fit', b.key); continue; }
        usedTexts.add(Copy.normHook(wline));
        const words = Copy.words(wline);
        const m = b.cuts.length, n = words.length;
        const z = zones.bottom;
        for (let k = 0; k < n; k++) {
          const c0 = Math.floor(k * m / n), c1 = Math.floor((k + 1) * m / n);
          const wf0 = b.cuts[c0] + 1, wf1 = (c1 < m ? b.cuts[c1] : b.f1) - 1;
          if (wf1 - wf0 < 8) continue;
          const L = TextLayout.layout(words[k], 'word', SAFE.maxW);
          b.texts.push({ role: 'word', kind: wkind, text: words[k], lines: L.lines, zone: 'bottom', x: SAFE.cx, y: r2(clampY(z.y, L.h)), maxW: SAFE.maxW, style: 'word', anim: 'pop', f0: wf0, f1: wf1, lay: L, scrim: z.scrim });
        }
        continue;
      }
      if (!sl.text) continue;
      const isHook = sl.text.src === 'hook';
      let str = isHook ? copy.hook : copy.beats[sl.text.src];
      if (!str || (Array.isArray(str) && !str.length)) continue;
      let kind = isHook ? (copy.hookKind || Copy.hookKind(copy.hook, P.angle)) : ((copy.kinds && copy.kinds[sl.text.src]) || Copy.kindOf(str, (SLOT_PURPOSE[sl.text.src] || [])[2]));
      if (!isHook) {
        const ownCl = Narrative.classesIn(beats, b.f0, b.f1);
        if (sl.card) { if (!Copy.fits(kind, ownCl)) { Log.warn('text_silent_no_fit', b.key); continue; } }
        else {
          const [t2, k2] = lineFor(sl.text.src, str, kind, ownCl);
          if (!t2) { Log.warn('text_silent_no_fit', `${b.key}:${Copy.norm(str)}`); continue; }
          if (t2 !== str) Log.warn('text_replaced_for_shot', `${b.key}:${Copy.norm(str)}→${Copy.norm(t2)}`);
          str = t2; kind = k2;
        }
        usedTexts.add(Copy.normHook(str));
      }
      const stId = sl.card ? 'card' : isHook ? hookStyle : style;
      const L = TextLayout.layout(str, stId, sl.card ? 760 : SAFE.maxW);
      const plain = Array.isArray(str) ? str.join(' ') : str;
      let zoneName = sl.text.zone;
      // focus rule on result/after beats
      const src0 = b.sources[0];
      const isRes = b.layout !== 'ba' && src0 && ['result', 'after'].includes((A.segments.find((x) => x.id === src0.segId) || {}).cat);
      const blockRect = (zn) => { const z = zones[zn]; let y = clampY(z.y, L.h); return { x: SAFE.cx - L.w / 2, y: y - L.h / 2, w: L.w, h: L.h, cy: y, scrim: z.scrim }; };
      if (isRes && src0.focus && zoneName !== 'mid') {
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
      // the myth card flips away and leaves the footage for the rest of the beat
      if (sl.card === 'myth') tf1 = b.f0 + Math.round(0.72 * (b.f1 - b.f0));
      const need = Math.round(minOn(plain) * FPS);
      if (tf1 - tf0 < need) {
        const nxt = beats[i + 1];
        if (nxt && nxt.kind !== 'endcard' && !(nxt._sl.text && nxt._sl.text.zone === zoneName) && Copy.fits(kind, Narrative.classesIn(beats, tf0, Math.min(nxt.f1 - 4, tf0 + need)))) tf1 = Math.min(nxt.f1 - 4, tf0 + need);
        if (tf1 - tf0 < need) {
          if (isHook && copy.hookLocked) Log.warn('hook_short_kept', b.key);
          else { Log.warn('text_dropped_short', b.key); continue; }
        }
      }
      const anim = sl.text.lock ? sl.text.anim : (tpack[sl.text.anim] || sl.text.anim);
      const tb = { role: isHook ? 'hook' : 'beat', kind, text: plain, lines: L.lines, zone: zoneName, x: SAFE.cx, y: r2(br.cy), maxW: sl.card ? 760 : SAFE.maxW, style: stId, anim, f0: tf0, f1: tf1, lay: L, scrim: br.scrim };
      if (sl.card) tb.flipOut = true;
      if (isHook) tb.cover = true;
      b.texts.push(tb);
      if (sl.card) {
        const tags = copy.cardTags || ['מיתוס', 'אמת'];
        const tg = sl.card === 'myth' ? tags[0] : tags[1];
        const LT = TextLayout.layout(tg, sl.card === 'myth' ? 'tagMyth' : 'tagTruth', 400);
        b.texts.push({ role: 'tag', text: tg, zone: 'abs', x: r2(tb.x + L.w / 2 - LT.w / 2 - 36), y: r2(tb.y - L.h / 2), maxW: 400, style: sl.card === 'myth' ? 'tagMyth' : 'tagTruth', anim: 'flip', flipOut: true, f0: tf0 + 3, f1: tf1, lay: LT, app: true, kind: 'neutral' });
      }
      if (isHook) {
        // cover kicker chip: on the top edge of the framed clip, else just above the hook
        const kText = KICKER[recipeId] && !Copy.normHook(copy.hook).includes(KICKER[recipeId]) ? KICKER[recipeId] : 'HANI LASHES';
        const kStyle = kText === 'HANI LASHES' ? 'kickerLtr' : 'kicker';
        const LK = TextLayout.layout(kText, kStyle, 600);
        // on the bottom edge of the framed clip when the hook is on top (and vice versa), clear of the hook block
        const rs = b.kind === 'pair' ? b.sources.map((x) => x.rect) : (src0 && src0.mode === 'card' ? [src0.rect] : null);
        let ky;
        if (rs) {
          const top = Math.min(...rs.map((r) => r.y)), bot = Math.max(...rs.map((r) => r.y + r.h));
          ky = tb.y < (top + bot) / 2 ? bot : top;
          if (Math.abs(ky - tb.y) < L.h / 2 + LK.h / 2 + 8) ky = tb.y < (top + bot) / 2 ? top + LK.h : bot - LK.h;
        } else ky = tb.y < 960 ? tb.y + L.h / 2 + 22 + LK.h / 2 : tb.y - L.h / 2 - 22 - LK.h / 2;
        ky = clamp(ky, 200, 1560);
        b.texts.push({ role: 'kicker', text: kText, zone: 'abs', x: 540, y: r2(ky), maxW: 600, style: kStyle, anim: 'none', f0: 0, f1: tf1, lay: LK, app: true });
      }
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
    // cinematic letterbox: bars as tall as the framed clips allow (never over the footage)
    let letterbox = null;
    if (R.letterbox) {
      const foot = beats.filter((b) => b.kind !== 'endcard');
      if (foot.every((b) => b.sources.every((x) => x.mode === 'card'))) {
        const top = Math.min(...foot.flatMap((b) => b.sources.map((x) => x.rect.y))) - 28;
        const bot = Math.max(...foot.flatMap((b) => b.sources.map((x) => x.rect.y + x.rect.h))) + 28;
        const T0 = clamp(top, 0, 430), B0 = clamp(bot, 1490, 1920);
        if (T0 >= 150 && 1920 - B0 >= 150) letterbox = { top: r2(T0), bottom: r2(B0) };
      }
    }
    const dots = R.progressDots ? beats.filter((b) => b.kind !== 'endcard').map((b) => b.f0) : null;
    for (const b of beats) delete b._sl;
    const frames = beats[beats.length - 1].f1;
    const sb = {
      version: 2, seed: P.seed, recipe: recipeId, mood: P.mood, tset: P.tset, angle: P.angle, fps: 30, W: P.W, H: P.H,
      duration: r3(frames / FPS), frames, beats, grid, copy, target: T, progressBar: !!R.progressBar, tpack: P.tpack || null, letterbox, dots,
    };
    // final narrative guard: whatever still breaks the rules is removed (text) or reported (order)
    sb.narrative = Narrative.enforce(sb, A);
    return sb;
  },
};

// ---------------- Narrative rules (shared by the builder, the runtime guard and the tests) ----------------
const Narrative = {
  // shot classes visible in frames [f0, f1): B before, U unknown still, P process, R result, BA a before|after split
  classesIn(beats, f0, f1) {
    const out = new Set();
    for (const b of beats) {
      if (b.kind === 'endcard' || b.f1 <= f0 || b.f0 >= f1) continue;
      if (/^ba_/.test(b.kind)) { out.add('BA'); continue; }
      for (const x of b.sources) { const a = x.f0 ?? b.f0, e = x.f1 ?? b.f1; if (e <= f0 || a >= f1) continue; out.add(x.cls || 'U'); }
    }
    return [...out];
  },
  beatClasses(b) { if (b.kind === 'endcard') return []; if (/^ba_/.test(b.kind)) return ['BA']; return [...new Set(b.sources.map((x) => x.ocls || x.cls || 'U'))]; },
  // all rule violations of a storyboard: [{rule, beat, text?, detail}]
  check(sb, A) {
    const v = [];
    if (A) for (const b of sb.beats) for (const x of b.sources) { const g = A.segments.find((q) => q.id === x.segId); x.cls = Storyboard.shotClass(A, g, true); x.ocls = Storyboard.shotClass(A, g); }
    const items = A ? Object.fromEntries(A.items.map((i) => [i.id, i])) : {};
    // B: text ↔ shot
    for (const b of sb.beats) {
      for (const t of b.texts) {
        if (t.role === 'label') {
          const src = b.layout === 'ba' ? b.sources.find((x) => x.role === t.which) : b.sources[0];
          if (!src || src.cls !== (t.which === 'before' ? 'B' : 'R')) v.push({ rule: 'label', beat: b.key, text: t.text, detail: `${t.which} over ${src && src.cls}` });
          continue;
        }
        if (!['hook', 'beat', 'word', 'comment'].includes(t.role)) continue;
        const kind = t.kind || Copy.kindOf(t.text);
        const cl = this.classesIn(sb.beats, t.f0, t.f1);
        if (!Copy.fits(kind, cl)) v.push({ rule: 'text', beat: b.key, text: t.text, detail: `${kind} over ${cl.join('+')}` });
        // explicit: a result line never sits over a before / unknown shot (nor its cross-fade)
        else if (kind === 'result' && cl.some((c) => c === 'B' || c === 'U')) v.push({ rule: 'text', beat: b.key, text: t.text, detail: `result over ${cl.join('+')}` });
      }
    }
    // C: order
    const foot = sb.beats.filter((b) => b.kind !== 'endcard');
    let seen = foot[0] && this.beatClasses(foot[0]).includes('P');
    for (let k = 1; k < foot.length; k++) {
      const kc = this.beatClasses(foot[k]);
      if (seen && kc.some((x) => x === 'B' || x === 'U')) v.push({ rule: 'order', beat: foot[k].key, detail: 'before/unknown shot after process/result' });
      if (kc.some((x) => x === 'P' || x === 'R')) seen = true;
    }
    // a before-labelled face never comes after an after-labelled one (the split screen excepted)
    let afterShown = false;
    for (const b of foot) {
      if (b.layout === 'ba') continue;
      const lab = new Set(b.texts.filter((t) => t.role === 'label').map((t) => t.which));
      if (afterShown && (lab.has('before') || (A && this.beatClasses(b).includes('B') && sb.recipe === 'makeover'))) v.push({ rule: 'ba_order', beat: b.key, detail: 'before after an after' });
      if (lab.has('after')) afterShown = true;
    }
    const hasR = A ? Storyboard.hasResult(A) : foot.some((b) => this.beatClasses(b).includes('R'));
    const last = foot[foot.length - 1];
    if (hasR && foot.length > 1 && last) { const kc = this.beatClasses(last); if (!(last.kind === 'ba_wipe' || (kc.length && kc.every((x) => x === 'R')))) v.push({ rule: 'end', beat: last.key, detail: 'last shot is ' + kc.join('+') }); }
    // repeats
    const cnt = {};
    const mk = sb.recipe === 'makeover';
    for (const b of foot) { if (b.kind === 'pair' || (mk && b.layout === 'ba')) continue; for (const id of new Set(b.sources.map((x) => x.itemId))) cnt[id] = (cnt[id] || 0) + 1; }
    for (const [id, n] of Object.entries(cnt)) if (n > (mk ? 3 : 2)) v.push({ rule: 'repeat', beat: '*', detail: `${(items[id] || {}).name || id} shown ${n}×` });
    for (let k = 1; k < foot.length; k++) {
      const a = foot[k - 1], b = foot[k];
      if (a.layout === 'ba' || b.layout === 'ba' || a.sources.length !== 1 || b.sources.length !== 1) continue;
      const it = items[b.sources[0].itemId];
      if (a.sources[0].itemId === b.sources[0].itemId && (!it || it.kind === 'image')) v.push({ rule: 'repeat', beat: b.key, detail: 'same photo twice in a row' });
    }
    return v;
  },
  // runtime guard: drop texts/labels that do not fit their shot; report the rest
  enforce(sb, A) {
    let v = this.check(sb, A);
    const bad = v.filter((x) => x.rule === 'text' || x.rule === 'label');
    if (bad.length) {
      for (const b of sb.beats) b.texts = b.texts.filter((t) => !bad.some((x) => x.beat === b.key && x.text === t.text));
      bad.forEach((x) => Log.warn('narrative_text_removed', `${x.beat}:${x.text}:${x.detail}`));
      v = this.check(sb, A);
    }
    v.forEach((x) => Log.warn('narrative_' + x.rule, `${x.beat}:${x.detail}`));
    return { violations: v.length, list: v.map((x) => `${x.rule}:${x.beat}:${x.detail}`) };
  },
};
