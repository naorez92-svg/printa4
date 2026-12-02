// ===================== 68 EXTRAS: before/after post, carousel, story from the same footage =====================
// Everything here is drawn from real frames of her own files: whole frames or presentation crops that always keep
// the eye box whole (never cut mid-eye), no filters, no retouching. "לפני" only on a sure before shot, "אחרי" /
// "התוצאה" only on a sure result shot (Storyboard.shotClass(..., forText)). Texts come from the bank through the
// same kind rules as the reel (Copy.fits).
const XW = 1080, XH = 1350;          // Instagram feed 4:5
const STORY_K = 0.72, STORY_Y = 44;  // the reel card inside the story frame
const STORY_CLEAR = 1440;            // y ≥ 1440 (bottom 25 %) stays empty: room for the IG link / message sticker
const X_STATIC_BAD = /חכי|לסוף|תכף|POV|פותחת|הרגע ש|אל תגללי|עצרי|תעצרי|שנייה/;
const X_HEADS = [['ההבדל', 'מדבר בעד עצמו'], ['לפני? אחרי?', 'תחליטי לבד'], ['אותה עין.', 'רק אחרי.'], ['זה לא פילטר,', 'זה ריסים'],
  ['אפס פילטרים.', 'רק ריסים.'], ['מה שרואים', 'זה מה שיש'], ['המבט שלך,', 'רק יותר'], ['ביטחון', 'מתחיל במבט'], ['המתנה שאת', 'נותנת לעצמך'],
  ['מגיע לך', 'רגע בשבילך'], ['רגע של שקט', 'לעיניים שלך'], ['עבודת יד.', 'ריס אחרי ריס.'], ['תראי כמה', 'עדינות יש פה']];
const X_HEADS_BA = new Set(['ההבדל מדבר בעד עצמו', 'לפני אחרי תחליטי לבד', 'אותה עין רק אחרי']); // only over a real before|after pair
const X_CAPS = {
  post: ['{HOOK} ✨\nבלי פילטרים, רק עבודה עדינה.\n{FACT}\nרוצה גם? שלחי הודעה ונקבע לך תור 💌', '{HOOK}\nמה דעתך? כתבי לי בתגובות 🤍\n{FACT}\nלקביעת תור – הודעה פרטית'],
  carousel: ['{HOOK} ✨\nהחליקי לראות את כל הדרך ←\n{FACT}\nשלחי הודעה לקביעת תור 💌', '{HOOK}\nכל הדרך, תמונה אחרי תמונה ←\n{FACT}\nלקביעת תור – הודעה פרטית 🤍'],
  story: ['{HOOK}\nשלחי הודעה לקביעת תור 💌'],
};
const X_TAGS_BA = ['#לפניאחרי', '#beforeandafter'];

const Extras = {
  job: null, ac: null, frames: new Map(), log: [], out: {}, v: { post: 0 },
  // ---------- material ----------
  // the frames the extras can use, with their (claim-safe) classes
  material() {
    const A = S.analysis, sb = S.lastSB; if (!A || !sb) return null;
    const item = (id) => A.items.find((i) => i.id === id) || {};
    const isVid = (s) => item(s.itemId).kind === 'video';
    const segs = Storyboard.usableSegs(A).filter((s) => !s.twin);
    const cls = (s) => Storyboard.shotClass(A, s, true);
    const byScore = (a, b) => (b.catSource === 'user') - (a.catSource === 'user') || (b.cat === 'after') - (a.cat === 'after') || b.score - a.score;
    const ref = (s, c) => {
      let t = 0;
      if (isVid(s)) {
        if (c === 'P') { const smp = A.perItem[s.itemId].samples; let bv = -1e9; for (const q of smp) { if (q.t < s.start - 1e-6 || q.t > s.end + 1e-6) continue; const v = Storyboard.sampleQ(q); if (v > bv) { bv = v; t = q.t; } } }
        else t = Storyboard.bestFrameT(A, s);
      }
      return { segId: s.id, itemId: s.itemId, t: r3(t), cls: c, focus: s.focus || null, key: s.itemId + '@' + r3(t), name: item(s.itemId).name };
    };
    // one frame per file (the best), so two panels never show the same moment twice
    const perFile = (list, c) => { const seen = new Set(), out = []; for (const s of list.sort(byScore)) { if (seen.has(s.itemId)) continue; seen.add(s.itemId); out.push(ref(s, c)); } return out; };
    const B = perFile(segs.filter((s) => cls(s) === 'B').sort((a, b) => isVid(a) - isVid(b)), 'B');
    const R = perFile(segs.filter((s) => cls(s) === 'R'), 'R');
    const P = perFile(segs.filter((s) => cls(s) === 'P' && isVid(s)).sort((a, b) => b.sharpN - a.sharpN), 'P');
    const U = perFile(segs.filter((s) => cls(s) === 'U'), 'U');
    // a second moment of the only result file (≥ 1.5 s away) for the carousel cover
    if (R.length === 1 && item(R[0].itemId).kind === 'video') {
      const alt = segs.filter((s) => s.itemId === R[0].itemId && cls(s) === 'R').map((s) => ref(s, 'R')).find((x) => Math.abs(x.t - R[0].t) >= 1.5);
      if (alt) R.push(alt);
    }
    const mode = B.length && R.length ? 'ba' : R.length ? 'result' : 'photo';
    return { mode, B, R, P, U, main: mode === 'photo' ? (U[0] || P[0] || null) : R[0] };
  },
  async grab(ref) {
    if (this.frames.has(ref.key)) return this.frames.get(ref.key);
    const it = S.items.find((i) => i.id === ref.itemId), side = S.side[ref.itemId];
    if (!it || !side) throw codedErr('E-FILE', 'item gone');
    let fr;
    if (it.kind === 'image') fr = { src: side.bitmap, w: side.bitmap.width, h: side.bitmap.height };
    else {
      const h = await Frames.openVideo(it);
      try {
        if (!(await h.seekTo(ref.t, 4000)) && !(await h.seekTo(ref.t, 12000))) throw codedErr('E-SEEK', 'seek ' + it.name);
        const k = Math.min(1, 2160 / Math.max(h.w, h.h));
        const c = document.createElement('canvas'); c.width = Math.round(h.w * k); c.height = Math.round(h.h * k);
        drawScaled(c, h.el);
        fr = { src: c, w: c.width, h: c.height, own: true };
      } finally { h.close(); }
    }
    // the eye box (px): the analysis focus grown so lashes, lid and brow line are all in (whole frame centre if unknown)
    const f = ref.focus;
    if (f) {
      const cx = (f.x + f.w / 2) * fr.w, cy = (f.y + f.h / 2) * fr.h;
      const w = Math.min(fr.w, Math.max(f.w * 1.5 * fr.w, 0.34 * fr.w)), hh = Math.min(fr.h, Math.max(f.h * 1.5 * fr.h, 0.22 * fr.h, w * 0.42));
      // a focus spread over most of the frame says nothing about where the eye is
      fr.eye = w > 0.8 * fr.w && hh > 0.8 * fr.h ? null : { x: clamp(cx - w / 2, 0, fr.w - w), y: clamp(cy - hh / 2, 0, fr.h - hh), w, h: hh };
    } else fr.eye = null;
    this.frames.set(ref.key, fr);
    return fr;
  },
  // crop of aspect ar centred on the eye; zoom 1 = the largest such crop. ok = the eye box is whole inside it.
  crop(fr, ar, zoom = 1) {
    let cw = fr.w, ch = cw / ar; if (ch > fr.h) { ch = fr.h; cw = ch * ar; }
    cw /= zoom; ch /= zoom;
    const e = fr.eye, cx = e ? e.x + e.w / 2 : fr.w / 2, cy = e ? e.y + e.h / 2 : fr.h / 2;
    const x = clamp(cx - cw / 2, 0, fr.w - cw), y = clamp(cy - ch / 2, 0, fr.h - ch);
    // unknown eye: no real crop (≥ 96 % of each side kept: the eye may sit right at the edge of her frame)
    const ok = e ? e.x >= x - 1 && e.y >= y - 1 && e.x + e.w <= x + cw + 1 && e.y + e.h <= y + ch + 1 : zoom <= 1.0001 && cw >= 0.96 * fr.w - 1 && ch >= 0.96 * fr.h - 1;
    return { x, y, w: cw, h: ch, ok, cover: (cw * ch) / (fr.w * fr.h) };
  },
  // the tightest crop of aspect ar that still keeps the eye box whole (with margin) and is not upscaled past 1.6×
  detail(fr, ar, outW) {
    if (!fr.eye) return null;
    const c0 = this.crop(fr, ar, 1);
    const e = fr.eye, need = Math.max(e.w * 1.2 / c0.w, e.h * 1.2 / c0.h);
    const z = Math.min(1 / need, c0.w * 1.6 / outW, 2.4);
    if (z < 1.18) return null;
    const c = this.crop(fr, ar, z);
    return c.ok ? c : null;
  },
  // ---------- drawing ----------
  canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { alpha: false }); if (!x) throw codedErr('E-MEM', 'canvas'); return [c, x]; },
  bg(x, w, h) {
    x.fillStyle = COLORS.cream; x.fillRect(0, 0, w, h);
    const g = x.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, h * 0.62);
    g.addColorStop(0, 'rgba(226,168,160,.16)'); g.addColorStop(1, 'rgba(226,168,160,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  },
  // a footage panel: crop drawn uniformly into r (or the whole frame fitted inside, on ink, if no crop keeps the eye)
  panel(x, fr, crop, r, o = {}) {
    const rad = o.r ?? 26;
    x.save();
    if (o.shadow !== false && rad) { x.shadowColor = 'rgba(24,18,16,.22)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = COLORS.ink; roundRectPath(x, r.x, r.y, r.w, r.h, rad); x.fill(); x.shadowColor = 'transparent'; }
    if (rad) { roundRectPath(x, r.x, r.y, r.w, r.h, rad); x.clip(); } else { x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip(); }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (crop && crop.ok) x.drawImage(fr.src, crop.x, crop.y, crop.w, crop.h, r.x, r.y, r.w, r.h);
    else {
      // the whole frame fitted inside, over a soft (down-and-up-scaled) copy of itself
      const [t1, x1] = this.canvas(24, Math.max(8, Math.round(24 * r.h / r.w)));
      const k0 = Math.max(t1.width / fr.w, t1.height / fr.h), sw = t1.width / k0, sh = t1.height / k0;
      x1.imageSmoothingQuality = 'high'; x1.drawImage(fr.src, (fr.w - sw) / 2, (fr.h - sh) / 2, sw, sh, 0, 0, t1.width, t1.height);
      x.drawImage(t1, r.x - 20, r.y - 20, r.w + 40, r.h + 40); t1.width = t1.height = 0;
      x.fillStyle = 'rgba(24,18,16,.35)'; x.fillRect(r.x, r.y, r.w, r.h);
      const s = Math.min(r.w / fr.w, r.h / fr.h), dw = fr.w * s, dh = fr.h * s;
      x.drawImage(fr.src, 0, 0, fr.w, fr.h, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
    }
    x.restore();
    if (rad && o.frame !== false) { x.save(); roundRectPath(x, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, rad - 1.5); x.lineWidth = 3; x.strokeStyle = COLORS.gold; x.stroke(); x.restore(); }
    this.log.push({ t: 'panel', item: o.ref && o.ref.name, cls: o.ref && o.ref.cls, rect: [r.x, r.y, r.w, r.h], crop: crop && crop.ok ? [r2(crop.x), r2(crop.y), r2(crop.w), r2(crop.h)] : 'fit', eye: fr.eye ? [r2(fr.eye.x), r2(fr.eye.y), r2(fr.eye.w), r2(fr.eye.h)] : null, src: [fr.w, fr.h] });
  },
  // centred lines, shrunk to fit maxW; logs the drawn box (for the overflow test)
  text(x, lines, cx, cy, o) {
    lines = lines.map((l) => Copy.norm(l)).filter(Boolean); if (!lines.length) return null;
    const mk = o.font, ltr = !!o.ltr;
    x.save();
    x.direction = ltr ? 'ltr' : 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = (o.spacing || 0) + 'px';
    const str = (l) => (ltr ? l : bidiFix(l));
    let size = o.size, ws;
    for (;;) { x.font = mk(size); ws = lines.map((l) => x.measureText(str(l)).width); if (Math.max(...ws) <= o.maxW || size <= o.min) break; size -= 2; }
    const lh = size * (o.lh || 1.18), H = lh * lines.length, W = Math.max(...ws);
    const y0 = cy - H / 2 + lh / 2;
    if (o.pill) {
      const pw = W + 2 * o.pill.px, ph = H + 2 * o.pill.py;
      x.fillStyle = o.pill.fill; roundRectPath(x, cx - pw / 2, cy - ph / 2, pw, ph, o.pill.r ?? ph / 2); x.fill();
    }
    if (o.shadow) { x.shadowColor = 'rgba(24,18,16,.6)'; x.shadowBlur = 16; x.shadowOffsetY = 2; }
    x.fillStyle = o.color || COLORS.ink;
    lines.forEach((l, i) => x.fillText(str(l), cx, y0 + i * lh));
    x.restore();
    const box = o.pill ? [cx - W / 2 - o.pill.px, cy - H / 2 - o.pill.py, W + 2 * o.pill.px, H + 2 * o.pill.py] : [cx - W / 2, cy - H / 2, W, H];
    this.log.push({ t: 'text', role: o.role, str: lines.join(' / '), size, box: box.map(r2), maxW: o.maxW, over: W > o.maxW + 0.5, within: o.within || null });
    return { size, w: W, h: H, box };
  },
  head(x, lines, cx, cy, maxW, o = {}) { return this.text(x, lines, cx, cy, { font: (s) => `900 ${s}px "Frank Ruhl Libre"`, size: o.size || 66, min: 40, maxW, lh: 1.14, color: o.color, shadow: o.shadow, role: 'headline', within: o.within }); },
  label(x, str, cx, cy, within) { return this.text(x, [str], cx, cy, { font: (s) => `700 ${s}px Heebo`, size: 38, min: 28, maxW: 300, lh: 1.1, pill: { fill: 'rgba(251,242,237,.94)', px: 26, py: 10 }, role: 'label:' + str, within }); },
  brand(x, cx, cy, o = {}) {
    const sz = o.logo || 76, color = o.color || COLORS.ink;
    x.save(); x.font = '700 28px Heebo'; if ('letterSpacing' in x) x.letterSpacing = '9px'; x.direction = 'ltr';
    const tw = x.measureText('HANI LASHES').width; x.restore();
    const tot = sz + 18 + tw, x0 = cx - tot / 2;
    if (Assets.logo) {
      x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(Assets.logo, x0, cy - sz / 2, sz, sz);
      x.beginPath(); x.arc(x0 + sz / 2, cy, sz / 2 + 1, 0, Math.PI * 2); x.lineWidth = 2; x.strokeStyle = COLORS.gold; x.stroke(); x.restore();
    }
    this.text(x, ['HANI LASHES'], x0 + sz + 18 + tw / 2, cy + 1, { font: (s) => `700 ${s}px Heebo`, size: 28, min: 22, maxW: 400, ltr: true, spacing: 9, color, role: 'wordmark' });
  },
  scrim(x, y0, y1, a0, a1) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(24,18,16,${a0})`); g.addColorStop(1, `rgba(24,18,16,${a1})`); x.fillStyle = g; x.fillRect(0, y0, XW, y1 - y0); },
  // ---------- texts (bank, kind-checked) ----------
  facts() { return Copy.norm(OPTS.facts).slice(0, 200); },
  heads(classes, prefer) {
    const ok = (h) => h && (classes.includes('BA') || !X_HEADS_BA.has(Copy.normHook(h))) && Copy.validHook(h, this.facts()) && !X_STATIC_BAD.test(h.join(' ')) && Copy.fits(Copy.hookKind(h, null), classes) && h.every((l) => Copy.words(l).length <= 4);
    const out = [];
    if (prefer && ok(prefer)) out.push([...prefer]);
    const rng = RNG.derive((S.lastSB && S.lastSB.seed) || 1, 21);
    for (const h of RNG.shuffle(rng, X_HEADS)) if (ok(h) && !out.some((o) => Copy.normHook(o) === Copy.normHook(h))) out.push(h);
    return out;
  },
  line(pool, classes, k = 0) {
    const list = BANK[pool].filter((s) => Copy.validBeat(s, 4, '') && Copy.fits(Copy.kindOf(s, pool), classes));
    return list.length ? list[k % list.length] : null;
  },
  caption(kind, hook, ba) {
    const tpls = X_CAPS[kind], tpl = tpls[(this.v[kind] || 0) % tpls.length];
    const fact = this.facts();
    let c = tpl.replace('{HOOK}', hook.map((l) => Copy.norm(l)).join(' '));
    c = fact ? c.replace('{FACT}', fact) : c.split('\n').filter((l) => l !== '{FACT}').join('\n');
    if (!Copy.validCaption(c, fact)) c = Copy.caption(hook, fact, RNG.derive(1, 3), 0, 'pov');
    let tags = Copy.bankTags(RNG.derive((S.lastSB && S.lastSB.seed) || 1, 22), fact);
    if (ba) tags = [...tags.slice(0, 6), ...X_TAGS_BA];
    tags = tags.slice(0, 8);
    return captionText({ caption: c, hashtags: tags });
  },
  reelHook() { const sb = S.lastSB; return sb && sb.copy && !RECIPES[sb.recipe].fixedHook ? sb.copy.hook : null; },
  // ---------- layout: panels take an aspect the frame allows (unknown eye: its own aspect, i.e. no crop) ----------
  range(fr) {
    const a = fr.w / fr.h; if (!fr.eye) return [a / 1.03, a * 1.03];
    const e = fr.eye; return [Math.max(e.w / fr.h, a * 0.5), Math.min(fr.w / e.h, a / 0.5)];
  },
  // one frame as large as fits in box; returns {r, crop}
  fit(fr, box, o = {}) {
    const [lo, hi] = this.range(fr), ar = clamp(box.w / box.h, lo, hi);
    let w = box.w, h = w / ar; if (h > box.h) { h = box.h; w = h * ar; }
    const r = { x: box.x + (box.w - w) / 2, y: o.top ? box.y : box.y + (box.h - h) / 2, w, h };
    return { r, crop: this.crop(fr, ar) };
  },
  // two frames in a row (side: RTL, the first on the right) or a column (stack), same height / width
  pair(f1, f2, box, dir, gap = 24) {
    const [l1, h1] = this.range(f1), [l2, h2] = this.range(f2);
    if (dir === 'side') {
      const t = (box.w - gap) / 2 / box.h, a1 = clamp(t, l1, h1), a2 = clamp(t, l2, h2);
      const h = Math.min(box.h, (box.w - gap) / (a1 + a2)), w1 = h * a1, w2 = h * a2, x0 = box.x + (box.w - (w1 + w2 + gap)) / 2, y = box.y + (box.h - h) / 2;
      return [{ r: { x: x0 + w2 + gap, y, w: w1, h }, crop: this.crop(f1, a1) }, { r: { x: x0, y, w: w2, h }, crop: this.crop(f2, a2) }];
    }
    const t = box.w / ((box.h - gap) / 2), a1 = clamp(t, l1, h1), a2 = clamp(t, l2, h2);
    const w = Math.min(box.w, (box.h - gap) / (1 / a1 + 1 / a2)), H1 = w / a1, H2 = w / a2, x = box.x + (box.w - w) / 2, y0 = box.y + (box.h - (H1 + H2 + gap)) / 2;
    return [{ r: { x, y: y0, w, h: H1 }, crop: this.crop(f1, a1) }, { r: { x, y: y0 + H1 + gap, w, h: H2 }, crop: this.crop(f2, a2) }];
  },
  area(ps) { return ps.reduce((s, p) => s + p.r.w * p.r.h, 0); },
  async png(draw) {
    this.log = []; const [c, x] = this.canvas(XW, XH); this.bg(x, XW, XH);
    await draw(x);
    const b = await new Promise((res) => c.toBlob(res, 'image/png')); c.width = c.height = 0;
    if (!b) throw codedErr('E-MEM', 'png');
    return b;
  },
  // a soft full-bleed backdrop made of the frame itself (down- then up-scaled, dimmed)
  backdrop(x, fr, dim = 0.45) {
    const [t, tx] = this.canvas(27, 34);
    const k = Math.max(27 / fr.w, 34 / fr.h), sw = 27 / k, sh = 34 / k;
    tx.imageSmoothingQuality = 'high'; tx.drawImage(fr.src, (fr.w - sw) / 2, (fr.h - sh) / 2, sw, sh, 0, 0, 27, 34);
    x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(t, -40, -50, XW + 80, XH + 100); x.restore(); t.width = t.height = 0;
    x.fillStyle = `rgba(24,18,16,${dim})`; x.fillRect(0, 0, XW, XH);
  },
  // ---------- 1. post ----------
  async post(variant = 0) {
    const m = this.material(); if (!m || !m.main) throw codedErr('E-NOUSABLE');
    const classes = m.mode === 'ba' ? ['BA'] : [m.main.cls];
    const heads = [...this.heads(classes, this.reelHook()), null];
    const lay = [];
    const T = 236, Bt = 1192; // panels area (below the headline, above the logo)
    const box = (top) => ({ x: 48, y: top, w: 984, h: Bt - top });
    let frs;
    if (m.mode === 'ba') {
      const fb = await this.grab(m.B[0]), fa = await this.grab(m.R[0]); frs = [fb, fa];
      for (const dir of ['side', 'stack']) { const ps = this.pair(fb, fa, box(T), dir); lay.push({ id: dir, ps, refs: [m.B[0], m.R[0]], score: this.area(ps) }); }
      // full-bleed halves with a gold divider: only when both crops keep the eye whole
      const sb_ = this.crop(fb, 540 / XH), sa_ = this.crop(fa, 540 / XH);
      if (sb_.ok && sa_.ok) lay.push({ id: 'split', ps: [{ r: { x: 540, y: 0, w: 540, h: XH }, crop: sb_ }, { r: { x: 0, y: 0, w: 540, h: XH }, crop: sa_ }], refs: [m.B[0], m.R[0]], score: 0 });
    } else if (m.mode === 'result') {
      const refs = m.R.slice(0, 3), fs = []; for (const r of refs) fs.push(await this.grab(r)); frs = fs;
      const single = this.fit(fs[0], box(T));
      lay.push({ id: 'single', ps: [single], refs: [refs[0]], score: this.area([single]) });
      if (fs.length >= 2) { const ps = this.pair(fs[0], fs[1], box(T), 'side'); lay.push({ id: 'duo', ps, refs: refs.slice(0, 2), score: this.area(ps) }); const ps2 = this.pair(fs[0], fs[1], box(T), 'stack'); lay.push({ id: 'duo_stack', ps: ps2, refs: refs.slice(0, 2), score: this.area(ps2) }); }
      // hero + two smaller panels: closer views (eye kept whole) where the eye is known, else the other moments whole
      const d1 = this.detail(fs[0], 1.4, 476), others = fs.slice(1);
      if (d1 || others.length >= 2) {
        const row = [d1 ? { fr: fs[0], crop: d1, ref: refs[0], ar: 1.4 } : null, ...others.map((f, i) => ({ fr: f, ref: refs[i + 1] }))].filter(Boolean).slice(0, 2);
        if (row.length === 2) {
          const ar = (q) => q.ar || clamp(1.4, ...this.range(q.fr));
          const a0 = clamp(984 / 560, ...this.range(fs[0])), h2u = 960 / (ar(row[0]) + ar(row[1])), h0u = 984 / a0;
          const s = Math.min(1, (Bt - T - 20) / (h0u + h2u)), y0 = T + ((Bt - T) - s * (h0u + h2u) - 20) / 2;
          const w0 = 984 * s, h0 = h0u * s, h2 = h2u * s, wA = h2 * ar(row[0]), wB = h2 * ar(row[1]), xr = 540 - (wA + wB + 24) / 2;
          const ps = [{ r: { x: 540 - w0 / 2, y: y0, w: w0, h: h0 }, crop: this.crop(fs[0], a0) },
            { r: { x: xr + wB + 24, y: y0 + h0 + 20, w: wA, h: h2 }, crop: row[0].crop || this.crop(row[0].fr, ar(row[0])) },
            { r: { x: xr, y: y0 + h0 + 20, w: wB, h: h2 }, crop: row[1].crop || this.crop(row[1].fr, ar(row[1])) }];
          lay.push({ id: 'trio', ps, refs: [refs[0], row[0].ref, row[1].ref], frs: [fs[0], row[0].fr, row[1].fr], score: this.area(ps) * 0.9 });
        }
      }
    } else {
      const f0 = await this.grab(m.main); frs = [f0];
      const single = this.fit(f0, box(T)); lay.push({ id: 'single', ps: [single], refs: [m.main], score: 1 });
      const cf = this.crop(f0, XW / XH); if (cf.ok) lay.push({ id: 'full', ps: [{ r: { x: 0, y: 0, w: XW, h: XH }, crop: cf }], refs: [m.main], score: 0 });
    }
    const order = [...lay].sort((a, b) => b.score - a.score);
    const L = order[variant % order.length], hd = heads[Math.floor(variant / order.length) % heads.length];
    const frOf = (i) => (L.frs ? L.frs[i] : frs[m.mode === 'result' ? m.R.indexOf(L.refs[i]) : i]);
    const blob = await this.png(async (x) => {
      const edge = L.id === 'split' || L.id === 'full';
      L.ps.forEach((p, i) => this.panel(x, frOf(i), p.crop, p.r, { r: edge ? 0 : L.id === 'trio' && i ? 20 : 26, ref: L.refs[i] }));
      if (edge) { this.scrim(x, 0, 320, 0.62, 0); this.scrim(x, XH - 330, XH, 0, 0.66); }
      if (L.id === 'split') { x.fillStyle = COLORS.gold; x.fillRect(538, 0, 4, XH); }
      const top = Math.min(...L.ps.map((p) => p.r.y));
      if (hd) this.head(x, hd, 540, edge ? 140 : Math.max(118, top - 112), 960, { color: edge ? COLORS.cream : null, shadow: edge, within: [0, 0, XW, edge ? 320 : top] });
      const lab = (p, str) => { const r = p.r; if (edge) this.label(x, str, r.x + r.w / 2, XH - 196, [r.x, r.y, r.w, r.h]); else this.label(x, str, r.x + r.w - 22 - 70, r.y + 46, [r.x, r.y, r.w, r.h]); };
      if (m.mode === 'ba') { lab(L.ps[0], BANK.labels.before); lab(L.ps[1], BANK.labels.after); }
      else if (m.mode === 'result') lab(L.ps[0], 'התוצאה');
      this.brand(x, 540, XH - (edge ? 72 : 80), edge ? { color: COLORS.cream, logo: 70 } : {});
    });
    const capHook = hd || this.reelHook() || ['המבט שלך,', 'רק יותר'];
    return { blob, mode: m.mode, layout: L.id, layouts: order.map((l) => l.id), variants: order.length * heads.length, headline: hd, caption: this.caption('post', capHook, m.mode === 'ba'), log: this.log };
  },
  // ---------- 2. carousel ----------
  async carousel() {
    const m = this.material(); if (!m || !m.main) throw codedErr('E-NOUSABLE');
    const slides = [], logs = [];
    const coverRef = m.mode === 'photo' ? m.main : (m.R[1] || m.R[0]);
    const fc = await this.grab(coverRef);
    const hook = this.heads([coverRef.cls], this.reelHook())[0] || null;
    const add = async (draw) => { slides.push(await this.png(draw)); logs.push(this.log); };
    const BOX = { x: 48, y: 236, w: 984, h: 956 };
    const framed = (fr, ref, line, lab) => add(async (x) => {
      // a closer view when the same frame was already the cover (where the eye is known), so slides do not repeat
      const d = ref.key === coverRef.key ? this.detail(fr, BOX.w / BOX.h, BOX.w) : null;
      const p = d ? { r: { ...BOX }, crop: d } : this.fit(fr, BOX);
      this.panel(x, fr, p.crop, p.r, { ref });
      if (line) this.head(x, [line], 540, Math.max(118, p.r.y - 80), 960, { size: 62, within: [0, 0, XW, p.r.y] });
      if (lab) this.label(x, lab, p.r.x + p.r.w - 22 - 70, p.r.y + 46, [p.r.x, p.r.y, p.r.w, p.r.h]);
      this.brand(x, 540, XH - 80);
    });
    // 1 cover: full-bleed where the crop keeps the eye whole, else the whole frame over a soft backdrop of itself
    await add(async (x) => {
      const cr = this.crop(fc, XW / XH);
      if (cr.ok) this.panel(x, fc, cr, { x: 0, y: 0, w: XW, h: XH }, { r: 0, ref: coverRef });
      else { this.backdrop(x, fc); const p = this.fit(fc, { x: 60, y: 330, w: 960, h: 760 }); this.panel(x, fc, p.crop, p.r, { ref: coverRef }); }
      this.scrim(x, 0, 380, 0.55, 0); this.scrim(x, XH - 300, XH, 0, 0.6);
      if (hook) this.head(x, hook, 540, 168, 940, { size: 78, color: COLORS.cream, shadow: true, within: [0, 0, XW, 330] });
      this.text(x, ['החליקי ←'], 540, XH - 170, { font: (s) => `700 ${s}px Heebo`, size: 36, min: 28, maxW: 400, pill: { fill: 'rgba(251,242,237,.92)', px: 28, py: 12 }, role: 'swipe' });
      this.brand(x, 540, XH - 70, { color: COLORS.cream, logo: 64 });
    });
    // 2 before, 3 process, 4 after
    if (m.mode === 'ba') await framed(await this.grab(m.B[0]), m.B[0], this.line('before', ['B']), BANK.labels.before);
    if (m.P.length && m.mode !== 'photo') await framed(await this.grab(m.P[0]), m.P[0], this.line('process', ['P']), null);
    if (m.mode !== 'photo') await framed(await this.grab(m.R[0]), m.R[0], this.line('result', ['R'], 1), m.mode === 'ba' ? BANK.labels.after : 'התוצאה');
    else await framed(fc, coverRef, null, null);
    // 5 call to action
    await add(async (x) => {
      const g = x.createRadialGradient(540, 560, 0, 540, 560, 640); g.addColorStop(0, 'rgba(226,168,160,.2)'); g.addColorStop(1, 'rgba(226,168,160,0)'); x.fillStyle = g; x.fillRect(0, 0, XW, XH);
      if (Assets.logo) { x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(Assets.logo, 540 - 210, 360 - 210, 420, 420); x.beginPath(); x.arc(540, 360, 222, 0, Math.PI * 2); x.lineWidth = 3; x.strokeStyle = COLORS.gold; x.stroke(); x.restore(); }
      this.head(x, ['רוצה גם?'], 540, 700, 900, { size: 72 });
      this.text(x, [END_CTA], 540, 850, { font: (s) => `900 ${s}px Heebo`, size: 52, min: 36, maxW: 760, color: COLORS.cream, pill: { fill: COLORS.rose, px: 48, py: 30 }, role: 'cta' });
      const hnd = OPTS.handle; if (hnd) { const isPhone = /^\+?[\d-]{7,}$/.test(hnd); this.text(x, [isPhone ? hnd : '@' + hnd.replace(/^@+/, '')], 540, 990, { font: (s) => `700 ${s}px Heebo`, size: 44, min: 30, maxW: 800, ltr: true, color: COLORS.rose, role: 'handle' }); }
      this.brand(x, 540, XH - 110);
    });
    const capHook = hook || this.reelHook() || ['המבט שלך,', 'רק יותר'];
    return { slides, mode: m.mode, hook, caption: this.caption('carousel', capHook, m.mode === 'ba'), logs };
  },
  // ---------- 3. story ----------
  // the best 6–8 s of the reel (ends on the result where it can), as a card in a 9:16 story frame with the bottom quarter free
  storyWindow(sb, A) {
    const N = sb.frames, MIN = 6 * FPS, MAX = 8 * FPS;
    if (N <= MIN) return { f0: 0, frames: N };
    const seg = (id) => A && A.segments.find((s) => s.id === id);
    const W = { R: 1, BA: 1.05, P: 0.55, B: 0.45, U: 0.35 };
    const wb = sb.beats.map((b) => { if (b.kind === 'endcard') return 0.5; const cl = b.layout === 'ba' ? ['BA'] : b.sources.map((x) => (A ? Storyboard.shotClass(A, seg(x.segId)) : 'U')); return mean(cl.map((c) => W[c] ?? 0.35)); });
    const pre = [0]; const bi = new Int16Array(N);
    for (let f = 0, i = 0; f < N; f++) { while (i < sb.beats.length - 1 && f >= sb.beats[i].f1) i++; bi[f] = i; pre.push(pre[f] + wb[i]); }
    const texts = sb.beats.flatMap((b) => b.texts.filter((t) => !t.app));
    const starts = sb.beats.map((b, i) => (i === 0 ? 0 : b.f0 + Math.ceil((b.tDur || 0) / 2))).filter((f) => f + MIN <= N && sb.beats[bi[f]].kind !== 'endcard');
    let best = { f0: 0, frames: Math.min(N, MAX), s: -1e9 };
    for (const s of starts) for (let e = s + MIN; e <= Math.min(N, s + MAX); e += 3) {
      let sc = (pre[e] - pre[s]) / (e - s);
      const last = sb.beats[bi[e - 1]];
      if (last.kind === 'endcard' || wb[bi[e - 1]] >= 1) sc += 0.3;
      if (last.kind !== 'endcard' && e < N && Compositor.sb === sb && Compositor.transitionAt(e - 1).type) sc -= 0.2;
      for (const t of texts) {
        if (t.f0 < s - 2 && t.f1 > s + 2) sc -= 0.15;               // a line already half-way through at the start
        if (t.f0 < e - 2 && t.f1 > e + 2 && e - t.f0 < 36) sc -= 0.15; // a line cut before it could be read
      }
      if (s === 0) sc += 0.08;
      sc += 0.01 * (e - s) / FPS;
      if (sc > best.s) best = { f0: s, frames: e - s, s: sc };
    }
    return { f0: best.f0, frames: best.frames };
  },
  storySB() {
    const sb0 = S.lastSB; if (!sb0) throw codedErr('E-NOPLAN');
    const sb = JSON.parse(JSON.stringify(sb0));
    Compositor.setup(sb);
    const w = this.storyWindow(sb, S.analysis);
    Compositor.teardown();
    sb.story = { f0: w.f0, srcFrames: sb.frames };
    sb.frames = w.frames; sb.duration = r3(w.frames / FPS); sb.progressBar = false; sb.dots = null;
    return sb;
  },
  async storyAudio(sb) {
    if (!S.lastResult || !S.lastResult.hasAudio || sb.mood === 'silent' || !sb.music || sb.music.mood === 'silent') return [null, null];
    const cfg = await Caps.audioFor(OPTS.audioCodec); if (!cfg) return [null, null];
    const endB = sb.beats.find((b) => b.kind === 'endcard');
    const full = await Music.render(sb.music, sb.grid, endB ? endB.t0 : sb.story.srcFrames / FPS - 2, sb.story.srcFrames, cfg.sampleRate || 48000, RNG.derive(sb.seed, 5));
    const SR = full.sampleRate, a = Math.round(sb.story.f0 / FPS * SR), n = Math.ceil(sb.frames / FPS * SR);
    const out = new AudioBuffer({ length: n, numberOfChannels: full.numberOfChannels, sampleRate: SR });
    const fi = Math.round(0.15 * SR), fo = Math.round(0.5 * SR);
    for (let ch = 0; ch < full.numberOfChannels; ch++) {
      const src = full.getChannelData(ch).subarray(a, a + n), d = new Float32Array(n); d.set(src);
      for (let i = 0; i < Math.min(fi, n); i++) d[i] *= i / fi;
      for (let i = 0; i < Math.min(fo, n); i++) d[n - 1 - i] *= i / fo;
      out.copyToChannel(d, ch);
    }
    return [out, cfg];
  },
  async story(onProgress, signal) {
    const sb = this.storySB();
    const [audio, cfg] = await this.storyAudio(sb);
    const res = await Encoder.render(sb, audio, cfg, onProgress, signal, null);
    const hook = this.reelHook() || ['המבט שלך,', 'רק יותר'];
    return { blob: res.main, meta: { ...res.meta, f0: sb.story.f0, frames: sb.frames }, caption: this.caption('story', hook, false), sb };
  },
  // ---------- jobs ----------
  async run(kind, fn) {
    if (this.job) return null;
    this.ac = new AbortController();
    this.job = (async () => { try { return await fn(this.ac.signal); } finally { this.job = null; this.ac = null; } })();
    return this.job;
  },
  cancel() { if (this.ac) this.ac.abort(); },
  async idle() { try { await this.job; } catch (_) {} },
  reset() {
    this.cancel();
    for (const fr of this.frames.values()) if (fr.own) fr.src.width = fr.src.height = 0;
    this.frames.clear(); this.out = {}; this.v = { post: 0 };
  },
  info() { const m = this.material(); const f = (r) => r.name + '@' + r.t + (r.focus ? ' f[' + [r.focus.x, r.focus.y, r.focus.w, r.focus.h].map((v) => v.toFixed(2)).join(',') + ']' : ''); return m && { mode: m.mode, B: m.B.map(f), R: m.R.map(f), P: m.P.map(f), U: m.U.map(f) }; },
};

// ---------------- extras UI (result screen) ----------------
const ExtrasUI = {
  inited: false, urls: [],
  init() {
    if (this.inited) return; this.inited = true;
    for (const k of ['post', 'car', 'story']) {
      $(k + 'Go').addEventListener('click', () => this.make(k));
      $(k + 'Save').addEventListener('click', () => this.save(k));
      $(k + 'Copy').addEventListener('click', () => this.copy(k));
    }
    $('postAlt').addEventListener('click', () => this.make('post', true));
  },
  revoke() { for (const u of this.urls) URL.revokeObjectURL(u); this.urls = []; },
  url(b) { const u = URL.createObjectURL(b); this.urls.push(u); return u; },
  reset() {
    this.init(); Extras.reset(); this.revoke();
    const m = Extras.material();
    $('xSec').hidden = !m || !m.main;
    if (!m || !m.main) return;
    const thumb = (ref) => (ref && S.side[ref.itemId] && S.side[ref.itemId].thumbUrl) || '';
    const put = (id, refs) => { const box = $(id); box.textContent = ''; box.classList.add('src'); for (const r of refs.filter(Boolean).slice(0, 4)) { const t = thumb(r); if (!t) continue; const im = document.createElement('img'); im.src = t; im.alt = ''; box.appendChild(im); } };
    $('postTitle').textContent = m.mode === 'ba' ? 'פוסט לפני/אחרי' : m.mode === 'result' ? 'פוסט "התוצאה"' : 'פוסט תמונה';
    $('postDesc').textContent = m.mode === 'ba' ? 'תמונה אחת לפיד: לפני ואחרי' : m.mode === 'result' ? 'תמונה אחת לפיד: התוצאה מקרוב' : 'תמונה אחת לפיד, עם הלוגו';
    put('postThumb', m.mode === 'ba' ? [m.B[0], m.R[0]] : [m.main, m.R[1]]);
    put('carThumb', [m.R[1] || m.main, m.B[0], m.P[0], m.R[0]]);
    const vid = S.resultUrl; const st = $('storyThumb'); st.textContent = ''; st.classList.remove('src');
    if (vid) { const v = document.createElement('video'); v.src = vid; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'metadata'; v.addEventListener('loadeddata', () => { try { v.currentTime = Math.min(1, v.duration / 2); } catch (_) {} }); st.appendChild(v); }
    for (const k of ['post', 'car', 'story']) { $(k + 'Go').hidden = false; $(k + 'Go').disabled = false; $(k + 'Done').hidden = true; $(k + 'Bar').hidden = true; $(k + 'Fb').hidden = true; }
    $('carStrip').textContent = '';
  },
  busy(on, except) { for (const k of ['post', 'car', 'story']) { if (k !== except) $(k + 'Go').disabled = !!on; } $('postAlt').disabled = !!on; },
  prog(k, p, txt) { const bar = $(k + 'Bar'); bar.hidden = false; bar.querySelector('i').style.width = Math.round(100 * clamp(p, 0, 1)) + '%'; $(k + 'Msg').textContent = txt || ''; },
  showCanvasOf(box, blob, alt) { box.textContent = ''; box.classList.remove('src'); const im = document.createElement('img'); im.src = this.url(blob); im.alt = alt; box.appendChild(im); },
  async make(k, alt) {
    if (Extras.job || S.running) return;
    const go = $(k + 'Go'); go.disabled = true; this.busy(true, k);
    $(k + 'Fb').hidden = true;
    let tick = null;
    try {
      if (k === 'post') {
        if (alt) Extras.v.post++;
        this.prog(k, 0.15, 'מכינה את התמונה…'); let p = 0.15; tick = setInterval(() => { p = Math.min(0.9, p + 0.08); this.prog(k, p, 'מכינה את התמונה…'); }, 200);
        const r = await Extras.run(k, () => Extras.post(Extras.v.post));
        if (!r) return;
        Extras.out.post = r;
        this.showCanvasOf($('postThumb'), r.blob, 'הפוסט שנוצר');
        $('postCap').value = r.caption; $('postAlt').hidden = r.variants < 2;
        go.hidden = true; $('postDone').hidden = false;
      } else if (k === 'car') {
        this.prog(k, 0.1, 'מכינה את התמונות…'); let p = 0.1; tick = setInterval(() => { p = Math.min(0.92, p + 0.05); this.prog(k, p, 'מכינה את התמונות…'); }, 250);
        const r = await Extras.run(k, () => Extras.carousel());
        if (!r) return;
        Extras.out.car = r;
        this.showCanvasOf($('carThumb'), r.slides[0], 'שקופית ראשונה');
        const strip = $('carStrip'); strip.textContent = '';
        r.slides.forEach((b, i) => {
          const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'xs';
          bt.setAttribute('aria-label', `שמירת תמונה ${i + 1} מתוך ${r.slides.length}`);
          const im = document.createElement('img'); im.src = this.url(b); im.alt = ''; const n = document.createElement('span'); n.textContent = String(i + 1);
          bt.append(im, n); bt.addEventListener('click', () => this.saveOne(i)); strip.appendChild(bt);
        });
        $('carSave').textContent = `שמירת ${r.slides.length} התמונות`;
        $('carCap').value = r.caption; go.hidden = true; $('carDone').hidden = false;
      } else {
        this.prog(k, 0, 'מתחילה…');
        const r = await Extras.run(k, (signal) => Extras.story((p, sec, ph) => this.prog(k, 0.03 + 0.95 * p, ph === 'prep' ? 'מכינה…' : ph === 'paused' ? `${Math.round(p * 100)}% · מושהה – השאירי את המסך פתוח` : `${Math.round(p * 100)}%`), signal));
        if (!r) return;
        Extras.out.story = r;
        const st = $('storyThumb'); st.textContent = ''; const v = document.createElement('video'); v.src = this.url(r.blob); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.autoplay = true; v.setAttribute('aria-label', 'הסטורי שנוצר'); st.appendChild(v); v.play().catch(() => {});
        $('storyCap').value = r.caption; go.hidden = true; $('storyDone').hidden = false;
      }
      $(k + 'Bar').hidden = true;
    } catch (e) {
      $(k + 'Bar').hidden = true;
      if ((e && e.code === 'E-ABORT') || S.screen !== 'result') return; // stopped: she left the result screen
      Log.err('E-EXTRA', e);
      $(k + 'Fb').textContent = k === 'story' ? 'לא הצלחתי ליצור את הסטורי. השאירי את המסך דלוק ונסי שוב.' : 'לא הצלחתי ליצור את התמונה. נסי שוב.';
      $(k + 'Fb').hidden = false;
    } finally { if (tick) clearInterval(tick); go.disabled = false; this.busy(false); }
  },
  stamp() { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; },
  async save(k) {
    const btn = $(k + 'Save'); if (btn.disabled) return; btn.disabled = true;
    try {
      const o = Extras.out[k === 'car' ? 'car' : k]; if (!o) return;
      if (k === 'post') await UI.saveFile(o.blob, `hani-post-${this.stamp()}.png`, 'image', $('postFb'), { label: 'שמירה', extra: true });
      else if (k === 'story') await UI.saveFile(o.blob, `hani-story-${this.stamp()}.mp4`, 'video', $('storyFb'), { label: 'שמירה', extra: true });
      else await UI.saveFiles(o.slides.map((b, i) => ({ blob: b, name: `hani-carousel-${this.stamp()}-${i + 1}.png` })), $('carFb'));
    } finally { btn.disabled = false; }
  },
  async saveOne(i) {
    const o = Extras.out.car; if (!o) return;
    await UI.saveFile(o.slides[i], `hani-carousel-${this.stamp()}-${i + 1}.png`, 'image', $('carFb'), { label: 'שמירה', extra: true });
  },
  async copy(k) {
    const ta = $(k + 'Cap');
    try { await navigator.clipboard.writeText(ta.value); UI.toast('הועתק ✓'); } catch (_) { ta.focus(); ta.select(); UI.toast('סמני והעתיקי ידנית'); }
  },
};
