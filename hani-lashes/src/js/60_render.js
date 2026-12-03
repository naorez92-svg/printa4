// ===================== 60 TEXT DRAW, FX, SOURCES, COMPOSITOR, GUARD, ENCODER =====================
const Text = {
  cache: new WeakMap(),
  prepare(block) {
    let pr = this.cache.get(block);
    if (pr) return pr;
    const st = TEXT_STYLES[block.style];
    const L = block.lay || TextLayout.layout(block.lines || block.text, block.style, block.maxW);
    const m = 48;
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(L.w + 2 * m); c.height = Math.ceil(L.h + 2 * m); return c; };
    let pill = null;
    if (st.pill) {
      pill = mk(); const px = pill.getContext('2d');
      px.fillStyle = st.pill.fill; roundRectPath(px, pill.width / 2 - L.w / 2, pill.height / 2 - L.h / 2, L.w, L.h, st.pill.r); px.fill();
      if (block.style === 'comment') {
        // speech-bubble tail (bottom right: the RTL reading start)
        const bx = pill.width / 2 + L.w / 2, by = pill.height / 2 + L.h / 2;
        px.beginPath(); px.moveTo(bx - 92, by - 2); px.lineTo(bx - 44, by - 2); px.lineTo(bx - 50, by + 26); px.closePath(); px.fill();
      }
    }
    const c = mk();
    const x = c.getContext('2d');
    const cx = c.width / 2, cy = c.height / 2;
    x.font = st.font(L.size);
    x.direction = st.ltr ? 'ltr' : 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = st.spacing ? st.spacing + 'px' : '0px';
    const n = L.lines.length;
    const lineInfo = [];
    const fill = { calm: COLORS.ink, calmHook: COLORS.ink, handle: COLORS.rose, label: COLORS.ink, wordmark: COLORS.ink, big: COLORS.gold, num: COLORS.ink,
      badge: COLORS.ink, badgeBig: COLORS.ink, comment: COLORS.ink, card: COLORS.ink, tagTruth: COLORS.ink }[block.style] || COLORS.cream;
    const SHADOWED = ['hook', 'word', 'cine', 'cineHook'];
    // cover hook: the last line sits on a highlighter band, so the blush accent word is used only on a separate first line
    const accent = block.style === 'hook' && !(block.cover && n === 1);
    for (let i = 0; i < n; i++) {
      const raw = L.lines[i];
      const line = st.ltr ? raw : bidiFix(raw);
      const ly = cy + (i - (n - 1) / 2) * L.lineH + (block.style === 'big' ? L.size * 0.04 : 0);
      const lw = x.measureText(line).width;
      lineInfo.push({ y: ly - cy, w: lw, raw });
      x.save();
      if (SHADOWED.includes(block.style)) { x.shadowColor = 'rgba(24,18,16,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 2; }
      if (block.style === 'big') { x.lineWidth = 12; x.strokeStyle = COLORS.ink; x.lineJoin = 'round'; x.strokeText(line, cx, ly); }
      if (block.style === 'wordmark') x.globalAlpha = 0.8;
      const words = raw.split(' ');
      if (accent && i === 0 && words.length >= 2) {
        // the last (logical) word of line 1 in blush; in RTL it is the left-most run
        const lastW = words[words.length - 1], preS = bidiFix(words.slice(0, -1).join(' '));
        x.textAlign = 'right'; x.fillStyle = COLORS.cream; x.fillText(preS, cx + lw / 2, ly);
        x.textAlign = 'left'; x.fillStyle = COLORS.blush; x.fillText(lastW, cx - lw / 2, ly);
      } else { x.fillStyle = fill; x.fillText(line, cx, ly); }
      x.restore();
    }
    if (block.style === 'cine' || block.style === 'cineHook') {
      // thin gold rules above and below the serif title
      x.strokeStyle = COLORS.gold; x.lineWidth = 2; x.globalAlpha = 0.9;
      for (const yy of [cy - L.h / 2 - 16, cy + L.h / 2 + 16]) { x.beginPath(); x.moveTo(cx - 60, yy); x.lineTo(cx + 60, yy); x.stroke(); }
      x.globalAlpha = 1;
    }
    pr = { canvas: c, pill, m, L, lines: lineInfo, font: st.font(L.size) };
    this.cache.set(block, pr);
    return pr;
  },
  blurOf(pr) {
    if (pr.blurC) return pr.blurC;
    const W = pr.canvas.width, H = pr.canvas.height;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W / 9)); c.height = Math.max(1, Math.round(H / 9));
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (pr.pill) x.drawImage(pr.pill, 0, 0, c.width, c.height);
    x.drawImage(pr.canvas, 0, 0, c.width, c.height);
    pr.blurC = c;
    return c;
  },
  // highlighter band behind the last line, growing right → left
  drawMarker(ctx, pr, block, p) {
    if (p <= 0) return;
    const ln = pr.lines[pr.lines.length - 1], lh = pr.L.lineH;
    const w = (ln.w + 24) * p, right = ln.w / 2 + 12;
    ctx.save();
    ctx.fillStyle = ['calm', 'calmHook'].includes(block.style) ? 'rgba(226,168,160,.78)' : 'rgba(190,110,112,.92)';
    roundRectPath(ctx, right - w, ln.y - lh * 0.02, w, lh * 0.42, lh * 0.12); ctx.fill();
    ctx.restore();
  },
  // draws block at frame f; returns bbox (1080 space) or null
  draw(ctx, block, f) {
    if (f < block.f0 || f >= block.f1) return null;
    const pr = this.prepare(block);
    const local = f - block.f0, remain = block.f1 - f;
    let alpha = 1, scale = 1, sy = 1, dy = 0, clip = null, blurMix = 0, split = null, markP = 0, letters = null;
    const W = pr.canvas.width, H = pr.canvas.height;
    // the opening hook must be fully readable on frame 0 (thumbnail / scroll-stopper): no entrance animation
    const a = (block.role === 'hook' || block.role === 'kicker' || block.role === 'badge') && block.f0 === 0 ? 'none' : block.anim;
    if (a === 'pop') {
      const p = local / 8;
      if (p < 1) { scale = p < 0.62 ? lerp(0.6, 1.08, Ease.outCubic(p / 0.62)) : lerp(1.08, 1.0, (p - 0.62) / 0.38); alpha = clamp(p * 2.5, 0, 1); }
    } else if (a === 'fade') alpha = clamp(local / 8, 0, 1);
    else if (a === 'wipeRTL') clip = { type: 'wipe', p: Ease.outCubic(clamp(local / 10, 0, 1)) };
    else if (a === 'typewriter') { clip = { type: 'type', chars: Math.floor(local / FPS * 22) + 1 }; alpha = clamp(local / 6, 0, 1); }
    else if (a === 'letters') letters = local / FPS * 30 + 1;
    else if (a === 'blurIn') { const e = Ease.outCubic(clamp(local / 12, 0, 1)); blurMix = 1 - e; scale = lerp(1.06, 1, e); alpha = clamp(local / 4, 0, 1); }
    else if (a === 'splitSlide') split = Ease.outCubic(clamp(local / 10, 0, 1));
    else if (a === 'marker') { alpha = clamp(local / 6, 0, 1); markP = Ease.inOutCubic(clamp((local - 4) / 12, 0, 1)); }
    else if (a === 'flip') sy = local < 8 ? Math.max(0.001, Ease.outBack(local / 8)) : 1;
    if (block.flipOut && remain < 8) sy = Math.max(0.001, Ease.outCubic(remain / 8));
    if (block.cover && ['hook', 'calmHook'].includes(block.style)) markP = 1;
    if (block.pulse && block.pulse.length && local >= 8) {
      let last = -1e9; for (const pf of block.pulse) if (pf <= f && pf > last) last = pf;
      const k = f - last; if (k >= 0 && k < 8) scale *= 1 + 0.06 * Math.pow(1 - k / 8, 2);
    }
    if (block.role === 'cta') { const p = clamp(local / 10, 0, 1); alpha = Ease.outCubic(p); dy = 30 * (1 - Ease.outCubic(p)); }
    if (block.role === 'handle' || block.role === 'chip') alpha = clamp(local / 10, 0, 1);
    if (!['cta', 'handle', 'chip'].includes(block.role) && !block.flipOut) alpha *= clamp(remain / 4, 0, 1);
    if (alpha <= 0.001) return null;
    if (block.scrim) {
      ctx.save(); ctx.globalAlpha = alpha;
      if (block.scrim === 'top') { const g = ctx.createLinearGradient(0, 200, 0, 560); g.addColorStop(0, 'rgba(24,18,16,.50)'); g.addColorStop(1, 'rgba(24,18,16,0)'); ctx.fillStyle = g; ctx.fillRect(0, 200, 1080, 360); }
      else { const g = ctx.createLinearGradient(0, 1160, 0, 1600); g.addColorStop(0, 'rgba(24,18,16,0)'); g.addColorStop(1, 'rgba(24,18,16,.50)'); ctx.fillStyle = g; ctx.fillRect(0, 1160, 1080, 440); }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(block.x, block.y + dy);
    ctx.scale(scale, scale * sy);
    if (clip && clip.type === 'wipe') { ctx.beginPath(); const w = W * clip.p; ctx.rect(W / 2 - w, -H / 2, w, H); ctx.clip(); }
    const base = ctx.globalAlpha;
    if (pr.pill) { ctx.globalAlpha = base * (split != null ? split : 1 - blurMix); ctx.drawImage(pr.pill, -W / 2, -H / 2); ctx.globalAlpha = base; }
    this.drawMarker(ctx, pr, block, markP);
    const band = (ln, pad) => [ln.y - pr.L.lineH / 2 - pad, pr.L.lineH + 2 * pad];
    if (clip && clip.type === 'type') {
      // typewriter: reveal line by line from the right edge (RTL) by the measured prefix width
      ctx.beginPath();
      let left = clip.chars; const x = mctx(); x.font = pr.font; x.direction = 'rtl';
      if ('letterSpacing' in x) x.letterSpacing = '0px';
      for (const ln of pr.lines) {
        const n = Math.min(ln.raw.length, Math.max(0, left)); left -= ln.raw.length + 1;
        if (n <= 0) break;
        const pw = n >= ln.raw.length ? ln.w + 16 : x.measureText(bidiFix(ln.raw.slice(0, n))).width;
        ctx.rect(ln.w / 2 + 8 - pw - 8, ln.y - pr.L.lineH / 2 - 6, pw + 8, pr.L.lineH + 12);
      }
      ctx.clip();
      ctx.drawImage(pr.canvas, -W / 2, -H / 2);
    } else if (letters != null) {
      // RTL letter-by-letter: settled letters solid, the newest one fading and rising into place
      const x = mctx(); x.font = pr.font; x.direction = 'rtl';
      if ('letterSpacing' in x) x.letterSpacing = '0px';
      let left = letters;
      for (const ln of pr.lines) {
        const n = ln.raw.length, k = Math.min(n, left); left -= n + 1;
        if (k <= 0) break;
        const k0 = Math.floor(k), fr = k - k0;
        const pw0 = k0 >= n ? ln.w + 16 : k0 > 0 ? x.measureText(bidiFix(ln.raw.slice(0, k0))).width : 0;
        const [y0, hh] = band(ln, 16);
        if (pw0 > 0) { ctx.save(); ctx.beginPath(); ctx.rect(ln.w / 2 - pw0, y0, pw0 + 16, hh); ctx.clip(); ctx.drawImage(pr.canvas, -W / 2, -H / 2); ctx.restore(); }
        if (k0 < n && fr > 0) {
          const pw1 = x.measureText(bidiFix(ln.raw.slice(0, k0 + 1))).width;
          ctx.save(); ctx.beginPath(); ctx.rect(ln.w / 2 - pw1, y0, pw1 - pw0, hh); ctx.clip();
          ctx.globalAlpha = base * fr; ctx.drawImage(pr.canvas, -W / 2, -H / 2 + 14 * (1 - fr)); ctx.restore();
        }
      }
    } else if (split != null) {
      // lines slide in from alternating sides
      pr.lines.forEach((ln, i) => {
        const [y0, hh] = band(ln, 14);
        const sy0 = clamp(H / 2 + y0, 0, H - 1), sh = Math.min(hh, H - sy0);
        const dx = (i % 2 === 0 ? 1 : -1) * 170 * (1 - split);
        ctx.globalAlpha = base * split;
        ctx.drawImage(pr.canvas, 0, sy0, W, sh, -W / 2 + dx, -H / 2 + sy0, W, sh);
      });
      ctx.globalAlpha = base;
    } else if (blurMix > 0.001) {
      const bc = this.blurOf(pr);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = base * blurMix; ctx.drawImage(bc, -W / 2, -H / 2, W, H);
      ctx.globalAlpha = base * (1 - blurMix); ctx.drawImage(pr.canvas, -W / 2, -H / 2);
    } else ctx.drawImage(pr.canvas, -W / 2, -H / 2);
    ctx.restore();
    return [r2(block.x - pr.L.w / 2), r2(block.y + dy - pr.L.h / 2), pr.L.w, pr.L.h];
  },
};

// ---------------- Guard ----------------
const Guard = {
  violations: [],
  checkDraw(d) {
    const fail = (why) => {
      const msg = `checkDraw: ${why} ${JSON.stringify({ layer: d.layer, fx: d.fx, z: d.z, src: [d.sx, d.sy, d.sw, d.sh], dst: [d.dw, d.dh], srcWH: [d.srcW, d.srcH] })}`;
      this.violations.push(msg);
      if (OPTS.strictGuard) throw codedErr('E-GUARD', msg);
      Log.warn('guard_draw', why);
      return false;
    };
    const sx = d.dw / d.sw, sy = d.dh / d.sh;
    if (!(Math.abs(sx - sy) / sx < 0.005)) return fail('non-uniform scale');
    if (d.layer === 'bgBlur') return true;
    const full = Math.abs(d.sx) <= 1 && Math.abs(d.sy) <= 1 && Math.abs(d.sw - d.srcW) <= 1 && Math.abs(d.sh - d.srcH) <= 1;
    if (full) return true;
    const bw = d.crop ? d.crop.w * d.srcW : d.srcW, bh = d.crop ? d.crop.h * d.srcH : d.srcH;
    if (d.crop && d.crop.w >= 0.94 - 1e-6 && d.crop.h >= 0.94 - 1e-6 && Math.abs(d.sw - bw) <= 1 && Math.abs(d.sh - bh) <= 1) return true;
    const ZFX = ['punchIn', 'kenBurns', 'zoomThrough', 'scaleIn'];
    if (d.fx && ZFX.includes(d.fx)) {
      const zEff = Math.max(bw / d.sw, bh / d.sh);
      const lim = d.fx === 'kenBurns' ? 1.06 : d.zMax;
      if (zEff <= lim + 0.005 && (!d.crop || (d.crop.w >= 0.94 - 1e-6 && d.crop.h >= 0.94 - 1e-6))) return true;
      return fail(`zoom ${zEff.toFixed(3)} > ${lim}`);
    }
    return fail('cropped source without zoom fx');
  },
  zoomFraction(sb) {
    let foot = 0, zoomed = 0;
    for (let f = 0; f < sb.frames; f++) {
      const b = sb.beats.find((x) => f >= x.f0 && f < x.f1);
      if (!b || b.kind === 'endcard' || b.layout === 'ba') continue;
      foot++;
      if (Compositor.zoomAt(b, f, b.sources[0]).z > 1.1) zoomed++;
    }
    return foot ? zoomed / foot : 0;
  },
  checkStoryboard(sb, A) {
    const warns = [];
    const items = Object.fromEntries(A.items.map((i) => [i.id, i]));
    for (const b of sb.beats) {
      if (b.kind === 'endcard') { if (b.sources.length) warns.push('endcard_has_footage'); continue; }
      if (!b.sources.length) throw codedErr('E-GUARD', 'beat without footage ' + b.key);
      for (const s of b.sources) {
        const it = items[s.itemId];
        if (!it || it.status !== 'ok') throw codedErr('E-GUARD', 'storyboard references a dropped item ' + s.itemId);
        if (it.kind === 'video' && (s.srcStart < 0 || s.srcEnd > it.duration + 1e-3)) throw codedErr('E-GUARD', 'source time outside the clip');
        if (s.speed && s.speed.from && (Math.min(s.speed.from, s.speed.to) < MIN_SPEED - 1e-6 || Math.max(s.speed.from, s.speed.to) > 2.5 + 1e-6)) throw codedErr('E-GUARD', 'speed outside 0.6..2.5');
        if (s.hold > 3) warns.push(`hold ${s.hold}f in ${b.key}`);
      }
    }
    // ≤30% of footage frames with z>1.1: soften the slow punch-ins, then the accents
    let zf = this.zoomFraction(sb);
    if (zf > 0.3) { for (const b of sb.beats) for (const fx of b.fx) if (fx.type === 'punchIn' && fx.mode === 'slow') fx.to = Math.min(fx.to, 1.1); zf = this.zoomFraction(sb); }
    if (zf > 0.3) { for (const b of sb.beats) b.fx = b.fx.filter((fx) => !(fx.type === 'punchIn' && fx.mode === 'accent')); zf = this.zoomFraction(sb); }
    if (zf > 0.3) warns.push('zoom_fraction ' + zf.toFixed(2));
    sb.zoomFraction = r3(zf);
    // final narrative guard (text ↔ shot, story order, repeats)
    const n = Narrative.enforce(sb, A); sb.narrative = n;
    for (const x of n.list) warns.push('narrative ' + x);
    return warns;
  },
  // re-run the copy guard right before render; violating strings are replaced by bank strings
  checkCopy(pack, req, rng) {
    const f = req.facts;
    if (!req.fixedHook && !Copy.validHook(pack.hook, f)) { pack.hook = Copy.bankHook(req.angle, rng, req.recentHooks); pack.hookKind = Copy.hookKind(pack.hook, req.angle); }
    if (!pack.hookKind) pack.hookKind = Copy.hookKind(pack.hook, req.angle);
    pack.kinds = pack.kinds || {};
    for (const sl of req.slots) {
      if (!pack.beats[sl.key] || !Copy.validBeat(pack.beats[sl.key], sl.maxWords, f)) { pack.beats[sl.key] = Copy.bankBeats({ ...req, slots: [sl] }, rng)[sl.key]; pack.kinds[sl.key] = null; }
      if (pack.beats[sl.key] && !pack.kinds[sl.key]) pack.kinds[sl.key] = Copy.kindOf(pack.beats[sl.key], sl.bank === 'myth' || sl.bank === 'truth' ? null : sl.bank);
    }
    if (!Copy.validCta(pack.cta, f)) pack.cta = BANK.cta[0];
    if (!Copy.validCaption(pack.caption, f)) pack.caption = Copy.caption(pack.hook, f, rng, null, req.recipe);
    return pack;
  },
};

// ---------------- Sources ----------------
// k < 1: the source is first drawn once into an intermediate canvas of k × its size (never below what the frame box
// needs at its largest zoom), and the compositor draws from that copy. Same k in the seek and the playback paths.
const Sources = {
  pool: [], stamp: 0,
  async frame(itemId, key, t, f, k = 1) {
    const side = S.side[itemId];
    const it = S.items.find((i) => i.id === itemId);
    if (it.kind === 'image') return { src: side.bitmap, w: side.bitmap.width, h: side.bitmap.height, scale: 1 };
    if (PB.active) { const r = await PB.frame(itemId, key, t, f, k); if (r) return r; }
    let e = this.pool.find((p) => p.key === key && p.itemId === itemId);
    if (!e) e = this.pool.find((p) => p.itemId === itemId && p.usedAt !== f);
    if (!e) {
      if (this.pool.length >= 2) {
        const victims = this.pool.filter((p) => p.usedAt !== f).sort((a, b) => a.lastUse - b.lastUse);
        const v = victims[0] || this.pool[0];
        v.handle.close(); if (v.c) v.c.width = v.c.height = 0; this.pool.splice(this.pool.indexOf(v), 1);
      }
      e = { itemId, key, handle: await Frames.openVideo(it), lastUse: 0, usedAt: -1, c: null, cAt: -2 };
      this.pool.push(e);
    }
    e.key = key; e.usedAt = f; e.lastUse = ++this.stamp;
    // a timed-out seek leaves the old frame on the element: wait longer once, then fail loudly instead of encoding it
    if (!(await e.handle.seekTo(t, 4000)) && !(await e.handle.seekTo(t, 12000))) throw codedErr('E-SEEK', `seek failed ${it.name}@${t.toFixed(2)}`);
    const hd = e.handle;
    if (k >= 1) return { src: hd.el, w: hd.w, h: hd.h, handle: hd, scale: 1 };
    const pw = Math.max(2, Math.round(hd.w * k)), ph = Math.max(2, Math.round(hd.h * k));
    if (!e.c) e.c = document.createElement('canvas');
    if (e.c.width !== pw || e.c.height !== ph) { e.c.width = pw; e.c.height = ph; e.cAt = -2; }
    if (e.cAt !== hd.presented || hd.presented < 0) { drawScaled(e.c, hd.el); e.cAt = hd.presented; }
    return { src: e.c, w: pw, h: ph, handle: hd, scale: pw / hd.w };
  },
  release() { for (const p of this.pool) { p.handle.close(); if (p.c) p.c.width = p.c.height = 0; } this.pool = []; },
};
function drawScaled(c, src) {
  const x = c.getContext('2d', { alpha: false });
  if (!x) throw codedErr('E-MEM', 'canvas memory exhausted'); // Safari returns null past its canvas memory cap
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
}

// ---------------- Compositor ----------------
const Compositor = {
  sb: null, layer: null, lctx: null, blur: {}, wipeDiv: {}, shadows: new Map(), drawLog: [], logOn: false, W: 1080, H: 1920, kCache: new WeakMap(),
  setup(sb) {
    this.sb = sb; this.W = sb.W; this.H = sb.H; this.blur = {}; this.drawLog = []; this.kCache = new WeakMap();
    if (!this.layer) { this.layer = document.createElement('canvas'); }
    this.layer.width = sb.W; this.layer.height = sb.H;
    this.lctx = this.layer.getContext('2d', { alpha: false });
  },
  teardown() {
    if (this.layer) { this.layer.width = this.layer.height = 0; this.layer = null; }
    if (this.storyC) { this.storyC.width = this.storyC.height = 0; this.storyC = null; this.storyBg = null; }
    for (const k in this.blur) { const b = this.blur[k]; b.a.width = b.a.height = b.b.width = b.b.height = 0; }
    this.blur = {}; this.shadows.clear();
  },
  // intermediate scale for a footage source: the box size × the largest zoom the beat (and its transitions) can use
  scaleOf(ref, beat) {
    let k = this.kCache.get(ref);
    if (k != null) return k;
    const it = S.items.find((i) => i.id === ref.itemId);
    if (!it || it.kind !== 'video' || !it.w) { this.kCache.set(ref, 1); return 1; }
    const sb = this.sb, S1 = sb.W / 1080;
    let zNeed = ref.align ? ref.align.z : 1;
    for (let f = Math.max(0, beat.f0 - 20); f < Math.min(sb.frames, beat.f1 + 20); f++) zNeed = Math.max(zNeed, this.zoomAt(beat, f, ref).z);
    const bi = sb.beats.indexOf(beat), nb = sb.beats[bi + 1];
    if (beat.tIn === 'zoomThrough' || (nb && nb.tIn === 'zoomThrough')) zNeed = Math.min(ref.zMax || 1, zNeed * 1.25); // zMul ≤ 1.25
    const crop = ref.mode === 'full' ? ref.crop : null;
    const cw = (crop ? crop.w : 1) * it.w, ch = (crop ? crop.h : 1) * it.h;
    k = zNeed * 1.03 * Math.max(ref.rect.w * S1 / cw, ref.rect.h * S1 / ch);
    // worth an extra copy when the source is much larger than the box (always for > 1080p sources)
    k = k < 0.75 || (it.w * it.h > 1920 * 1080 && k < 1) ? k : 1;
    this.kCache.set(ref, k);
    return k;
  },
  // which beats renderFrame draws at frame f (keep in sync with the switch in renderFrame)
  transitionAt(f) {
    const beats = this.sb.beats;
    let i = beats.findIndex((b) => f >= b.f0 && f < b.f1); if (i < 0) i = beats.length - 1;
    const cur = beats[i];
    let type = null, out = null, inn = null, p = 0;
    const nxt = beats[i + 1];
    if (nxt && nxt.tDur && nxt.tIn !== 'flash' && f >= nxt.f0 - nxt.tDur / 2) { type = nxt.tIn; out = cur; inn = nxt; p = (f - (nxt.f0 - nxt.tDur / 2)) / nxt.tDur; }
    else if (i > 0 && cur.tDur && cur.tIn !== 'flash' && f < cur.f0 + cur.tDur / 2) { type = cur.tIn; out = beats[i - 1]; inn = cur; p = (f - (cur.f0 - cur.tDur / 2)) / cur.tDur; }
    p = clamp(p, 0, 1);
    return { i, cur, type, out, inn, p };
  },
  beatsDrawnAt(f) {
    const { cur, type, out, inn, p } = this.transitionAt(f);
    if (!type) return [cur];
    if (type === 'crossfade' || type === 'zoomThrough') return [inn, out];
    if (type === 'dipToCream' || type === 'whip') return p < 0.5 ? [out] : [inn];
    if (type === 'push') return [out, inn];
    if (type === 'iris') return 1150 * Ease.outCubic(p) > 1 ? [out, inn] : [out];
    return [cur];
  },
  // the footage sources a beat draws at frame f, with their frame-provider keys
  refsFor(beat, f) {
    if (beat.kind === 'endcard') return [];
    if (beat.layout === 'ba') return beat.sources.map((ref) => ({ ref, key: beat.key + ':' + ref.role }));
    let ref = beat.sources[0];
    if (beat.sources.length > 1) ref = beat.sources.find((s) => f >= s.f0 && f < s.f1) || (f < beat.sources[0].f0 ? beat.sources[0] : beat.sources[beat.sources.length - 1]);
    return [{ ref, key: beat.key + ':' + beat.sources.indexOf(ref) }];
  },
  // the source frame index the frame-centre rule selects (logged for QA)
  srcF(ref, t) { const it = S.items.find((i) => i.id === ref.itemId); return it && it.kind === 'video' ? Math.floor(quantT(t, it.duration) * 30) : 0; },
  srcTimeAt(ref, beat, f) {
    if (ref.freeze || !ref.speed || (!ref.speed.from && !ref.speed.to)) return ref.srcStart;
    // lead: the first frames hold the start frame (the cover), then the clip plays
    const bf0 = (ref.f0 ?? beat.f0) + (ref.lead || 0), bf1 = ref.f1 ?? beat.f1;
    const D = Math.max(1, bf1 - bf0) / FPS; const tau = (f - bf0) / FPS;
    if (tau <= 0) return ref.srcStart;
    const { from, to } = ref.speed;
    const x = tau <= D ? from * tau + (to - from) * D * inOutCubicIntegral(tau / D) : from * D + (to - from) * D * 0.5 + to * (tau - D);
    return Math.min(ref.srcStart + x, ref.srcEnd);
  },
  zoomAt(beat, f, ref) {
    let z = 1, kind = null, centreP = 0;
    const zMax = ref ? ref.zMax : 1.25;
    for (const fx of beat.fx || []) {
      if (fx.type === 'punchIn') {
        let v = 1;
        if (fx.mode === 'slow') { const p = clamp((f - fx.f0) / Math.max(1, fx.f1 - fx.f0), 0, 1); v = lerp(fx.from, fx.to, p); }
        else {
          const pk = Math.min(fx.peak, zMax); const l = f - fx.f0;
          if (l < 0) v = 1; else if (l < fx.inF) v = 1 + (pk - 1) * Ease.outCubic(l / fx.inF);
          else if (l < fx.inF + fx.holdF) v = pk;
          else if (l < fx.inF + fx.holdF + fx.outF) v = pk - (pk - 1) * Ease.inOutCubic((l - fx.inF - fx.holdF) / fx.outF);
        }
        if (v > z) { z = v; kind = 'punchIn'; centreP = 1; }
      } else if (fx.type === 'kenBurns') {
        const p = clamp((f - fx.f0) / Math.max(1, fx.f1 - fx.f0), 0, 1);
        const v = Math.min(1.06, lerp(fx.from, fx.to, p));
        if (v > z) { z = v; kind = 'kenBurns'; centreP = p; }
        else if (!kind) { kind = 'kenBurns'; centreP = p; }
      }
    }
    // the 6 % Ken Burns drift is allowed on any source (the guard's own limit); zooms stay within the source's zMax
    return { z: Math.min(z, kind === 'kenBurns' ? Math.max(zMax, 1.06) : zMax), kind, centreP };
  },
  shakeAt(beat, f) {
    for (const fx of beat.fx || []) if (fx.type === 'shake') for (const fr of fx.frames) {
      const k = f - fr; if (k >= 0 && k < 6) { const a = 10 * (1 - k / 6) * (k % 2 ? -1 : 1); return [Math.cos(fx.dir) * a, Math.sin(fx.dir) * a]; }
    }
    return [0, 0];
  },
  shadowFor(w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    let c = this.shadows.get(key);
    if (c) return c;
    const pad = 90; c = document.createElement('canvas'); c.width = Math.ceil(w + 2 * pad); c.height = Math.ceil(h + 2 * pad);
    const x = c.getContext('2d');
    x.shadowColor = 'rgba(24,18,16,.35)'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.fillStyle = 'rgba(24,18,16,1)';
    roundRectPath(x, pad, pad, w, h, 36); x.fill();
    c.pad = pad; this.shadows.set(key, c);
    return c;
  },
  drawBlurBg(ctx, fr, key, f) {
    let b = this.blur[key];
    if (!b) { const a = document.createElement('canvas'); a.width = 54; a.height = 96; const bb = document.createElement('canvas'); bb.width = 108; bb.height = 192; b = this.blur[key] = { a, b: bb, at: -99 }; }
    if (b.at < 0 || f % 2 === 0 || Math.abs(f - b.at) > 1) {
      const ax = b.a.getContext('2d'); ax.imageSmoothingEnabled = true; ax.imageSmoothingQuality = 'high';
      const sc = Math.max(54 / fr.w, 96 / fr.h); const sw = 54 / sc, sh = 96 / sc;
      const d = { layer: 'bgBlur', srcW: fr.w, srcH: fr.h, sx: (fr.w - sw) / 2, sy: (fr.h - sh) / 2, sw, sh, dw: 54, dh: 96 };
      Guard.checkDraw(d);
      ax.drawImage(fr.src, d.sx, d.sy, sw, sh, 0, 0, 54, 96);
      const bx = b.b.getContext('2d'); bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high';
      bx.drawImage(b.a, 0, 0, 108, 192);
      b.at = f;
    }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(b.b, (1080 - 1080 * 1.08) / 2, (1920 - 1920 * 1.08) / 2, 1080 * 1.08, 1920 * 1.08);
    ctx.fillStyle = 'rgba(24,18,16,.42)'; ctx.fillRect(0, 0, 1080, 1920);
    const g = ctx.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, 'rgba(24,18,16,.25)'); g.addColorStop(0.5, 'rgba(24,18,16,0)'); g.addColorStop(1, 'rgba(24,18,16,.35)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
    ctx.restore();
    return { type: 'bgBlur' };
  },
  // draw one footage source into rect (card or full) with zoom/offset; returns log layer
  drawFootage(ctx, fr, ref, beat, f, o) {
    const zi = this.zoomAt(beat, f, ref);
    let z = zi.z, fxKind = zi.kind;
    if (o.zMul && o.zMul !== 1) { z = Math.min(ref.zMax, Math.max(z, z * o.zMul)); fxKind = 'zoomThrough'; }
    // eye-aligned split: a fixed framing on the eyes (within zMax), the beat's drift on top
    if (ref.align) { z = Math.min(ref.zMax, Math.max(z, ref.align.z * (fxKind === 'kenBurns' ? Math.min(z, 1.04) : 1))); if (z > 1.0001) fxKind = 'punchIn'; }
    const crop = ref.mode === 'full' ? ref.crop : null;
    const bx = crop ? crop.x * fr.w : 0, by = crop ? crop.y * fr.h : 0, bw = crop ? crop.w * fr.w : fr.w, bh = crop ? crop.h * fr.h : fr.h;
    const sw = bw / z, sh = bh / z;
    let cx = bx + bw / 2, cy = by + bh / 2;
    if (ref.focus && z > 1.0001) {
      const fx_ = ref.focus.x * fr.w + ref.focus.w * fr.w / 2, fy_ = ref.focus.y * fr.h + ref.focus.h * fr.h / 2;
      const p = fxKind === 'kenBurns' ? zi.centreP : 1;
      cx = lerp(cx, fx_, p); cy = lerp(cy, fy_, p);
    }
    const sx = clamp(cx - sw / 2, bx, bx + bw - sw), sy = clamp(cy - sh / 2, by, by + bh - sh);
    let r = { ...ref.rect };
    for (const fx of beat.fx || []) if (fx.type === 'scaleIn' && (fx.target === 'main' || fx.target === ref.role)) {
      const p = clamp((f - fx.f0) / Math.max(1, fx.f1 - fx.f0), 0, 1); const s = lerp(fx.from, 1, Ease.outCubic(p));
      if (s !== 1) { r = { x: r.x + r.w * (1 - s) / 2, y: r.y + r.h * (1 - s) / 2, w: r.w * s, h: r.h * s }; if (!fxKind) fxKind = 'scaleIn'; }
    }
    if (ref.mode === 'card') for (const fx of beat.fx || []) if (fx.type === 'pulse') {
      // beat-synced bump of the framed card (the whole clip stays visible)
      let last = -1e9; for (const pf of fx.frames) if (pf <= f && pf > last) last = pf;
      const k = f - last;
      if (k >= 0 && k < 7) { const s = 1 + 0.022 * Math.pow(1 - k / 7, 2); r = { x: r.x - r.w * (s - 1) / 2, y: r.y - r.h * (s - 1) / 2, w: r.w * s, h: r.h * s }; if (!fxKind) fxKind = 'scaleIn'; }
    }
    const [shx, shy] = o.noShake ? [0, 0] : this.shakeAt(beat, f);
    r.x += shx + (o.offX || 0); r.y += shy;
    const d = { layer: ref.mode, mode: ref.mode, srcW: fr.w, srcH: fr.h, sx, sy, sw, sh, dx: r.x, dy: r.y, dw: r.w, dh: r.h, fx: z > 1.0001 ? fxKind : (fxKind === 'scaleIn' ? 'scaleIn' : null), z, zMax: ref.zMax, crop };
    let ok = Guard.checkDraw(d);
    if (!ok) { d.sx = 0; d.sy = 0; d.sw = fr.w; d.sh = fr.h; if (crop) { d.sx = bx; d.sy = by; d.sw = bw; d.sh = bh; } }
    const ghosts = o.ghost ? 4 : 0;
    if (ref.mode === 'card') {
      const sh_ = this.shadowFor(ref.rect.w, ref.rect.h);
      const k = r.w / ref.rect.w;
      ctx.save(); ctx.globalAlpha *= 0.9;
      ctx.drawImage(sh_, r.x - sh_.pad * k, r.y - sh_.pad * k, sh_.width * k, sh_.height * k);
      ctx.restore();
      for (let g = ghosts; g >= 0; g--) {
        ctx.save();
        if (g > 0) ctx.globalAlpha *= 0.25;
        const gx = g * 40 * Math.sign(o.offX || 1) * -1;
        roundRectPath(ctx, r.x + gx, r.y, r.w, r.h, 36 * k); ctx.clip();
        ctx.drawImage(fr.src, d.sx, d.sy, d.sw, d.sh, r.x + gx, r.y, r.w, r.h);
        ctx.restore();
      }
      ctx.save();
      roundRectPath(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 36 * k - 1.5);
      ctx.lineWidth = 3; ctx.strokeStyle = COLORS.gold; ctx.stroke();
      roundRectPath(ctx, r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7, 36 * k - 3.5);
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
      for (const fx of beat.fx || []) if (fx.type === 'shimmer') {
        // light sweep travelling along the gold frame, right → left
        const p = (f - fx.f0) / fx.dur;
        if (p <= 0 || p >= 1) continue;
        const g = ctx.createLinearGradient(r.x + r.w * 1.25, r.y, r.x - r.w * 0.25, r.y + r.h);
        const c0 = 'rgba(255,246,228,0)', c1 = 'rgba(255,246,228,.95)';
        g.addColorStop(clamp(p - 0.1, 0, 1), c0); g.addColorStop(p, c1); g.addColorStop(clamp(p + 0.1, 0, 1), c0);
        roundRectPath(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 36 * k - 1.5);
        ctx.lineWidth = 6; ctx.strokeStyle = g; ctx.stroke();
      }
      ctx.restore();
    } else {
      for (let g = ghosts; g >= 0; g--) {
        ctx.save(); if (g > 0) ctx.globalAlpha *= 0.25;
        const gx = g * 40 * Math.sign(o.offX || 1) * -1;
        ctx.drawImage(fr.src, d.sx, d.sy, d.sw, d.sh, r.x + gx, r.y, r.w, r.h);
        ctx.restore();
      }
    }
    return { type: ref.mode, itemId: ref.itemId, srcT: null, srcRect: [r2(d.sx / (fr.scale || 1)), r2(d.sy / (fr.scale || 1)), r2(d.sw / (fr.scale || 1)), r2(d.sh / (fr.scale || 1))], dstRect: [r2(r.x), r2(r.y), r2(r.w), r2(r.h)], z: r3(z), mode: ref.mode, fx: d.fx };
  },
  async drawBeat(ctx, beat, f, o = {}) {
    const layers = [];
    if (beat.kind === 'endcard') { this.drawEnd(ctx, beat, f, layers); return layers; }
    if (beat.layout === 'ba') {
      const frs = [];
      for (const { ref, key } of this.refsFor(beat, f)) frs.push(await Sources.frame(ref.itemId, key, this.srcTimeAt(ref, beat, f), f, this.scaleOf(ref, beat)));
      const after = frs[1];
      layers.push(this.drawBlurBg(ctx, after, beat.key, f));
      if (beat.kind === 'ba_wipe') {
        const ref = beat.sources[1], refB = beat.sources[0];
        const p = Ease.inOutCubic(clamp((f - beat.wipe.f0) / Math.max(1, beat.wipe.f1 - beat.wipe.f0), 0, 1));
        const r = ref.rect; const divX = r.x + r.w * (1 - p);
        // before (whole card), then after revealed right of the divider (moving right → left)
        const lb = this.drawFootage(ctx, frs[0], refB, beat, f, { ...o, noShake: true }); lb.srcT = r3(this.srcTimeAt(refB, beat, f)); lb.srcF = this.srcF(refB, this.srcTimeAt(refB, beat, f)); layers.push(lb);
        ctx.save(); ctx.beginPath(); ctx.rect(divX, 0, 1080 - divX, 1920); ctx.clip();
        const la = this.drawFootage(ctx, frs[1], ref, beat, f, { ...o, noShake: true }); la.srcT = r3(this.srcTimeAt(ref, beat, f)); la.srcF = this.srcF(ref, this.srcTimeAt(ref, beat, f)); layers.push(la);
        ctx.restore();
        if (p > 0 && p < 1) { ctx.fillStyle = COLORS.gold; ctx.fillRect(divX - 2, r.y, 4, r.h); }
        this.wipeDiv[beat.key] = divX;
      } else {
        beat.sources.forEach((ref, k) => { const l = this.drawFootage(ctx, frs[k], ref, beat, f, o); l.srcT = r3(this.srcTimeAt(ref, beat, f)); l.srcF = this.srcF(ref, this.srcTimeAt(ref, beat, f)); layers.push(l); });
      }
      return layers;
    }
    const { ref, key } = this.refsFor(beat, f)[0];
    const t = this.srcTimeAt(ref, beat, f);
    const fr = await Sources.frame(ref.itemId, key, t, f, this.scaleOf(ref, beat));
    if (ref.mode === 'card') layers.push(this.drawBlurBg(ctx, fr, beat.key + ':' + beat.sources.indexOf(ref) + (o.layerTag || ''), f));
    const l = this.drawFootage(ctx, fr, ref, beat, f, o); l.srcT = r3(t); l.srcF = this.srcF(ref, t);
    layers.push(l);
    return layers;
  },
  drawEnd(ctx, beat, f, layers) {
    const local = Math.max(0, f - beat.f0);
    ctx.save();
    ctx.fillStyle = COLORS.cream; ctx.fillRect(0, 0, 1080, 1920);
    const g = ctx.createRadialGradient(540, 760, 0, 540, 760, 760);
    g.addColorStop(0, 'rgba(226,168,160,.18)'); g.addColorStop(1, 'rgba(226,168,160,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
    // procedural light leak (end card only, ≤10%)
    ctx.globalCompositeOperation = 'screen';
    const ph = local / 60;
    for (const [x0, y0, rr, col] of [[200 + 160 * ph, 300, 520, '255,214,170'], [900 - 120 * ph, 1500, 600, '255,190,170']]) {
      const lg = ctx.createRadialGradient(x0, y0, 0, x0, y0, rr); lg.addColorStop(0, `rgba(${col},.10)`); lg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = lg; ctx.fillRect(0, 0, 1080, 1920);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (Assets.logo) {
      const p = clamp(local / 14, 0, 1);
      const s = lerp(0.6, 1.0, Ease.outBack(p));
      ctx.globalAlpha = clamp(local / 8, 0, 1);
      const sz = 480 * s;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(Assets.logo, 540 - sz / 2, 760 - sz / 2, sz, sz);
      layers.push({ type: 'logo', dstRect: [r2(540 - sz / 2), r2(760 - sz / 2), r2(sz), r2(sz)] });
      ctx.globalAlpha = 1;
      if (local < 20) { ctx.beginPath(); ctx.arc(540, 760, 255 + 30 * (local / 20), 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = COLORS.gold; ctx.globalAlpha = 1 - local / 20; ctx.stroke(); ctx.globalAlpha = 1; }
    }
    ctx.restore();
  },
  // story recipe: the reel frame (f + story.f0) drawn as a card in the top three quarters, the bottom quarter left empty
  async renderStory(ctx, f) {
    const sb = this.sb, S1 = sb.W / 1080;
    if (!this.storyC) { this.storyC = document.createElement('canvas'); this.storyBg = [document.createElement('canvas'), document.createElement('canvas')]; this.storyBg[0].width = 54; this.storyBg[0].height = 96; this.storyBg[1].width = 108; this.storyBg[1].height = 192; }
    const sc = this.storyC; if (sc.width !== sb.W || sc.height !== sb.H) { sc.width = sb.W; sc.height = sb.H; }
    const sx = sc.getContext('2d', { alpha: false }); if (!sx) throw codedErr('E-MEM', 'canvas');
    this.inStory = true;
    let r; try { r = await this.renderFrame(sx, f + sb.story.f0); } finally { this.inStory = false; }
    const [a, b] = this.storyBg;
    const ax = a.getContext('2d'); ax.imageSmoothingEnabled = true; ax.imageSmoothingQuality = 'high'; ax.drawImage(sc, 0, 0, 54, 96);
    const bx = b.getContext('2d'); bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high'; bx.drawImage(a, 0, 0, 108, 192);
    ctx.setTransform(S1, 0, 0, S1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(b, -43, -77, 1166, 2074);
    ctx.fillStyle = 'rgba(24,18,16,.5)'; ctx.fillRect(0, 0, 1080, 1920);
    // the empty bottom quarter (IG link / message sticker) a little calmer still
    const gz = ctx.createLinearGradient(0, STORY_CLEAR - 80, 0, 1920); gz.addColorStop(0, 'rgba(24,18,16,0)'); gz.addColorStop(1, 'rgba(24,18,16,.35)');
    ctx.fillStyle = gz; ctx.fillRect(0, STORY_CLEAR - 80, 1080, 1920 - STORY_CLEAR + 80);
    ctx.restore();
    const w = 1080 * STORY_K, h = 1920 * STORY_K, x = (1080 - w) / 2, y = STORY_Y;
    const shd = this.shadowFor(w, h);
    ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(shd, x - shd.pad, y - shd.pad); ctx.restore();
    ctx.save(); roundRectPath(ctx, x, y, w, h, 34); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sc, 0, 0, sc.width, sc.height, x, y, w, h);
    ctx.restore();
    ctx.save(); roundRectPath(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 32.5); ctx.lineWidth = 3; ctx.strokeStyle = COLORS.gold; ctx.stroke(); ctx.restore();
    return r;
  },
  async renderFrame(ctx, f) {
    if (this.sb.story && !this.inStory) return this.renderStory(ctx, f);
    const sb = this.sb, S1 = sb.W / 1080;
    ctx.setTransform(S1, 0, 0, S1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = COLORS.cream; ctx.fillRect(0, 0, 1080, 1920);
    const beats = sb.beats;
    const { cur, type, out, inn, p } = this.transitionAt(f);
    let layers = [];
    const L = this.lctx;
    const layerDraw = async (beat, o) => { L.setTransform(S1, 0, 0, S1, 0, 0); L.globalAlpha = 1; L.fillStyle = COLORS.cream; L.fillRect(0, 0, 1080, 1920); return this.drawBeat(L, beat, f, { ...o, layerTag: '#L' }); };
    const blit = (a) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(this.layer, 0, 0); ctx.restore(); };
    if (!type) layers = await this.drawBeat(ctx, cur, f);
    else if (type === 'crossfade') { layers = await this.drawBeat(ctx, inn, f); layers = layers.concat(await layerDraw(out, {})); blit(1 - p); }
    else if (type === 'dipToCream') {
      if (p < 0.5) layers = await this.drawBeat(ctx, out, f); else layers = await this.drawBeat(ctx, inn, f);
      ctx.save(); ctx.globalAlpha = p < 0.5 ? 2 * p : 2 * (1 - p); ctx.fillStyle = COLORS.cream; ctx.fillRect(0, 0, 1080, 1920); ctx.restore();
    } else if (type === 'zoomThrough') {
      const e = Ease.inOutCubic(p);
      layers = await this.drawBeat(ctx, inn, f, { zMul: lerp(1.15, 1, e) });
      layers = layers.concat(await layerDraw(out, { zMul: lerp(1, 1.25, e) }));
      blit(1 - e);
    } else if (type === 'whip') {
      if (p < 0.5) layers = await this.drawBeat(ctx, out, f, { offX: 300 * Ease.inOutCubic(p * 2), ghost: true });
      else layers = await this.drawBeat(ctx, inn, f, { offX: -300 * (1 - Ease.inOutCubic((p - 0.5) * 2)), ghost: true });
    } else if (type === 'push') {
      // vertical push: the old shot leaves upward, the new one comes up from below
      const e = Ease.inOutCubic(p);
      ctx.save(); ctx.translate(0, -1920 * e); layers = await this.drawBeat(ctx, out, f, { noShake: true }); ctx.restore();
      ctx.save(); ctx.translate(0, 1920 * (1 - e)); layers = layers.concat(await this.drawBeat(ctx, inn, f, { noShake: true, layerTag: '#P' })); ctx.restore();
    } else if (type === 'iris') {
      // circular reveal from the centre of the frame, with a thin gold ring on its edge
      const e = Ease.outCubic(p), R = 1150 * e;
      layers = await this.drawBeat(ctx, out, f);
      if (R > 1) {
        ctx.save(); ctx.beginPath(); ctx.arc(540, 880, R, 0, Math.PI * 2); ctx.clip();
        layers = layers.concat(await this.drawBeat(ctx, inn, f, { layerTag: '#I' }));
        ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.arc(540, 880, R, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = COLORS.gold; ctx.globalAlpha = 1 - e * e; ctx.stroke(); ctx.restore();
      }
    } else layers = await this.drawBeat(ctx, cur, f);
    // fast-forward sign on sped-up beats
    const ffBeat = !type && (cur.fx || []).some((x) => x.type === 'ff') ? cur : null;
    if (ffBeat) {
      const ref = ffBeat.sources.find((x) => (x.f0 == null || (f >= x.f0 && f < x.f1))) || ffBeat.sources[0];
      const r = ref.mode === 'card' ? ref.rect : { x: 60, y: 240, w: 960 };
      const x0 = r.x + 44, y0 = r.y + 40, sz = 34;
      ctx.save(); ctx.globalAlpha = (f - ffBeat.f0) % 20 < 14 ? 0.95 : 0.55;
      ctx.shadowColor = 'rgba(24,18,16,.5)'; ctx.shadowBlur = 10; ctx.fillStyle = COLORS.cream;
      for (const ox of [0, sz * 0.9]) { ctx.beginPath(); ctx.moveTo(x0 + ox, y0); ctx.lineTo(x0 + ox + sz, y0 + sz / 2 + 2); ctx.lineTo(x0 + ox, y0 + sz + 4); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    // cinematic letterbox (never over the footage; leaves with the end card)
    if (sb.letterbox) {
      let la = 1;
      if (cur.kind === 'endcard' && !type) la = 0;
      else if (inn && inn.kind === 'endcard') la = 1 - p;
      else if (cur.kind === 'endcard') la = 0;
      if (la > 0.001) {
        const { top, bottom } = sb.letterbox;
        ctx.save(); ctx.globalAlpha = la; ctx.fillStyle = 'rgba(24,18,16,.94)';
        ctx.fillRect(0, 0, 1080, top); ctx.fillRect(0, bottom, 1080, 1920 - bottom);
        ctx.fillStyle = 'rgba(205,168,110,.55)'; ctx.fillRect(0, top - 2, 1080, 2); ctx.fillRect(0, bottom, 1080, 2);
        ctx.restore();
      }
    }
    // texts (+ scrims) of every beat that is visible now
    const texts = [];
    for (const b of beats) for (const tb of b.texts || []) {
      if (f < tb.f0 || f >= tb.f1) continue;
      if (tb.role === 'label' && b.kind === 'ba_wipe') {
        const div = this.wipeDiv[b.key] ?? 1080; const right = tb.x + tb.lay.w / 2 + 10;
        if (tb.which === 'before' && div < right) continue; // the divider passed the label: that area now shows "after"
        if (tb.which === 'after' && div >= right) continue;
      }
      if ((tb.role === 'label' || tb.role === 'cta' || tb.role === 'handle' || tb.role === 'chip') && !(b === cur || b === inn || b === out)) continue;
      const bb = Text.draw(ctx, tb, f);
      if (bb) texts.push({ role: tb.role, str: tb.text, bbox: bb });
    }
    // overlays: flash, progress bar
    const fx = [];
    for (const b of beats) if (b.tIn === 'flash' && f >= b.f0 - 3 && f < b.f0 + 3) {
      const a = 0.85 * (1 - Math.abs(f + 0.5 - b.f0) / 3);
      ctx.save(); ctx.globalAlpha = clamp(a, 0, 0.85); ctx.fillStyle = '#FFF8F3'; ctx.fillRect(0, 0, 1080, 1920); ctx.restore(); fx.push('flash');
    }
    if (type) fx.push(type);
    for (const b of beats) for (const fr of b.flashes || []) if (f >= fr && f < fr + 2) {
      ctx.save(); ctx.globalAlpha = 0.38 * (1 - (f - fr) / 2); ctx.fillStyle = '#FFF8F3'; ctx.fillRect(0, 0, 1080, 1920); ctx.restore(); fx.push('beatFlash');
    }
    if (sb.progressBar) { ctx.fillStyle = COLORS.gold; ctx.fillRect(0, 0, 1080 * (f + 1) / sb.frames, 6); fx.push('progressBar'); }
    if (sb.dots && cur.kind !== 'endcard') {
      // progress dots: one per section, the current one a wide gold pill (RTL: first on the right)
      const n = sb.dots.length; let k = 0; for (let j = 0; j < n; j++) if (f >= sb.dots[j]) k = j;
      const gap = 30, wide = 34, tot = (n - 1) * gap + wide; let x = 540 + tot / 2;
      ctx.save(); ctx.shadowColor = 'rgba(24,18,16,.45)'; ctx.shadowBlur = 6;
      for (let j = 0; j < n; j++) {
        const w = j === k ? wide : 12;
        ctx.fillStyle = j === k ? COLORS.gold : j < k ? 'rgba(251,242,237,.95)' : 'rgba(251,242,237,.55)';
        roundRectPath(ctx, x - w, 194, w, 12, 6); ctx.fill();
        x -= w + gap - 12;
      }
      ctx.restore(); fx.push('dots');
    }
    if (this.logOn && (f % 15 === 0 || OPTS.logAllFrames || beats.some((b) => f === b.f0 || f === b.f1 - 1))) {
      this.drawLog.push({ f, t: r3(f / FPS), beat: cur.key, layers, text: texts, fx });
    }
    return { layers, texts };
  },
};

// ---------------- Export ----------------
const Export = {
  filename() {
    const d = new Date(); const p = (n) => String(n).padStart(2, '0');
    return `hani-reel-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.mp4`;
  },
  async save(blob, filename) {
    const dl = S.downloads;
    if (!dl) return { status: 'no_downloads' };
    try { return await dl.save({ filename, data: blob }); }
    catch (e) { return { status: 'error', code: (e && e.code) || 'unavailable' }; }
  },
};
