// ===================== 10 INGEST & FRAMES =====================
const S = {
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

const Ingest = {
  async addFiles(fileList) {
    const files = Array.from(fileList || []);
    const accepted = [];
    for (const f of files) {
      const t = f.type || '';
      const byExt = /\.(mp4|mov|m4v|webm|hevc|3gp)$/i.test(f.name) ? 'video' : /\.(jpe?g|png|webp|heic|heif|gif|avif)$/i.test(f.name) ? 'image' : null;
      const kind = t.startsWith('video/') ? 'video' : t.startsWith('image/') ? 'image' : byExt;
      if (!kind) { UI.toast(`הקובץ ${f.name} לא נתמך בדפדפן הזה`); continue; }
      accepted.push({ f, kind });
    }
    const room = 12 - S.items.filter((i) => i.status === 'ok').length;
    if (accepted.length > room) UI.toast('אפשר עד 12 קבצים – הוספתי את הראשונים');
    const take = accepted.slice(0, Math.max(0, room));
    const added = [], bad = {};
    if (take.length) { S.analysis = null; S.aiCls = null; }
    const baseOrder = S.items.length;
    for (let i = 0; i < take.length; i++) {
      const { f, kind } = take[i];
      const id = 'm' + (S.nextId++);
      const item = { id, name: f.name, kind, order: baseOrder + i, w: 0, h: 0, duration: 0, lastModified: f.lastModified || 0, mark: 'auto', status: 'ok', probing: true };
      S.items.push(item);
      S.side[id] = { file: f, url: URL.createObjectURL(f), thumbUrl: null, bitmap: null };
      added.push(item);
      UI.renderGrid && UI.renderGrid();
      try {
        if (kind === 'video') await this.probeVideo(item); else await this.probeImage(item);
      } catch (e) { Log.err('E-FILE', e); item.status = 'dropped'; item.dropReason = 'unsupported'; }
      item.probing = false;
      if (item.status === 'dropped') (bad[item.dropReason] = bad[item.dropReason] || []).push(item.name);
      UI.renderGrid && UI.renderGrid();
    }
    // one toast per kind of problem, not one per file
    if (bad.unsupported_hevc) UI.toast(`${bad.unsupported_hevc.length > 1 ? bad.unsupported_hevc.length + ' סרטונים' : 'הסרטון ' + bad.unsupported_hevc[0]} בפורמט שהדפדפן הזה לא מצליח לפתוח (כנראה HEVC). פתרון: באייפון – הגדרות › מצלמה › פורמטים › 'הכי תואם', או שלחי את הסרטון לעצמך בוואטסאפ ושמרי מחדש.`, 9000);
    if (bad.unsupported_heic) UI.toast(`${bad.unsupported_heic.length > 1 ? bad.unsupported_heic.length + ' תמונות' : 'התמונה ' + bad.unsupported_heic[0]} בפורמט HEIC שהדפדפן הזה לא פותח. צלמי מסך לתמונה או שמרי אותה כ-JPG ונסי שוב.`, 8000);
    if (bad.unsupported) UI.toast(bad.unsupported.length > 1 ? `${bad.unsupported.length} קבצים לא נתמכים בדפדפן הזה: ${bad.unsupported.join(', ').slice(0, 80)}` : `הקובץ ${bad.unsupported[0]} לא נתמך בדפדפן הזה`);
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
    let tot = 0, capped = false;
    for (const it of S.items) {
      if (it.kind !== 'video' || it.status !== 'ok') { it.anaDur = it.duration; continue; }
      const left = Math.max(0, 180 - tot);
      it.anaDur = Math.min(it.duration, left);
      if (it.anaDur < it.duration - 1e-6) capped = true;
      tot += it.anaDur;
    }
    if (capped && toast) UI.toast('יש יותר מ-3 דקות וידאו – השתמשתי ב-3 הדקות הראשונות');
    return capped;
  },
  async probeVideo(item) {
    const side = S.side[item.id];
    const el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.setAttribute('muted', ''); el.preload = 'metadata';
    hiddenContainer().appendChild(el);
    el.src = side.url;
    const res = await new Promise((resolve) => {
      const t = setTimeout(() => resolve('timeout'), 8000);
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
        hevc = /\.(mov|hevc)$/i.test(f.name) || f.type === 'video/quicktime' ? true : noHevc;
      }
      item.status = 'dropped'; item.dropReason = hevc ? 'unsupported_hevc' : 'unsupported';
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
      } catch (e2) { item.status = 'dropped'; item.dropReason = /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type) ? 'unsupported_heic' : 'unsupported'; return; }
    }
    side.bitmap = bmp; item.w = bmp.width; item.h = bmp.height; item.duration = 0; item.anaDur = 0;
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
