// ===================== 66 PLAN: storyboard preview, hook picker, cover choice =====================
// After analysis + storyboard (seconds), she sees the planned reel before the long export: a quick animated preview
// drawn by the real compositor at small size, 3 opening lines that are true of the opening shot (or her own),
// and 3 cover moments. Every variant is a full Storyboard.build with the same seed, so the narrative and text
// rules stay in force; her own text is locked (never swapped or dropped).
const KEY_OWN = 'hani.ownhook.v1';
const COVER_HOLD = 15; // frames the cover stays still at the start (0.5 s)
const PV_W = 360, TH_W = 216;
const PLAN_NEUTRAL = ['stop_scroll', 'ba_shock', 'gift', 'me_time', 'event', 'asmr', 'low_maint'];
const OWN_SOFT_WORDS = 6;

const Plan = {
  st: null, q: Promise.resolve(), gen: 0, prefCover: null, play: null,
  // ---------- building ----------
  // ctx: {A, recipe, salt, copy0, P0}; o: {hook:{lines,kind,custom}, cover:{segId,t}|null}
  build(ctx, o = {}) {
    const copy = JSON.parse(JSON.stringify(ctx.copy0));
    if (o.hook) { Copy.swapHook(copy, o.hook.lines); copy.hookKind = o.hook.custom ? 'neutral' : o.hook.kind; copy.hookLocked = !!o.hook.custom; copy.hookCustom = !!o.hook.custom; }
    const sb = Storyboard.build(ctx.A, ctx.recipe, { ...ctx.P0, rng: RNG.derive(ctx.P0.seed, ctx.salt), copy, cover: o.cover || null, coverHold: COVER_HOLD });
    sb.music = ctx.P0.plan; sb.copy = sb.copy || copy;
    Guard.checkStoryboard(sb, ctx.A).forEach((w) => Log.warn('storyboard', w));
    return sb;
  },
  // the sharpest open-eye moment of a segment that still leaves room for the opening beat to play
  coverT(A, s) {
    const it = A.items.find((i) => i.id === s.itemId);
    if (!it || it.kind !== 'video') return 0;
    const isRes = ['result', 'after'].includes(s.cat);
    const run = Storyboard.runFor(A, s, isRes), smp = A.perItem[s.itemId].samples;
    const hi = Math.max(run.a, run.b - 1.2);
    let best = run.a, bv = -1e9;
    for (const q of smp) { if (q.t < run.a - 1e-6 || q.t > hi + 1e-6) continue; const v = Storyboard.sampleQ(q) + (isRes && q.c3 >= TUNING.eyeCatchMin ? 0.2 : 0); if (v > bv) { bv = v; best = q.t; } }
    return r3(clamp(best, run.a, hi));
  },
  hookOf(sb) { for (const b of sb.beats) for (const t of b.texts) if (t.role === 'hook') return t; return null; },
  coverOk(sb, c, nat) {
    const b0 = sb.beats[0], r = b0 && b0.sources[0];
    if (!r || r.segId !== c.segId) return false;
    const it = S.items.find((i) => i.id === r.itemId);
    if (it && it.kind === 'video' && Math.abs(r.srcStart - c.t) > 0.02) return false;
    if (sb.narrative.violations > nat.narrative.violations) return false;
    if (!!this.hookOf(nat) && !this.hookOf(sb)) return false;
    return true;
  },
  // up to 3 cover moments: the natural opening shot first, then the best other shots of the same story class
  coverCands(ctx, nat, hook) {
    const A = ctx.A, b0 = nat.beats[0];
    const single = b0 && b0.kind !== 'endcard' && b0.layout !== 'ba' && b0.sources.length === 1 && (b0.kind === 'clip' || b0.kind === 'still');
    if (!single) return [{ natural: true, key: 'nat' }];
    const seg0 = A.segments.find((x) => x.id === b0.sources[0].segId);
    const cls0 = Storyboard.shotClass(A, seg0);
    const pool = Storyboard.usableSegs(A).filter((s) => s.id !== seg0.id && !s.twin && Storyboard.shotClass(A, s) === cls0).sort((a, b) => b.score - a.score);
    // other files first, then another moment of a file already offered
    const order = [seg0, ...pool.filter((s, k) => pool.findIndex((x) => x.itemId === s.itemId) === k && s.itemId !== seg0.itemId), ...pool.filter((s) => !(pool.findIndex((x) => x.itemId === s.itemId) === pool.indexOf(s) && s.itemId !== seg0.itemId))];
    const out = [];
    for (const s of order) {
      if (out.length >= 3) break;
      const t = this.coverT(A, s);
      if (out.some((c) => c.itemId === s.itemId && Math.abs(c.t - t) < 1.5)) continue;
      const c = { segId: s.id, itemId: s.itemId, t, key: s.id + '@' + t };
      let sb; try { sb = this.build(ctx, { hook, cover: c }); } catch (e) { Log.warn('cover_build', String(e && e.message || e)); continue; }
      if (!this.coverOk(sb, c, nat)) { Log.warn('cover_rejected', c.key); continue; }
      c.sb = sb; c.hookKey = this.hookKey(hook); out.push(c);
    }
    if (!out.length) out.push({ natural: true, key: 'nat' });
    return out;
  },
  hookKey(h) { return h ? (h.custom ? 'own:' : 'h:') + Copy.normHook(h.lines) : 'auto'; },
  sbFor(k) {
    const st = this.st, c = st.covers[k], hk = this.hookKey(st.hookSel);
    if (c.sb && c.hookKey === hk) return c.sb;
    const sb = c.natural ? this.build(st.ctx, { hook: st.hookSel }) : this.build(st.ctx, { hook: st.hookSel, cover: c });
    if (!c.natural && !this.coverOk(sb, c, st.nat)) Log.warn('cover_drift', c.key);
    c.sb = sb; c.hookKey = hk;
    return sb;
  },
  // 3 opening lines that are true of the opening shot (current first)
  hookOptions() {
    const st = this.st, sb = st.sb, ctx = st.ctx, t = this.hookOf(sb);
    if (!t) return [];
    const cur = { lines: [...sb.copy.hook], kind: sb.copy.hookKind || Copy.hookKind(sb.copy.hook, ctx.P0.angle), custom: !!sb.copy.hookCustom };
    if (RECIPES[ctx.recipe].fixedHook) return cur.custom ? [cur, { lines: [...COUNTDOWN_HOOK], kind: Copy.hookKind(COUNTDOWN_HOOK, ctx.P0.angle) }] : [cur];
    const cl = Narrative.classesIn(sb.beats, 0, t.f1);
    const room = t.f1 - t.f0;
    const readable = (h) => Math.round(Math.max(1.0, 0.35 + 0.06 * Copy.norm(h.join(' ')).length) * FPS) <= room;
    const recent = Variety.recentHooks(Variety.history());
    const seen = new Set([Copy.normHook(cur.lines)]);
    const rng = RNG.derive(ctx.P0.seed, 11);
    const tiers = [
      (ctx.copy0.hookAlts || []).map((h) => [h.hook, h.kind]),
      Copy.angleHooks(ctx.P0.angle).map((h) => [h, Copy.hookKind(h, ctx.P0.angle)]),
      RNG.shuffle(rng, PLAN_NEUTRAL).flatMap((a) => Copy.angleHooks(a).map((h) => [h, Copy.hookKind(h, a)])),
      RNG.shuffle(rng, Object.keys(ANGLES)).flatMap((a) => Copy.angleHooks(a).map((h) => [h, Copy.hookKind(h, a)])),
    ];
    const out = [cur];
    for (const tier of tiers) {
      for (const [h, k] of RNG.shuffle(rng, tier)) {
        if (out.length >= 3) break;
        const n = Copy.normHook(h);
        if (seen.has(n) || recent.includes(n) || !Copy.fits(k, cl) || !Copy.validHook(h, ctx.P0.facts) || !readable(h)) continue;
        seen.add(n); out.push({ lines: [...h], kind: k });
      }
    }
    return out;
  },
  // ---------- her own opening line ----------
  checkOwn(l1, l2) {
    const lines = [Copy.norm(l1), Copy.norm(l2)].filter(Boolean);
    if (!lines.length) return { ok: false, msg: 'כתבי לפחות שורה אחת' };
    const all = lines.join(' ');
    const g = Copy.guardText(all, OPTS.facts, { allowHash: true });
    if (!g.ok) {
      const w = g.bad[0];
      const isNum = /\d|₪|%/.test(w);
      const has = (re) => g.bad.some((x) => re.test(x));
      let why;
      if (isNum || has(/מחיר|שקל|ש"ח|הנח|מבצע|חינם/)) why = 'מחירים, מבצעים ומספרים לא נכנסים לטקסט על הסרטון – אפשר לכתוב אותם בכיתוב של הפוסט.';
      else if (has(/רפוא|בריא|נזק|מזיק|פוגע|כאב|כואב|אלרג|טבעיים|אמיתיים/)) why = 'מילים על בריאות, כאב או נזק לא נכנסות לסרטון – עדיף לדבר על המראה והתחושה.';
      else if (has(/שבוע|חודש|שנה|שנים|שעה|שעות|דקה|דקות|ימים|יומיים/)) why = 'הבטחות של זמן (שבוע, חודש…) לא נכנסות לסרטון – אצל כל לקוחה זה שונה.';
      else why = 'הבטחות כמו "מובטח" או "הכי טוב" לא נכנסות לסרטון – עדיף לתת לתוצאה לדבר.';
      return { ok: false, msg: `${isNum ? 'המספר' : 'המילה'} "${w}": ${why}` };
    }
    for (const st of ['hook', 'calmHook', 'cineHook']) {
      const L = TextLayout.layout(lines, st, SAFE.maxW);
      const font = TEXT_STYLES[st].font(L.size);
      if (L.lines.some((l) => TextLayout.measure(l, font, TEXT_STYLES[st]) > SAFE.maxW + 0.5)) return { ok: false, msg: 'השורה ארוכה מדי לרוחב הסרטון – נסי לקצר, או להעביר כמה מילים לשורה השנייה.' };
    }
    return { ok: true, lines };
  },
  loadOwn() { const v = Store.get(KEY_OWN, null); return v && Array.isArray(v.lines) ? v.lines.slice(0, 2).map(String) : null; },
  saveOwn(lines) { Store.set(KEY_OWN, { lines }); },
  // ---------- state ----------
  // called by the pipeline with the storyboard it built; returns the storyboard to use (cover candidate #1)
  init(ctx, nat) {
    const st = { ctx, nat, covers: [], coverIdx: 0, hookSel: null, hookOpts: null, sb: nat };
    if (OPTS.customHook) {
      const c = this.checkOwn(OPTS.customHook[0] || '', OPTS.customHook[1] || '');
      if (c.ok) st.hookSel = { lines: c.lines, kind: 'neutral', custom: true }; else OPTS.customHook = null;
    }
    this.st = st;
    if (this.prefCover && this.prefCover.A !== ctx.A) this.prefCover = null;
    st.covers = this.coverCands(ctx, st.hookSel ? this.build(ctx, { hook: st.hookSel }) : nat, st.hookSel);
    if (st.hookSel) st.nat = st.covers[0].sb || this.build(ctx, { hook: st.hookSel });
    const k = this.prefCover ? st.covers.findIndex((c) => c.segId && c.segId === this.prefCover.segId) : -1;
    st.coverIdx = TESTMODE.active && OPTS.coverIdx != null ? clamp(OPTS.coverIdx, 0, st.covers.length - 1) : Math.max(0, k);
    st.sb = this.sbFor(st.coverIdx);
    st.hookOpts = this.hookOptions();
    return st.sb;
  },
  chooseCover(k) {
    const st = this.st; if (!st || k === st.coverIdx || !st.covers[k]) return;
    // the line on screen stays (the builder swaps it only when it is not true of the new opening shot)
    if (!st.hookSel) st.hookSel = { lines: [...st.sb.copy.hook], kind: st.sb.copy.hookKind || Copy.hookKind(st.sb.copy.hook, st.ctx.P0.angle) };
    st.coverIdx = k; st.sb = this.sbFor(k);
    if (st.covers[k].segId) this.prefCover = { A: st.ctx.A, segId: st.covers[k].segId };
    // the opening shot may be another class now: keep the chosen line only while it is still true of it
    const opts = this.hookOptions();
    if (st.hookSel && !st.hookSel.custom && !opts.some((o) => Copy.normHook(o.lines) === Copy.normHook(st.hookSel.lines))) { st.hookSel = null; st.sb = this.sbFor(k); }
    st.hookOpts = this.hookOptions();
  },
  chooseHook(h) {
    const st = this.st; if (!st) return;
    st.hookSel = h || null;
    OPTS.customHook = h && h.custom ? [...h.lines] : null;
    st.sb = this.sbFor(st.coverIdx);
    if (!(h && h.custom)) { /* a suggested line: keep the option list stable */ const cur = st.hookOpts || []; if (!cur.some((o) => Copy.normHook(o.lines) === Copy.normHook(st.sb.copy.hook))) st.hookOpts = this.hookOptions(); }
    else st.hookOpts = this.hookOptions();
  },
  summary() {
    const st = this.st; if (!st) return null;
    const nm = (id) => (S.items.find((i) => i.id === id) || {}).name;
    return { coverIdx: st.coverIdx, covers: st.covers.map((c) => (c.natural ? { natural: true } : { segId: c.segId, item: nm(c.itemId), t: c.t })),
      hooks: (st.hookOpts || []).map((h) => ({ lines: h.lines, kind: h.kind || null, custom: !!h.custom })), hook: st.sb.copy.hook, hookCustom: !!st.sb.copy.hookCustom };
  },
  // ---------- rendering (serialised: the compositor is one object) ----------
  enqueue(fn) { const g = this.gen; const p = this.q.then(() => (g === this.gen ? fn() : null)).catch((e) => { if (g === this.gen) Log.err('E-PREVIEW', e); }); this.q = p; return p; },
  async idle() { this.gen++; this.stopPlay(); await this.q; try { Sources.release(); Compositor.teardown(); } catch (_) {} },
  async renderInto(canvas, sb, f) {
    const W = canvas.width, H = canvas.height;
    const sbS = { ...sb, W, H };
    Compositor.setup(sbS);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw codedErr('E-MEM', 'canvas');
    await Compositor.renderFrame(ctx, clamp(f, 0, sb.frames - 1));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  },
  // a frame of each beat where its texts are in (frame 0 for the opening: the cover)
  stillFrame(sb, i) {
    const b = sb.beats[i];
    if (i === 0) return 0;
    if (b.kind === 'endcard') return b.f1 - 2;
    const nx = sb.beats[i + 1], end = b.f1 - 1 - (nx && nx.tDur ? Math.ceil(nx.tDur / 2) : 0);
    let best = clamp(b.f0 + Math.round(0.55 * (b.f1 - b.f0)), b.f0, end), bn = -1;
    for (let f = b.f0 + Math.ceil((b.tDur || 0) / 2) + 6; f <= end; f += 3) {
      const n = b.texts.filter((t) => f >= t.f0 + 10 && f < t.f1 - 4).length;
      if (n > bn) { bn = n; best = f; }
    }
    return best;
  },
  async coverPng() {
    const sb = this.st && this.st.sb; if (!sb) return null;
    await this.idle();
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    try {
      await this.renderInto(c, sb, 0);
      return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
    } finally { try { Sources.release(); Compositor.teardown(); } catch (_) {} c.width = c.height = 0; }
  },
  // ---------- preview playback ----------
  stopPlay() { if (this.play) { clearTimeout(this.play.timer); this.play.on = false; } const p = $('pvPlay'); if (p) p.hidden = false; },
  startPlay() {
    const st = this.st; if (!st || !st.stills || S.screen !== 'plan') return;
    if (!this.play) this.play = { i: 0, on: false, timer: 0 };
    const pl = this.play; clearTimeout(pl.timer); pl.on = true; $('pvPlay').hidden = true;
    const sb = st.sb;
    const step = () => {
      if (!pl.on || S.screen !== 'plan' || st !== this.st || sb !== st.sb) return;
      if (document.hidden) { pl.timer = setTimeout(step, 400); return; }
      const i = pl.i % sb.beats.length, b = sb.beats[i];
      this.showStill(i);
      const ms = Math.max(350, (b.f1 - b.f0) / FPS * 1000);
      this.animBar(b.f0 / sb.frames, b.f1 / sb.frames, ms);
      pl.i = i + 1 >= sb.beats.length ? 0 : i + 1;
      pl.timer = setTimeout(step, i + 1 >= sb.beats.length ? ms + 700 : ms);
    };
    step();
  },
  animBar(a, b, ms) {
    const bar = $('pvBar'); if (!bar) return;
    bar.style.transition = 'none'; bar.style.width = (100 * a).toFixed(1) + '%'; void bar.offsetWidth;
    bar.style.transition = `width ${ms}ms linear`; bar.style.width = (100 * b).toFixed(1) + '%';
  },
  showStill(i) {
    const st = this.st, img = st && st.stills && st.stills[i]; if (!img) return;
    const c = $('pvCanvas'), x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    for (const [k, el] of [...document.querySelectorAll('#pvStrip .sb')].entries()) el.classList.toggle('on', k === i);
    const sb = st.sb; $('pvBeat').textContent = `${i + 1}/${sb.beats.length}`;
  },
};

// ---------------- plan screen UI ----------------
const PlanUI = {
  inited: false,
  init() {
    if (this.inited) return; this.inited = true;
    $('planGo').addEventListener('click', () => this.go());
    $('altBtn').addEventListener('click', () => this.another());
    $('editBtn').addEventListener('click', () => this.openOwn(true));
    $('ownBtn').addEventListener('click', () => this.openOwn(false));
    $('ownCancel').addEventListener('click', () => { $('ownBox').hidden = true; $('ownBtn').hidden = false; });
    $('ownSave').addEventListener('click', () => this.saveOwn());
    for (const id of ['own1', 'own2']) {
      $(id).addEventListener('input', () => this.countOwn());
      $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (id === 'own1') $('own2').focus(); else this.saveOwn(); } });
    }
    $('coverSave').addEventListener('click', () => this.saveCover());
    $('planBack').addEventListener('click', async () => { await Plan.idle(); UI.show('upload'); });
    $('pvBox').addEventListener('click', () => { if (Plan.play && Plan.play.on) Plan.stopPlay(); else Plan.startPlay(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.screen === 'plan' && Plan.play && Plan.play.on) Plan.startPlay(); });
  },
  busy(on, txt) {
    for (const id of ['planGo', 'altBtn', 'editBtn']) $(id).disabled = !!on;
    if (on) $('pvBusy').hidden = false;
    if (txt != null) $('pvBusyTxt').textContent = txt;
  },
  show() {
    this.init();
    const st = Plan.st; if (!st) return;
    UI.show('plan');
    this.buildAsk();
    $('ownBox').hidden = true; $('ownBtn').hidden = false; $('ownMsg').hidden = true; $('coverFallback').hidden = true;
    this.refresh(true);
  },
  sub() {
    const sb = Plan.st.sb;
    $('planSub').textContent = `${Math.round(sb.duration)} שניות · ${sb.beats.length} קטעים · ${RECIPE_HE[sb.recipe] || ''}`;
  },
  // re-render after any change; full = also the cover thumbnails
  refresh(full) {
    const st = Plan.st; if (!st) return;
    Plan.gen++; Plan.stopPlay(); if (Plan.play) Plan.play.i = 0;
    $('pvPlay').hidden = true; Plan.animBar(0, 0, 0);
    const sb = st.sb; st.stills = new Array(sb.beats.length).fill(null);
    this.sub();
    this.buildStrip(sb);
    this.buildHookTiles();
    if (full) this.buildCoverTiles();
    else this.markCovers();
    $('pvBusy').hidden = false; $('pvBusyTxt').textContent = 'מכינה תצוגה…';
    const pvx = $('pvCanvas').getContext('2d'); pvx.fillStyle = COLORS.cream; pvx.fillRect(0, 0, PV_W, 640);
    const my = Plan.gen;
    // 1) cover + every beat still, in order (the preview starts as soon as the cover is drawn)
    for (let i = 0; i < sb.beats.length; i++) {
      Plan.enqueue(async () => {
        const c = document.createElement('canvas'); c.width = PV_W; c.height = 640;
        await Plan.renderInto(c, sb, Plan.stillFrame(sb, i));
        if (my !== Plan.gen) return;
        st.stills[i] = c;
        const th = document.querySelector(`#pvStrip .sb[data-i="${i}"] canvas`); if (th) th.getContext('2d').drawImage(c, 0, 0, th.width, th.height);
        if (i === 0) { Plan.showStill(0); $('pvBusy').hidden = true; this.paintHookTileCurrent(c); }
        if (i === 1) { const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; if (!reduce) Plan.startPlay(); else $('pvPlay').hidden = false; }
      });
    }
    if (sb.beats.length === 1) Plan.enqueue(async () => { if (my === Plan.gen) Plan.startPlay(); });
    // 2) cover choices, 3) opening-line choices (each its own small render of frame 0)
    if (full) st.covers.forEach((c, k) => Plan.enqueue(async () => { const cv = document.querySelector(`#coverOpts .opt[data-k="${k}"] canvas`); if (!cv || my !== Plan.gen) return; await Plan.renderInto(cv, Plan.sbFor(k), 0); cv.parentNode.classList.remove('wait'); }));
    else Plan.enqueue(async () => { const cv = document.querySelector(`#coverOpts .opt[data-k="${st.coverIdx}"] canvas`); if (!cv || my !== Plan.gen) return; await Plan.renderInto(cv, st.sb, 0); });
    (st.hookOpts || []).forEach((h, k) => {
      if (Copy.normHook(h.lines) === Copy.normHook(sb.copy.hook)) return; // the current one is the cover still itself
      Plan.enqueue(async () => {
        const cv = document.querySelector(`#hookOpts .opt[data-k="${k}"] canvas`); if (!cv || my !== Plan.gen) return;
        const sbH = Plan.build(st.ctx, { hook: h, cover: st.covers[st.coverIdx].natural ? null : st.covers[st.coverIdx] });
        await Plan.renderInto(cv, sbH, 0); cv.parentNode.classList.remove('wait');
      });
    });
    Plan.enqueue(async () => { try { Sources.release(); Compositor.teardown(); } catch (_) {} });
  },
  paintHookTileCurrent(src) {
    const k = (Plan.st.hookOpts || []).findIndex((h) => Copy.normHook(h.lines) === Copy.normHook(Plan.st.sb.copy.hook));
    const cv = document.querySelector(`#hookOpts .opt[data-k="${k}"] canvas`); if (!cv) return;
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height); cv.parentNode.classList.remove('wait');
  },
  buildStrip(sb) {
    const box = $('pvStrip'); box.textContent = '';
    sb.beats.forEach((b, i) => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'sb'; el.dataset.i = i;
      const sec = ((b.f1 - b.f0) / FPS).toFixed(1);
      el.setAttribute('aria-label', `קטע ${i + 1} מתוך ${sb.beats.length}, ${sec} שניות`);
      const c = document.createElement('canvas'); c.width = 90; c.height = 160;
      const s = document.createElement('span'); s.textContent = sec + '״';
      el.append(c, s);
      el.addEventListener('click', () => { Plan.stopPlay(); if (Plan.play) Plan.play.i = i; Plan.showStill(i); const bar = $('pvBar'); bar.style.transition = 'none'; bar.style.width = (100 * b.f1 / sb.frames).toFixed(1) + '%'; });
      box.appendChild(el);
    });
  },
  tile(k, label, sel, ariaLabel) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'opt wait'; b.dataset.k = k;
    b.setAttribute('aria-pressed', sel ? 'true' : 'false'); if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
    const c = document.createElement('canvas'); c.width = TH_W; c.height = 384;
    const cx = c.getContext('2d'); cx.fillStyle = COLORS.blush; cx.fillRect(0, 0, TH_W, 384);
    b.appendChild(c);
    if (label) { const s = document.createElement('span'); s.className = 'cap'; s.textContent = label; b.appendChild(s); }
    return b;
  },
  buildHookTiles() {
    const st = Plan.st, box = $('hookOpts'); box.textContent = '';
    const opts = st.hookOpts || [];
    const curN = Copy.normHook(st.sb.copy.hook);
    opts.forEach((h, k) => {
      const txt = h.lines.join(' ');
      const sel = Copy.normHook(h.lines) === curN;
      const b = this.tile(k, h.custom ? '✍️ ' + txt : txt, sel, `פתיח: ${txt}${h.custom ? ' (הטקסט שלך)' : ''}`);
      b.addEventListener('click', () => this.pickHook(h));
      box.appendChild(b);
    });
    $('hookCard').hidden = !opts.length;
    $('ownActive').hidden = !(st.sb.copy.hookCustom);
  },
  buildCoverTiles() {
    const st = Plan.st, box = $('coverOpts'); box.textContent = '';
    st.covers.forEach((c, k) => {
      const b = this.tile(k, k === 0 ? 'מומלץ' : '', k === st.coverIdx, `תמונת שער ${k + 1}${k === 0 ? ' (מומלץ)' : ''}`);
      b.addEventListener('click', () => this.pickCover(k));
      box.appendChild(b);
    });
    $('coverHelp').textContent = st.covers.length > 1 ? 'זו התמונה הראשונה בריל, ומה שרואים בפרופיל. בחרי את הרגע הכי יפה:' : 'זו התמונה הראשונה בריל, ומה שרואים בפרופיל.';
  },
  markCovers() { for (const el of document.querySelectorAll('#coverOpts .opt')) el.setAttribute('aria-pressed', +el.dataset.k === Plan.st.coverIdx ? 'true' : 'false'); },
  pickHook(h) {
    const st = Plan.st; if (!st || S.running) return;
    if (Copy.normHook(h.lines) === Copy.normHook(st.sb.copy.hook) && !!h.custom === !!st.sb.copy.hookCustom) return;
    Plan.chooseHook(h.custom ? h : { lines: h.lines, kind: h.kind });
    this.refresh(true);
  },
  pickCover(k) {
    const st = Plan.st; if (!st || S.running || k === st.coverIdx) return;
    const before = Copy.normHook(st.sb.copy.hook);
    Plan.chooseCover(k);
    // a line that had to change for the new opening shot changes every thumbnail
    this.refresh(Copy.normHook(Plan.st.sb.copy.hook) !== before);
  },
  openOwn(fromEdit) {
    const st = Plan.st; if (!st) return;
    const cur = st.sb.copy.hookCustom ? st.sb.copy.hook : (Plan.loadOwn() || (fromEdit ? st.sb.copy.hook : null)) || ['', ''];
    $('own1').value = cur[0] || ''; $('own2').value = cur[1] || '';
    $('ownBox').hidden = false; $('ownBtn').hidden = true; $('ownMsg').hidden = true;
    this.countOwn();
    requestAnimationFrame(() => { try { $('hookCard').scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (_) {} $('own1').focus({ preventScroll: true }); });
  },
  countOwn() {
    for (const id of ['own1', 'own2']) {
      const n = Copy.words($(id).value).length, el = $(id + 'c');
      el.textContent = `${n}/${OWN_SOFT_WORDS} מילים`; el.classList.toggle('over', n > OWN_SOFT_WORDS);
    }
    const over = ['own1', 'own2'].some((id) => Copy.words($(id).value).length > OWN_SOFT_WORDS);
    $('ownTip').hidden = !over;
    $('ownMsg').hidden = true;
  },
  saveOwn() {
    const r = Plan.checkOwn($('own1').value, $('own2').value);
    if (!r.ok) { $('ownMsg').textContent = r.msg; $('ownMsg').hidden = false; return; }
    Plan.saveOwn(r.lines);
    $('ownBox').hidden = true; $('ownBtn').hidden = false;
    Plan.chooseHook({ lines: r.lines, kind: 'neutral', custom: true });
    this.refresh(true);
    UI.toast('הטקסט שלך בפתיח ✓');
  },
  async saveCover() {
    const btn = $('coverSave'); if (btn.disabled) return;
    btn.disabled = true;
    try {
      const blob = await Plan.coverPng();
      if (!blob) { UI.toast('לא הצלחתי ליצור את התמונה. נסי שוב.'); return; }
      await UI.saveFile(blob, Export.filename().replace(/\.mp4$/, '-cover.png'), 'image', $('coverFallback'));
    } finally { btn.disabled = false; this.refresh(false); }
  },
  // "מה זה – לפני או אחרי?": one row per file the analysis could not place, big taps, instant rebuild
  buildAsk() {
    const A = S.analysis, box = $('baAsk');
    const ids = (A && A.askIds) || [];
    box.hidden = !ids.length;
    const list = $('baAskList'); list.textContent = '';
    for (const id of ids) {
      const it = S.items.find((i) => i.id === id); if (!it) continue;
      const row = document.createElement('div'); row.className = 'askr';
      const side = S.side[id];
      if (side && side.thumbUrl) { const im = document.createElement('img'); im.src = side.thumbUrl; im.alt = it.kind === 'video' ? 'סרטון' : 'תמונה'; row.appendChild(im); }
      else { const ph = document.createElement('span'); ph.className = 'ph'; row.appendChild(ph); }
      const bt = document.createElement('div'); bt.className = 'askb';
      for (const [mark, label] of [['before', 'לפני'], ['after', 'אחרי']]) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.id = id; b.dataset.mark = mark;
        b.setAttribute('aria-pressed', String(it.mark === mark)); if (it.mark === mark) b.classList.add('on');
        b.addEventListener('click', () => this.answer(id, mark));
        bt.appendChild(b);
      }
      row.appendChild(bt); list.appendChild(row);
    }
  },
  async answer(id, mark) {
    if (S.running) return;
    const it = S.items.find((i) => i.id === id), A = S.analysis; if (!it || !A) return;
    it.mark = mark;
    const ai = A.items.find((i) => i.id === id); if (ai) ai.mark = mark;
    // re-place every shot with her answer (analysis and eye measurements are kept: this takes milliseconds)
    Categorize.heuristic(A, !!S.analysisAi);
    if (S.aiCls && Object.keys(S.aiCls).length) Categorize.mergeAI(A, S.aiCls);
    UI.renderGrid();
    this.buildAsk();
    await Plan.idle();
    this.busy(true, 'מסדרת את הריל…');
    // the same version with her answer (not a "new version": the last preview does not count as seen)
    S.planSeen = (S.planSeen || []).slice(0, -1);
    try { await Pipeline.start(true, { stage: 'plan', quick: true }); } finally { if (S.screen === 'plan') this.busy(false); }
  },
  async another() {
    if (S.running) return;
    await Plan.idle();
    this.busy(true, 'מכינה גרסה אחרת…');
    try { await Pipeline.start(true, { stage: 'plan', quick: true }); } finally { if (S.screen === 'plan') this.busy(false); }
  },
  async go() {
    if (S.running || !Plan.st) return;
    await Plan.idle();
    Pipeline.start(true, { stage: 'export', sb: Plan.st.sb });
  },
};
