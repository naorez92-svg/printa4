// ===================== 62 PLAYBACK CAPTURE (fast source path for export) =====================
// Instead of one seek per output frame (very slow for 4K long-GOP footage on iOS Safari), every storyboard
// segment is pre-rolled with ONE seek and then played; decoded frames are caught with requestVideoFrameCallback
// and copied (pre-scaled) into a small canvas ring. Each output frame takes the source frame the seek path
// would have shown: the latest frame whose timestamp ≤ the frame-centre time. Rendering/encoding stays offline
// (deterministic 30 fps timeline); only source acquisition is playback-driven. Any failure → per-stream seek fallback.
// Capture runs in bursts: a stream plays only while the compositor is blocked on it, fills its ring, then pauses
// while the compositor consumes. A presented frame is caught only if the main thread is free on that vsync, so
// capture never competes with compositing, and playback is held below the display rate.

// <video> elements for playback. Primed by play() inside the user's tap (iOS: lifts the gesture / invisible-
// autoplay restrictions for these elements), kept inside the viewport (tiny, near-transparent).
const VPool = {
  free: [], all: [],
  box() {
    let b = document.getElementById('pbBox');
    if (!b) { b = document.createElement('div'); b.id = 'pbBox'; b.setAttribute('aria-hidden', 'true'); document.body.appendChild(b); }
    return b;
  },
  mk() {
    const el = document.createElement('video');
    el.muted = true; el.defaultMuted = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.setAttribute('muted', ''); el.preload = 'auto';
    el.disablePictureInPicture = true; el.disableRemotePlayback = true;
    this.box().appendChild(el); this.all.push(el); this.free.push(el);
    return el;
  },
  // call synchronously inside a click handler
  prime(n = 4) {
    try {
      while (this.all.length < n) this.mk();
      const v = S.items.find((i) => i.kind === 'video' && i.status === 'ok');
      const url = v && S.side[v.id] && S.side[v.id].url;
      for (const el of this.all) {
        if (url && el.getAttribute('src') !== url && el.paused && this.free.includes(el)) el.src = url;
        const pr = el.play(); if (pr && pr.then) pr.then(() => el.pause(), () => {});
      }
    } catch (_) {}
  },
  // prefer an element that already holds this file (no reload, warm decoder)
  acquire(url) {
    let i = this.free.findIndex((el) => el.getAttribute('src') === url);
    if (i < 0) i = this.free.findIndex((el) => !el.getAttribute('src'));
    if (i < 0 && this.free.length) i = 0;
    if (i < 0) { this.mk(); i = this.free.length - 1; }
    return this.free.splice(i, 1)[0];
  },
  release(el) { try { el.pause(); el.playbackRate = 1; } catch (_) {} if (!this.free.includes(el)) this.free.push(el); },
  // drop decoded data between exports (keeps the primed elements)
  trim() { for (const el of this.free) { try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {} } },
};

const quantT = (t, dur) => clamp((Math.floor(t * 30 + 1e-6) + 0.5) / 30, 0.5 / 30, Math.max(0.5 / 30, dur - 0.5 / 30));

class Producer {
  constructor(st) {
    this.s = st; this.state = 'new'; this.mode = 'play';
    this.res = new Array(st.targets.length).fill(null); // resolved canvas entries per target
    this.next = 0; this.consumed = 0;
    this.prev = null; this.lastM = -1; this.lastPF = -1; this.fd = 0; // frame-duration estimate (min observed step)
    this.pool = []; this.inUse = 0; this.bp = false; this.waiters = new Map(); this.wake = null; this.rv = false; this.rate = 1;
    this.handle = null; this.el = null; this.mtOff = 0; this.lastProg = 0;
  }
  get done() { return this.next >= this.s.targets.length; }
  // ---- canvas ring ----
  entry() {
    let e = this.pool.find((x) => x.refs === 0);
    if (!e) { const c = document.createElement('canvas'); c.width = this.pw; c.height = this.ph; e = { c, refs: 0, m: 0 }; this.pool.push(e); }
    this.inUse++; e.refs = 1;
    return e;
  }
  ref(e) { if (e.refs === 0) this.inUse++; e.refs++; }
  unref(e) { if (!e) return; e.refs--; if (e.refs === 0) this.inUse--; }
  capture(m) {
    const e = this.entry(); e.m = m;
    drawScaled(e.c, this.el);
    PB.stats.draws++;
    return e;
  }
  assign(k, e, how) {
    if (PB.trace) PB.trace.push([this.s.targets[k].f, r3(this.s.targets[k].tq), r3(e.m), how || '', this.s.item.name.slice(0, 6)]);
    this.ref(e); this.res[k] = e;
    const w = this.waiters.get(k); if (w) { this.waiters.delete(k); w(); }
  }
  poke() { const w = this.wake; if (w) { this.wake = null; w(); } }
  // ---- lifecycle ----
  async prepare() {
    this.state = 'preparing'; this.tPrep = performance.now();
    const st = this.s, it = st.item;
    if (PB.broken) { this.state = 'ready'; this.toSeekMode('broken'); return; }
    try {
      this.el = VPool.acquire(S.side[it.id].url);
      const hd = await Frames.openVideo(it, this.el);
      if (this.state === 'closed') { hd.close(); this.el = null; return; }
      this.handle = hd;
      this.pw = Math.max(2, Math.round(this.handle.w * st.k)); this.ph = Math.max(2, Math.round(this.handle.h * st.k));
      this.scale = this.pw / this.handle.w;
      this.cap = clamp(Math.floor(PB.budget / PB.MAX_ELS / (this.pw * this.ph * 4)), 3, 16); // budget covers ALL streams
      // pre-roll: one seek to the segment's first frame
      const t0 = st.targets[0].tq;
      // one seek per segment: worth waiting for (4K long-GOP seeks can take seconds)
      if (!(await this.handle.seekTo(t0, 10000))) throw codedErr('E-SEEK', 'pre-roll seek timeout');
      if (this.state === 'closed') return;
      const e = this.capture(t0);
      // the seeked frame's own timestamp, when the browser reported it (only accepted if it covers t0)
      const mt = this.handle.lastMediaTime;
      if (mt != null && isFinite(mt)) e.m = mt;
      this.prev = e; this.lastM = e.m;
      this.assign(0, e, 'pre'); this.next = 1; this.prepMs = Math.round(performance.now() - this.tPrep);
      this.resolveSame(e);
      if (this.done) { this.finish(); return; }
      this.el.addEventListener('ended', this.onEnded = () => this.flushEnd());
      this.state = 'ready';
    } catch (err) {
      Log.warn('pb_prepare_fail', `${it.name}: ${err && err.message}`);
      if (this.state !== 'closed') { this.state = 'ready'; this.toSeekMode('prepare'); }
    }
  }
  // later targets that map to the very same source frame time (holds, freezes) reuse the frame
  resolveSame(e) {
    const T = this.s.targets;
    while (this.next < T.length && T[this.next].tq <= T[this.next - 1].tq + 1e-6) this.assign(this.next++, e, 'same');
  }
  setRate() {
    const fd = this.fd || 1 / 30;
    const r = clamp(PB.fps * fd * PB.beta, 0.1, PB.maxRate); // presented frames/s held below the display rate
    if (Math.abs(r - this.rate) / this.rate > 0.05 || this.el.playbackRate !== this.rate) { this.rate = r; try { this.el.playbackRate = r; } catch (_) {} }
  }
  play() {
    if (this.mode !== 'play' || this.done || PB.hidden || this.state === 'closed') return;
    if (this.state === 'playing' && !this.el.paused) return;
    this.state = 'playing'; this.bp = false;
    if (PB.trace) PB.trace.push(['R', r3(this.lastM), r3(this.el.currentTime)]);
    this.handle.presented = -1;
    this.setRate();
    this.arm();
    const sim = TESTMODE.active && OPTS.pbSimFail; // test hook: 'play' = rejected play(), 'stall' = no frames
    const pr = sim === 'play' ? Promise.reject(new DOMException('sim', 'NotAllowedError')) : sim === 'stall' ? null : this.el.play();
    if (pr && pr.catch) pr.catch((err) => { if (this.state === 'playing' && !PB.hidden && this.mode === 'play') { Log.warn('pb_play_rejected', String(err && err.name)); PB.stats.playRejected++; this.toSeekMode('play'); } });
  }
  pause() { try { this.el && this.el.pause(); } catch (_) {} }
  arm() {
    if (this.rv || this.mode !== 'play' || (TESTMODE.active && OPTS.pbSimFail === 'stall')) return;
    this.rv = true;
    if (this.el.requestVideoFrameCallback) this.el.requestVideoFrameCallback((now, md) => { this.rv = false; this.onFrame(md.mediaTime - this.mtOff, md.presentedFrames); });
    else requestAnimationFrame(() => { this.rv = false; this.onFrame(this.el.currentTime, -1); });
  }
  onFrame(m, pf) {
    if (this.state !== 'playing' || this.mode !== 'play') return;
    // an exception in an rVFC callback is swallowed by the browser: keep it and rethrow in get()
    if (m > this.lastM + 1e-4) { this.lastProg = performance.now(); try { this.consume(m, pf); } catch (e) { this.err = e; this.pause(); this.state = 'done'; this.poke(); return; } }
    if (!this.done && this.mode === 'play' && this.state === 'playing') {
      if (this.inUse >= this.cap) { this.bp = true; this.pause(); PB.stats.bursts++; if (PB.trace) PB.trace.push(['P', r3(m), r3(this.el.currentTime)]); this.poke(); }
      else this.setRate();
      this.arm();
    }
  }
  consume(m, pf) {
    const T = this.s.targets;
    // frame duration: only from two consecutively presented frames (the pre-roll frame's time is approximate)
    const step = m - this.lastM;
    if (this.lastPF >= 0 && pf === this.lastPF + 1 && step > 0.004) this.fd = this.fd ? Math.min(this.fd, step) : step;
    this.lastPF = pf; this.lastM = m;
    const fd = this.fd || 1 / 30;
    const nt = T[this.next];
    // copy this frame only if some pending target can use it
    const need = nt && nt.tq < m + 2 * fd;
    let cur = need ? this.capture(m) : null;
    while (this.next < T.length && T[this.next].tq < m - 1e-4) {
      const tq = T[this.next].tq;
      let use = this.prev || cur, how = 'prev';
      if (this.prev && cur && pf >= 0 && tq - this.prev.m >= fd * 0.98 + 1e-4) {
        // the ideal frame was presented but not caught (busy main thread / decoder drop): nearest of the two
        const ideal = this.prev.m + Math.floor((tq - this.prev.m) / fd + 1e-6) * fd;
        use = ideal - this.prev.m <= m - ideal ? this.prev : cur; how = 'miss';
        PB.stats.missed++; PB.onMiss();
      } else PB.onClean();
      if (!use) { cur = this.capture(m); use = cur; how = 'cur'; }
      this.assign(this.next++, use, how + ':' + r3(m));
      this.resolveSame(use);
    }
    if (cur) this.poke();
    // the frame covering the next target (only when the frame rate is known)
    while (cur && this.fd && this.next < T.length && T[this.next].tq < m + this.fd * 0.98 - 1e-4) { this.assign(this.next++, cur, 'imm'); this.resolveSame(cur); PB.onClean(); }
    if (cur) { const old = this.prev; this.prev = cur; this.unref(old); }
    else if (this.prev && this.next < T.length && T[this.next].tq >= m + 2 * fd) { /* far ahead: keep the old prev */ }
    if (this.done) this.finish();
  }
  flushEnd() {
    // media ended before every target was reached: the last frame holds
    if (this.mode !== 'play' || this.done) return;
    if (!this.prev) { this.prev = this.capture(this.el.currentTime); }
    while (!this.done) this.assign(this.next++, this.prev, 'end');
    this.finish();
  }
  finish() {
    this.pause(); this.poke();
    if (this.state === 'closed') return;
    this.state = 'done';
    this.freeEl();
  }
  freeEl() {
    if (this.onEnded && this.el) this.el.removeEventListener('ended', this.onEnded);
    if (this.handle) { this.handle.close(); this.handle = null; }
    this.el = null;
  }
  toSeekMode(why) {
    if (this.mode === 'seek') return;
    this.mode = 'seek'; PB.stats.seekStreams++; PB.stats.why[why] = (PB.stats.why[why] || 0) + 1;
    // playback itself failing twice (rejected / no frames): the rest of the export uses seeking right away
    if (why === 'play' || why === 'stall') { PB.fails++; if (PB.fails >= 2) PB.broken = true; }
    this.pause(); this.poke();
    for (const [, w] of this.waiters) w(); this.waiters.clear();
  }
  // seek fallback for one target (slow on iOS, but always works)
  async seekFill(k) {
    const st = this.s, it = st.item;
    if (!this.handle) {
      if (!this.el) this.el = VPool.acquire(S.side[it.id].url);
      this.handle = await Frames.openVideo(it, this.el);
      if (this.state === 'closed') { this.handle.close(); this.handle = null; this.el = null; throw abortErr(); }
      if (!this.pw) { this.pw = Math.max(2, Math.round(this.handle.w * st.k)); this.ph = Math.max(2, Math.round(this.handle.h * st.k)); this.scale = this.pw / this.handle.w; this.cap = 3; }
    }
    const tq = st.targets[k].tq;
    if (this.prev && Math.abs(this.prev.m - tq) < 1e-6) { this.assign(k, this.prev, 'seek'); return; }
    if (!(await this.handle.seekTo(tq, 5000)) && !(await this.handle.seekTo(tq, 12000))) throw codedErr('E-SEEK', `seek failed ${it.name}@${tq.toFixed(2)}`);
    const e = this.capture(tq);
    this.assign(k, e, 'seek');
    const old = this.prev; this.prev = e; this.unref(old);
    if (k + 1 > this.next) this.next = k + 1;
  }
  async get(f) {
    const k = f - this.s.fs;
    for (; this.consumed < k; this.consumed++) { this.unref(this.res[this.consumed]); this.res[this.consumed] = null; }
    if (!this.res[k]) {
      // burst: play until the ring is full (or the stream ends), while the compositor waits
      const t0 = performance.now();
      let visible = 0, last = t0;
      const filled = () => this.res[k] && (this.bp || this.done || this.mode !== 'play' || this.state === 'closed');
      while (!filled()) {
        if (this.err) throw this.err;
        if (this.mode === 'seek' || this.state === 'closed') { if (!this.res[k]) await this.seekFill(k); break; }
        if (!PB.hidden && !document.hidden && (this.state === 'ready' || this.bp || (this.state === 'playing' && this.el && this.el.paused))) this.play();
        await new Promise((r) => { const tm = setTimeout(r, 250); this.wake = () => { clearTimeout(tm); r(); }; });
        const now = performance.now();
        if (!PB.hidden && !document.hidden) visible += now - last;
        last = now;
        if (!this.res[k] && visible > PB.STALL_MS) { Log.warn('pb_stall', `${this.s.item.name}@${this.s.targets[k].tq.toFixed(3)}`); this.toSeekMode('stall'); }
        // the needed frame is here but playback stopped delivering more: don't wait for a full ring
        if (this.res[k] && now - Math.max(this.lastProg, t0) > 800) break;
      }
      if (this.state === 'playing' && !this.bp && !this.done && this.mode === 'play') { this.bp = true; this.pause(); }
      const w = performance.now() - t0; PB.waitMs += w; PB.stats.waitMs += w; this.waitMs = (this.waitMs || 0) + w;
    }
    if (this.err) throw this.err;
    const e = this.res[k];
    if (!e) throw codedErr('E-SEEK', 'no frame for ' + this.s.item.name);
    return { src: e.c, w: this.pw, h: this.ph, scale: this.scale };
  }
  close() {
    if (TESTMODE.active && PB.stats) PB.stats.dbg.push({ item: this.s.item.name.slice(0, 2), fs: this.s.fs, n: this.s.targets.length, k: r3(this.s.k), prepMs: this.prepMs, waitMs: Math.round(this.waitMs || 0), mode: this.mode, rate: r2(this.rate), fd: r3(this.fd * 1000) });
    this.state = 'closed';
    for (const [, w] of this.waiters) w(); this.waiters.clear();
    this.pause(); this.freeEl();
    for (const e of this.pool) e.c.width = e.c.height = 0;
    this.pool = []; this.res = []; this.prev = null;
  }
}

const PB = {
  active: false, streams: [], byKey: new Map(), cursor: 0, hidden: false,
  LOOK: 120, STALL_MS: 3000, MAX_ELS: 4, budget: 48e6, maxRate: 2,
  beta: 1, waitMs: 0, stats: null,
  // ---- planning: one stream per contiguous run of (source key, item) over the output timeline ----
  plan(sb) {
    const open = new Map(), streams = [];
    const off = sb.story ? sb.story.f0 : 0; // story recipe: output frame f shows reel frame f + off
    for (let f = off; f < off + sb.frames; f++) {
      for (const beat of Compositor.beatsDrawnAt(f)) for (const { ref, key } of Compositor.refsFor(beat, f)) {
        const it = S.items.find((i) => i.id === ref.itemId);
        if (!it || it.kind !== 'video') continue;
        const id = key + '|' + ref.itemId;
        let st = open.get(id);
        if (!st || st.f1 !== f) {
          st = { id, key, itemId: ref.itemId, item: it, fs: f, f1: f, targets: [], k: Compositor.scaleOf(ref, beat), p: null };
          open.set(id, st); streams.push(st);
        }
        const t = Compositor.srcTimeAt(ref, beat, f);
        st.targets.push({ f, t, tq: quantT(t, it.duration) });
        st.f1 = f + 1;
      }
    }
    for (const st of streams) {
      // source time must not run backwards inside a stream (it never does: ramps/holds are monotonic)
      for (let i = 1; i < st.targets.length; i++) if (st.targets[i].tq < st.targets[i - 1].tq - 1e-6) { st.bad = true; break; }
    }
    return streams;
  },
  usable(caps) {
    const mode = OPTS.sourcePath || 'auto';
    if (mode === 'seek') return false;
    if (mode === 'playback') return true;
    return !!(window.HTMLVideoElement && 'requestVideoFrameCallback' in HTMLVideoElement.prototype) || !!caps.isWebKit;
  },
  // display refresh, measured while the main thread is idle (60 Hz; 30 Hz in iOS Low Power Mode; 120 Hz ProMotion)
  async calibrate() { this.hz = await this.measureRefresh(); },
  start(sb, caps) {
    this.streams = this.plan(sb).filter((s) => !s.bad);
    this.byKey = new Map();
    for (const st of this.streams) { if (!this.byKey.has(st.id)) this.byKey.set(st.id, []); this.byKey.get(st.id).push(st); }
    this.active = true; this.cursor = 0; this.hidden = false; this.beta = 1; this.waitMs = 0; this.fails = 0; this.broken = false;
    this.fps = (TESTMODE.active && OPTS.pbFps) || clamp(Math.round((this.hz || 60) * 0.5), 12, 60);
    this.maxRate = caps.isWebKit ? 2 : 3;
    this.budget = caps.isIOS ? 100e6 : 220e6;
    this.stats = { streams: this.streams.length, frames: this.streams.reduce((a, s) => a + s.targets.length, 0), draws: 0, missed: 0, bursts: 0, seekStreams: 0, playRejected: 0, misses: 0, waitMs: 0, why: {}, unplanned: 0, maxEls: 0, dbg: [] };
    this.trace = TESTMODE.active && OPTS.pbTrace ? [] : null;
    this.tick(sb.story ? sb.story.f0 : 0);
  },
  stop() {
    if (this.trace && this.stats) this.stats.trace = this.trace;
    if (this.stats) { this.stats.hz = this.hz ? Math.round(this.hz) : null; this.stats.fps = this.fps; this.stats.beta = r2(this.beta); this.stats.waitMs = Math.round(this.stats.waitMs); }
    for (const st of this.streams) if (st.p) { st.p.close(); st.p = null; }
    this.active = false; this.streams = []; this.byKey = new Map();
    VPool.trim();
  },
  elsInUse() { let n = 0; for (const st of this.streams) if (st.p && st.p.el) n++; return n; },
  // start pre-rolls (one seek each) ahead of the compositor, free finished streams
  tick(f) {
    this.cursor = f;
    for (const st of this.streams) {
      if (st.p && st.f1 <= f) { st.p.close(); st.p = null; st.gone = true; }
    }
    for (const st of this.streams) {
      if (st.gone || st.fs > f + this.LOOK) continue;
      if (!st.p) {
        if (this.elsInUse() >= this.MAX_ELS) break;
        st.p = new Producer(st); st.p.prepare();
        this.stats.maxEls = Math.max(this.stats.maxEls, this.elsInUse());
      }
    }
  },
  async frame(itemId, key, t, f, k) {
    const list = this.byKey.get(key + '|' + itemId);
    const st = list && list.find((s) => f >= s.fs && f < s.f1);
    if (!st || Math.abs(st.k - k) > 1e-9) { this.stats.unplanned++; return null; }
    if (!st.p) {
      if (st.gone) { this.stats.unplanned++; return null; }
      st.p = new Producer(st); st.p.prepare();
    }
    while (st.p.state === 'new' || st.p.state === 'preparing') await new Promise((r) => { const tm = setTimeout(r, 30); st.p.waiters.set(0, () => { clearTimeout(tm); r(); }); });
    return st.p.get(f);
  },
  // presentation drops frames when playback runs close to the display rate (measured: 60 fps → 4% of frames
  // missed, 30 → 0.3%, 20 → 0 in headless Chrome), so frames are presented at about half the refresh rate,
  // lower after any miss, recovering slowly
  onMiss() { this.beta = Math.max(0.4, this.beta * 0.8); },
  onClean() { this.beta = Math.min(1, this.beta * 1.003); },
  measureRefresh() {
    return new Promise((resolve) => {
      const ts = []; let done = false;
      const fin = () => { if (done) return; done = true; const d = []; for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]); resolve(d.length >= 4 ? clamp(1000 / median(d), 24, 120) : 60); };
      const step = (t) => { ts.push(t); if (ts.length >= 13) fin(); else requestAnimationFrame(step); };
      requestAnimationFrame(step); setTimeout(fin, 600);
    });
  },
  pauseAll() {
    this.hidden = true;
    for (const st of this.streams) if (st.p && st.p.state === 'playing') st.p.pause();
  },
  resumeAll() { this.hidden = false; /* a blocked compositor restarts its stream's playback */ },
};
