// ===================== 40 VARIETY & MUSIC =====================
const MOODS = {
  luxury_lofi: { he: 'יוקרתי רגוע', bpm: [80, 88] },
  pop_glam: { he: 'פופ זוהר', bpm: [118, 124] },
  afro_house: { he: 'אפרו האוס', bpm: [120, 124] },
};
const TSETS = {
  snappy: { cut: 0.45, flash: 0.30, whip: 0.25 },
  glam: { flash: 0.35, zoomThrough: 0.35, cut: 0.30 },
  soft: { crossfade: 0.6, dipToCream: 0.4 },
  kinetic: { push: 0.35, whip: 0.25, flash: 0.2, cut: 0.2 },
  cine: { crossfade: 0.45, iris: 0.3, dipToCream: 0.25 },
};
const TDUR = { cut: 0, flash: 6, whip: 8, zoomThrough: 8, crossfade: 10, dipToCream: 10, push: 8, iris: 14 };

const Variety = {
  history() { const h = Store.get(KEY_HISTORY, []); return Array.isArray(h) ? h : []; },
  pushHistory(e) { const h = this.history(); h.push(e); Store.set(KEY_HISTORY, h.slice(-8)); },
  counts(A) {
    const ok = A.segments.filter((s) => !s.dropped && s.q >= 0.25 && A.items.find((i) => i.id === s.itemId).status === 'ok');
    const c = (cat) => ok.filter((s) => s.cat === cat).length;
    return { result: c('result'), process: c('process'), before: c('before'), after: c('after'), detail: c('detail') };
  },
  // distinct files (not segments): one clip cut into many segments is still one shot to the viewer
  files(A, cats) {
    const ok = A.segments.filter((s) => !s.dropped && s.q >= 0.25 && (!cats || cats.includes(s.cat)) && A.items.find((i) => i.id === s.itemId).status === 'ok');
    return new Set(ok.map((s) => s.itemId)).size;
  },
  requires(id, A) {
    const n = this.counts(A), all = this.files(A);
    if (id === 'makeover') return n.before >= 1 && n.after + n.result >= 1 && this.files(A, ['before']) >= 1 && this.files(A, ['after', 'result']) >= 1 && this.files(A, ['before', 'after', 'result']) >= 2;
    if (id === 'pov') return n.result + n.after >= 1 && n.process >= 1 && all >= 2;
    if (id === 'ba_reveal') return n.before >= 1 && (n.after >= 1 || n.result >= 1);
    if (id === 'countdown') return n.result + n.after >= 1 && all >= 3; // hook + three reasons
    if (id === 'calm_process') return this.files(A, ['process']) >= 2;
    if (id === 'this_or_that') return !!Storyboard.pickPair(A);
    if (id === 'myth_truth') return n.result + n.after >= 1 && n.process >= 1 && all >= 2;
    if (id === 'beat_sync') return n.result + n.after >= 1 && all >= 2 && Storyboard.rapidPool(A, ['process', 'detail', 'result', 'after']).length >= 3;
    if (id === 'speed_ramp') return n.result + n.after >= 1 && n.process >= 1 && all >= 2;
    if (id === 'cinematic') return n.result + n.after >= 1 && n.process >= 1 && all >= 2;
    return false;
  },
  BASE: { makeover: 3, pov: 1, ba_reveal: 1.3, countdown: 0.9, calm_process: 0.7, this_or_that: 1.1, myth_truth: 1, beat_sync: 1.1, speed_ramp: 1, cinematic: 0.9 },
  chooseRecipe(rng, A, user, hist) {
    let toast = null;
    if (user && user !== 'auto') {
      if (this.requires(user, A)) return { id: user };
      toast = REQ_HE[user] || 'לסגנון הזה חסר חומר – בחרתי סגנון אחר';
    }
    const ids = Object.keys(RECIPES), base = this.BASE;
    let avail = ids.filter((i) => this.requires(i, A));
    // before/after material: calm, readable styles only (fast beat cuts stay available when she picks them)
    const baMat = avail.includes('makeover');
    // still waiting for her answer (before or after?): no fast beat styles and no side-by-side "results"
    if (A.askIds && A.items.some((i) => A.askIds.includes(i.id) && i.mark === 'auto')) avail = avail.filter((i) => !['beat_sync', 'speed_ramp', 'pov', 'countdown', 'this_or_that'].includes(i));
    if (baMat) avail = avail.filter((i) => !['beat_sync', 'speed_ramp', 'pov', 'countdown', 'this_or_that'].includes(i));
    // the first reel of such material is always "המהפך"
    if (baMat && this.files(A, ['process']) === 0 && !hist.slice(-3).some((h) => h.recipe === 'makeover')) return { id: 'makeover', toast };
    // the last four styles are skipped while enough others are available (five presses → five different looks)
    const recent = hist.slice(avail.length >= 6 ? -4 : avail.length >= 3 ? -2 : -1).map((h) => h.recipe);
    const last3 = hist.slice(-6).map((h) => h.recipe);
    const w = ids.map((id) => {
      if (!avail.includes(id)) return 0;
      let x = base[id] || 1;
      if (recent.includes(id)) x *= 0;
      else if (last3.includes(id)) x *= 0.4;
      return x;
    });
    let id;
    if (w.every((x) => x <= 0)) {
      const last = hist.length ? hist[hist.length - 1].recipe : null;
      id = avail.length ? [...avail].sort((a, b) => base[b] - base[a])[0] : 'pov'; // pov degrades most gracefully
      if (avail.length > 1 && id === last) id = avail.find((x) => x !== last);
    } else id = RNG.pick(rng, ids, w);
    return { id, toast };
  },
  chooseMood(rng, recipe, user, hist) {
    if (user && user !== 'auto') return user;
    const r = RECIPES[recipe];
    const ids = Object.keys(r.moods);
    const last = hist.length ? hist[hist.length - 1].mood : null;
    return RNG.pick(rng, ids, ids.map((m) => r.moods[m] * (m === last ? 0.2 : 1)));
  },
  chooseAngle(rng, recipe, hist) {
    const r = RECIPES[recipe];
    const recent = hist.slice(-5).map((h) => h.angle);
    const pool = r.angles.filter((a) => !recent.includes(a));
    return RNG.pick(rng, pool.length ? pool : r.angles);
  },
  chooseTSet(rng, recipe, hist) {
    const r = RECIPES[recipe];
    const recent = hist.slice(-2).map((h) => h.tset);
    return RNG.pick(rng, r.tsets, r.tsets.map((t) => (recent.includes(t) ? 0.25 : 1)));
  },
  chooseTPack(rng, recipe, hist) {
    const r = RECIPES[recipe];
    const packs = r.tpacks || ['classic'];
    const recent = hist.slice(-2).map((h) => h.tpack);
    return RNG.pick(rng, packs, packs.map((t) => (recent.includes(t) ? 0.25 : 1)));
  },
  recentHooks(hist) { return hist.slice(-5).map((h) => h.hook).filter(Boolean); },
  recentIdeas(hist) { return hist.slice(-2).flatMap((h) => h.ideas || []); },
};

// ---------------- Music ----------------
const Music = {
  plan(mood, rng) {
    if (mood === 'silent' || !MOODS[mood]) return { mood: 'silent', bpm: 120 };
    const [lo, hi] = MOODS[mood].bpm;
    return {
      mood, bpm: lo + Math.floor(rng() * (hi - lo + 1)), transpose: Math.floor(rng() * 7) - 3,
      drumVar: rng() < 0.5 ? 0 : 1, prog: rng() < 0.5 ? 0 : 1, lead: rng() < 0.6,
    };
  },
  grid(plan, hookEnd, duration) {
    const bpm = plan.bpm;
    const beatLen = 60 / bpm, barLen = 4 * beatLen;
    const offset = ((hookEnd % barLen) + barLen) % barLen;
    const beats = [], downbeats = [];
    for (let k = -1; ; k++) {
      const t = offset - barLen + k * beatLen;
      if (t > duration + 4) break;
      if (t >= -1e-6) { beats.push(r3(t)); if (Math.round((t - offset) / beatLen) % 4 === 0) downbeats.push(r3(t)); }
    }
    return { bpm, offset: r3(offset), beatLen: r3(beatLen), barLen: r3(barLen), beats, downbeats, drop: r3(hookEnd), duration: r3(duration) };
  },
  midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  async render(plan, grid, endStart, frames, SR, rng) {
    const T = frames / FPS;
    const ctx = new OfflineAudioContext(2, Math.ceil((T + 0.3) * SR), SR);
    const noiseBuf = ctx.createBuffer(1, SR, SR);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 6; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
    const drop = grid.drop;
    lp.frequency.setValueAtTime(600, 0);
    lp.frequency.setValueAtTime(600, Math.max(0.01, 0.75 * drop));
    lp.frequency.exponentialRampToValueAtTime(18000, Math.max(0.02, drop));
    comp.connect(lp); lp.connect(ctx.destination);
    const drums = ctx.createGain(); drums.gain.value = 0.9; drums.connect(comp);
    const harm = ctx.createGain(); harm.gain.value = 1; harm.connect(comp);
    const bass = ctx.createGain(); bass.gain.value = 1; bass.connect(comp);
    const lead = ctx.createGain(); lead.gain.value = 1; lead.connect(comp);
    const tp = plan.transpose || 0;
    const hz = (m) => this.midiHz(m + tp);
    const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + dec); };
    const noise = (t, dur, filt, f, q, v, dest) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; const bf = ctx.createBiquadFilter(); bf.type = filt; bf.frequency.value = f; if (q) bf.Q.value = q;
      const g = ctx.createGain(); env(g, t, 0.002, v, dur); s.connect(bf); bf.connect(g); g.connect(dest);
      s.start(t, rng() * 0.5, dur + 0.05); return bf;
    };
    const P = {
      kick: (t, v) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        const g = ctx.createGain(); env(g, t, 0.003, v, 0.38); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.45);
        noise(t, 0.003, 'highpass', 2000, 0, 0.15 * v, drums);
      },
      snare: (t, v) => { noise(t, 0.18, 'bandpass', 1800, 0.8, v * 0.7, drums); const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 185; const g = ctx.createGain(); env(g, t, 0.002, v * 0.4, 0.08); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.12); },
      clap: (t, v) => { for (const d of [0, 0.012, 0.024]) noise(t + d, 0.02, 'bandpass', 1200, 1.2, v * 0.6, drums); noise(t + 0.024, 0.15, 'bandpass', 1200, 1.2, v * 0.4, drums); },
      hat: (t, v, open) => noise(t, open ? 0.22 : 0.04, 'highpass', 7500, 0, v * 0.35, drums),
      shaker: (t, v) => noise(t, 0.06, 'bandpass', 6000, 2, v * 0.3, drums),
      rim: (t, v) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 420; const g = ctx.createGain(); env(g, t, 0.001, v * 0.15, 0.03); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.05); noise(t, 0.03, 'bandpass', 2500, 1, v * 0.3, drums); },
      tom: (t, f, v) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(0.7 * f, t + 0.15); const g = ctx.createGain(); env(g, t, 0.002, v * 0.5, 0.25); o.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.3); },
      sub: (t, m, dur, v) => {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 200; f.connect(bass);
        for (const [type, lv] of [['sine', 1], ['triangle', 0.15]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(m); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * lv * 0.6, t + 0.01); g.gain.setValueAtTime(v * lv * 0.6, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(f); o.start(t); o.stop(t + dur + 0.05); }
      },
      sawBass: (t, m, dur, v) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = ctx.createGain(); env(g, t, 0.005, v * 0.25, dur); o.connect(f); f.connect(g); g.connect(bass); o.start(t); o.stop(t + dur + 0.05); },
      rhodes: (t, notes, dur, v) => {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200;
        const trem = ctx.createGain(); trem.gain.value = 0.85; const lfo = ctx.createOscillator(); lfo.frequency.value = 4.5; const lg = ctx.createGain(); lg.gain.value = 0.15; lfo.connect(lg); lg.connect(trem.gain); lfo.start(t); lfo.stop(t + dur + 1.7);
        f.connect(trem); trem.connect(harm);
        for (const m of notes) for (const [h, lv] of [[1, 1], [2, 0.25], [3, 0.08]]) { const o = ctx.createOscillator(); o.frequency.value = hz(m) * h; const g = ctx.createGain(); env(g, t, 0.005, v * lv * 0.09, 1.6); o.connect(g); g.connect(f); o.start(t); o.stop(t + 1.7); }
      },
      pad: (t, notes, dur, v) => {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(harm);
        for (const m of notes) for (const ct of [-8, 0, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = ct; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 * v * 0.25, t + 0.4); g.gain.setValueAtTime(0.12 * v * 0.25, t + Math.max(0.41, dur)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6); o.connect(g); g.connect(f); o.start(t); o.stop(t + dur + 0.7); }
      },
      pluck: (t, m, v) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.15); const g = ctx.createGain(); env(g, t, 0.003, v * 0.12, 0.25); o.connect(f); f.connect(g); g.connect(lead); o.start(t); o.stop(t + 0.3); },
      marimba: (t, m, v) => { const o = ctx.createOscillator(); o.frequency.value = hz(m); const g = ctx.createGain(); env(g, t, 0.002, v * 0.25, 0.5); o.connect(g); g.connect(lead); o.start(t); o.stop(t + 0.55); const o2 = ctx.createOscillator(); o2.frequency.value = hz(m) * 4; const g2 = ctx.createGain(); env(g2, t, 0.001, v * 0.075, 0.08); o2.connect(g2); g2.connect(lead); o2.start(t); o2.stop(t + 0.1); },
      riser: (t0, t1) => { if (t1 - t0 < 0.1) return; const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(300, t0); f.frequency.exponentialRampToValueAtTime(8000, t1); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.1, t1); g.gain.linearRampToValueAtTime(0.0001, t1 + 0.05); s.connect(f); f.connect(g); g.connect(comp); s.start(t0); s.stop(t1 + 0.06); },
      crash: (t) => noise(t, 1.2, 'highpass', 5000, 0, 0.16, comp),
      crackle: (t0, t1) => { for (let t = t0; t < t1; t += 1 / 12 * (0.5 + rng())) { const b = ctx.createBuffer(1, 2, SR); b.getChannelData(0)[0] = rng() < 0.5 ? 1 : -1; const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000; const g = ctx.createGain(); g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(comp); s.start(t); } },
    };
    const step = grid.beatLen / 4;
    const mood = plan.mood;
    const swing = mood === 'luxury_lofi' ? 0.14 : 0;
    const breakStart = endStart - grid.barLen;
    const chordsOf = () => {
      if (mood === 'luxury_lofi') return plan.prog === 0 ? [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]] : [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]];
      if (mood === 'pop_glam') return plan.prog === 0 ? [[57, 60, 64], [53, 57, 60], [48, 52, 55, 60], [55, 59, 62]] : [[53, 57, 60], [55, 59, 62], [57, 60, 64], [57, 60, 64]];
      return plan.prog === 0 ? [[55, 58, 62, 65], [55, 58, 62, 65], [48, 51, 55, 58], [48, 51, 55, 58]] : [[55, 58, 62, 65], [55, 58, 62, 65], [51, 55, 58, 62], [51, 55, 58, 62]];
    };
    const chords = chordsOf();
    const pat = (s) => s.split('');
    const kickPat = mood === 'luxury_lofi' ? pat(plan.drumVar ? 'x......x..x.....' : 'x.........x.....') : pat('x...x...x...x...');
    const rimPat = mood === 'luxury_lofi' ? pat('....x.......x...') : mood === 'afro_house' ? pat('...x..x....x..x.') : null;
    const hatPat = pat('x.x.x.x.x.x.x.xx');
    const firstStep = Math.ceil((0 - grid.offset) / step);
    const lastStep = Math.floor((T - grid.offset) / step);
    const pent = [55, 58, 60, 62, 65, 67, 70];
    const marimbaPhrase = Array.from({ length: 5 }, () => pent[Math.floor(rng() * pent.length)] + 12);
    const kicks = [];
    for (let k = firstStep; k <= lastStep; k++) {
      let t = grid.offset + k * step;
      const si = ((k % 16) + 16) % 16;
      if (swing && si % 2 === 1) t += swing * step;
      if (t < 0 || t >= T) continue;
      const bar = Math.floor((k - 0) / 16);
      const chord = mood === 'afro_house' ? chords[((Math.floor(bar / 1) % 4) + 4) % 4] : chords[((bar % 4) + 4) % 4];
      const inEnd = t >= endStart - 1e-3;
      const inBreak = t >= breakStart - 1e-3 && !inEnd;
      const intro = t < drop - 1e-3;
      if (inEnd) continue;
      // hats in all sections
      if (mood === 'luxury_lofi') { if (hatPat[si] === 'x' && (!intro || si % 4 === 0)) P.hat(t, si % 4 === 0 ? 0.5 : 0.3, false); }
      else if (mood === 'pop_glam') { P.hat(t, 0.25 * (intro ? 0.6 : 1), false); if (si % 4 === 2 && !intro) P.hat(t, 0.5, true); }
      else { const sv = [0.6, 0.3, 0.45, 0.3][si % 4]; P.shaker(t, sv * (intro ? 0.6 : 1)); }
      if (inBreak) continue;
      const half = intro;
      if (kickPat[si] === 'x' && (!half || si === 0 || si === 8)) { P.kick(t, 1); kicks.push(t); }
      if (mood === 'pop_glam' && (si === 4 || si === 12) && !half) P.clap(t, 0.8);
      if (rimPat && rimPat[si] === 'x' && !half) P.rim(t, 0.7);
      if (mood === 'afro_house' && (si === 3 || si === 11) && !half) P.tom(t, si === 3 ? 180 : 240, 0.8);
      // bass
      const root = chord[0] - 24;
      if (mood === 'luxury_lofi' && (si === 0 || si === 10)) P.sub(t, root, step * 6, 0.9);
      if (mood === 'afro_house' && (plan.drumVar ? [0, 6, 11] : [0, 7, 10]).includes(si)) P.sub(t, root, step * 3, 0.9);
      if (mood === 'pop_glam' && si % 4 === 2 && !half) P.sawBass(t, root + 12, step * 1.6, 0.9);
      // harmony
      if (mood === 'luxury_lofi' && (si === 0 || si === 6)) P.rhodes(t, chord, step * 6, 0.9);
      if ((mood === 'pop_glam' || mood === 'afro_house') && si === 0) P.pad(t, chord, step * 16, mood === 'afro_house' ? 0.66 : 1);
      // lead
      if (mood === 'pop_glam' && !half && si % 2 === 0) P.pluck(t, chord[[0, 1, 2, 1][(si / 2) % 4]] + 12, 0.3);
      if (mood === 'afro_house' && !half && [0, 3, 6, 10, 13].includes(si)) P.marimba(t, marimbaPhrase[[0, 3, 6, 10, 13].indexOf(si)], 0.8);
      if (mood === 'luxury_lofi' && plan.lead && !half && (si === 0 || si === 4 || si === 8 || si === 12) && bar % 2 === 0) P.marimba(t, pent[(bar + si / 4) % pent.length] + 12, 0.35);
      // pop: snare roll in the bar before the end card is a break here → add fill in the bar before the break
      if (mood === 'pop_glam' && t >= breakStart - grid.barLen && t < breakStart && si >= 8) P.snare(t, 0.3 + 0.05 * (si - 8));
    }
    if (mood === 'luxury_lofi') P.crackle(0, T);
    P.riser(Math.max(0, drop - grid.barLen), drop);
    P.riser(Math.max(0, breakStart), endStart);
    P.crash(endStart);
    P.kick(endStart, 1);
    const tonic = chords[0];
    if (mood === 'luxury_lofi') P.rhodes(endStart, tonic, 2, 1); else P.pad(endStart, tonic, 1.6, 1);
    P.sub(endStart, tonic[0] - 24, 1.5, 0.9);
    // sidechain
    if (mood !== 'luxury_lofi') for (const t of kicks) for (const g of [harm.gain, bass.gain]) { g.setValueAtTime(1, t + 0.004); g.linearRampToValueAtTime(0.45, t + 0.005 + 0.01); g.linearRampToValueAtTime(1, t + 0.18); }
    const rendered = await ctx.startRendering();
    // post: exact length, normalise to -1 dBFS, 1.2 s fade-out
    const len = Math.round(frames / FPS * SR);
    const out = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: SR });
    let peak = 1e-6;
    for (let c = 0; c < 2; c++) { const d = rendered.getChannelData(c); for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i] || 0)); }
    const gain = Math.pow(10, -1 / 20) / peak;
    const fadeN = Math.round(1.2 * SR);
    for (let c = 0; c < 2; c++) {
      const src = rendered.getChannelData(c), dst = out.getChannelData(c);
      for (let i = 0; i < len; i++) { let v = (src[i] || 0) * gain; const r = len - i; if (r < fadeN) v *= r / fadeN; dst[i] = v; }
    }
    return out;
  },
};
