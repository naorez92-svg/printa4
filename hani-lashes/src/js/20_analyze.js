// ===================== 20 METRICS / ANALYZER / CATEGORIZE =====================
const Metrics = {
  // rgba: Uint8ClampedArray (w*h*4). Returns {m, gray, gw, gh, focus, hist}
  frameMetrics(rgba, w, h, prevGray) {
    const n = w * h;
    const Y = new Float32Array(n);
    let sum = 0, sum2 = 0, clip = 0, skin = 0, dark = 0;
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      Y[i] = y; sum += y; sum2 += y * y;
      if (y < 5 || y > 250) clip++;
      if (y < 60) dark++;
      else {
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (cr >= 135 && cr <= 180 && cb >= 85 && cb <= 135) skin++;
      }
    }
    const mu = sum / n;
    const std = Math.sqrt(Math.max(0, sum2 / n - mu * mu));
    // laplacian variance
    let ls = 0, ls2 = 0, ln = 0;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        const v = -4 * Y[i] + Y[i - 1] + Y[i + 1] + Y[i - w] + Y[i + w];
        ls += v; ls2 += v * v; ln++;
      }
    }
    const lm = ln ? ls / ln : 0;
    const lapVar = ln ? Math.max(0, ls2 / ln - lm * lm) : 0;
    // catch: bright pixel (Y>215) with a dark (Y<70) pixel within 7x7 (separable max over binary mask)
    const R = 3;
    const hmax = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const row = y * w; let cnt = 0;
      for (let x = 0; x < Math.min(w, R); x++) if (Y[row + x] < 70) cnt++;
      for (let x = 0; x < w; x++) {
        const xa = x + R; if (xa < w && Y[row + xa] < 70) cnt++;
        const xr = x - R - 1; if (xr >= 0 && Y[row + xr] < 70) cnt--;
        hmax[row + x] = cnt > 0 ? 1 : 0;
      }
    }
    let catchN = 0;
    for (let x = 0; x < w; x++) {
      let cnt = 0;
      for (let y = 0; y < Math.min(h, R); y++) cnt += hmax[y * w + x];
      for (let y = 0; y < h; y++) {
        const ya = y + R; if (ya < h) cnt += hmax[ya * w + x];
        const yr = y - R - 1; if (yr >= 0) cnt -= hmax[yr * w + x];
        if (cnt > 0 && Y[y * w + x] > 215) catchN++;
      }
    }
    // gray64
    const gw = 64, gh = Math.max(1, Math.round(h * 64 / w));
    const gray = new Float32Array(gw * gh);
    const sx = w / gw, sy = h / gh;
    for (let gy = 0; gy < gh; gy++) {
      const y0 = Math.floor(gy * sy), y1 = Math.max(y0 + 1, Math.floor((gy + 1) * sy));
      for (let gx = 0; gx < gw; gx++) {
        const x0 = Math.floor(gx * sx), x1 = Math.max(x0 + 1, Math.floor((gx + 1) * sx));
        let s = 0, c = 0;
        for (let y = y0; y < y1 && y < h; y++) for (let x = x0; x < x1 && x < w; x++) { s += Y[y * w + x]; c++; }
        gray[gy * gw + gx] = c ? s / c : 0;
      }
    }
    let motion = 0;
    if (prevGray && prevGray.length === gray.length) {
      let d = 0; for (let i = 0; i < gray.length; i++) d += Math.abs(gray[i] - prevGray[i]);
      motion = d / gray.length;
    }
    // histogram 32 bins (for still pairing)
    const hist = new Float32Array(32);
    for (let i = 0; i < gray.length; i++) hist[Math.min(31, gray[i] >> 3)]++;
    // focus: bbox of 2% darkest pixels inside the central 80%
    const fx0 = Math.floor(w * 0.1), fx1 = Math.ceil(w * 0.9), fy0 = Math.floor(h * 0.1), fy1 = Math.ceil(h * 0.9);
    const hb = new Uint32Array(256); let tot = 0;
    for (let y = fy0; y < fy1; y++) for (let x = fx0; x < fx1; x++) { hb[Math.min(255, Y[y * w + x] | 0)]++; tot++; }
    let thr = 0, acc = 0; const need = tot * 0.02;
    for (let v = 0; v < 256; v++) { acc += hb[v]; if (acc >= need) { thr = v; break; } }
    let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
    for (let y = fy0; y < fy1; y++) for (let x = fx0; x < fx1; x++) if (Y[y * w + x] <= thr) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    let focus = null;
    if (bx1 >= bx0) focus = expandFocus({ x: bx0 / w, y: by0 / h, w: (bx1 - bx0 + 1) / w, h: (by1 - by0 + 1) / h }, 1.6);
    return { m: { lapVar, mean: mu, std, skin: skin / n, dark60: dark / n, catch: catchN, clip: clip / n, motion }, gray, gw, gh, focus, hist };
  },
};
function expandFocus(b, k) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  let w = clamp(b.w * k, 0.35, 1), h = clamp(b.h * k, 0.35, 1);
  let x = clamp(cx - w / 2, 0, 1 - w), y = clamp(cy - h / 2, 0, 1 - h);
  return { x: r3(x), y: r3(y), w: r3(w), h: r3(h) };
}

const Analyzer = {
  prof: { seek: 0, draw: 0, metrics: 0, open: 0 },
  async analyzeAll(items, onProgress, signal, wantStrips) {
    const t0 = performance.now();
    this.prof = { seek: 0, draw: 0, metrics: 0, open: 0 };
    const its = items.filter((it) => it.status === 'ok' && !it.probing && it.w > 0 && it.h > 0);
    const vids = its.filter((i) => i.kind === 'video');
    const totalVid = vids.reduce((s, i) => s + (i.anaDur || i.duration), 0);
    const sfps = clamp(150 / Math.max(0.1, totalVid), 1.5, 6);
    // ≤90 samples per clip and ≤300 for all video together: long treatment videos are sampled sparsely and evenly,
    // so analysis time stays bounded (short clips keep their full density: 300 ≥ the old 3-minute budget)
    const want = its.map((it) => (it.kind === 'image' ? 1 : clamp(Math.floor((it.anaDur || it.duration) * sfps), 1, 90)));
    const vidSum = its.reduce((s, it, k) => s + (it.kind === 'video' ? want[k] : 0), 0);
    const share = vidSum > 300 ? 300 / vidSum : 1;
    const plan = its.map((it, k) => {
      if (it.kind === 'image') return { it, times: [0] };
      const d = it.anaDur || it.duration;
      const nn = Math.floor(d * sfps);
      const n = share < 1 ? Math.max(Math.min(want[k], 12), Math.floor(want[k] * share)) : want[k];
      const step = nn > n ? d / n : 1 / sfps;
      const times = [];
      for (let k = 0; k < n; k++) { const t = (k + 0.5) * step; if (t < d) times.push(t); }
      if (!times.length) times.push(d / 2);
      return { it, times };
    });
    const total = plan.reduce((s, p) => s + p.times.length, 0);
    let done = 0;
    const cv = document.createElement('canvas');
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const sc = document.createElement('canvas'); const sctx = sc.getContext('2d');
    const perItem = {}, tmp = {}; // tmp: gray/hist/focus/jpeg per sample (released at end)
    let stripCount = 0;
    for (const { it, times } of plan) {
      if (signal && signal.aborted) throw abortErr();
      const W = 256, H = Math.max(1, Math.round(256 * it.h / it.w));
      cv.width = W; cv.height = H;
      const samples = [], grays = [], hists = [], foci = [], jpegs = [];
      let handle = null, src = null;
      const tO = performance.now();
      if (it.kind === 'video') { handle = await Frames.openVideo(it); src = handle.el; } else src = S.side[it.id].bitmap;
      this.prof.open += performance.now() - tO;
      let prev = null, skipped = 0;
      try {
        for (const t of times) {
          if (signal && signal.aborted) throw abortErr();
          // the screen went off: media stalls, so wait instead of measuring stale frames
          while (document.hidden) { if (signal && signal.aborted) throw abortErr(); await once(document, 'visibilitychange', 1000); }
          const tS = performance.now();
          // a timed-out seek leaves the previous frame on screen: retry once with patience, else skip the sample
          if (handle && !(await handle.seekTo(t, 4000)) && !(await handle.seekTo(t, 10000))) { skipped++; done++; onProgress && onProgress(done, total); continue; }
          Analyzer.prof.seek += performance.now() - tS;
          // point-sampled downscale: smoothing would average away tiny catchlights (TUNING was measured this way)
          cx.imageSmoothingEnabled = false;
          const tA = performance.now();
          cx.drawImage(src, 0, 0, W, H);
          const id = cx.getImageData(0, 0, W, H);
          const tB = performance.now();
          const r = Metrics.frameMetrics(id.data, W, H, prev);
          Analyzer.prof.draw += tB - tA; Analyzer.prof.metrics += performance.now() - tB;
          prev = r.gray;
          const st = handle ? (Math.floor(t * 30 + 1e-6) + 0.5) / 30 : 0;
          samples.push({ t: r3(handle ? st : 0), lapVar: r2(r.m.lapVar), mean: r2(r.m.mean), std: r2(r.m.std), skin: r3(r.m.skin), dark60: r3(r.m.dark60), catch: r.m.catch, clip: r3(r.m.clip), motion: r2(handle ? r.m.motion : 0) });
          grays.push(r.gray); hists.push(r.hist); foci.push(r.focus);
          if (wantStrips && stripCount < 240) {
            const sw = 384, sh = Math.round(384 * it.h / it.w);
            sc.width = sw; sc.height = sh; sctx.imageSmoothingQuality = 'high';
            sctx.drawImage(src, 0, 0, sw, sh);
            jpegs.push(await new Promise((res) => sc.toBlob(res, 'image/jpeg', 0.85)));
            stripCount++;
          } else jpegs.push(null);
          done++;
          onProgress && onProgress(done, total);
          if (!handle) await sleep(0); // video samples already yield to the event loop while awaiting 'seeked'
          // early stop for clips that will certainly be dropped (never for user-marked items; irrelevance only in basic mode)
          if (handle && it.mark === 'auto' && samples.length >= 6 && samples.length < times.length) {
            const all = (fn) => samples.every(fn);
            const hopeless = all((q) => q.lapVar < TUNING.blurHard * 0.5) || all((q) => q.mean < TUNING.darkMean * 0.8) || (!wantStrips && !S.aiOnForRun && all((q) => q.skin < TUNING.skinHardDrop));
            if (hopeless) { done += times.length - samples.length; onProgress && onProgress(done, total); break; }
          }
        }
      } finally { if (handle) handle.close(); }
      if (!samples.length) { it.status = 'dropped'; it.dropReason = 'unreadable'; Log.warn('analysis_unreadable', it.name); continue; }
      if (skipped) Log.warn('analysis_seek_skipped', `${it.name}: ${skipped}`);
      perItem[it.id] = this.itemStats(it, samples);
      tmp[it.id] = { grays, hists, foci, jpegs };
    }
    cv.width = cv.height = 0; sc.width = sc.height = 0;
    const analysis = {
      items: items.map((it) => ({ id: it.id, name: it.name, kind: it.kind, order: it.order, w: it.w, h: it.h, duration: r3(it.duration), lastModified: it.lastModified, mark: it.mark, status: it.status, ...(it.dropReason ? { dropReason: it.dropReason } : {}), anaDur: r3(it.anaDur || it.duration) })),
      perItem, segments: [], usableVideoSec: 0, stills: 0, hasBefore: false, hasAfter: false, aiUsed: false, warnings: [], sampleFps: r3(sfps),
      ms: Math.round(performance.now() - t0), prof: Object.fromEntries(Object.entries(this.prof).map(([k, v]) => [k, Math.round(v)])),
    };
    this.hardDrops(analysis);
    this.buildSegments(analysis, tmp);
    return { analysis, tmp };
  },

  itemStats(it, samples) {
    const n = samples.length;
    const mot = samples.map((s) => s.motion);
    const isVid = it.kind === 'video';
    const d = it.anaDur || it.duration;
    let shots = [{ start: 0, end: isVid ? r3(d) : 0 }];
    let trim = 0;
    if (isVid && n > 2) {
      const medMot = median(mot.slice(1));
      const bounds = [];
      for (let k = 1; k < n; k++) if (mot[k] > TUNING.shotMotion && mot[k] > TUNING.shotMotionRel * medMot) bounds.push(r3((samples[k - 1].t + samples[k].t) / 2));
      const edges = [0, ...bounds, d];
      let sh = [];
      for (let i = 0; i < edges.length - 1; i++) sh.push({ start: edges[i], end: edges[i + 1] });
      // a leading short shot is a transient → trimmed; other short shots merge into the previous one
      if (sh.length > 1 && sh[0].end - sh[0].start < 0.5) { trim = sh[0].end; sh = sh.slice(1); }
      const merged = [];
      for (const s of sh) {
        if (merged.length && s.end - s.start < 0.5) merged[merged.length - 1].end = s.end;
        else merged.push({ ...s });
      }
      shots = merged.map((s) => ({ start: r3(s.start), end: r3(s.end) }));
    }
    // medians (ignore a lone high-motion transient sample, and trimmed samples)
    let use = samples.filter((s) => s.t >= trim);
    const hi = use.filter((s) => s.motion > 40);
    if (hi.length === 1 && use.indexOf(hi[0]) <= 2 && use.length > 2) use = use.filter((s) => s !== hi[0]);
    if (!use.length) use = samples;
    const med = {
      lapVar: r2(median(use.map((s) => s.lapVar))), mean: r2(median(use.map((s) => s.mean))), std: r2(median(use.map((s) => s.std))),
      skin: r3(median(use.map((s) => s.skin))), dark60: r3(median(use.map((s) => s.dark60))), motion: r2(median(use.map((s) => s.motion))),
    };
    const maxCatch = Math.max(0, ...samples.map((s) => s.catch));
    const medCatch = median(use.map((s) => s.catch));
    const lashDensity = r3(clamp((med.dark60 - TUNING.lashDensityLo) / TUNING.lashDensitySpan, 0, 1));
    // median3 of catch
    const c3 = samples.map((s, k) => median([samples[Math.max(0, k - 1)].catch, s.catch, samples[Math.min(n - 1, k + 1)].catch]));
    samples.forEach((s, k) => (s.c3 = c3[k]));
    // eyeItem: the catchlight signal is meaningful (some catchlight seen, and not drowned in tool/jewelry glints)
    const eyeItem = maxCatch >= TUNING.eyeItemMaxCatch && medCatch <= TUNING.toolCatch;
    return { itemId: it.id, samples, shots, med: { ...med, catch: medCatch }, maxCatch, eyeItem, glints: medCatch > TUNING.toolCatch, lashDensity, trim: r3(trim) };
  },

  hardDrops(A) {
    const items = A.items.filter((i) => i.status === 'ok');
    const drop = (it, reason) => { it.status = 'dropped'; it.dropReason = reason; };
    for (const it of items) {
      const ia = A.perItem[it.id]; if (!ia) continue;
      const userBA = it.mark === 'before' || it.mark === 'after';
      const lowFrac = ia.samples.filter((s) => s.lapVar < TUNING.blurHard).length / Math.max(1, ia.samples.length);
      if (it.mark === 'exclude') { drop(it, 'user_excluded'); continue; }
      if ((ia.med.lapVar < TUNING.blurHard || lowFrac >= TUNING.blurFracSamples) && !(userBA && ia.med.lapVar >= 10)) { drop(it, 'blurry'); continue; }
    }
    const keptV = items.filter((i) => i.status === 'ok' && i.kind === 'video');
    if (keptV.length >= 3) {
      const maxLap = Math.max(...keptV.map((i) => A.perItem[i.id].med.lapVar));
      const resLike = keptV.filter((i) => A.perItem[i.id].lashDensity >= 0.5).sort((a, b) => A.perItem[b.id].med.lapVar - A.perItem[a.id].med.lapVar)[0];
      for (const it of keptV) {
        const l = A.perItem[it.id].med.lapVar;
        if (l < TUNING.blurRel * maxLap && l < TUNING.blurRelAbs && it !== resLike && !(it.mark === 'before' || it.mark === 'after')) drop(it, 'blurry');
      }
    }
    for (const it of items) {
      if (it.status !== 'ok') continue;
      const ia = A.perItem[it.id];
      const userBA = it.mark === 'before' || it.mark === 'after';
      if (ia.med.mean < TUNING.darkMean || ia.med.std < TUNING.darkStd) { drop(it, 'too_dark'); continue; }
      if (ia.med.skin < TUNING.skinHardDrop && !userBA) { it.softIrrelevant = true; } // final decision after AI (or basic mode)
      if (it.kind === 'video' && it.duration < TUNING.shortVideo) { drop(it, 'too_short'); continue; }
    }
  },

  buildSegments(A, tmp) {
    let segN = 1;
    const segs = [];
    const items = A.items.filter((i) => i.status === 'ok').sort((a, b) => a.order - b.order);
    for (const it of items) {
      const ia = A.perItem[it.id];
      const S_ = ia.samples;
      const medLap = ia.med.lapVar;
      const sampleQ = (s) => {
        const sharpN = clamp((Math.log10(Math.max(1e-3, s.lapVar)) - Math.log10(25)) / (Math.log10(800) - Math.log10(25)), 0, 1);
        return sharpN;
      };
      if (it.kind === 'image') {
        const s = S_[0];
        const sharpN = sampleQ(s);
        const expoN = clamp(1 - Math.abs(s.mean - 140) / 110, 0, 1) - 2 * Math.max(0, s.clip - 0.08);
        const contN = clamp(s.std / 50, 0, 1);
        const q = 0.45 * sharpN + 0.2 * expoN + 0.15 * contN + 0.2;
        segs.push({ id: 'c' + segN++, itemId: it.id, start: 0, end: 0, q: r3(q), sharpN: r3(sharpN), eyeOpen: s.c3 >= TUNING.eyeCatchMin ? 1 : 0, posInItem: 0.5,
          cat: 'detail', catSource: 'heuristic', hookable: false, focus: tmp[it.id].foci[0], score: 0, uses: 0, smp: [0, 0], L: 0 });
        continue;
      }
      const wins = [];
      for (const sh of ia.shots) {
        const shLen = sh.end - sh.start;
        for (const L of [1.0, 1.5, 2.0, 3.0]) {
          const list = [];
          if (shLen <= L + 1e-6) list.push([sh.start, sh.end]);
          else for (let s0 = sh.start; s0 + L <= sh.end + 1e-6; s0 += 0.25) list.push([s0, s0 + L]);
          for (const [a, b] of list) {
            if (wins.some((w) => Math.abs(w.start - a) < 1e-3 && Math.abs(w.end - b) < 1e-3)) continue;
            const idx = []; S_.forEach((s, k) => { if (s.t >= a - 1e-6 && s.t <= b + 1e-6) idx.push(k); });
            if (!idx.length) { let best = 0, bd = 1e9; S_.forEach((s, k) => { const dd = Math.abs(s.t - (a + b) / 2); if (dd < bd) { bd = dd; best = k; } }); idx.push(best); }
            const ws = idx.map((k) => S_[k]);
            const sharpN = mean(ws.map(sampleQ));
            const mm = mean(ws.map((s) => s.mean)), cl = mean(ws.map((s) => s.clip)), sd = mean(ws.map((s) => s.std)), mo = mean(ws.map((s) => s.motion));
            const expoN = clamp(1 - Math.abs(mm - 140) / 110, 0, 1) - 2 * Math.max(0, cl - 0.08);
            const contN = clamp(sd / 50, 0, 1);
            const stabN = clamp(1 - Math.max(0, mo - 12) / 40, 0, 1);
            const eyeOpen = ws.filter((s) => s.c3 >= TUNING.eyeCatchMin).length / ws.length;
            let q = 0.45 * sharpN + 0.2 * expoN + 0.15 * contN + 0.2 * stabN;
            if (ws.some((s) => s.lapVar < 0.35 * medLap)) q -= 0.15;
            wins.push({ start: r3(a), end: r3(b), L: r3(b - a), q, sharpN, eyeOpen, idx });
          }
        }
      }
      const eyeItem = ia.eyeItem;
      const key = (w) => w.q + 0.05 * (w.L >= 1.5 ? 1 : 0) + (eyeItem ? 0.1 * w.eyeOpen : 0);
      wins.sort((a, b) => key(b) - key(a));
      const maxKeep = Math.min(8, 3 + Math.floor((it.anaDur || it.duration) / 10));
      const kept = [];
      const ov = (a, b) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) / Math.max(1e-3, Math.min(a.L, b.L));
      for (const w of wins) { if (kept.length >= maxKeep) break; if (kept.every((k) => ov(k, w) < 0.3)) kept.push(w); }
      const hero = wins.find((w) => w.L >= 2 - 1e-6);
      if (hero && !kept.includes(hero)) kept.push(hero);
      if (hero) hero.hero = true;
      for (const w of kept) {
        const midK = w.idx[Math.floor(w.idx.length / 2)];
        segs.push({ id: 'c' + segN++, itemId: it.id, start: w.start, end: w.end, q: r3(w.q), sharpN: r3(w.sharpN), eyeOpen: r3(w.eyeOpen),
          posInItem: r3(((w.start + w.end) / 2) / Math.max(1e-3, it.anaDur || it.duration)), cat: 'process', catSource: 'heuristic', hookable: false,
          focus: tmp[it.id].foci[midK] || null, score: 0, uses: 0, smp: [w.idx[0], w.idx[w.idx.length - 1]], mid: midK, L: w.L, ...(w.hero ? { hero: true } : {}) });
      }
    }
    // duplicates (video vs video across items, still vs still only if nearly identical)
    const midGray = (sg) => tmp[sg.itemId].grays[sg.kind === 'image' ? 0 : (sg.mid ?? 0)];
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const a = segs[i], b = segs[j];
      if (a.itemId === b.itemId || a.dropped || b.dropped) continue;
      const ia = A.items.find((x) => x.id === a.itemId), ib = A.items.find((x) => x.id === b.itemId);
      if (ia.kind !== ib.kind) continue;
      const ga = midGray(a), gb = midGray(b);
      if (!ga || !gb || ga.length !== gb.length) continue;
      let d = 0; for (let k = 0; k < ga.length; k++) d += Math.abs(ga[k] - gb[k]); d /= ga.length;
      const thr = ia.kind === 'image' ? 2 : TUNING.dupMAD;
      if (d < thr) { (a.q >= b.q ? b : a).dropped = 'duplicate'; }
    }
    for (const it of items) {
      const mine = segs.filter((s) => s.itemId === it.id);
      if (mine.length && mine.every((s) => s.dropped === 'duplicate')) { it.status = 'dropped'; it.dropReason = 'duplicate'; }
    }
    // keep still histograms for pairing
    for (const it of items) if (it.kind === 'image') A.perItem[it.id].hist = Array.from(tmp[it.id].hists[0]).map((v) => Math.round(v));
    A.segments = segs;
  },
};

const NAME_PROCESS = /appl(y|ication)|process|תהליך|הדבקה/i, NAME_RESULT = /after|result|final|תוצאה|done/i;
const NAME_BEFORE = /before|לפני|pre/i, NAME_AFTER = /after|אחרי|result|תוצאה/i;

const Categorize = {
  heuristic(A, aiOn) {
    const item = (id) => A.items.find((i) => i.id === id);
    // basic mode: low-skin items are irrelevant right away
    for (const it of A.items) if (it.status === 'ok' && it.softIrrelevant && !aiOn) { it.status = 'dropped'; it.dropReason = 'irrelevant'; }
    const okSegs = () => A.segments.filter((s) => !s.dropped && item(s.itemId).status === 'ok');
    for (const s of A.segments) { s.cat = 'process'; s.catSource = 'heuristic'; s.catGuess = false; s.hookable = false; s.q = s.q0 ?? s.q; s.q0 = s.q; }
    A.segments = A.segments.filter((s) => !s.twin);
    // 1. user marks
    for (const s of okSegs()) { const it = item(s.itemId); if (it.mark === 'before' || it.mark === 'after') { s.cat = it.mark; s.catSource = 'user'; } }
    // 2. stills
    const stills = A.items.filter((i) => i.status === 'ok' && i.kind === 'image').sort((a, b) => a.order - b.order);
    const stillSeg = (it) => A.segments.find((s) => s.itemId === it.id);
    const free = stills.filter((i) => i.mark === 'auto');
    const LD = (it) => A.perItem[it.id].lashDensity;
    const paired = new Set();
    if (free.length >= 2) {
      const corr = (h1, h2) => {
        const m1 = mean(h1), m2 = mean(h2); let a = 0, b = 0, c = 0;
        for (let i = 0; i < h1.length; i++) { const x = h1[i] - m1, y = h2[i] - m2; a += x * y; b += x * x; c += y * y; }
        return b && c ? a / Math.sqrt(b * c) : 0;
      };
      for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
        const A1 = free[i], B1 = free[j];
        if (paired.has(A1) || paired.has(B1)) continue;
        const same = Math.abs(A1.w / A1.h - B1.w / B1.h) / (B1.w / B1.h) < 0.02;
        if (corr(A.perItem[A1.id].hist, A.perItem[B1.id].hist) > 0.6 || same) {
          let before, after, guess = false;
          if (Math.abs(LD(A1) - LD(B1)) >= 0.15) { [before, after] = LD(A1) < LD(B1) ? [A1, B1] : [B1, A1]; }
          else if (NAME_BEFORE.test(A1.name) || NAME_AFTER.test(B1.name)) { before = A1; after = B1; }
          else if (NAME_BEFORE.test(B1.name) || NAME_AFTER.test(A1.name)) { before = B1; after = A1; }
          else { before = A1; after = B1; guess = true; } // upload order only: keep the order, but make no claims on screen
          // filename hints win when they clearly contradict density
          if (NAME_BEFORE.test(after.name) && NAME_AFTER.test(before.name)) [before, after] = [after, before];
          const sb = stillSeg(before), sa = stillSeg(after);
          if (sb) { sb.cat = 'before'; sb.catGuess = guess; } if (sa) { sa.cat = 'after'; sa.catGuess = guess; }
          paired.add(before); paired.add(after);
        }
      }
    }
    // an unpaired photo with thin lashes that matches an "after" photo (same framing/colours) is that eye's before
    const afterStills = stills.filter((i) => { const sg = stillSeg(i); return sg && sg.cat === 'after'; });
    const corr2 = (h1, h2) => { const m1 = mean(h1), m2 = mean(h2); let a = 0, b = 0, c = 0; for (let i = 0; i < h1.length; i++) { const x = h1[i] - m1, y = h2[i] - m2; a += x * y; b += x * x; c += y * y; } return b && c ? a / Math.sqrt(b * c) : 0; };
    for (const it of free) if (!paired.has(it)) {
      const s = stillSeg(it); if (!s) continue;
      // a lone photo with dense lashes is probably a result, but only probably (natural lashes can read dense in a close-up): no claims on screen
      if (LD(it) >= 0.5) { s.cat = 'after'; s.catGuess = true; continue; }
      const twin = afterStills.find((o) => o !== it && (corr2(A.perItem[it.id].hist, A.perItem[o.id].hist) > 0.6 || Math.abs(it.w / it.h - o.w / o.h) / (o.w / o.h) < 0.02) && LD(o) - LD(it) >= 0.15);
      s.cat = twin || NAME_BEFORE.test(it.name) ? 'before' : 'detail';
    }
    // 3. videos
    const vids = A.items.filter((i) => i.status === 'ok' && i.kind === 'video').sort((a, b) => a.order - b.order);
    const offs = {}; let tot = 0;
    for (const v of vids) { offs[v.id] = tot; tot += v.anaDur || v.duration; }
    for (const s of okSegs()) {
      const it = item(s.itemId); if (it.kind !== 'video' || s.catSource === 'user') continue;
      const ia = A.perItem[it.id];
      const pos = tot ? (offs[it.id] + (s.start + s.end) / 2) / tot : 0.5;
      let rs = 0.45 * pos + 0.25 * ia.lashDensity + 0.30 * (ia.glints ? 0 : ia.eyeItem ? s.eyeOpen : 0.5);
      if (NAME_PROCESS.test(it.name)) rs -= 0.3;
      if (NAME_RESULT.test(it.name)) rs += 0.3;
      s.resultScore = r3(rs);
      s.cat = rs >= 0.5 ? 'result' : 'process';
    }
    const lastV = [...vids].reverse().find((v) => v.mark === 'auto');
    if (lastV && !NAME_PROCESS.test(lastV.name)) {
      const best = okSegs().filter((s) => s.itemId === lastV.id).sort((a, b) => b.q - a.q)[0];
      if (best) best.cat = 'result';
    }
    // eyes (on-device landmarks, when available): before/after of the same face from the lash band
    EyeCls.apply(A, okSegs);
    // detail twin: highest-sharpN process window with a focus target
    const proc = okSegs().filter((s) => s.cat === 'process' && s.focus && item(s.itemId).kind === 'video').sort((a, b) => b.sharpN - a.sharpN)[0];
    if (proc) A.segments.push({ ...proc, id: proc.id + 'd', cat: 'detail', twin: proc.id });
    // 4. eye-closed guard
    for (const it of A.items.filter((i) => i.status === 'ok')) {
      const ia = A.perItem[it.id];
      if (!ia.eyeItem) continue;
      const rs = okSegs().filter((s) => s.itemId === it.id && (s.cat === 'result' || s.cat === 'after'));
      if (!rs.length) continue;
      let fails = 0;
      for (const s of rs) if (s.eyeOpen < 0.6) { s.q = r3(s.q - 0.4); s.eyeClosed = true; fails++; }
      const all = okSegs().filter((s) => s.itemId === it.id);
      if (fails === rs.length && all.every((s) => s.cat === 'result' || s.cat === 'after') && it.mark === 'auto') { it.status = 'dropped'; it.dropReason = 'eye_closed'; }
    }
    this.score(A);
    this.summarise(A);
  },
  relevance(A, s) {
    const it = A.items.find((i) => i.id === s.itemId);
    if (it.mark === 'before' || it.mark === 'after') return 1;
    if (s.ai) return ['irrelevant', 'other_face'].includes(s.ai.category) ? 0 : s.ai.quality / 10;
    return clamp((A.perItem[it.id].med.skin - 0.22) / 0.4, 0, 1);
  },
  score(A) {
    for (const s of A.segments) {
      const ia = A.perItem[s.itemId];
      const rel = this.relevance(A, s);
      // a lash close-up with closed eyes is the point of the shot when the eyes were measured
      const eyeTerm = s.catSource === 'eyes' ? 1 : s.cat === 'result' || s.cat === 'after' ? s.eyeOpen : 1;
      const lashV = s.eyesLash != null ? lashN(s.eyesLash) : ia.lashDensity;
      const hookTerm = s.ai ? s.ai.hook / 10 : (s.cat === 'result' || s.cat === 'after') ? 0.5 * s.sharpN + 0.5 * lashV : 0.3;
      s.score = r3(0.55 * s.q + 0.25 * rel + 0.10 * eyeTerm + 0.10 * hookTerm);
    }
  },
  summarise(A) {
    const ok = (s) => !s.dropped && A.items.find((i) => i.id === s.itemId).status === 'ok' && s.q >= 0.25;
    const usable = A.segments.filter(ok);
    A.hasBefore = usable.some((s) => s.cat === 'before');
    A.hasAfter = usable.some((s) => s.cat === 'after');
    A.stills = A.items.filter((i) => i.status === 'ok' && i.kind === 'image').length;
    // unique kept video seconds (union of usable windows per item)
    let sec = 0;
    for (const it of A.items.filter((i) => i.status === 'ok' && i.kind === 'video')) {
      const iv = usable.filter((s) => s.itemId === it.id).map((s) => [s.start, s.end]).sort((a, b) => a[0] - b[0]);
      let cs = -1, ce = -1;
      for (const [a, b] of iv) { if (a > ce) { if (ce > cs) sec += ce - cs; cs = a; ce = b; } else ce = Math.max(ce, b); }
      if (ce > cs) sec += ce - cs;
    }
    A.usableVideoSec = r2(sec);
  },
  dropSoftIrrelevant(A) {
    for (const it of A.items) if (it.status === 'ok' && it.softIrrelevant && it.mark !== 'before' && it.mark !== 'after') { it.status = 'dropped'; it.dropReason = 'irrelevant'; }
  },
  mergeAI(A, results) {
    if (!results || !Object.keys(results).length) return;
    const map = { hook_application: 'process', eye_detail: 'detail', result_closeup: 'result', process: 'process', before: 'before', after: 'after', irrelevant: 'irrelevant', other_face: 'other_face' };
    const TREAT = ['process', 'result', 'before', 'after', 'detail'];
    for (const s of A.segments) {
      const r = results[s.twin || s.id] || results[s.id];
      if (!r) continue;
      const it = A.items.find((i) => i.id === s.itemId);
      s.ai = { category: map[r.category] || r.category, eye_open: r.eye_open, quality: r.quality, hook: r.hook, bbox: r.bbox, desc: r.desc, raw: r.category };
      if (r.bbox) s.focus = expandFocus({ x: r.bbox[0], y: r.bbox[1], w: r.bbox[2], h: r.bbox[3] }, 1.3);
    }
    for (const it of A.items) {
      if (it.dropReason === 'blurry') continue;
      const segs = A.segments.filter((s) => s.itemId === it.id && s.ai && !s.twin);
      if (!segs.length) { if (it.status === 'ok' && it.softIrrelevant) { it.status = 'dropped'; it.dropReason = 'irrelevant'; } continue; }
      const bad = segs.filter((s) => ['irrelevant', 'other_face'].includes(s.ai.category)).length;
      const userBA = it.mark === 'before' || it.mark === 'after';
      if (bad > segs.length / 2 && !userBA) { if (it.status === 'ok') { it.status = 'dropped'; it.dropReason = 'irrelevant'; } continue; }
      if (it.status === 'ok' && it.softIrrelevant && !segs.some((s) => TREAT.includes(s.ai.category)) && !userBA) { it.status = 'dropped'; it.dropReason = 'irrelevant'; }
    }
    for (const s of A.segments) {
      if (!s.ai) continue;
      const it = A.items.find((i) => i.id === s.itemId);
      if (s.catSource !== 'user' && !(s.catSource === 'eyes' && !s.catGuess) && TREAT.includes(s.ai.category) && !s.twin) { s.cat = s.ai.category; s.catSource = 'ai'; }
      if (s.ai.raw === 'hook_application') s.hookable = true;
      if (s.ai.quality <= 3) s.q = r3(s.q - 0.3);
      if (s.ai.eye_open === false && (s.cat === 'result' || s.cat === 'after') && s.catSource !== 'eyes') s.q = r3(s.q - 0.4);
      if (s.ai.hook >= 7 && ['result', 'after', 'process'].includes(s.cat)) s.hookable = true;
      void it;
    }
    A.aiUsed = true;
    this.score(A);
    this.summarise(A);
  },
};
