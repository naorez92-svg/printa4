// ===================== 64 ENCODE: WebCodecs → validated MP4, safer fallbacks, diagnostics =====================
// The encoder's output is only collected here (copied). After flush the stream is normalized (Annex-B or AVCC,
// avcC from the description or rebuilt from in-band SPS/PPS, B-frame composition offsets), muxed, and the MP4
// is parsed and test-decoded. Anything invalid → the next, safer attempt. The user never gets a broken file.
// (Before: chunks went into the muxer inside the encoder's output callback, where any throw — a null duration,
// out-of-order B-frame timestamps — is swallowed by WebCodecs and the frame silently vanishes.)

// ---------------- diagnostics (long-press the badge, or ?debug=1) ----------------
const KEY_DIAG = 'hani.diag.v1';
const Diag = {
  data: null,
  reset(extra) {
    this.data = { at: new Date().toISOString(), ua: navigator.userAgent, ...extra, attempts: [], audio: null, final: null, errors: [] };
  },
  attempt(o) { this.data && this.data.attempts.push(o); return o; },
  err(where, e) { if (this.data) this.data.errors.push(`${where}: ${(e && (e.name ? e.name + ' ' : '') + (e.message || e)) || e}`.slice(0, 300)); },
  save() { try { Store.set(KEY_DIAG, this.data); } catch (_) {} },
  text() {
    const d = this.data || Store.get(KEY_DIAG, null);
    if (!d) return 'אין עדיין נתוני ייצוא.';
    return JSON.stringify({ ...d, warnings: Log.warnings.slice(-25) }, null, 1);
  },
};

// ---------------- H.264 bitstream helpers ----------------
const H264 = {
  isAnnexB(u) { return u.length > 4 && u[0] === 0 && u[1] === 0 && (u[2] === 1 || (u[2] === 0 && u[3] === 1)); },
  splitAnnexB(u) {
    const out = []; let i = 0, start = -1;
    const push = (end) => { let e = end; while (e > start && u[e - 1] === 0) e--; if (e > start) out.push(u.subarray(start, e)); };
    while (i + 2 < u.length) {
      if (u[i] === 0 && u[i + 1] === 0 && u[i + 2] === 1) { if (start >= 0) push(i); i += 3; start = i; } else i++;
    }
    if (start >= 0) push(u.length);
    return out;
  },
  splitAvcc(u, L) {
    const out = []; let i = 0;
    while (i + L <= u.length) {
      let len = 0; for (let k = 0; k < L; k++) len = len * 256 + u[i + k];
      i += L;
      if (len < 1 || i + len > u.length) return null;
      out.push(u.subarray(i, i + len)); i += len;
    }
    return i === u.length && out.length ? out : null;
  },
  toAvcc(nals) {
    let n = 0; for (const x of nals) n += 4 + x.length;
    const o = new Uint8Array(n); let p = 0;
    for (const x of nals) { o[p] = (x.length >>> 24) & 255; o[p + 1] = (x.length >>> 16) & 255; o[p + 2] = (x.length >>> 8) & 255; o[p + 3] = x.length & 255; o.set(x, p + 4); p += 4 + x.length; }
    return o;
  },
  type: (nal) => nal[0] & 0x1f,
  // AVCDecoderConfigurationRecord (ISO 14496-15), 4-byte NAL lengths; 4:2:0 8-bit extension for High profiles
  buildAvcC(sps, pps) {
    const hi = [100, 110, 122, 144].includes(sps[1]);
    const o = new Uint8Array(11 + sps.length + pps.length + (hi ? 4 : 0));
    let p = 0;
    o[p++] = 1; o[p++] = sps[1]; o[p++] = sps[2]; o[p++] = sps[3]; o[p++] = 0xff; o[p++] = 0xe1;
    o[p++] = sps.length >> 8; o[p++] = sps.length & 255; o.set(sps, p); p += sps.length;
    o[p++] = 1; o[p++] = pps.length >> 8; o[p++] = pps.length & 255; o.set(pps, p); p += pps.length;
    if (hi) { o[p++] = 0xfd; o[p++] = 0xf8; o[p++] = 0xf8; o[p++] = 0; }
    return o;
  },
  parseAvcC(d) {
    if (!d || d.length < 7 || d[0] !== 1) return null;
    const L = (d[4] & 3) + 1; let p = 5; const sps = [], pps = [];
    const ns = d[p++] & 31;
    for (let i = 0; i < ns; i++) { if (p + 2 > d.length) return null; const n = (d[p] << 8) | d[p + 1]; p += 2; if (p + n > d.length) return null; sps.push(d.subarray(p, p + n)); p += n; }
    if (p >= d.length) return null;
    const np = d[p++];
    for (let i = 0; i < np; i++) { if (p + 2 > d.length) return null; const n = (d[p] << 8) | d[p + 1]; p += 2; if (p + n > d.length) return null; pps.push(d.subarray(p, p + n)); p += n; }
    return sps.length && pps.length && L === 4 ? { L, sps, pps } : (sps.length && pps.length ? { L, sps, pps } : null);
  },
  codecOf(avcC) { const h = (v) => v.toString(16).padStart(2, '0'); return 'avc1.' + h(avcC[1]) + h(avcC[2]) + h(avcC[3]); },
};
const u8copy = (src) => { if (!src) return null; const v = src instanceof ArrayBuffer ? new Uint8Array(src) : new Uint8Array(src.buffer, src.byteOffset, src.byteLength); return new Uint8Array(v); };

// normalize collected video chunks → AVCC samples + avcC + timestamps; throws coded reasons
function normalizeVideo(chunks, desc, frames) {
  const fail = (r) => { throw codedErr('E-MP4V', r); };
  if (!chunks.length) fail('no_chunks');
  if (chunks[0].type !== 'key') fail('first_not_key');
  const annexB = H264.isAnnexB(chunks[0].data);
  let avcC = null, descSrc = 'none', L = 4;
  const pd = desc && desc.length ? H264.parseAvcC(desc) : null;
  if (pd) { avcC = desc; descSrc = 'meta'; L = pd.L; }
  let sps = null, pps = null;
  const out = [];
  for (const c of chunks) {
    const nals = annexB ? H264.splitAnnexB(c.data) : H264.splitAvcc(c.data, L);
    if (!nals) fail('bad_nal_framing');
    const keep = [];
    let vcl = false, idr = false;
    for (const n of nals) {
      const t = H264.type(n);
      if (t === 7) { if (!sps) sps = n; continue; }
      if (t === 8) { if (!pps) pps = n; continue; }
      if (t === 9) continue;
      if (t >= 1 && t <= 5) vcl = true;
      if (t === 5) idr = true;
      keep.push(n);
    }
    if (!vcl) fail('no_vcl');
    if (c.type === 'key' && !idr) fail('key_without_idr');
    out.push({ data: H264.toAvcc(keep), type: c.type, ts: c.ts });
  }
  if (!avcC) { if (sps && pps) { avcC = H264.buildAvcC(sps, pps); descSrc = 'built'; } else fail('no_avcC'); }
  // timestamps: presentation index of each chunk (decode order may differ: B-frames)
  const fd = 1e6 / 30;
  const idx = out.map((c, i) => (Number.isFinite(c.ts) ? Math.round(c.ts / fd) : i));
  const seen = new Set(idx);
  if (frames != null && (out.length !== frames || seen.size !== out.length || Math.min(...idx) !== 0 || Math.max(...idx) !== frames - 1)) fail(`frame_count ${out.length}/${frames} uniq ${seen.size}`);
  const sorted = [...idx].sort((a, b) => a - b);
  let D = 0; for (let i = 0; i < idx.length; i++) D = Math.max(D, sorted[i] - idx[i]);
  for (let i = 0; i < out.length; i++) { out[i].pts = Math.round((idx[i] + D) * fd); out[i].cto = Math.round((idx[i] + D - sorted[i]) * fd); }
  return { samples: out, avcC, codec: H264.codecOf(avcC), descSrc, annexB, reorder: D, bytes: out.reduce((a, c) => a + c.data.length, 0) };
}

// AAC: strip ADTS headers, rebuild the AudioSpecificConfig if missing; Opus: description optional
function normalizeAudio(chunks, desc, codec, sampleRate, channels) {
  if (!chunks.length) return null;
  const out = [];
  let adts = false;
  for (const c of chunks) {
    let d = c.data;
    if (codec === 'aac' && d.length > 7 && d[0] === 0xff && (d[1] & 0xf6) === 0xf0) { adts = true; d = d.subarray((d[1] & 1) ? 7 : 9); }
    out.push({ data: d, ts: c.ts, dur: c.dur });
  }
  for (let i = 1; i < out.length; i++) if (!(out[i].ts > out[i - 1].ts)) return null;
  let description = desc && desc.length ? desc : null, descSrc = description ? 'meta' : 'none';
  // AAC-LC: never trust the encoder's description — WebKit (≤ iOS 27) puts an esds payload there
  // (webkit.org/b/302253), which makes Photos/WhatsApp reject the whole file. The 2-byte ASC is known.
  if (codec === 'aac') {
    const fi = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350].indexOf(sampleRate);
    if (fi < 0) return null;
    description = new Uint8Array([(2 << 3) | (fi >> 1), ((fi & 1) << 7) | (channels << 3)]); descSrc = 'built';
  }
  if (codec === 'opus' && description && description.length < 18) { description = null; descSrc = 'dropped'; }
  return { samples: out, description, descSrc, adts };
}

function muxMp4(v, a, W, H, shiftUs, audioInfo) {
  const m = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(), fastStart: 'in-memory', firstTimestampBehavior: 'cross-track-offset',
    video: { codec: 'avc', width: W, height: H, frameRate: 30 },
    audio: a ? { codec: audioInfo.codec, numberOfChannels: audioInfo.channels, sampleRate: audioInfo.sampleRate } : undefined,
  });
  const fd = Math.round(1e6 / 30);
  v.samples.forEach((c, i) => m.addVideoChunkRaw(c.data, c.type, c.pts, fd, i === 0 ? { decoderConfig: { codec: v.codec, codedWidth: W, codedHeight: H, description: v.avcC } } : undefined, c.cto));
  if (a) {
    const dc = { codec: audioInfo.codec === 'aac' ? 'mp4a.40.2' : 'opus', sampleRate: audioInfo.sampleRate, numberOfChannels: audioInfo.channels };
    if (a.description) dc.description = a.description;
    a.samples.forEach((c, i) => m.addAudioChunkRaw(c.data, 'key', c.ts + shiftUs, c.dur, i === 0 ? { decoderConfig: dc } : undefined));
  }
  m.finalize();
  return new Uint8Array(m.target.buffer);
}

// ---------------- MP4 structural check ----------------
const Mp4Check = {
  boxes(u, s, e) {
    const out = []; let p = s;
    while (p + 8 <= e) {
      let size = ((u[p] << 24) >>> 0) + (u[p + 1] << 16) + (u[p + 2] << 8) + u[p + 3]; const type = String.fromCharCode(u[p + 4], u[p + 5], u[p + 6], u[p + 7]);
      let hdr = 8;
      if (size === 1) { size = Number((BigInt(u[p + 8]) << 56n) | (BigInt(u[p + 9]) << 48n) | (BigInt(u[p + 10]) << 40n) | (BigInt(u[p + 11]) << 32n)) + ((u[p + 12] << 24) >>> 0) + (u[p + 13] << 16) + (u[p + 14] << 8) + u[p + 15]; hdr = 16; }
      else if (size === 0) size = e - p;
      if (size < hdr || p + size > e) return null;
      out.push({ type, s: p, d: p + hdr, e: p + size }); p += size;
    }
    return p === e ? out : null;
  },
  u32: (u, p) => ((u[p] << 24) >>> 0) + (u[p + 1] << 16) + (u[p + 2] << 8) + u[p + 3],
  validate(u, expect) {
    const r = { ok: false, bytes: u.length, tracks: [] };
    const top = this.boxes(u, 0, u.length);
    if (!top) return { ...r, reason: 'bad_top_boxes' };
    const get = (list, t) => list && list.find((b) => b.type === t);
    const ftyp = get(top, 'ftyp'), moov = get(top, 'moov'), mdats = top.filter((b) => b.type === 'mdat');
    if (!ftyp || !moov || !mdats.length) return { ...r, reason: 'missing_ftyp_moov_mdat' };
    const mdatBytes = mdats.reduce((a, b) => a + (b.e - b.d), 0);
    for (const trak of this.boxes(u, moov.d, moov.e).filter((b) => b.type === 'trak')) {
      const mdia = get(this.boxes(u, trak.d, trak.e), 'mdia'); const mb = mdia && this.boxes(u, mdia.d, mdia.e);
      const hdlr = get(mb, 'hdlr'); const handler = hdlr ? String.fromCharCode(...u.subarray(hdlr.d + 8, hdlr.d + 12)) : '?';
      const minf = get(mb, 'minf'); const stbl = minf && get(this.boxes(u, minf.d, minf.e), 'stbl'); const sb = stbl && this.boxes(u, stbl.d, stbl.e);
      const stsd = get(sb, 'stsd'), stsz = get(sb, 'stsz');
      const t = { handler, samples: stsz ? this.u32(u, stsz.d + 8) : -1, sampleBytes: 0, entry: null, config: 0 };
      if (stsz) { const fixed = this.u32(u, stsz.d + 4); if (fixed) t.sampleBytes = fixed * t.samples; else for (let i = 0; i < t.samples; i++) t.sampleBytes += this.u32(u, stsz.d + 12 + 4 * i); }
      if (stsd) {
        const ent = this.boxes(u, stsd.d + 8, stsd.e); const en = ent && ent[0];
        if (en) {
          t.entry = en.type;
          const skip = en.type === 'avc1' ? 78 : 28;
          const kids = this.boxes(u, en.d + skip, en.e) || [];
          const cfg = kids.find((k) => ['avcC', 'esds', 'dOps'].includes(k.type));
          t.config = cfg ? cfg.e - cfg.d : 0;
          if (en.type === 'avc1' && cfg) t.avcC = !!H264.parseAvcC(u.subarray(cfg.d, cfg.e));
        }
      }
      r.tracks.push(t);
    }
    const v = r.tracks.find((t) => t.handler === 'vide');
    if (!v) return { ...r, reason: 'no_video_track' };
    if (v.entry !== 'avc1' || !v.avcC) return { ...r, reason: 'no_valid_avcC' };
    if (expect.frames != null && v.samples !== expect.frames) return { ...r, reason: `video_samples ${v.samples}/${expect.frames}` };
    const total = r.tracks.reduce((a2, t) => a2 + t.sampleBytes, 0);
    if (mdatBytes < total) return { ...r, reason: `mdat_short ${mdatBytes}<${total}` };
    if (v.sampleBytes < v.samples * 40) return { ...r, reason: 'video_too_small' };
    const au = r.tracks.find((t) => t.handler === 'soun');
    if (expect.audio && (!au || au.samples !== expect.audio || !au.config)) return { ...r, reason: 'audio_track_bad' };
    r.ok = true; r.videoBytes = v.sampleBytes;
    return r;
  },
};

// decode the first few samples with the produced avcC: proves the file's video is decodable
async function decodeTest(v, W, H) {
  if (!('VideoDecoder' in window)) return 'n/a';
  const cfg = { codec: v.codec, codedWidth: W, codedHeight: H, description: v.avcC };
  try { const s = await VideoDecoder.isConfigSupported(cfg); if (!s || !s.supported) return 'unsupported'; } catch (e) { return 'unsupported'; }
  let n = 0, err = null;
  const d = new VideoDecoder({ output: (fr) => { n++; fr.close(); }, error: (e) => { err = e; } });
  try {
    d.configure(cfg);
    const k = Math.min(v.samples.length, 4);
    for (let i = 0; i < k; i++) { const c = v.samples[i]; d.decode(new EncodedVideoChunk({ type: c.type, timestamp: c.pts, data: c.data })); }
    await Promise.race([d.flush(), sleep(5000).then(() => { throw new Error('decode timeout'); })]);
  } catch (e) { err = err || e; }
  try { d.close(); } catch (_) {}
  return err ? 'fail: ' + (err.message || err) : n > 0 ? 'ok' : 'no_output';
}

// ---------------- progress ----------------
const Eta = {
  reset(total) { this.total = total; this.hist = []; this.disp = null; this.t0 = performance.now(); },
  push(done) {
    const now = performance.now(); this.hist.push([now, done]);
    while (this.hist.length > 2 && now - this.hist[0][0] > 4000) this.hist.shift();
    if (done < 12 || now - this.t0 < 1500 || this.hist.length < 2) return null;
    const [ta, fa] = this.hist[0], dt = (now - ta) / 1000, df = done - fa;
    if (dt < 0.5 || df <= 0) return this.disp;
    const eta = (this.total - done) / (df / dt);
    if (!isFinite(eta)) return this.disp;
    if (this.disp != null && now - (this.dispAt || 0) < 1000) return clamp(this.disp, 1, 3600); // smooth at most once a second
    this.dispAt = now;
    this.disp = this.disp == null ? eta : Math.min(this.disp * 1.15 + 1, this.disp + (eta - this.disp) * 0.25);
    return clamp(this.disp, 1, 3600);
  },
};

// ---------------- Encoder ----------------
const Encoder = {
  // WebKit/VideoToolbox: 'realtime' can be much faster than 'quality'. Measured once per session on a synthetic
  // 1080×1920 clip; adopted only if clearly faster and no frame was dropped. Chromium keeps 'quality'.
  async latencyMode(cfg, caps) {
    if (Caps._lat !== undefined) return Caps._lat;
    Caps._lat = { mode: null };
    // 'realtime' lets VideoToolbox drop frames / starve the bitrate and encoding is not the bottleneck:
    // the benchmark is test-only now and its result is never adopted outside tests
    if (!(TESTMODE.active && OPTS.benchEncoder)) return Caps._lat;
    try {
      const c = document.createElement('canvas'); c.width = cfg.width; c.height = cfg.height;
      const x = c.getContext('2d', { alpha: false });
      const tile = document.createElement('canvas'); tile.width = tile.height = 128;
      const tx = tile.getContext('2d'); const rnd = mulberry32(7);
      for (let yy = 0; yy < 128; yy += 4) for (let xx = 0; xx < 128; xx += 4) { const v = (rnd() * 255) | 0; tx.fillStyle = `rgb(${v},${(v * 0.8) | 0},${(v * 0.7) | 0})`; tx.fillRect(xx, yy, 4, 4); }
      const run = async (mode) => {
        const cf = { ...cfg }; if (mode) cf.latencyMode = mode;
        const sup = await VideoEncoder.isConfigSupported(cf).catch(() => null);
        if (!sup || !sup.supported) return null;
        let n = 0, err = null;
        const ve = new VideoEncoder({ output: () => { n++; }, error: (e) => { err = e; } });
        ve.configure(cf);
        const N = 10, t0 = performance.now();
        for (let f = 0; f < N; f++) {
          const g = x.createLinearGradient(0, 0, cfg.width, cfg.height); g.addColorStop(0, '#b08070'); g.addColorStop(1, '#402820');
          x.fillStyle = g; x.fillRect(0, 0, cfg.width, cfg.height);
          for (let yy = 0; yy < cfg.height; yy += 256) for (let xx = 0; xx < cfg.width; xx += 256) x.drawImage(tile, xx + f * 7, yy + f * 5, 256, 256);
          const vf = new VideoFrame(c, { timestamp: Math.round(f * 1e6 / 30), duration: Math.round(1e6 / 30), alpha: 'discard' });
          try { ve.encode(vf, { keyFrame: f === 0 }); } finally { vf.close(); }
        }
        await ve.flush(); const ms = performance.now() - t0; ve.close();
        return err ? null : { ms: Math.round(ms), n };
      };
      const q = await run('quality'), r = await run('realtime');
      c.width = c.height = 0;
      const out = { quality: q, realtime: r, mode: null };
      if (q && r && r.n === 10 && q.n === 10 && r.ms < q.ms * 0.7 && OPTS.benchEncoder === 'adopt') out.mode = 'realtime';
      Caps._lat = out;
    } catch (e) { Log.warn('enc_bench', String(e && e.message)); }
    return Caps._lat;
  },
  // attempts, safest last; each one re-renders, but a broken encoder is detected within the first frames
  rungs(caps, W, lat) {
    const base = W === 1080 ? caps.video1080 : caps.video720;
    const mk = (name, cfg, w, h) => ({ name, w, h, cfg: { width: w, height: h, framerate: 30, ...cfg } });
    const R = [];
    if (W === 1080 && base) {
      const b = { codec: base.codec, bitrate: 10_000_000, bitrateMode: base.bitrateMode, hardwareAcceleration: base.hardwareAcceleration || 'no-preference' };
      if (lat && lat.mode) b.latencyMode = lat.mode;
      R.push(mk('high-avcc', { ...b, avc: { format: 'avc' } }, 1080, 1920));
      R.push(mk('high-annexb', { ...b, avc: { format: 'annexb' } }, 1080, 1920));
      R.push(mk('main', { codec: 'avc1.4d0028', bitrate: 10_000_000, avc: { format: 'avc' } }, 1080, 1920));
      R.push(mk('baseline', { codec: 'avc1.42e028', bitrate: 10_000_000, avc: { format: 'avc' } }, 1080, 1920));
    }
    R.push(mk('720-main', { codec: 'avc1.4d001f', bitrate: 6_000_000, avc: { format: 'avc' } }, 720, 1280));
    R.push(mk('720-base-annexb', { codec: 'avc1.42e01f', bitrate: 6_000_000, avc: { format: 'annexb' } }, 720, 1280));
    R.push({ name: 'mediarecorder', w: 720, h: 1280, mr: true });
    return R;
  },
  // public entry (same signature as before)
  async render(sb0, audioBuffer, audioCfg, onProgress, signal, preview) {
    const caps = await Caps.detect();
    if (!caps.webcodecs || !caps.muxer) throw codedErr('E-ENC', 'no webcodecs/muxer');
    const t0 = performance.now();
    Diag.reset({ caps: { isIOS: caps.isIOS, isWebKit: caps.isWebKit, probed1080: caps.video1080 && caps.video1080.codec, probed720: caps.video720 && caps.video720.codec, aac: !!caps.aac }, frames: sb0.frames, W: sb0.W });
    onProgress && onProgress(0, null, 'prep');
    // 1) audio once (shared by all attempts)
    const audio = await this.encodeAudio(audioBuffer, audioCfg);
    const lat = sb0.W === 1080 ? await this.latencyMode(caps.video1080, caps) : null;
    Diag.data.encBench = lat;
    let last = null, skip1080 = false;
    for (const rung of this.rungs(caps, sb0.W, lat)) {
      if (signal && signal.aborted) throw abortErr();
      if (skip1080 && rung.w === 1080) { Diag.attempt({ rung: rung.name, result: 'skipped (memory)' }); continue; }
      const sb = rung.w === sb0.W ? sb0 : { ...JSON.parse(JSON.stringify(sb0)), W: rung.w, H: rung.h };
      const A = Diag.attempt({ rung: rung.name, cfg: rung.cfg ? { codec: rung.cfg.codec, latencyMode: rung.cfg.latencyMode || 'quality', format: rung.cfg.avc && rung.cfg.avc.format, hw: rung.cfg.hardwareAcceleration } : null });
      try {
        if (OPTS.simSkipTo && TESTMODE.active && rung.name !== OPTS.simSkipTo && !rung.mr) { A.result = 'skipped(test)'; continue; }
        const out = rung.mr ? await this.viaRecorder(sb, audioBuffer, onProgress, signal, preview, A) : await this.viaWebCodecs(sb, rung, audio, onProgress, signal, preview, A);
        A.result = 'ok';
        Diag.data.final = { rung: rung.name, bytes: out.main.size, silentBytes: out.silent.size, ms: Math.round(performance.now() - t0), hasAudio: out.meta.hasAudio };
        Diag.data.src = this.lastSrc; Diag.save();
        out.meta.ms = Math.round(performance.now() - t0); out.meta.attempts = Diag.data.attempts.map((x) => `${x.rung}:${x.result}`);
        if (rung.w !== sb0.W) out.meta.downscaled = true;
        return out;
      } catch (e) {
        if (e && (e.code === 'E-ABORT' || e.code === 'E-GUARD' || e.code === 'E-BG')) { A.result = e.code; Diag.save(); throw e; }
        A.result = 'fail: ' + ((e && e.code ? e.code + ' ' : '') + (e && e.message || e)).slice(0, 200);
        Diag.err(rung.name, e); Log.warn('enc_attempt_fail', `${rung.name} ${A.result}`);
        last = e;
        if (e && e.code === 'E-MEM') skip1080 = true; // canvas memory exhausted: only 720p can work
        onProgress && onProgress(0, null, 'retry');
      }
    }
    Diag.save();
    throw codedErr('E-MP4', 'all attempts failed: ' + (last && last.message));
  },
  async encodeAudio(buf, cfg) {
    const D = { requested: cfg ? cfg.codec : null };
    Diag.data.audio = D;
    if (!cfg || !buf || !('AudioEncoder' in window) || (TESTMODE.active && OPTS.simNoAudioEncoder)) { D.status = 'none'; return null; }
    try {
      const SR = buf.sampleRate, chunks = []; let desc = null, err = null, dcfg = null;
      const ae = new AudioEncoder({
        output: (c, m) => {
          const d = new Uint8Array(c.byteLength); c.copyTo(d);
          chunks.push({ data: d, ts: c.timestamp, dur: c.duration });
          if (m && m.decoderConfig) {
            dcfg = m.decoderConfig;
            if (m.decoderConfig.description && !(TESTMODE.active && OPTS.simAudioNoDesc)) desc = u8copy(m.decoderConfig.description);
            if (TESTMODE.active && OPTS.simAudioEsdsDesc) desc = new Uint8Array([0x03, 0x19, 0, 0, 0, 0x04, 0x11, 0x40, 0x15]); // WebKit 302253 shape
          }
        },
        error: (e) => { err = e; },
      });
      ae.configure({ ...cfg, sampleRate: SR, numberOfChannels: 2 });
      const L0 = buf.getChannelData(0), L1 = buf.getChannelData(1);
      for (let i = 0; i < buf.length; i += 1024) {
        if (err) throw err;
        const n = Math.min(1024, buf.length - i), data = new Float32Array(2 * n);
        data.set(L0.subarray(i, i + n), 0); data.set(L1.subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / SR), data });
        try { ae.encode(ad); } finally { ad.close(); }
        if (ae.encodeQueueSize > 32) await sleep(0);
      }
      await ae.flush(); ae.close();
      if (err) throw err;
      const codec = cfg.codec === 'opus' ? 'opus' : 'aac';
      // what we configured (WebKit's reported config can be wrong: 0 channels)
      const sampleRate = SR, channels = 2;
      if (dcfg && (dcfg.sampleRate !== SR || dcfg.numberOfChannels !== 2)) D.reportedCfg = `${dcfg.sampleRate}/${dcfg.numberOfChannels}`;
      for (const c of chunks) if (!Number.isFinite(c.dur) || c.dur <= 0) c.dur = Math.round((codec === 'opus' ? 960 : 1024) * 1e6 / sampleRate);
      const a = normalizeAudio(chunks, desc, codec, sampleRate, channels);
      const totalSec = chunks.length ? (chunks[chunks.length - 1].ts + chunks[chunks.length - 1].dur) / 1e6 : 0;
      Object.assign(D, { codec, chunks: chunks.length, sampleRate, channels, desc: a ? a.descSrc : null, adts: a ? a.adts : null, sec: r3(totalSec), encDesc8: desc ? Array.from(desc.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join(' ') : null });
      if (!a || Math.abs(totalSec - buf.duration) > 1) { D.status = 'dropped (invalid)'; return null; }
      D.status = 'ok';
      return { ...a, codec, sampleRate, channels };
    } catch (e) { Diag.err('audio', e); Log.err('E-AUDIO', e); D.status = 'failed'; return null; }
  },
  // collect → normalize → mux → validate; throws on anything suspicious
  async viaWebCodecs(sb, rung, audio, onProgress, signal, preview, A) {
    const cfg = rung.cfg;
    const sup = await VideoEncoder.isConfigSupported(cfg).catch((e) => ({ supported: false, e }));
    if (!sup || !sup.supported) throw codedErr('E-CFG', 'unsupported config');
    const sim = TESTMODE.active ? OPTS : {};
    const chunks = []; let desc = null, verr = null, metaN = 0;
    const ve = new VideoEncoder({
      output: (c, m) => {
        try {
          if (sim.simDropChunks && chunks.length % 50 === 49 && A.rung === 'high-avcc') { chunks.push(null); return; }
          const d = new Uint8Array(c.byteLength); c.copyTo(d);
          chunks.push({ data: d, type: c.type, ts: c.timestamp });
          if (m && m.decoderConfig) { metaN++; if (m.decoderConfig.description && !sim.simNoDesc) desc = u8copy(m.decoderConfig.description); }
        } catch (e) { verr = verr || e; }
      },
      error: (e) => { verr = verr || e; },
    });
    const ecfg = { ...cfg };
    if (sim.simAnnexB && rung.name === 'high-avcc') ecfg.avc = { format: 'annexb' };
    ve.configure(ecfg);
    A.W = sb.W;
    let checked = false;
    const early = async (f) => {
      // fail fast: by frame 8 the first keyframe should be out; it must yield an avcC and decode
      if (checked || !chunks.length) { if (!checked && f >= 90) throw codedErr('E-MP4V', 'no_output'); return; }
      checked = true;
      const v = normalizeVideo(chunks.filter(Boolean).slice(0, 3), desc, null);
      A.early = { desc: v.descSrc, annexB: v.annexB, codec: v.codec, decode: await decodeTest(v, sb.W, sb.H) };
      if (/^fail|no_output/.test(A.early.decode)) throw codedErr('E-MP4V', 'decode_test ' + A.early.decode);
    };
    const sink = {
      async push(canvas, f) {
        if (verr) throw verr;
        if (sim.simEncErrorAt != null && f === sim.simEncErrorAt && A.rung === 'high-avcc') throw codedErr('E-ENC', 'simulated encoder error');
        if (ve.state === 'closed') throw codedErr('E-ENC', 'encoder closed');
        const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / 30), duration: Math.round(1e6 / 30), alpha: 'discard' });
        try { ve.encode(vf, { keyFrame: f % 60 === 0 }); } finally { vf.close(); }
        while (ve.encodeQueueSize > 4) { if (verr) throw verr; await Promise.race([once(ve, 'dequeue', 50), sleep(10)]); }
        if (f === 8 || f === 30 || f === 90) await early(f);
      },
    };
    try {
      await this.frames(sb, sink, onProgress, signal, preview);
      await ve.flush();
      if (verr) throw verr;
      if (!checked) await early(999);
    } catch (e) {
      if (e && e.code !== 'E-ABORT' && e.code !== 'E-BG' && e.code !== 'E-GUARD' && !e.code) throw codedErr('E-ENC', String(e.message || e));
      throw e;
    } finally { try { if (ve.state !== 'closed') ve.close(); } catch (_) {} }
    A.chunks = chunks.length; A.metaWithConfig = metaN;
    if (chunks.some((c) => !c)) throw codedErr('E-MP4V', `frame_count ${chunks.filter(Boolean).length}/${sb.frames} (dropped)`);
    const v = normalizeVideo(chunks, desc, sb.frames);
    chunks.length = 0; // the normalized copy is all we need: keep peak memory ≈ 3× the file, not 5×
    Object.assign(A, { desc: v.descSrc, annexB: v.annexB, reorder: v.reorder, codecOut: v.codec, videoBytes: v.bytes });
    if (v.bytes < sb.frames * 300) throw codedErr('E-MP4V', 'video_too_small ' + v.bytes);
    const shift = Math.round(v.reorder * 1e6 / 30);
    const info = audio ? { codec: audio.codec, sampleRate: audio.sampleRate, channels: audio.channels } : null;
    let main = null, hasAudio = !!audio, note = audioNote(audio);
    if (audio) {
      try {
        main = muxMp4(v, audio, sb.W, sb.H, shift, info);
        const ck = Mp4Check.validate(main, { frames: sb.frames, audio: audio.samples.length });
        A.checkMain = ck.ok ? 'ok' : ck.reason;
        if (!ck.ok) { Diag.err('mux_audio', ck.reason); main = null; }
      } catch (e) { Diag.err('mux_audio', e); main = null; }
      if (!main) { hasAudio = false; note = 'no-audio'; Diag.data.audio.status = 'dropped (mux)'; }
    }
    const silent = muxMp4(v, null, sb.W, sb.H, 0, null);
    const ck2 = Mp4Check.validate(silent, { frames: sb.frames });
    A.checkSilent = ck2.ok ? 'ok' : ck2.reason;
    if (!ck2.ok) throw codedErr('E-MP4V', 'mp4_check ' + ck2.reason);
    if (sim.simCorruptMp4 && A.rung === 'high-avcc') throw codedErr('E-MP4V', 'mp4_check simulated');
    const dt = await decodeTest(v, sb.W, sb.H); A.decode = dt;
    if (/^fail|no_output/.test(dt)) throw codedErr('E-MP4V', 'decode_test ' + dt);
    let mainB = new Blob([main || silent], { type: 'video/mp4' }), silentB = hasAudio ? new Blob([silent], { type: 'video/mp4' }) : mainB;
    if (mainB.size !== (main || silent).length) throw codedErr('E-MP4V', 'blob_size');
    // the platform's own player must accept it (dimensions, duration, seekable)
    let bad = await verifyMp4(mainB, sb, hasAudio);
    A.verifyMain = bad || 'ok';
    if (bad && hasAudio) {
      const bad2 = await verifyMp4(silentB, sb, false); A.verifySilent = bad2 || 'ok';
      if (!bad2) { Diag.err('verify_main', bad); Diag.data.audio.status = 'dropped (player rejected)'; mainB = silentB; hasAudio = false; note = 'no-audio'; bad = null; }
    }
    if (bad) throw codedErr('E-MP4V', 'player_check ' + bad);
    return { main: mainB, silent: silentB, meta: { hasAudio, audioCodec: hasAudio ? audio.codec : null, videoCodec: v.codec, latencyMode: cfg.latencyMode || 'quality', width: sb.W, height: sb.H, frames: sb.frames, durationSec: r3(sb.frames / FPS), note, src: this.lastSrc, encBench: Caps._lat || null } };
  },
  // last resort: Safari/Chrome record the canvas natively (real-time paced, 720p)
  async viaRecorder(sb, audioBuffer, onProgress, signal, preview, A) {
    if (!('MediaRecorder' in window) || !HTMLCanvasElement.prototype.captureStream) throw codedErr('E-MR', 'no MediaRecorder');
    const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'].find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (_) { return false; } });
    if (!mime) throw codedErr('E-MR', 'no mp4 MediaRecorder');
    A.mime = mime;
    let ac = null, srcNode = null, tracks = [];
    const sink = {
      started: false,
      async begin(canvas) {
        const stream = canvas.captureStream(0);
        this.vt = stream.getVideoTracks()[0];
        if (audioBuffer) {
          try {
            ac = new AudioContext({ sampleRate: audioBuffer.sampleRate });
            if (ac.state !== 'running') await Promise.race([ac.resume(), sleep(800)]);
            if (ac.state === 'running') {
              const dest = ac.createMediaStreamDestination(); srcNode = ac.createBufferSource(); srcNode.buffer = audioBuffer; srcNode.connect(dest);
              stream.addTrack(dest.stream.getAudioTracks()[0]); A.mrAudio = true;
            }
          } catch (e) { Diag.err('mr_audio', e); }
        }
        tracks = stream.getTracks();
        this.parts = [];
        this.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
        this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.parts.push(e.data); };
        this.rec.start(1000);
        this.t0 = performance.now(); this.late = 0;
        if (srcNode) srcNode.start();
      },
      async push(canvas, f) {
        if (!this.rec) await this.begin(canvas);
        if (this.vt.requestFrame) this.vt.requestFrame();
        const due = this.t0 + (f + 1) * 1000 / 30, now = performance.now();
        if (now > due + 34) this.late++;
        if (due > now) await sleep(due - now);
      },
      async end() {
        const done = new Promise((r) => { this.rec.onstop = r; });
        this.rec.stop(); await Promise.race([done, sleep(5000)]);
        for (const t of tracks) try { t.stop(); } catch (_) {}
        try { ac && ac.close(); } catch (_) {}
        return new Blob(this.parts, { type: 'video/mp4' });
      },
    };
    await this.frames(sb, sink, onProgress, signal, preview, { realtime: true });
    const blob = await sink.end();
    A.lateFrames = sink.late; A.bytes = blob.size;
    const u = new Uint8Array(await blob.arrayBuffer());
    const top = Mp4Check.boxes(u, 0, u.length);
    if (!top || !top.find((b) => b.type === 'ftyp') || !top.find((b) => b.type === 'moov' || b.type === 'moof') || blob.size < 50_000) throw codedErr('E-MR', 'recorder output invalid');
    const bad = await verifyMp4(blob, sb, false, true); A.verifyMain = bad || 'ok';
    if (bad) throw codedErr('E-MR', 'player_check ' + bad);
    return { main: blob, silent: blob, meta: { hasAudio: !!A.mrAudio, audioCodec: A.mrAudio ? 'aac' : null, videoCodec: 'mediarecorder', latencyMode: 'recorder', width: sb.W, height: sb.H, frames: sb.frames, durationSec: r3(sb.frames / FPS), note: A.mrAudio ? null : 'no-audio', src: this.lastSrc, encBench: Caps._lat || null } };
  },
  // the frame loop: compositor + source path (playback capture or seeking) → sink
  async frames(sb, sink, onProgress, signal, preview, o = {}) {
    const caps = await Caps.detect();
    const W = sb.W, H = sb.H;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { alpha: false });
    let wake = null;
    const lock = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch (_) {} };
    await lock();
    Compositor.setup(sb);
    SrcStats.reset(); SrcStats.delayMs = TESTMODE.active ? (OPTS.testSeekDelayMs || 0) : 0;
    const usePB = PB.usable(caps);
    if (usePB) { await PB.calibrate(); PB.start(sb, caps); }
    const onHidden = () => { if (document.hidden && PB.active) PB.pauseAll(); };
    document.addEventListener('visibilitychange', onHidden);
    let hiddenSeen = false;
    try {
      Compositor.logOn = true;
      let lastUi = 0;
      Eta.reset(sb.frames);
      for (let f = 0; f < sb.frames; f++) {
        if (signal && signal.aborted) throw abortErr();
        if (document.hidden) {
          if (o.realtime) throw codedErr('E-BG', 'hidden during recording');
          hiddenSeen = true;
          if (PB.active) PB.pauseAll();
          onProgress && onProgress(f / sb.frames, null, 'paused');
          while (document.hidden) { if (signal && signal.aborted) throw abortErr(); await once(document, 'visibilitychange', 1000); }
          await lock();
          Eta.hist = [];
          if (PB.active) PB.resumeAll();
        }
        if (PB.active) PB.tick(f + (sb.story ? sb.story.f0 : 0));
        await Compositor.renderFrame(ctx, f);
        try { await sink.push(canvas, f); } catch (e) { if (hiddenSeen && e && !e.code) throw codedErr('E-BG', String(e.message || e)); throw e; }
        if (f % 3 === 0 && preview) preview(canvas);
        const now = performance.now();
        const eta = Eta.push(f + 1);
        if (now - lastUi > 150 || f === sb.frames - 1) { lastUi = now; onProgress && onProgress((f + 1) / sb.frames, eta, 'run'); }
      }
    } finally {
      document.removeEventListener('visibilitychange', onHidden);
      Compositor.logOn = false;
      if (PB.active) { PB.stop(); this.lastSrc = { path: 'playback', ...PB.stats, seeks: SrcStats.seeks, rvTimeouts: SrcStats.rvTimeouts }; }
      else this.lastSrc = { path: 'seek', seeks: SrcStats.seeks };
      if (this.lastSrc.trace && !OPTS.pbTrace) delete this.lastSrc.trace;
      SrcStats.delayMs = 0;
      Sources.release();
      try { wake && wake.release(); } catch (_) {}
      canvas.width = canvas.height = 0;
      Compositor.teardown();
    }
  },
};
function audioNote(a) { return a ? null : 'no-audio'; }
// the platform player must accept the file: right size, right duration, seekable (catches avcC/esds/sample-table damage)
async function verifyMp4(blob, sb, wantAudio, loose) {
  if (TESTMODE.active && OPTS.simPlayerReject === 'audio' && wantAudio) return 'sim_audio';
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata';
  hiddenContainer().appendChild(v);
  const url = URL.createObjectURL(blob);
  try {
    const p = Promise.race([once(v, 'loadedmetadata', 10000), once(v, 'error', 10000).then(() => false)]);
    v.src = url;
    if (!(await p) || v.error) return 'load';
    if (v.videoWidth !== sb.W || v.videoHeight !== sb.H) return `dims ${v.videoWidth}x${v.videoHeight}`;
    const want = sb.frames / FPS;
    if (isFinite(v.duration) && !(Math.abs(v.duration - want) < (loose ? 2 : 0.35))) return 'duration ' + r3(v.duration);
    if (wantAudio && v.audioTracks && v.audioTracks.length === 0) return 'audio'; // Safari exposes audioTracks
    if (isFinite(v.duration)) { const sp = once(v, 'seeked', 6000); v.currentTime = Math.min(v.duration, want) * 0.6; if (!(await sp)) return 'seek'; }
    return null;
  } finally { try { v.removeAttribute('src'); v.load(); v.remove(); } catch (_) {} URL.revokeObjectURL(url); }
}

