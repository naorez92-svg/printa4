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
    }
    const c = mk();
    const x = c.getContext('2d');
    const cx = c.width / 2, cy = c.height / 2;
    x.font = st.font(L.size);
    x.direction = st.ltr ? 'ltr' : 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = st.spacing ? st.spacing + 'px' : '0px';
    const n = L.lines.length;
    const lineInfo = [];
    const fill = { calm: COLORS.ink, calmHook: COLORS.ink, handle: COLORS.rose, label: COLORS.ink, wordmark: COLORS.ink, big: COLORS.gold, num: COLORS.ink }[block.style] || COLORS.cream;
    for (let i = 0; i < n; i++) {
      const raw = L.lines[i];
      const line = st.ltr ? raw : bidiFix(raw);
      const ly = cy + (i - (n - 1) / 2) * L.lineH + (block.style === 'big' ? L.size * 0.04 : 0);
      const lw = x.measureText(line).width;
      lineInfo.push({ y: ly - cy, w: lw, raw });
      x.save();
      if (block.style === 'hook') { x.shadowColor = 'rgba(24,18,16,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 2; }
      if (block.style === 'big') { x.lineWidth = 12; x.strokeStyle = COLORS.ink; x.lineJoin = 'round'; x.strokeText(line, cx, ly); }
      if (block.style === 'wordmark') x.globalAlpha = 0.8;
      const words = raw.split(' ');
      if (block.style === 'hook' && i === 0 && words.length >= 2) {
        // the last (logical) word of line 1 in blush; in RTL it is the left-most run
        const lastW = words[words.length - 1], preS = bidiFix(words.slice(0, -1).join(' '));
        x.textAlign = 'right'; x.fillStyle = COLORS.cream; x.fillText(preS, cx + lw / 2, ly);
        x.textAlign = 'left'; x.fillStyle = COLORS.blush; x.fillText(lastW, cx - lw / 2, ly);
      } else { x.fillStyle = fill; x.fillText(line, cx, ly); }
      x.restore();
    }
    pr = { canvas: c, pill, m, L, lines: lineInfo, font: st.font(L.size) };
    this.cache.set(block, pr);
    return pr;
  },
  // draws block at frame f; returns bbox (1080 space) or null
  draw(ctx, block, f) {
    if (f < block.f0 || f >= block.f1) return null;
    const pr = this.prepare(block);
    const local = f - block.f0, remain = block.f1 - f;
    let alpha = 1, scale = 1, dy = 0, clip = null;
    const W = pr.canvas.width, H = pr.canvas.height;
    // the opening hook must be fully readable on frame 0 (thumbnail / scroll-stopper): no entrance animation
    const a = block.role === 'hook' && block.f0 === 0 ? 'none' : block.anim;
    if (a === 'pop') {
      const p = local / 8;
      if (p < 1) { scale = p < 0.62 ? lerp(0.6, 1.08, Ease.outCubic(p / 0.62)) : lerp(1.08, 1.0, (p - 0.62) / 0.38); alpha = clamp(p * 2.5, 0, 1); }
    } else if (a === 'fade') alpha = clamp(local / 8, 0, 1);
    else if (a === 'wipeRTL') clip = { type: 'wipe', p: Ease.outCubic(clamp(local / 10, 0, 1)) };
    else if (a === 'typewriter') { clip = { type: 'type', chars: Math.floor(local / FPS * 22) + 1 }; alpha = clamp(local / 6, 0, 1); }
    if (block.role === 'cta') { const p = clamp(local / 10, 0, 1); alpha = Ease.outCubic(p); dy = 30 * (1 - Ease.outCubic(p)); }
    if (block.role === 'handle' || block.role === 'chip') alpha = clamp(local / 10, 0, 1);
    if (!['cta', 'handle', 'chip'].includes(block.role)) alpha *= clamp(remain / 4, 0, 1);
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
    ctx.scale(scale, scale);
    if (clip && clip.type === 'wipe') { ctx.beginPath(); const w = W * clip.p; ctx.rect(W / 2 - w, -H / 2, w, H); ctx.clip(); }
    if (pr.pill) ctx.drawImage(pr.pill, -W / 2, -H / 2);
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
    }
    ctx.drawImage(pr.canvas, -W / 2, -H / 2);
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
        if (s.speed && s.speed.from && (Math.min(s.speed.from, s.speed.to) < 0.75 - 1e-6 || Math.max(s.speed.from, s.speed.to) > 2.5 + 1e-6)) throw codedErr('E-GUARD', 'speed outside 0.75..2.5');
        if (s.hold > 3) warns.push(`hold ${s.hold}f in ${b.key}`);
      }
    }
    // ≤30% of footage frames with z>1.1: soften the slow punch-ins, then the accents
    let zf = this.zoomFraction(sb);
    if (zf > 0.3) { for (const b of sb.beats) for (const fx of b.fx) if (fx.type === 'punchIn' && fx.mode === 'slow') fx.to = Math.min(fx.to, 1.1); zf = this.zoomFraction(sb); }
    if (zf > 0.3) { for (const b of sb.beats) b.fx = b.fx.filter((fx) => !(fx.type === 'punchIn' && fx.mode === 'accent')); zf = this.zoomFraction(sb); }
    if (zf > 0.3) warns.push('zoom_fraction ' + zf.toFixed(2));
    sb.zoomFraction = r3(zf);
    return warns;
  },
  // re-run the copy guard right before render; violating strings are replaced by bank strings
  checkCopy(pack, req, rng) {
    const f = req.facts;
    if (!req.fixedHook && !Copy.validHook(pack.hook, f)) pack.hook = Copy.bankHook(req.angle, rng, req.recentHooks);
    for (const sl of req.slots) if (!pack.beats[sl.key] || !Copy.validBeat(pack.beats[sl.key], sl.maxWords, f)) pack.beats[sl.key] = Copy.bankBeats({ ...req, slots: [sl] }, rng)[sl.key];
    if (!Copy.validCta(pack.cta, f)) pack.cta = BANK.cta[0];
    if (!Copy.validCaption(pack.caption, f)) pack.caption = Copy.caption(pack.hook, f, rng);
    return pack;
  },
};

// ---------------- Sources ----------------
const Sources = {
  pool: [], stamp: 0,
  async frame(itemId, key, t, f) {
    const side = S.side[itemId];
    const it = S.items.find((i) => i.id === itemId);
    if (it.kind === 'image') return { src: side.bitmap, w: side.bitmap.width, h: side.bitmap.height };
    let e = this.pool.find((p) => p.key === key && p.itemId === itemId);
    if (!e) e = this.pool.find((p) => p.itemId === itemId && p.usedAt !== f);
    if (!e) {
      if (this.pool.length >= 2) {
        const victims = this.pool.filter((p) => p.usedAt !== f).sort((a, b) => a.lastUse - b.lastUse);
        const v = victims[0] || this.pool[0];
        v.handle.close(); this.pool.splice(this.pool.indexOf(v), 1);
      }
      e = { itemId, key, handle: await Frames.openVideo(it), lastUse: 0, usedAt: -1 };
      this.pool.push(e);
    }
    e.key = key; e.usedAt = f; e.lastUse = ++this.stamp;
    await e.handle.seekTo(t);
    return { src: e.handle.el, w: e.handle.w, h: e.handle.h, handle: e.handle };
  },
  release() { for (const p of this.pool) p.handle.close(); this.pool = []; },
};

// ---------------- Compositor ----------------
const Compositor = {
  sb: null, layer: null, lctx: null, blur: {}, wipeDiv: {}, shadows: new Map(), drawLog: [], logOn: false, W: 1080, H: 1920,
  setup(sb) {
    this.sb = sb; this.W = sb.W; this.H = sb.H; this.blur = {}; this.drawLog = [];
    if (!this.layer) { this.layer = document.createElement('canvas'); }
    this.layer.width = sb.W; this.layer.height = sb.H;
    this.lctx = this.layer.getContext('2d', { alpha: false });
  },
  teardown() {
    if (this.layer) { this.layer.width = this.layer.height = 0; this.layer = null; }
    for (const k in this.blur) { const b = this.blur[k]; b.a.width = b.a.height = b.b.width = b.b.height = 0; }
    this.blur = {}; this.shadows.clear();
  },
  srcTimeAt(ref, beat, f) {
    if (ref.freeze || !ref.speed || (!ref.speed.from && !ref.speed.to)) return ref.srcStart;
    const bf0 = ref.f0 ?? beat.f0, bf1 = ref.f1 ?? beat.f1;
    const D = (bf1 - bf0) / FPS; const tau = (f - bf0) / FPS;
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
    return { z: Math.min(z, zMax), kind, centreP };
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
      ctx.restore();
    } else {
      for (let g = ghosts; g >= 0; g--) {
        ctx.save(); if (g > 0) ctx.globalAlpha *= 0.25;
        const gx = g * 40 * Math.sign(o.offX || 1) * -1;
        ctx.drawImage(fr.src, d.sx, d.sy, d.sw, d.sh, r.x + gx, r.y, r.w, r.h);
        ctx.restore();
      }
    }
    return { type: ref.mode, itemId: ref.itemId, srcT: null, srcRect: [r2(d.sx), r2(d.sy), r2(d.sw), r2(d.sh)], dstRect: [r2(r.x), r2(r.y), r2(r.w), r2(r.h)], z: r3(z), mode: ref.mode, fx: d.fx };
  },
  async drawBeat(ctx, beat, f, o = {}) {
    const layers = [];
    if (beat.kind === 'endcard') { this.drawEnd(ctx, beat, f, layers); return layers; }
    if (beat.layout === 'ba') {
      const frs = [];
      for (const ref of beat.sources) frs.push(await Sources.frame(ref.itemId, beat.key + ':' + ref.role, this.srcTimeAt(ref, beat, f), f));
      const after = frs[1];
      layers.push(this.drawBlurBg(ctx, after, beat.key, f));
      if (beat.kind === 'ba_wipe') {
        const ref = beat.sources[1], refB = beat.sources[0];
        const p = Ease.inOutCubic(clamp((f - beat.wipe.f0) / Math.max(1, beat.wipe.f1 - beat.wipe.f0), 0, 1));
        const r = ref.rect; const divX = r.x + r.w * (1 - p);
        // before (whole card), then after revealed right of the divider (moving right → left)
        const lb = this.drawFootage(ctx, frs[0], refB, beat, f, { ...o, noShake: true }); lb.srcT = r3(this.srcTimeAt(refB, beat, f)); layers.push(lb);
        ctx.save(); ctx.beginPath(); ctx.rect(divX, 0, 1080 - divX, 1920); ctx.clip();
        const la = this.drawFootage(ctx, frs[1], ref, beat, f, { ...o, noShake: true }); la.srcT = r3(this.srcTimeAt(ref, beat, f)); layers.push(la);
        ctx.restore();
        if (p > 0 && p < 1) { ctx.fillStyle = COLORS.gold; ctx.fillRect(divX - 2, r.y, 4, r.h); }
        this.wipeDiv[beat.key] = divX;
      } else {
        beat.sources.forEach((ref, k) => { const l = this.drawFootage(ctx, frs[k], ref, beat, f, o); l.srcT = r3(this.srcTimeAt(ref, beat, f)); layers.push(l); });
      }
      return layers;
    }
    let ref = beat.sources[0];
    if (beat.sources.length > 1) ref = beat.sources.find((s) => f >= s.f0 && f < s.f1) || (f < beat.sources[0].f0 ? beat.sources[0] : beat.sources[beat.sources.length - 1]);
    const t = this.srcTimeAt(ref, beat, f);
    const fr = await Sources.frame(ref.itemId, beat.key + ':' + beat.sources.indexOf(ref), t, f);
    if (ref.mode === 'card') layers.push(this.drawBlurBg(ctx, fr, beat.key + ':' + beat.sources.indexOf(ref) + (o.layerTag || ''), f));
    const l = this.drawFootage(ctx, fr, ref, beat, f, o); l.srcT = r3(t);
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
  async renderFrame(ctx, f) {
    const sb = this.sb, S1 = sb.W / 1080;
    ctx.setTransform(S1, 0, 0, S1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = COLORS.cream; ctx.fillRect(0, 0, 1080, 1920);
    const beats = sb.beats;
    let i = beats.findIndex((b) => f >= b.f0 && f < b.f1); if (i < 0) i = beats.length - 1;
    const cur = beats[i];
    let type = null, out = null, inn = null, p = 0;
    const nxt = beats[i + 1];
    if (nxt && nxt.tDur && nxt.tIn !== 'flash' && f >= nxt.f0 - nxt.tDur / 2) { type = nxt.tIn; out = cur; inn = nxt; p = (f - (nxt.f0 - nxt.tDur / 2)) / nxt.tDur; }
    else if (i > 0 && cur.tDur && cur.tIn !== 'flash' && f < cur.f0 + cur.tDur / 2) { type = cur.tIn; out = beats[i - 1]; inn = cur; p = (f - (cur.f0 - cur.tDur / 2)) / cur.tDur; }
    p = clamp(p, 0, 1);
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
    } else layers = await this.drawBeat(ctx, cur, f);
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
    if (sb.progressBar) { ctx.fillStyle = COLORS.gold; ctx.fillRect(0, 0, 1080 * (f + 1) / sb.frames, 6); fx.push('progressBar'); }
    if (this.logOn && (f % 15 === 0 || beats.some((b) => f === b.f0 || f === b.f1 - 1))) {
      this.drawLog.push({ f, t: r3(f / FPS), beat: cur.key, layers, text: texts, fx });
    }
    return { layers, texts };
  },
};

// ---------------- Encoder ----------------
const Encoder = {
  async render(sb, audioBuffer, audioCfg, onProgress, signal, preview) {
    const W = sb.W, H = sb.H;
    const caps = await Caps.detect();
    if (!caps.webcodecs || !caps.muxer) throw codedErr('E-ENC', 'no webcodecs/muxer');
    const videoCfg = W === 1080 ? caps.video1080 : caps.video720;
    if (!videoCfg) throw codedErr('E-ENC', 'no H.264 config');
    const t0 = performance.now();
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { alpha: false });
    let wake = null;
    try { wake = await navigator.wakeLock?.request('screen'); } catch (_) {}
    let hasAudio = !!(audioCfg && audioBuffer);
    const SR = audioBuffer ? audioBuffer.sampleRate : 48000;
    const mkMain = (withAudio) => new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: 30 },
      audio: withAudio ? { codec: audioCfg.codec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: SR } : undefined,
      fastStart: 'in-memory', firstTimestampBehavior: 'cross-track-offset',
    });
    let muxMain = mkMain(hasAudio);
    let muxSilent = hasAudio ? new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: 30 }, fastStart: 'in-memory' }) : null;
    let note = null;
    // 1) audio first
    if (hasAudio) {
      try {
        let aerr = null;
        const ae = new AudioEncoder({ output: (c, m) => muxMain.addAudioChunk(c, m), error: (e) => { aerr = e; } });
        ae.configure(audioCfg);
        const buf = audioBuffer, L0 = buf.getChannelData(0), L1 = buf.getChannelData(1);
        for (let i = 0; i < buf.length; i += 1024) {
          if (aerr) throw aerr;
          const n = Math.min(1024, buf.length - i), data = new Float32Array(2 * n);
          data.set(L0.subarray(i, i + n), 0); data.set(L1.subarray(i, i + n), n);
          const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / SR), data });
          try { ae.encode(ad); } finally { ad.close(); }
          if (ae.encodeQueueSize > 32) await sleep(0);
        }
        await ae.flush(); ae.close();
        if (aerr) throw aerr;
      } catch (e) {
        Log.err('E-AUDIO', e); hasAudio = false; note = 'no-audio';
        muxMain = mkMain(false); muxSilent = null;
      }
    }
    // 2) video
    let verr = null;
    const ve = new VideoEncoder({ output: (c, m) => { muxMain.addVideoChunk(c, m); if (muxSilent) muxSilent.addVideoChunk(c, m); }, error: (e) => { verr = e; } });
    ve.configure(videoCfg);
    Compositor.setup(sb);
    Compositor.logOn = true;
    let lastUi = 0;
    try {
      for (let f = 0; f < sb.frames; f++) {
        if (signal && signal.aborted) throw abortErr();
        if (verr) throw verr;
        await Compositor.renderFrame(ctx, f);
        const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / 30), duration: Math.round(1e6 / 30), alpha: 'discard' });
        try { if (ve.state === 'closed') throw codedErr('E-ENC', 'encoder closed'); ve.encode(vf, { keyFrame: f % 60 === 0 }); } finally { vf.close(); }
        while (ve.encodeQueueSize > 4) await Promise.race([once(ve, 'dequeue', 50), sleep(10)]);
        const now = performance.now();
        if (f % 3 === 0 && preview) preview(canvas);
        if (now - lastUi > 100 || f === sb.frames - 1) { lastUi = now; onProgress && onProgress((f + 1) / sb.frames, (now - t0) / (f + 1) * (sb.frames - f - 1) / 1000); }
      }
      await ve.flush();
      if (verr) throw verr;
    } finally {
      try { if (ve.state !== 'closed') ve.close(); } catch (_) {}
      Compositor.logOn = false;
      Sources.release();
      try { wake && wake.release(); } catch (_) {}
    }
    muxMain.finalize(); if (muxSilent) muxSilent.finalize();
    const main = new Blob([muxMain.target.buffer], { type: 'video/mp4' });
    const silent = muxSilent ? new Blob([muxSilent.target.buffer], { type: 'video/mp4' }) : main;
    canvas.width = canvas.height = 0;
    Compositor.teardown();
    return { main, silent, meta: { hasAudio, audioCodec: hasAudio ? audioCfg.codec : null, videoCodec: videoCfg.codec, width: W, height: H, frames: sb.frames, durationSec: r3(sb.frames / FPS), ms: Math.round(performance.now() - t0), note } };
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
