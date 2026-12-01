// ===================== 10 INGEST & FRAMES =====================
const S = {
  ingesting: 0, ingestNote: '',
  items: [], side: {}, nextId: 1,
  analysis: null, aiCls: null, aiUsed: false, lastSB: null, lastResult: null, lastBlobs: null,
  running: false, screen: 'upload', abort: null,
  sample: undefined, downloads: undefined, aiOff: false,
};

let hiddenBox = null;
function hiddenContainer() {
  if (hiddenBox && hiddenBox.isConnected) return hiddenBox;
  hiddenBox = document.createElement('div');
  hiddenBox.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden';
  hiddenBox.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hiddenBox);
  return hiddenBox;
}

function naturalCmp(a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); }

// limits: 12 files; long treatment videos are normal (each analysed up to 10 min, 20 min in total)
const MAX_FILES = 12, MAX_VID_EACH = 600, MAX_VID_TOTAL = 1200, PROBE_TIMEOUT = 20000;
const VID_EXT = /\.(mp4|mov|m4v|webm|hevc|3gp)$/i, IMG_EXT = /\.(jpe?g|png|webp|heic|heif|gif|avif)$/i;
function kindOf(f) {
  const t = (f && f.type) || '', n = (f && f.name) || '';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('image/')) return 'image';
  // iOS may hand over files with an empty (or generic) type: trust the extension
  return VID_EXT.test(n) ? 'video' : IMG_EXT.test(n) ? 'image' : null;
}
function withTimeout(p, ms) { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(() => r('__timeout'), ms); })]).finally(() => clearTimeout(t)); }

const Ingest = {
  // Every selected file gets a tile at once (spinner), then each is opened on its own with a timeout:
  // one broken / slow / iCloud-placeholder file can never block or discard the rest of the batch.
  async addFiles(fileList) {
    let files = [];
    try { files = Array.from(fileList || []); } catch (e) { Log.err('E-FILE', e); }
    if (!files.length) return [];
    S.ingesting = (S.ingesting || 0) + 1;
    const added = [], todo = [];
    try {
      let room = MAX_FILES - S.items.filter((i) => i.status === 'ok').length;
      const baseOrder = S.items.length;
      files.forEach((f, i) => {
        const kind = kindOf(f) || ((f && f.type) === '' ? 'image' : null);
        const name = (f && f.name) || `קובץ ${i + 1}`;
        const id = 'm' + (S.nextId++);
        const item = { id, name, kind: kind || 'image', order: baseOrder + i, w: 0, h: 0, duration: 0, lastModified: (f && f.lastModified) || 0, mark: 'auto', status: 'ok', probing: false };
        let why = null;
        if (!f || !(f.size > 0)) why = 'empty';
        else if (!kind) why = 'unsupported';
        else if (room <= 0) why = 'over_limit';
        if (why) { item.status = 'dropped'; item.dropReason = why; } else { room--; item.probing = true; todo.push(item); }
        S.items.push(item);
        let url = null;
        try { url = why ? null : URL.createObjectURL(f); } catch (e) { item.status = 'dropped'; item.dropReason = 'cant_open'; item.probing = false; }
        S.side[id] = { file: f, url, thumbUrl: null, bitmap: null };
        added.push(item);
      });
      if (todo.length) { S.analysis = null; S.aiCls = null; }
      UI.renderGrid && UI.renderGrid();
      const probeOne = async (item) => {
        if (item.status !== 'ok') { item.probing = false; return; }
        try {
          const r = await withTimeout(item.kind === 'video' ? this.probeVideo(item) : this.probeImage(item), PROBE_TIMEOUT + 6000);
          if (r === '__timeout') { item.timedOut = true; if (item.status === 'ok') { item.status = 'dropped'; item.dropReason = 'cant_open'; } Log.warn('probe_timeout', item.name); }
        } catch (e) { Log.err('E-FILE', e); item.status = 'dropped'; item.dropReason = item.dropReason || 'cant_open'; }
        item.probing = false;
        try { UI.renderGrid && UI.renderGrid(); } catch (_) {}
      };
      // two at a time: fast enough for 12 files, light enough for a phone
      const queue = todo.slice();
      await Promise.all([0, 1].map(async () => { while (queue.length) await probeOne(queue.shift()); }));
    } catch (e) {
      Log.err('E-FILE', e);
      for (const it of added) if (it.probing) { it.probing = false; it.status = 'dropped'; it.dropReason = it.dropReason || 'cant_open'; }
    } finally { S.ingesting--; }
    const bad = {};
    for (const it of added) if (it.status === 'dropped') (bad[it.dropReason] = bad[it.dropReason] || []).push(it.name);
    // one toast per kind of format problem, not one per file
    if (bad.unsupported_hevc) UI.toast(`${bad.unsupported_hevc.length > 1 ? bad.unsupported_hevc.length + ' סרטונים' : 'הסרטון ' + bad.unsupported_hevc[0]} בפורמט שהדפדפן הזה לא מצליח לפתוח (כנראה HEVC). פתרון: באייפון – הגדרות › מצלמה › פורמטים › 'הכי תואם', או שלחי את הסרטון לעצמך בוואטסאפ ושמרי מחדש.`, 9000);
    if (bad.unsupported_heic) UI.toast(`${bad.unsupported_heic.length > 1 ? bad.unsupported_heic.length + ' תמונות' : 'התמונה ' + bad.unsupported_heic[0]} בפורמט HEIC שהדפדפן הזה לא פותח. צלמי מסך לתמונה או שמרי אותה כ-JPG ונסי שוב.`, 8000);
    // one clear, persistent summary line when anything was left out
    const okN = added.filter((i) => i.status === 'ok').length;
    if (okN < added.length) {
      const parts = [];
      if (bad.over_limit) parts.push(`אפשר עד ${MAX_FILES} קבצים`);
      const broken = added.length - okN - (bad.over_limit ? bad.over_limit.length : 0);
      if (broken) parts.push(broken === 1 ? 'קובץ אחד לא נפתח (הקישי עליו לפרטים)' : `${broken} קבצים לא נפתחו (הקישי עליהם לפרטים)`);
      S.ingestNote = `נוספו ${okN} מתוך ${added.length} – ${parts.join(' · ')}`;
    } else S.ingestNote = '';
    this.reorder();
    this.applyVideoCap(true);
    UI.renderGrid && UI.renderGrid();
    return added;
  },
  reorder() {
    const now = Date.now(), fiveY = 5 * 365 * 86400e3;
    const lm = S.items.map((it) => it.lastModified);
    const distinct = new Set(lm).size === lm.length && lm.every((v) => v > now - fiveY && v <= now + 86400e3);
    const sorted = [...S.items].sort((a, b) => {
      if (distinct && a.lastModified !== b.lastModified) return a.lastModified - b.lastModified;
      if (!distinct && a.order !== b.order) return a.order - b.order;
      return naturalCmp(a.name, b.name);
    });
    sorted.forEach((it, i) => (it.order = i));
    S.items = sorted;
  },
  applyVideoCap(toast) {
    let tot = 0, capEach = false, capTot = false;
    for (const it of S.items) {
      if (it.kind !== 'video' || it.status !== 'ok') { it.anaDur = it.duration; continue; }
      const each = Math.min(it.duration, MAX_VID_EACH);
      if (each < it.duration - 1e-6) capEach = true;
      it.anaDur = Math.min(each, Math.max(0, MAX_VID_TOTAL - tot));
      if (it.anaDur < each - 1e-6) capTot = true;
      tot += it.anaDur;
    }
    if (toast && capTot) UI.toast('יש יותר מ-20 דקות וידאו – השתמשתי ב-20 הדקות הראשונות');
    else if (toast && capEach) UI.toast('סרטון ארוך מ-10 דקות – השתמשתי ב-10 הדקות הראשונות שלו');
    return capEach || capTot;
  },
  async probeVideo(item) {
    const side = S.side[item.id];
    const el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.setAttribute('muted', ''); el.preload = 'metadata';
    hiddenContainer().appendChild(el);
    el.src = side.url;
    const res = await new Promise((resolve) => {
      const t = setTimeout(() => resolve('timeout'), PROBE_TIMEOUT);
      el.addEventListener('loadedmetadata', () => { clearTimeout(t); resolve('ok'); }, { once: true });
      el.addEventListener('error', () => { clearTimeout(t); resolve('error'); }, { once: true });
    });
    const bad = res !== 'ok' || el.videoWidth === 0 || !isFinite(el.duration);
    if (bad) {
      const f = side.file;
      // claim HEVC only when the browser refused the format and it can't do HEVC (or it is an iPhone-style .mov/.hevc)
      let hevc = false;
      if (el.error && el.error.code === 4) {
        let noHevc = false;
        try { noHevc = el.canPlayType('video/mp4; codecs="hvc1"') === ''; } catch (_) {}
        hevc = /\.(mov|hevc)$/i.test(f.name) || f.type === 'video/quicktime' ? true : noHevc && !/\.(mp4|m4v)$/i.test(f.name);
      }
      item.status = 'dropped'; item.dropReason = hevc ? 'unsupported_hevc' : 'cant_open';
      Frames.killEl(el);
      return;
    }
    item.w = el.videoWidth; item.h = el.videoHeight; item.duration = el.duration; item.anaDur = el.duration;
    if (item.w * item.h > 1920 * 1080 && UI.tip4k) UI.tip4k();
    // thumbnail
    try {
      const t = Math.min(0.5, item.duration / 2);
      el.preload = 'auto';
      el.currentTime = t;
      await once(el, 'seeked', 3000);
      side.thumbUrl = await makeThumb(el, item.w, item.h);
    } catch (e) { Log.warn('thumb_fail', item.name); }
    Frames.killEl(el);
    if (item.timedOut && side.thumbUrl) { try { URL.revokeObjectURL(side.thumbUrl); } catch (_) {} side.thumbUrl = null; }
  },
  async probeImage(item) {
    const side = S.side[item.id];
    const f = side.file;
    let bmp = null;
    const opts = (w, h) => {
      const s = Math.min(1, 2160 / Math.max(w, h));
      return { imageOrientation: 'from-image', resizeWidth: Math.max(1, Math.round(w * s)), resizeHeight: Math.max(1, Math.round(h * s)), resizeQuality: 'high' };
    };
    try {
      const probe = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const o = opts(probe.width, probe.height);
      if (o.resizeWidth !== probe.width) { bmp = await createImageBitmap(f, o); probe.close(); } else bmp = probe;
    } catch (e) {
      try {
        const img = new Image(); img.decoding = 'async'; img.src = side.url;
        await img.decode();
        bmp = await createImageBitmap(img, opts(img.naturalWidth, img.naturalHeight));
      } catch (e2) { item.status = 'dropped'; item.dropReason = /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type) ? 'unsupported_heic' : 'cant_open'; return; }
    }
    side.bitmap = bmp; item.w = bmp.width; item.h = bmp.height; item.duration = 0; item.anaDur = 0;
    if (item.timedOut) { try { bmp.close(); } catch (_) {} return; }
    side.thumbUrl = await makeThumb(bmp, bmp.width, bmp.height);
  },
  remove(id) {
    const side = S.side[id];
    if (side) {
      try { side.url && URL.revokeObjectURL(side.url); } catch (_) {}
      try { side.thumbUrl && URL.revokeObjectURL(side.thumbUrl); } catch (_) {}
      try { side.bitmap && side.bitmap.close(); } catch (_) {}
    }
    delete S.side[id];
    S.items = S.items.filter((it) => it.id !== id);
    S.analysis = null; S.aiCls = null;
    this.applyVideoCap(false);
  },
  clear() { for (const it of [...S.items]) this.remove(it.id); S.nextId = 1; },
};

async function makeThumb(src, w, h) {
  const s = 240 / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.75));
  c.width = c.height = 0;
  return blob ? URL.createObjectURL(blob) : null;
}

// ---------- Frames ----------
// export-time source statistics (seek count, test-only artificial seek delay)
const SrcStats = { seeks: 0, delayMs: 0, rvTimeouts: 0, reset() { this.seeks = 0; this.rvTimeouts = 0; } };
const Frames = {
  killEl(el) { try { el.pause(); el.removeAttribute('src'); el.load(); el.remove(); } catch (_) {} },
  // el: optional pooled <video> to (re)use; it is not removed on close (the pool owns it)
  async openVideo(item, el0) {
    const side = S.side[item.id];
    const el = el0 || document.createElement('video');
    el.muted = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.setAttribute('muted', ''); el.preload = 'auto';
    if (!el0) hiddenContainer().appendChild(el);
    if (el.getAttribute('src') !== side.url || el.readyState < 1) {
      const p = Promise.race([once(el, 'loadedmetadata', 8000), once(el, 'error', 8000).then(() => false)]);
      el.src = side.url;
      const ok = await p;
      if (!ok || !el.videoWidth) { if (!el0) this.killEl(el); throw codedErr('E-FILE', 'open failed ' + item.name); }
    }
    const caps = await Caps.detect();
    const h = {
      item, el, w: el.videoWidth, h: el.videoHeight, duration: el.duration, presented: -1, timeouts: 0, lastUse: 0, pooled: !!el0,
      async seekTo(t, timeoutMs = 1500) {
        const fps = 30;
        let tq = (Math.floor(t * fps + 1e-6) + 0.5) / fps;
        tq = clamp(tq, 0.5 / fps, Math.max(0.5 / fps, h.duration - 0.5 / fps));
        const fr = Math.floor(tq * fps);
        if (h.presented === fr && el.paused) return true;
        SrcStats.seeks++;
        if (SrcStats.delayMs) await sleep(SrcStats.delayMs);
        if (!el.paused) el.pause();
        let rv = null, afterSeek = false, presented = false, wake = null;
        h.lastMediaTime = null;
        // WebKit, and any in-viewport (pooled) element: the seeked frame becomes drawable only once presented.
        // A callback for an older frame (still queued from before the seek) is ignored.
        const near = (md) => md && md.mediaTime <= tq + 1e-3 && md.mediaTime > tq - 1.5 / fps;
        const waitPresent = (caps.isWebKit || h.pooled) && el.requestVideoFrameCallback;
        if (waitPresent) {
          const cb = (now, md) => {
            if (presented) return;
            if (afterSeek || near(md)) { presented = true; if (near(md)) h.lastMediaTime = md.mediaTime; if (wake) wake(true); }
            else el.requestVideoFrameCallback(cb);
          };
          el.requestVideoFrameCallback(cb);
          rv = new Promise((r) => { wake = r; });
        }
        const p = once(el, 'seeked', timeoutMs);
        el.currentTime = tq;
        const ok2 = await p;
        afterSeek = true;
        if (!ok2) { h.timeouts++; Log.warn('seek_timeout', `${item.name}@${tq.toFixed(3)}`); }
        if (rv && !presented && !(await Promise.race([rv, sleep(h.pooled ? 250 : 50)]))) SrcStats.rvTimeouts = (SrcStats.rvTimeouts || 0) + 1;
        h.presented = ok2 ? fr : h.presented;
        return ok2;
      },
      close() { if (h.pooled) VPool.release(el); else Frames.killEl(el); },
    };
    return h;
  },
};
