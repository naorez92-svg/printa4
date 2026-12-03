// ===================== 22 EYES: on-device face landmarks (lazy-loaded MediaPipe) =====================
// Optional: if the detector cannot be downloaded within EYE_TIMEOUT the app keeps today's heuristics (+ the preview
// question). Measures only – never changes a pixel. Files are self-hosted under vendor/ (see NOTICE.txt there).
const EYE_VENDOR = 'vendor/mp-1.2.3/';
const EYE_FILES = { wasm: 'vision_wasm_internal.wasm', loader: 'vision_wasm_internal.js', model: 'face_landmarker.task', bundle: 'vision_bundle.mjs' };
const EYE_TIMEOUT = 15000;
// MediaPipe 478-point mesh: upper/lower lid from the outer to the inner corner, vertical pairs for the openness ratio
const EYE_IDX = {
  R: { up: [33, 246, 161, 160, 159, 158, 157, 173, 133], lo: [33, 7, 163, 144, 145, 153, 154, 155, 133], v: [[160, 144], [159, 145], [158, 153]] },
  L: { up: [263, 466, 388, 387, 386, 385, 384, 398, 362], lo: [263, 249, 390, 373, 374, 380, 381, 382, 362], v: [[387, 373], [386, 374], [385, 380]] },
};
// lash: strand mass in the band (typ. natural lashes 0.04–0.07, extensions 0.08 open – 0.15 closed)
const EYE_T = { closed: 0.2, open: 0.26, faceMin: 0.5, lashFull: 0.15 };
const lashN = (x) => (x == null ? null : clamp(x / EYE_T.lashFull, 0, 1));
// glog lines the wasm runtime prints (some through console.error): not errors of the app
const MP_NOISE = /^(?:[IWEF]\d{4} |INFO: |Graph successfully|Feedback manager)/;

const Eyes = {
  state: 'idle', fl: null, promise: null, pct: 0, err: null, ms: 0,
  base() { return new URL(EYE_VENDOR, document.baseURI).href; },
  quiet() {
    if (this._q) return; this._q = true;
    for (const k of ['log', 'info', 'warn', 'error']) {
      const o = console[k].bind(console);
      console[k] = (...a) => { if (typeof a[0] === 'string' && MP_NOISE.test(a[0])) return; o(...a); };
    }
  },
  // resolves true (ready) or false (unavailable: disabled, failed, or slower than the timeout)
  load(onProgress) {
    if (this.state === 'ready') return Promise.resolve(true);
    // a failed download is retried on a later analysis (a minute on), never while the same one waits
    if (this.state === 'failed') { if (OPTS.eyes === false || Date.now() - this.failedAt < 60000) return Promise.resolve(false); this.state = 'idle'; this.promise = null; }
    this._prog = onProgress || null;
    if (this.promise) return this.promise;
    this.state = 'loading'; this.pct = 0;
    const t0 = performance.now();
    const ac = new AbortController();
    let timedOut = false;
    const work = (async () => {
      if (OPTS.eyes === false) throw new Error('disabled');
      if (typeof WebAssembly !== 'object' || !window.fetch) throw new Error('unsupported');
      const base = this.base();
      const got = [0, 0], tot = [14.7e6, 3.76e6];
      const pull = async (name, k) => {
        const r = await fetch(base + name, { signal: ac.signal });
        if (!r.ok) throw new Error('http ' + r.status + ' ' + name);
        const len = +r.headers.get('content-length') || 0; if (len > 1e5) tot[k] = len;
        if (!r.body || !r.body.getReader) { const b = await r.blob(); got[k] = b.size; return b; }
        const rd = r.body.getReader(), parts = [];
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          parts.push(value); got[k] += value.length;
          this.pct = Math.min(99, Math.round(100 * (got[0] + got[1]) / (tot[0] + tot[1])));
          if (this._prog) this._prog(this.pct);
        }
        return new Blob(parts);
      };
      const [mod, wasmB, modelB] = await Promise.all([import(base + EYE_FILES.bundle), pull(EYE_FILES.wasm, 0), pull(EYE_FILES.model, 1)]);
      // the site rewrite answers a missing file with the HTML page: never hand that to the runtime
      if (wasmB.size < 1e6 || modelB.size < 1e6) throw new Error('bad asset');
      if (timedOut) throw new Error('timeout');
      this.quiet();
      const wasmUrl = URL.createObjectURL(new Blob([wasmB], { type: 'application/wasm' }));
      try {
        const fl = await mod.FaceLandmarker.createFromOptions({ wasmLoaderPath: base + EYE_FILES.loader, wasmBinaryPath: wasmUrl },
          { baseOptions: { modelAssetBuffer: new Uint8Array(await modelB.arrayBuffer()), delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1 });
        if (timedOut) { try { fl.close(); } catch (_) {} throw new Error('timeout'); }
        return fl;
      } finally { URL.revokeObjectURL(wasmUrl); }
    })();
    const limit = new Promise((_, rej) => setTimeout(() => { timedOut = true; ac.abort(); rej(new Error('timeout')); }, OPTS.eyeTimeout || EYE_TIMEOUT));
    this.promise = Promise.race([work, limit]).then((fl) => {
      this.fl = fl; this.state = 'ready'; this.pct = 100; this.ms = Math.round(performance.now() - t0); if (this._prog) this._prog(100); return true;
    }, (e) => {
      this.state = 'failed'; this.failedAt = Date.now(); this.err = String((e && e.message) || e); this.ms = Math.round(performance.now() - t0);
      Log.warn('eyes_unavailable', this.err); work.catch(() => {}); return false;
    });
    return this.promise;
  },
  detect(src) {
    if (!this.fl) return null;
    try { const r = this.fl.detect(src); return (r && r.faceLandmarks && r.faceLandmarks[0]) || null; }
    catch (e) { Log.warn('eyes_detect', String((e && e.message) || e)); return null; }
  },
  // one eye in source pixels: corners, width, openness, lid curves in the eye's own frame, box
  geom(lm, idx, W, H) {
    const P = (i) => [lm[i].x * W, lm[i].y * H];
    const up = idx.up.map(P), lo = idx.lo.map(P);
    const c0 = up[0], c1 = up[up.length - 1];
    const ew = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
    const ear = mean(idx.v.map(([a, b]) => { const p = P(a), q = P(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); })) / Math.max(1e-3, ew);
    const xs = [...up, ...lo].map((p) => p[0]), ys = [...up, ...lo].map((p) => p[1]);
    return { up, lo, c0, c1, ew, ear, box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } };
  },
  // lash band score of one eye: dark-strand fraction in a band along the upper lid (outside the open eye's aperture),
  // measured on a crop scaled to a fixed eye width, so it compares across zoom levels
  lashBand(src, g, wk, dbg) {
    const EW = 96, s = EW / Math.max(1, g.ew);
    const pad = 0.35 * g.ew;
    const bx = g.box.x0 - pad, by = g.box.y0 - 0.45 * g.ew, bw = g.box.x1 - g.box.x0 + 2 * pad, bh = g.box.y1 - g.box.y0 + 0.8 * g.ew;
    const cw = Math.max(8, Math.round(bw * s)), ch = Math.max(8, Math.round(bh * s));
    wk.width = cw; wk.height = ch;
    const x = wk.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    // source rect clamped to the frame (Safari draws nothing for an out-of-bounds source rect); the rest stays grey
    const SW = src.videoWidth || src.width, SH = src.videoHeight || src.height;
    const ax0 = clamp(bx, 0, SW), ay0 = clamp(by, 0, SH), ax1 = clamp(bx + bw, 0, SW), ay1 = clamp(by + bh, 0, SH);
    x.fillStyle = '#808080'; x.fillRect(0, 0, cw, ch);
    if (ax1 - ax0 < 2 || ay1 - ay0 < 2) return null;
    x.drawImage(src, ax0, ay0, ax1 - ax0, ay1 - ay0, (ax0 - bx) * s, (ay0 - by) * s, (ax1 - ax0) * s, (ay1 - ay0) * s);
    const d = x.getImageData(0, 0, cw, ch).data;
    const n = cw * ch, Y = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    const inside = []; for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) { const px = bx + xx / s, py = by + yy / s; if (px >= ax0 && px < ax1 && py >= ay0 && py < ay1) inside.push(Y[yy * cw + xx]); }
    if (inside.length < 50) return null;
    const srt = Float32Array.from(inside).sort(); const ref = Math.max(30, srt[Math.floor(srt.length * 0.7)]);
    // eye frame: u along the corner line (0..1 between the corners), v perpendicular in eye widths (+ = down)
    const ax = (g.c1[0] - g.c0[0]) / g.ew, ay = (g.c1[1] - g.c0[1]) / g.ew;
    const toE = (px, py) => { const dx = px - g.c0[0], dy = py - g.c0[1]; let u = (dx * ax + dy * ay) / g.ew, v = (-dx * ay + dy * ax) / g.ew; if (ax < 0) v = -v; return [u, v]; };
    const curve = (pts) => pts.map((p) => toE(p[0], p[1])).sort((a, b) => a[0] - b[0]);
    const cu = curve(g.up), cl = curve(g.lo);
    const at = (c, u) => { if (u <= c[0][0]) return c[0][1]; for (let k = 1; k < c.length; k++) if (u <= c[k][0]) { const t = (u - c[k - 1][0]) / Math.max(1e-6, c[k][0] - c[k - 1][0]); return lerp(c[k - 1][1], c[k][1], t); } return c[c.length - 1][1]; };
    const open = g.ear >= EYE_T.closed;
    let band = 0, dark = 0, edge = 0, mass = 0;
    const thr = 0.6 * ref, eThr = 0.18 * ref;
    for (let yy = 1; yy < ch - 1; yy++) for (let xx = 1; xx < cw - 1; xx++) {
      const px = bx + xx / s, py = by + yy / s;
      if (px < ax0 || px >= ax1 || py < ay0 || py >= ay1) continue;
      const [u, v] = toE(px, py);
      if (u < -0.08 || u > 1.04) continue;
      const vu = at(cu, u), dv = v - vu;
      const inBand = open ? (dv >= -0.24 && dv <= 0.03) : (dv >= -0.06 && dv <= 0.24);
      if (!inBand) continue;
      if (open && v > vu + 0.03 && v < at(cl, u)) continue; // the open eye itself (iris, pupil)
      const i = yy * cw + xx;
      band++;
      if (Y[i] < thr) { dark++; mass += (thr - Y[i]) / thr; }
      if (Math.abs(Y[i + 1] - Y[i - 1]) > eThr) edge++;
      if (dbg) dbg.push(i, Y[i] < thr ? 2 : 1);
    }
    if (dbg) { dbg.cw = cw; dbg.ch = ch; dbg.Y = Y; }
    if (band < 20) return null;
    // lash: how much deep-dark strand mass the band holds (extensions are near-black and dense; natural lashes thin and lighter)
    return { dark: dark / band, edge: edge / band, mass: mass / band, lash: mass / band, ref: Math.round(ref) };
  },
  // everything one frame says about the eyes (null: no face)
  measure(src, W, H, det, detW, detH, wk) {
    det.width = detW; det.height = detH;
    const dx = det.getContext('2d', { willReadFrequently: true });
    dx.imageSmoothingEnabled = true; dx.imageSmoothingQuality = 'high';
    dx.drawImage(src, 0, 0, detW, detH);
    const lm = this.detect(det);
    if (!lm) return null;
    const gR = this.geom(lm, EYE_IDX.R, W, H), gL = this.geom(lm, EYE_IDX.L, W, H);
    // the eye nearer the camera (wider on screen) carries the lash measurement
    const near = gR.ew >= gL.ew ? gR : gL, far = near === gR ? gL : gR;
    const lb = this.lashBand(src, near, wk);
    const lb2 = far.ew >= 0.6 * near.ew ? this.lashBand(src, far, wk) : null;
    let fx0 = 1, fy0 = 1, fx1 = 0, fy1 = 0; for (const p of lm) { fx0 = Math.min(fx0, p.x); fy0 = Math.min(fy0, p.y); fx1 = Math.max(fx1, p.x); fy1 = Math.max(fy1, p.y); }
    const nb = (g) => ({ x: r3(g.box.x0 / W), y: r3(g.box.y0 / H), w: r3((g.box.x1 - g.box.x0) / W), h: r3((g.box.y1 - g.box.y0) / H) });
    // lash line of both eyes (normalised): the punch-in target
    const ul = [...gR.up, ...gL.up]; const lx0 = Math.min(...ul.map((p) => p[0])), lx1 = Math.max(...ul.map((p) => p[0])), ly0 = Math.min(...ul.map((p) => p[1])), ly1 = Math.max(...ul.map((p) => p[1]));
    const ear = near.ear;
    return {
      ear: r3(ear), earR: r3(gR.ear), earL: r3(gL.ear), ew: r3(near.ew / W), ewPx: Math.round(near.ew),
      lash: lb ? r3(lb2 ? Math.max(lb.lash, lb2.lash) : lb.lash) : null, dark: lb ? r3(lb.dark) : null, edge: lb ? r3(lb.edge) : null,
      eyeR: nb(gR), eyeL: nb(gL), near: near === gR ? 'R' : 'L',
      line: { x: r3(lx0 / W), y: r3(ly0 / H), w: r3((lx1 - lx0) / W), h: r3((ly1 - ly0) / H) },
      eyesC: { x: r3((gR.c0[0] + gR.c1[0] + gL.c0[0] + gL.c1[0]) / 4 / W), y: r3((gR.c0[1] + gR.c1[1] + gL.c0[1] + gL.c1[1]) / 4 / H) },
      eyeDist: r3(Math.hypot((gR.c0[0] + gR.c1[0]) / 2 - (gL.c0[0] + gL.c1[0]) / 2, (gR.c0[1] + gR.c1[1]) / 2 - (gL.c0[1] + gL.c1[1]) / 2) / W),
      face: { x: r3(fx0), y: r3(fy0), w: r3(fx1 - fx0), h: r3(fy1 - fy0) },
    };
  },
};

// second, sparser pass over the analysed samples (only when the detector is ready)
const EyePass = {
  async run(A, signal, onProgress) {
    const t0 = performance.now();
    const its = A.items.filter((i) => i.status === 'ok' && A.perItem[i.id]);
    const plan = its.map((it) => {
      const smp = A.perItem[it.id].samples;
      const k = Math.max(1, Math.ceil(smp.length / 24));
      return { it, times: smp.filter((_, j) => j % k === 0).map((s) => s.t) };
    });
    let total = plan.reduce((s, p) => s + p.times.length, 0);
    if (total > 200) { const f = 200 / total; for (const p of plan) { const k = Math.max(1, Math.round(1 / f)); p.times = p.times.filter((_, j) => j % k === 0); } total = plan.reduce((s, p) => s + p.times.length, 0); }
    const det = document.createElement('canvas'), wk = document.createElement('canvas');
    let done = 0;
    for (const { it, times } of plan) {
      if (signal && signal.aborted) throw abortErr();
      const item = S.items.find((x) => x.id === it.id); if (!item) continue;
      let handle = null, src = null;
      if (item.kind === 'video') { handle = await Frames.openVideo(item); src = handle.el; } else src = S.side[item.id] && S.side[item.id].bitmap;
      if (!src) continue;
      const W = item.kind === 'video' ? (src.videoWidth || item.w) : src.width, H = item.kind === 'video' ? (src.videoHeight || item.h) : src.height;
      const k = Math.min(1, 640 / Math.max(W, H)), detW = Math.max(16, Math.round(W * k)), detH = Math.max(16, Math.round(H * k));
      const rows = [];
      try {
        for (const t of times) {
          if (signal && signal.aborted) throw abortErr();
          while (document.hidden) { if (signal && signal.aborted) throw abortErr(); await once(document, 'visibilitychange', 1000); }
          if (handle && !(await handle.seekTo(t, 4000))) { done++; continue; }
          const m = Eyes.measure(src, W, H, det, detW, detH, wk);
          rows.push(m ? { t, ...m } : { t, none: 1 });
          done++; onProgress && onProgress(done, total);
          if (!handle) await sleep(0);
        }
      } finally { if (handle) handle.close(); }
      A.perItem[it.id].eyes = this.summarise(rows, item);
    }
    det.width = det.height = wk.width = wk.height = 0;
    A.eyesMs = Math.round(performance.now() - t0);
    A.eyesUsed = true;
  },
  summarise(rows, item) {
    const f = rows.filter((r) => !r.none);
    const out = { n: rows.length, faceFrac: r3(rows.length ? f.length / rows.length : 0), rows };
    if (!f.length) return out;
    const closed = f.filter((r) => r.ear < EYE_T.closed), open = f.filter((r) => r.ear >= EYE_T.open);
    const lv = (a) => a.filter((r) => r.lash != null).map((r) => r.lash);
    out.closedFrac = r3(closed.length / f.length); out.openFrac = r3(open.length / f.length);
    out.lash = lv(f).length ? r3(median(lv(f))) : null;
    out.lashClosed = lv(closed).length ? r3(median(lv(closed))) : null;
    out.lashOpen = lv(open).length ? r3(median(lv(open))) : null;
    out.ew = r3(median(f.map((r) => r.ew))); out.ewPx = Math.round(median(f.map((r) => r.ewPx)));
    // the eye-opening moment: a closed run (≥ 2 samples or ≥ 0.2 s) followed by open samples
    for (let k = 1; k < rows.length; k++) {
      const a = rows[k - 1], b = rows[k];
      if (a.none || b.none || !(a.ear < EYE_T.closed) || !(b.ear >= EYE_T.closed + 0.02)) continue;
      const before = rows.slice(0, k).filter((r) => !r.none && r.ear < EYE_T.closed);
      const after = rows.slice(k).filter((r) => !r.none && r.ear >= EYE_T.open);
      if (before.length >= 1 && after.length >= 1 && (before.length >= 2 || a.t >= 0.2)) { out.openT = r3((a.t + b.t) / 2); out.openFrom = r3(a.t); out.openTo = r3(after[0].t); break; }
    }
    // the best lash moment: the densest sample (closed close-ups first)
    const pool = closed.length ? closed : f;
    const best = pool.filter((r) => r.lash != null).sort((a, b) => b.lash - a.lash)[0] || pool[0];
    out.bestT = best.t; out.line = best.line; out.eyesC = best.eyesC; out.eyeDist = best.eyeDist; out.face = best.face;
    // open-eye frame with the eyes widest (for the after side of a split / the hero)
    const bo = open.sort((a, b) => b.ear - a.ear)[0]; if (bo) { out.openBestT = bo.t; out.openEyesC = bo.eyesC; out.openEyeDist = bo.eyeDist; }
    void item;
    return out;
  },
  // the eyes at (or nearest to) source time t
  at(A, itemId, t) {
    const e = A.perItem[itemId] && A.perItem[itemId].eyes; if (!e) return null;
    let best = null, bd = 1e9;
    for (const r of e.rows) { if (r.none) continue; const d = Math.abs(r.t - t); if (d < bd) { bd = d; best = r; } }
    return best && bd <= 0.6 ? best : null;
  },
};

// before / after of the same person from the lash band (files compared with each other), and the files to ask about
const EyeCls = {
  GAP: 0.025, RATIO: 1.45, // minimum lash-mass spread (absolute and relative) between files to call before/after
  faceItems(A) {
    return A.items.filter((it) => { const e = it.status === 'ok' && A.perItem[it.id] && A.perItem[it.id].eyes; return e && e.faceFrac >= EYE_T.faceMin && e.lash != null; });
  },
  decide(A) {
    const faces = this.faceItems(A), res = {};
    if (!faces.length) return res;
    const L = (it) => A.perItem[it.id].eyes.lash;
    const lo = Math.min(...faces.map(L)), hi = Math.max(...faces.map(L));
    if (faces.length >= 2 && hi - lo >= this.GAP && hi >= this.RATIO * lo) {
      const mid = (lo + hi) / 2, amb = 0.15 * (hi - lo);
      for (const it of faces) { const v = L(it); res[it.id] = Math.abs(v - mid) < amb ? 'ask' : v > mid ? 'after' : 'before'; }
    } else {
      // one face file, or files that look alike: only a closed-eye close-up with a dense fringe is (probably) a result
      for (const it of faces) { const e = A.perItem[it.id].eyes; res[it.id] = e.lash >= 0.1 && e.closedFrac >= 0.5 ? 'after?' : faces.length >= 2 ? 'ask' : null; }
    }
    return res;
  },
  // called by Categorize.heuristic after the basic video/photo rules; user marks always win
  apply(A, okSegs) {
    A.eyeAsk = [];
    const res = this.decide(A);
    // a provisional place for the files we ask about (denser lash band → after), shown without any claim on screen
    const askIt = this.faceItems(A).filter((it) => res[it.id] === 'ask').sort((a, b) => A.perItem[a.id].eyes.lash - A.perItem[b.id].eyes.lash || b.order - a.order);
    const guess = {}; askIt.forEach((it, k) => { guess[it.id] = askIt.length >= 2 && k >= askIt.length / 2 ? 'after' : 'before'; });
    for (const it of A.items) {
      const r = res[it.id]; if (!r || it.status !== 'ok') continue;
      const ia = A.perItem[it.id];
      ia.eyeCls = r;
      if (it.mark !== 'auto') continue;
      const segs = okSegs().filter((s) => s.itemId === it.id);
      // the catchlight test means nothing here (closed eyes are the point of a lash close-up)
      ia.eyeItem = false;
      for (const s of segs) {
        const e = this.segEyes(A, s);
        if (e) { s.eyesLash = e.lash; s.eyesOpen = e.open; }
        if (r === 'ask') { s.cat = guess[it.id] || 'before'; s.catSource = 'eyes'; s.catGuess = true; continue; }
        s.cat = r === 'before' ? 'before' : 'after'; s.catSource = 'eyes'; s.catGuess = r === 'after?';
      }
      if (r === 'ask') A.eyeAsk.push(it.id);
    }
    // the detector could not run: ask about the (few) files instead of guessing a story from upload order
    const ok = A.items.filter((i) => i.status === 'ok');
    if (A.eyesState !== 'ready' && (A.askAll || !A.items.some((i) => i.mark === 'before' || i.mark === 'after'))) {
      const hasB = okSegs().some((s) => s.cat === 'before' && s.catSource !== 'heuristic');
      if (A.askAll || (ok.length >= 2 && ok.length <= 6 && !hasB)) {
        A.askAll = true;
        A.eyeAsk = ok.filter((i) => i.mark === 'auto').slice(0, 4).map((i) => i.id);
        // until she answers, the guessed classes carry no claims on screen (neutral lines, no labels)
        for (const s of okSegs()) if (A.eyeAsk.includes(s.itemId) && s.catSource === 'heuristic') s.catGuess = true;
      }
    }
    // every file asked about once stays on the card (with her answer), so she can change it
    A.askIds = [...new Set([...(A.askIds || []), ...A.eyeAsk])].filter((id) => ok.some((i) => i.id === id));
  },
  // eye rows inside a segment's window: median lash score and the share of open-eye rows
  segEyes(A, s) {
    const e = A.perItem[s.itemId] && A.perItem[s.itemId].eyes; if (!e) return null;
    const rows = e.rows.filter((r) => !r.none && r.lash != null && (s.end <= s.start || (r.t >= s.start - 0.1 && r.t <= s.end + 0.1)));
    if (!rows.length) return null;
    return { lash: r3(median(rows.map((r) => r.lash))), open: r3(rows.filter((r) => r.ear >= EYE_T.open).length / rows.length) };
  },
};
