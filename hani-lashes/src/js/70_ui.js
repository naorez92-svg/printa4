// ===================== 70 UI, PIPELINE, TEST HOOK, BOOT =====================
const DROP_HE = {
  blurry: 'מטושטש מדי', irrelevant: 'לא קשור לטיפול', too_dark: 'חשוך מדי', too_short: 'קצר מדי', duplicate: 'דומה מדי לקטע אחר',
  user_excluded: 'סימנת להוציא', unsupported: 'סוג קובץ שהדפדפן הזה לא פותח – נסי בספארי או בכרום מעודכנים', unsupported_hevc: 'סוג סרטון שהדפדפן הזה לא פותח – נסי בספארי או בכרום מעודכנים', unsupported_heic: 'סוג תמונה שהדפדפן הזה לא פותח – צלמי מסך של התמונה ובחרי את צילום המסך', unreadable: 'לא הצלחתי לקרוא את הסרטון – הסירי אותו ונסי לבחור אותו שוב', cant_open: 'לא הצלחתי לפתוח את הקובץ הזה – הסירי אותו ובחרי קובץ אחר', empty: 'הקובץ ריק – אולי עדיין יורד מ-iCloud. נסי לבחור אותו שוב', over_limit: 'אפשר עד 12 קבצים – הסירי קובץ אחר ובחרי אותו שוב', eye_closed: 'העין סגורה ברוב הקטע', not_needed: 'לא היה מקום בריל הזה',
};
const WHY_HE = { cant_open: 'לא נפתח', empty: 'קובץ ריק', over_limit: 'מעל 12', unsupported: 'לא נתמך', unsupported_hevc: 'לא נתמך', unsupported_heic: 'לא נתמך' };
const MARK_HE = { before: 'לפני', after: 'אחרי', exclude: 'הוצא', auto: '' };
const $ = (id) => document.getElementById(id);
const UA = navigator.userAgent || '';
const IS_IOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/.test(UA);
// in-app browsers (link opened inside WhatsApp / Instagram / Facebook / TikTok…): downloads and long video work are unreliable there
function inAppBrowser() {
  if (/Instagram/i.test(UA)) return 'Instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(UA)) return 'Facebook';
  if (/WhatsApp/i.test(UA)) return 'WhatsApp';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(UA)) return 'TikTok';
  if (/Line\/|Snapchat|Telegram|GSA\//i.test(UA)) return 'app';
  if (IS_ANDROID && /; wv\)/.test(UA)) return 'app';
  return '';
}
const hasClaude = !!(window.claude && typeof window.claude.use === 'function');
const samplePromise = hasClaude ? window.claude.use('sample').catch(() => null) : Promise.resolve(CLOUD.on ? cloudSample : null);
const downloadsPromise = hasClaude ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
downloadsPromise.then((d) => { S.downloads = d; });

// end-card contact: an Instagram username (shown with @) or a phone number (shown as typed); empty = nothing shown
function cleanHandle(v) {
  const t = String(v || '').trim();
  if (/^\+?[\d\s-]{7,}$/.test(t)) return t.replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 20);
  return t.replace(/[^\w.@]/g, '').replace(/^@+/, '').slice(0, 30);
}
const UI = {
  toastQ: [], toastBusy: false, titleTaps: 0, stepState: [],
  init() {
    if (Assets.logoUrl) { $('logo').src = Assets.logoUrl; }
    const st = Store.get(KEY_SETTINGS, {}) || {};
    $('facts').value = ''; $('handle').value = st.handle || '';
    OPTS.facts = ''; OPTS.handle = cleanHandle(st.handle);
    $('facts').addEventListener('input', () => { OPTS.facts = $('facts').value.slice(0, 300); this.saveSettings(); });
    $('handle').addEventListener('input', () => { OPTS.handle = cleanHandle($('handle').value); this.saveSettings(); });
    this.initPicker();
    const drop = $('pickBtn');
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files) Ingest.addFiles(e.dataTransfer.files); });
    document.querySelectorAll('input[name=style]').forEach((r) => r.addEventListener('change', () => { OPTS.recipe = r.value; }));
    document.querySelectorAll('input[name=mood]').forEach((r) => r.addEventListener('change', () => { OPTS.mood = r.value; }));
    $('goBtn').addEventListener('click', () => Pipeline.start(false, { stage: 'plan' }));
    $('cancelBtn').addEventListener('click', () => { if (S.abort) S.abort.abort(); });
    $('skipAi').addEventListener('click', () => { if (S.aiAbort) S.aiAbort.abort(); $('skipAi').hidden = true; });
    $('againBtn').addEventListener('click', () => Pipeline.start(true, { stage: 'plan' }));
    $('backBtn').addEventListener('click', () => this.show('upload'));
    $('saveBtn').addEventListener('click', () => this.save('main'));
    $('silentBtn').addEventListener('click', () => this.save('silent'));
    $('copyBtn').addEventListener('click', () => this.copyCaption());
    // "נסי שוב": the very reel that failed (the planned storyboard), else from the start
    $('retryBtn').addEventListener('click', () => (S.failedSB ? Pipeline.start(true, { stage: 'export', sb: S.failedSB }) : Pipeline.start(true, { stage: 'plan' })));
    $('tip4kX').addEventListener('click', () => { $('tip4k').hidden = true; });
    this.initDiag();
    this.initEnv();
    try { PlannerUI.init(); } catch (e) { Log.err('E-PLANNER', e); }
    $('newBtn').addEventListener('click', async () => { if (Extras.job) { Extras.cancel(); await Extras.idle(); } Plan.st = null; Ingest.clear(); S.analysis = null; S.aiCls = null; S.lastBlobs = null; S.saved = false; $('facts').value = ''; $('facts').dispatchEvent(new Event('input')); this.show('upload'); this.renderGrid(); });
    $('shareBtn').addEventListener('click', () => this.share());
    // leaving the page mid-work (or before saving the reel) loses it: ask first where the browser allows
    addEventListener('beforeunload', (e) => { if (S.running || (S.lastBlobs && !S.saved && S.screen === 'result')) { e.preventDefault(); e.returnValue = ''; } });
    $('resTitle').addEventListener('click', () => { if (++this.titleTaps >= 5) { $('debug').hidden = !$('debug').hidden; this.titleTaps = 0; } });
    $('aiNote').hidden = !hasClaude;
    this.setBadge((hasClaude || CLOUD.on) && OPTS.ai);
    try { Brief.init(); IG.init(); Book.init(); } catch (e) { Log.warn('cloud_init', String(e)); }
    this.renderGrid();
    this.show('upload');
  },
  // File picking on iPhone: the Photos picker may hand the files over only after it downloaded them from iCloud
  // and converted long videos, so 'change' can come late. Show that we are waiting, and take the files from
  // whichever of 'input' / 'change' arrives first (the other one then sees an empty list).
  initPicker() {
    const inp = $('fileInput');
    const KEY_PICK = 'hani.picking';
    const ss = { get: () => { try { return +sessionStorage.getItem(KEY_PICK) || 0; } catch (_) { return 0; } }, set: (v) => { try { v ? sessionStorage.setItem(KEY_PICK, String(v)) : sessionStorage.removeItem(KEY_PICK); } catch (_) {} } };
    // the page was reloaded while the picker was open (iOS can do this when memory runs out with many long videos)
    const was = ss.get(); ss.set(0);
    if (was && Date.now() - was < 10 * 60e3) this.setNote('נראה שהדף נטען מחדש בזמן בחירת הקבצים (קורה באייפון עם הרבה סרטונים ארוכים). נסי לבחור קודם 5–6 קבצים, ואחר כך "הוספת עוד".');
    addEventListener('pagehide', () => ss.set(0));
    const done = () => { this.picking = 0; clearTimeout(this.pickT); ss.set(0); this.renderStatus(); };
    const take = (e) => {
      let files = [];
      try { files = Array.from(inp.files || []); } catch (_) {}
      if (!files.length) return;
      try { inp.value = ''; } catch (_) {}
      done();
      this.setNote(''); $('retryBox').hidden = true;
      Ingest.addFiles(files).catch((err) => Log.err('E-FILE', err)).finally(() => this.renderGrid());
      void e;
    };
    inp.addEventListener('input', take);
    inp.addEventListener('change', take);
    inp.addEventListener('cancel', done);
    inp.addEventListener('click', () => { this.picking = Date.now(); this.pickWait = false; ss.set(this.picking); });
    const back = () => {
      if (!this.picking || document.hidden) return;
      clearTimeout(this.pickT);
      // give a normal 'change' a moment; if nothing came yet, the phone is still preparing the files
      this.pickT = setTimeout(() => {
        if (!this.picking) return;
        this.pickWait = true; this.renderStatus();
        this.pickT = setTimeout(() => { if (!this.picking) return; this.picking = 0; this.pickWait = false; ss.set(0); this.renderStatus(); this.setNote('לא התקבלו קבצים. אם בחרת סרטונים מ-iCloud – חכי שיסיימו לרדת לאייפון ונסי לבחור שוב.'); }, 90000);
      }, 700);
    };
    addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    $('addMoreBtn').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
  },
  setNote(t) { S.ingestNote = t || ''; const n = $('ingestNote'); if (n) { n.textContent = S.ingestNote; n.hidden = !S.ingestNote; } },
  renderStatus() {
    const pend = S.items.filter((i) => i.probing).length;
    const txt = pend ? `מכינה ${pend === 1 ? 'קובץ אחד' : pend + ' קבצים'}…` : this.picking && this.pickWait ? 'רגע… האייפון מכין את הקבצים' : '';
    $('statusTxt').textContent = txt; $('statusLine').hidden = !txt;
  },
  // hidden diagnostics: long-press the logo / title, or open with ?debug=1
  initDiag() {
    const open = () => { $('diagTxt').textContent = Diag.text(); $('diag').hidden = false; };
    $('diagClose').addEventListener('click', () => { $('diag').hidden = true; });
    $('diagCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('diagTxt').textContent); this.toast('הועתק ✓'); } catch (_) { this.toast('צלמי מסך של החלון'); } });
    for (const b of [$('logo'), document.querySelector('.hdr h1')]) {
      let t = null;
      const start = () => { clearTimeout(t); t = setTimeout(open, 700); };
      const stop = () => clearTimeout(t);
      b.addEventListener('pointerdown', start); b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    if (/[?&]debug=1\b/.test(location.search)) { $('diagBtn').hidden = false; $('diagBtn').addEventListener('click', open); }
  },
  async initEnv() {
    const app = inAppBrowser();
    const c = await Caps.detect().catch(() => ({}));
    const noVideo = !(c.webcodecs && c.muxer && (c.video1080 || c.video720));
    if (!app && !noVideo) return;
    const box = $('envBanner'); box.textContent = '';
    const b = document.createElement('b');
    const p = document.createElement('div');
    if (app) {
      b.textContent = 'לחוויה הכי טובה – פתחי את הקישור בספארי / כרום';
      p.textContent = app === 'app' ? 'נראה שהקישור נפתח בתוך אפליקציה. שם השמירה לגלריה לא תמיד עובדת.' : `הקישור נפתח בתוך ${app === 'WhatsApp' ? 'וואטסאפ' : app === 'Instagram' ? 'אינסטגרם' : app === 'Facebook' ? 'פייסבוק' : 'טיקטוק'}, ושם השמירה לגלריה לא תמיד עובדת.`;
      const ol = document.createElement('ol');
      for (const t of [IS_IOS ? 'הקישי על ⋯ (או על סמל המצפן / ↗) בפינת המסך' : 'הקישי על ⋮ בפינה העליונה', IS_IOS ? 'בחרי "פתיחה בספארי" / "Open in Safari"' : 'בחרי "פתיחה בכרום" / "Open in Chrome"']) { const li = document.createElement('li'); li.textContent = t; ol.appendChild(li); }
      const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'mini'; cp.textContent = 'העתקת הקישור';
      cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href.split('#')[0]); this.toast('הקישור הועתק – הדביקי אותו בספארי / כרום'); } catch (_) { this.toast('לחצי לחיצה ארוכה על שורת הכתובת והעתיקי'); } });
      box.append(b, p, ol, cp);
    } else {
      b.textContent = 'הדפדפן הזה לא יכול ליצור סרטונים';
      p.textContent = IS_IOS ? 'עדכני את האייפון (הגדרות › כללי › עדכון תוכנה) ופתחי את הקישור בספארי.' : 'פתחי את הקישור בכרום מעודכן (או עדכני את הדפדפן מחנות האפליקציות).';
      box.append(b, p);
    }
    box.hidden = false;
    Log.warn('env', app || 'no_video_encoder');
  },
  // one-time, non-blocking tip when a large (4K / big HEVC) clip is added
  tip4k() {
    if (this.tipShown || Store.get(KEY_TIP4K, 0)) return;
    this.tipShown = true; Store.set(KEY_TIP4K, 1);
    $('tip4k').hidden = false;
  },
  saveSettings() { Store.set(KEY_SETTINGS, { handle: OPTS.handle }); },
  show(name) {
    S.screen = name;
    for (const id of ['scrUpload', 'scrProgress', 'scrResult', 'scrPlan', 'scrIdeas', 'scrBook']) $(id).hidden = true;
    $({ upload: 'scrUpload', progress: 'scrProgress', result: 'scrResult', error: 'scrUpload', plan: 'scrPlan', ideas: 'scrIdeas', book: 'scrBook' }[name]).hidden = false;
    if (name !== 'plan') Plan.stopPlay();
    if (name !== 'result' && name !== 'ideas') Extras.cancel(); // a peek at the planner keeps a post/carousel being made
    document.body.dataset.screen = name;
    if (name !== 'result') { const v = $('resVideo'); try { v.pause(); if (name === 'progress') { v.removeAttribute('src'); v.load(); } } catch (_) {} }
    window.scrollTo(0, 0);
  },
  setBadge(smart) {
    // automatic editing needs no label; only the Claude-assisted mode gets a subtle one
    for (const el of document.querySelectorAll('.badge')) { el.textContent = smart ? '✨ עם Claude' : ''; el.hidden = !smart; el.classList.toggle('smart', !!smart); }
  },
  toast(msg, ms = 3600) {
    this.toastQ.push([msg, ms]);
    if (!this.toastBusy) this.nextToast();
  },
  nextToast() {
    const t = $('toast'); const it = this.toastQ.shift();
    if (!it) { this.toastBusy = false; t.classList.remove('on'); return; }
    this.toastBusy = true; t.textContent = it[0]; t.classList.add('on');
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => this.nextToast(), 250); }, it[1]);
  },
  sheet(title, buttons) {
    return new Promise((resolve) => {
      const sh = $('sheet'), box = $('sheetBtns');
      $('sheetTitle').textContent = title; box.textContent = '';
      for (const [label, val, cls] of buttons) {
        const b = document.createElement('button'); b.type = 'button'; b.className = cls || 'secondary'; b.textContent = label;
        b.addEventListener('click', () => { sh.hidden = true; resolve(val); });
        box.appendChild(b);
      }
      sh.hidden = false;
      $('sheetBackdrop').onclick = () => { sh.hidden = true; resolve(null); };
    });
  },
  renderGrid() {
    const g = $('grid'); if (!g) return;
    g.textContent = '';
    for (const it of S.items) {
      const side = S.side[it.id] || {};
      const cell = document.createElement('div'); cell.className = 'cell';
      const tile = document.createElement('div'); tile.className = 'tile' + (it.status !== 'ok' ? ' bad' : '') + (it.mark !== 'auto' ? ' marked' : '');
      tile.setAttribute('role', 'button'); tile.tabIndex = 0; tile.setAttribute('aria-label', `${it.kind === 'video' ? 'סרטון' : 'תמונה'} ${it.name}${it.mark !== 'auto' ? ' – ' + MARK_HE[it.mark] : ''}. הקישי לסימון`);
      if (side.thumbUrl && it.status === 'ok') { const img = document.createElement('img'); img.src = side.thumbUrl; img.alt = ''; tile.appendChild(img); }
      else if (it.status !== 'ok') { const b = document.createElement('span'); b.className = 'bang'; b.textContent = '!'; tile.appendChild(b); const w = document.createElement('span'); w.className = 'why'; w.textContent = WHY_HE[it.dropReason] || 'לא נפתח'; tile.appendChild(w); }
      else { const sp = document.createElement('span'); sp.className = 'spin'; tile.appendChild(sp); }
      if (it.kind === 'video' && it.duration) { const d = document.createElement('span'); d.className = 'dur'; d.textContent = it.duration >= 60 ? `${Math.floor(it.duration / 60)}:${String(Math.floor(it.duration % 60)).padStart(2, '0')}` : it.duration.toFixed(1) + '״'; tile.appendChild(d); }
      if (it.mark !== 'auto') { const m = document.createElement('span'); m.className = 'mark ' + it.mark; m.textContent = MARK_HE[it.mark]; tile.appendChild(m); }
      const x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.setAttribute('aria-label', 'הסרת ' + it.name); x.textContent = '✕';
      x.addEventListener('click', (e) => { e.stopPropagation(); if (S.running) return; Ingest.remove(it.id); this.renderGrid(); });
      const open = async () => {
        if (S.running) return;
        if (it.status !== 'ok') { UI.toast(`${it.name}: ${DROP_HE[it.dropReason] || DROP_HE.unsupported}`, 5000); return; }
        const v = await this.sheet(`מה ${it.kind === 'video' ? 'בסרטון' : 'בתמונה'} הזה?`, [['לפני', 'before'], ['אחרי', 'after'], ['להוציא מהריל', 'exclude'], ['שהאפליקציה תחליט', 'auto'], ['הסרה מהרשימה', 'remove', 'ghost'], ['ביטול', null, 'ghost']]);
        if (v === 'remove') { Ingest.remove(it.id); this.renderGrid(); return; }
        if (v) { it.mark = v; S.analysis = null; S.aiCls = null; Store.set(KEY_HINT, 1); this.renderGrid(); }
      };
      tile.addEventListener('click', open);
      tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      cell.append(tile, x);
      g.appendChild(cell);
    }
    const usable = S.items.some((i) => i.status === 'ok' && i.mark !== 'exclude');
    const probing = S.items.some((i) => i.probing);
    const gb = $('goBtn'), wasOff = gb.disabled;
    gb.disabled = !usable || probing || S.running;
    if (wasOff && !gb.disabled) { gb.classList.remove('ready'); void gb.offsetWidth; gb.classList.add('ready'); }
    $('goHelp').hidden = usable && !probing;
    $('goHelp').textContent = probing ? 'רגע, טוענת את הקבצים…' : S.items.length ? 'צריך לפחות סרטון או תמונה אחת שנפתחו' : 'קודם בוחרים סרטונים ותמונות מהגלריה ☝️';
    const okN = S.items.filter((i) => i.status === 'ok' && !i.probing).length;
    $('hint').hidden = !(okN && !probing && !Store.get(KEY_HINT, 0));
    $('pickBtn').hidden = S.items.length > 0;
    $('selBar').hidden = !S.items.length;
    if ($('briefCard')) $('briefCard').hidden = !S.items.length; // the brief comes after choosing the files: a calmer first screen
    $('countLine').classList.toggle('none', !okN);
    $('privacyLine').hidden = S.items.length > 0;
    $('countLine').textContent = okN ? `נבחרו ${okN === 1 ? 'קובץ אחד' : okN + ' קבצים'} ✓` : probing ? '' : 'אין עדיין קובץ שנפתח';
    if (!S.items.length && S.ingestNote && /^נוספו/.test(S.ingestNote)) S.ingestNote = '';
    this.setNote(S.ingestNote);
    this.renderStatus();
  },
  steps(i, state, sub) {
    const li = document.querySelectorAll('#stepper li')[i]; if (!li) return;
    li.dataset.state = state;
    if (sub != null) li.querySelector('.sub').textContent = sub;
  },
  resetSteps(ai) {
    const subs = ['בודקת חדות ותאורה', ai ? 'Claude מסתכל על הסרטונים…' : 'בוחרת לפי חדות ותאורה', '', ''];
    document.querySelectorAll('#stepper li').forEach((li, i) => { li.dataset.state = 'wait'; li.querySelector('.sub').textContent = subs[i]; });
    $('pctBar').style.width = '0%';
  },
  previewThumbs() {
    const c = $('preview'), x = c.getContext('2d');
    x.fillStyle = COLORS.cream; x.fillRect(0, 0, c.width, c.height);
    const ok = S.items.filter((i) => i.status === 'ok').slice(0, 6);
    ok.forEach((it, k) => {
      const side = S.side[it.id]; if (!side.thumbUrl) return;
      const img = new Image(); img.onload = () => { const col = k % 2, row = Math.floor(k / 2); const w = 125, h = 125 * img.height / img.width; x.drawImage(img, 8 + col * 131, 20 + row * 150, w, Math.min(h, 140)); }; img.src = side.thumbUrl;
    });
  },
  drawPreview(canvas) { const c = $('preview'); const x = c.getContext('2d'); x.imageSmoothingQuality = 'low'; x.drawImage(canvas, 0, 0, c.width, c.height); },
  async save(which) {
    const blobs = S.lastBlobs; if (!blobs) return;
    const btn = which === 'main' ? $('saveBtn') : $('silentBtn');
    btn.disabled = true;
    try { await this.saveFile(which === 'main' ? blobs.main : blobs.silent, Export.filename(), 'video', $('saveFallback')); }
    finally { btn.disabled = false; }
  },
  // one save flow for the reel (video) and the cover picture (image)
  // o: {label: the button to tap again, extra: a story/post from the result screen (not the reel itself)}
  async saveFile(blob0, filename, kind, fbEl, o = {}) {
    const vid = kind === 'video', reel = vid && !o.extra;
    const noun = o.extra && vid ? 'הסטורי' : 'הריל';
    const fb = (t) => { fbEl.textContent = t; fbEl.hidden = false; };
    const mime = vid ? 'video/mp4' : 'image/png';
    // iPhone on the public site: the share sheet is the way into Photos ("שמירת סרטון" / "שמירת תמונה"). Called first, while the tap is still fresh.
    // Android: a normal download lands in Downloads, which the gallery shows; the share sheet there has no "save" entry.
    if (S.downloads === null && IS_IOS && navigator.canShare) {
      try {
        const file = new File([blob0], filename, { type: mime });
        if (navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); if (reel) S.saved = true; fb(vid ? `נשמר? ${noun} נמצא באפליקציית "תמונות". לא רואה אותו? הקישי שוב ובחרי "שמירת סרטון" (Save Video) – לא "שמירה בקבצים".` : 'נשמרה? התמונה נמצאת באפליקציית "תמונות". לא רואה אותה? הקישי שוב ובחרי "שמירת תמונה" (Save Image).'); return; }
          catch (e) { if (e && e.name === 'AbortError') { fb(vid ? `החלון נסגר בלי לשמור. הקישי שוב על "${o.label || 'שמירה לגלריה'}" וגללי בחלון עד "שמירת סרטון".` : 'החלון נסגר בלי לשמור. הקישי שוב וגללי בחלון עד "שמירת תמונה".'); return; } }
        }
      } catch (_) {}
    }
    if (S.downloads === undefined) S.downloads = await Promise.race([downloadsPromise, sleep(500).then(() => undefined)]);
    const r = await Export.save(blob0, filename);
    const what = vid ? 'הסרטון' : 'התמונה';
    if (r && r.status === 'saved') { if (reel) S.saved = true; this.toast(vid ? 'נשמר! ✓' : 'התמונה נשמרה! ✓'); }
    else if (r && r.status === 'no_downloads') {
      this.anchorDownload(blob0, filename); if (reel) S.saved = true;
      this.toast(vid ? 'הסרטון יורד… ✓' : 'התמונה יורדת… ✓');
      setTimeout(() => fb(IS_IOS ? `באייפון: הקישי על סמל ההורדות (⬇) בשורת הכתובת › הקובץ › שיתוף › "${vid ? 'שמירת סרטון' : 'שמירת תמונה'}" כדי שיופיע בתמונות.`
        : IS_ANDROID ? `${what} ${vid ? 'נשמר' : 'נשמרה'} בתיקיית "הורדות" (Download) ו${vid ? 'יופיע' : 'תופיע'} בגלריה. לא מוצאת? פתחי את אפליקציית "קבצים" › הורדות.`
        : `${what} ${vid ? 'נשמר' : 'נשמרה'} בתיקיית ההורדות.`), 1200);
    }
    else {
      const code = r && r.code;
      if (code === 'declined') this.toast('השמירה בוטלה. אפשר לנסות שוב.');
      else if (code === 'host_unavailable') this.toast('באפליקציה הזאת אי אפשר לשמור קבצים – פתחי את הכלי בדפדפן ונסי שוב.', 6000);
      else if (code === 'rate_limited') this.toast('רגע… נסי שוב בעוד כמה שניות.');
      else if (code === 'too_large' && reel) {
        const v = await this.sheet('הקובץ גדול מדי לשמירה כאן – אפשר ליצור אותו שוב בקובץ קטן יותר', [['ליצור שוב בקובץ קטן יותר', 'r720', 'primary'], ['ביטול', null, 'ghost']]);
        if (v) Pipeline.start(true, { stage: 'export', sb: S.lastSB, force720: true });
      } else { fb(`לא הצלחתי לשמור. הקישי שוב על "${o.label || (vid ? 'שמירה לגלריה' : 'שמירת תמונת שער')}". אם זה לא עובד – פתחי את הקישור בספארי / כרום.`); }
    }
  },
  // several pictures at once (carousel): iPhone – one share sheet with all of them ("שמירת N תמונות");
  // elsewhere – one download after another (Chrome may ask once to allow several downloads); each slide also has its own save tap
  async saveFiles(list, fbEl) {
    if (list.length === 1) return this.saveFile(list[0].blob, list[0].name, 'image', fbEl, { label: 'שמירה' });
    const fb = (t) => { fbEl.textContent = t; fbEl.hidden = false; };
    const n = list.length;
    if (S.downloads === null && IS_IOS && navigator.canShare) {
      try {
        const files = list.map((x) => new File([x.blob], x.name, { type: 'image/png' }));
        if (navigator.canShare({ files })) {
          try { await navigator.share({ files }); fb(`נשמרו? ${n} התמונות נמצאות באפליקציית "תמונות" לפי הסדר. לא רואה אותן? הקישי שוב ובחרי "שמירת ${n} תמונות" (Save ${n} Images).`); return; }
          catch (e) { if (e && e.name === 'AbortError') { fb(`החלון נסגר בלי לשמור. הקישי שוב וגללי בחלון עד "שמירת ${n} תמונות".`); return; } }
        }
      } catch (_) {}
    }
    if (S.downloads === undefined) S.downloads = await Promise.race([downloadsPromise, sleep(500).then(() => undefined)]);
    if (S.downloads) {
      let ok = 0;
      for (const x of list) { const r = await Export.save(x.blob, x.name); if (r && r.status === 'saved') ok++; else if (r && r.code === 'declined') break; }
      if (ok === n) this.toast(`${n} התמונות נשמרו! ✓`);
      else fb(`נשמרו ${ok} מתוך ${n}. הקישי על תמונה ברשימה למעלה כדי לשמור רק אותה.`);
      return;
    }
    for (let i = 0; i < n; i++) { this.anchorDownload(list[i].blob, list[i].name, true); if (i < n - 1) await sleep(700); }
    this.toast('התמונות יורדות… ✓');
    setTimeout(() => fb(IS_IOS ? `באייפון: הקישי על סמל ההורדות (⬇) בשורת הכתובת › כל תמונה › שיתוף › "שמירת תמונה". חסרה תמונה? הקישי עליה ברשימה למעלה.`
      : IS_ANDROID ? `${n} התמונות נשמרו בתיקיית "הורדות" (Download) ויופיעו בגלריה. אם הדפדפן שאל "להוריד כמה קבצים?" – הקישי "אפשר" ושמרי שוב. חסרה תמונה? הקישי עליה ברשימה למעלה כדי לשמור רק אותה.`
      : `${n} התמונות נשמרו בתיקיית ההורדות. חסרה תמונה? הקישי עליה ברשימה למעלה.`), 1200);
  },
  async share() {
    const blob = S.lastBlobs && S.lastBlobs.main; if (!blob) return;
    try {
      const file = new File([blob], Export.filename(), { type: 'video/mp4' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: $('caption').value }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    this.toast('הדפדפן הזה לא תומך בשליחה ישירה – שמרי לגלריה והעלי משם.', 5000);
  },
  anchorDownload(blob, name, keep) {
    // the URL stays alive until the next download / next export (iOS asks "Download?" first and may take a while);
    // keep: one of several downloads in a row (each URL lives for a minute)
    try {
      let href;
      if (keep) { href = URL.createObjectURL(blob); setTimeout(() => URL.revokeObjectURL(href), 60000); }
      else { if (this.dlUrl) URL.revokeObjectURL(this.dlUrl); href = this.dlUrl = URL.createObjectURL(blob); }
      const a = document.createElement('a'); a.href = href; a.download = name || Export.filename(); document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000); } catch (_) {}
  },
  async copyCaption() {
    const ta = $('caption');
    try { await navigator.clipboard.writeText(ta.value); this.toast('הועתק ✓'); }
    catch (_) { ta.focus(); ta.select(); this.toast('סמני והעתיקי ידנית'); }
  },
  showResult(res, sb, copy, A) {
    const url = URL.createObjectURL(res.main);
    if (S.resultUrl) URL.revokeObjectURL(S.resultUrl);
    S.resultUrl = url;
    const v = $('resVideo'); v.src = url; v.muted = true; v.play().catch(() => {});
    $('resSub').textContent = `${Math.round(sb.duration)} שניות · ${RECIPE_HE[sb.recipe]} · ${res.meta.hasAudio ? MOOD_HE[sb.mood] : MOOD_HE.silent}`;
    $('unmuteHint').hidden = !res.meta.hasAudio;
    $('silentWrap').hidden = !res.meta.hasAudio;
    $('saveFallback').hidden = true; // only after a save attempt
    S.saved = false;
    $('saveHelp').hidden = !(S.downloads || (IS_IOS && navigator.canShare) || IS_ANDROID);
    if (IS_ANDROID && !S.downloads) $('saveHelp').textContent = 'הסרטון יישמר בתיקיית "הורדות" ויופיע בגלריה';
    let canShareFiles = false; try { canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.mp4', { type: 'video/mp4' })] })); } catch (_) {}
    $('shareBtn').hidden = !(canShareFiles && !IS_IOS && S.downloads === null);
    const notes = $('notes'); notes.textContent = '';
    const addNote = (t) => { const p = document.createElement('p'); p.className = 'note'; p.textContent = t; notes.appendChild(p); };
    if (res.meta.width === 720) addNote('כדי שהסרטון ייווצר בטלפון הזה הוא נשמר באיכות מעט נמוכה יותר (720p). זה עדיין נראה טוב באינסטגרם.');
    if (!res.meta.hasAudio && sb.mood !== 'silent') addNote('בדפדפן הזה אי אפשר להוסיף מוזיקה לסרטון – הוסיפי שיר טרנדי באינסטגרם (שלב 3 למטה).');
    $('caption').value = captionText(copy);
    { const c = Cost.summary(); const el = $('costLine'); if (el) { el.hidden = !CLOUD.on; el.textContent = `עלות הריל הזה: ${Cost.fmt(c.lastIls)} · החודש: ${c.monthReels} רילים, ${Cost.fmt(c.monthIls)} בסך הכול (הערכה)`; } }
    IG.render(); if ($('igStatus')) { $('igStatus').hidden = true; $('igStatus').textContent = ''; } if ($('igPublish')) { $('igPublish').disabled = false; $('igPublish').textContent = 'פרסום הריל באינסטגרם'; }
    $('soundTip').textContent = copy.soundTip;
    $('soundCard').classList.toggle('loud', !res.meta.hasAudio);
    const ideas = $('ideas'); ideas.textContent = '';
    for (const i of copy.ideas) { const d = document.createElement('div'); d.className = 'idea'; const h = document.createElement('b'); h.textContent = i.title; const p = document.createElement('p'); p.textContent = i.desc; d.append(h, p); ideas.appendChild(d); }
    const ul = $('usedList'); ul.textContent = '';
    const usedCount = {};
    for (const b of sb.beats) for (const s of b.sources) usedCount[s.itemId] = (usedCount[s.itemId] || 0) + 1;
    for (const it of S.items) {
      const ai = A.items.find((x) => x.id === it.id) || it;
      const li = document.createElement('li');
      const side = S.side[it.id] || {};
      if (side.thumbUrl) { const im = document.createElement('img'); im.src = side.thumbUrl; im.alt = ''; li.appendChild(im); } else { const sp = document.createElement('span'); sp.className = 'bang sm'; sp.textContent = '!'; li.appendChild(sp); }
      const tx = document.createElement('div');
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = it.name;
      const st = document.createElement('span');
      if (usedCount[it.id]) { st.className = 'in'; st.textContent = 'נכנס' + (usedCount[it.id] > 1 ? ` ×${usedCount[it.id]}` : ''); }
      else { st.className = 'out'; st.textContent = 'לא נכנס · ' + DROP_HE[ai.status === 'dropped' ? ai.dropReason : (it.status === 'dropped' ? it.dropReason : 'not_needed')]; }
      tx.append(nm, st); li.appendChild(tx); ul.appendChild(li);
    }
    const src = res.meta.src || {};
    const srcTxt = src.path === 'playback' ? `pb seeks:${src.seeks} streams:${src.streams} miss:${src.missed} fb:${src.seekStreams} hz:${src.hz}` : `seek seeks:${src.seeks}`;
    this.show('result');
    try { ExtrasUI.reset(); } catch (e) { Log.err('E-EXTRA', e); $('xSec').hidden = true; }
    $('debug').textContent = `${sb.seed} · ${sb.recipe} · ${sb.mood} · ${sb.tset} · ${sb.tpack} · ${res.meta.videoCodec}/${res.meta.latencyMode} · ${res.meta.ms}ms · ${srcTxt} · copy:${copy.source}`;
  },
};

// caption + hashtags: Hebrew tags and Latin tags on separate lines so each line gets the right direction
function captionText(copy) {
  const he = copy.hashtags.filter((t) => /[\u0590-\u05FF]/.test(t)), lat = copy.hashtags.filter((t) => !/[\u0590-\u05FF]/.test(t));
  return [copy.caption, '', he.join(' '), lat.join(' ')].filter((l, i) => i < 2 || l).join('\n');
}

// ---------------- Pipeline ----------------
const Pipeline = {
  last: null,
  async start(again, o = {}) {
    if (S.running) return null;
    if (Extras.job) { Extras.cancel(); await Extras.idle(); }
    VPool.prime(); // inside the tap: lets the export's playback elements play on iOS
    // keep the screen on for the whole run (analysis included), re-acquired when the page comes back
    S.wake = null;
    const lock = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { S.wake = w; }, () => {}); } catch (_) {} };
    lock();
    const relock = () => { if (!document.hidden && S.running && (!S.wake || S.wake.released)) lock(); };
    document.addEventListener('visibilitychange', relock);
    try { return await this.run({ again, ...o }); }
    finally { document.removeEventListener('visibilitychange', relock); try { S.wake && S.wake.release(); } catch (_) {} S.wake = null; }
  },
  // stage: 'plan' → analysis + storyboard, then the preview screen; 'export' → music + video of a planned storyboard;
  // 'full' → both in one go (test hook). quick: a new version from the preview screen (no AI round-trip).
  async run({ again = false, reuseSB = false, force720 = false, stage = 'full', quick = false, sb: sbIn = null } = {}) {
    S.running = true; Log.warnings = []; Guard.violations = [];
    const ac = new AbortController(); S.abort = ac;
    const timings = { analyze: 0, select: 0, edit: 0, export: 0, total: 0 };
    const T0 = performance.now();
    const out = { ok: false, analysis: null, storyboard: null, copy: null, drawLog: [], dropped: [], used: [], result: null, timings, warnings: Log.warnings };
    $('goBtn').disabled = true;
    $('retryBox').hidden = true;
    let phase = 'analyze';
    let A, sb, copy, mplan, seed, audioCfg, t = performance.now();
    try {
     if (stage === 'export') {
      if (!sbIn || !S.analysis) throw codedErr('E-NOPLAN');
      A = S.analysis;
      sb = JSON.parse(JSON.stringify(sbIn)); copy = sb.copy; seed = sb.seed;
      mplan = sb.music || Music.plan(sb.mood, RNG.derive(seed, 4));
      audioCfg = sb.mood === 'silent' ? null : await Caps.audioFor(OPTS.audioCodec);
      const caps = await Caps.detect();
      if ((force720 || !caps.video1080) && sb.W !== 720) { sb.W = 720; sb.H = 1280; }
      UI.resetSteps(false); UI.steps(0, 'done', 'בודקת חדות ותאורה ✓'); UI.steps(1, 'done', 'נבחר בתצוגה המקדימה ✓');
      $('skipAi').hidden = true;
      UI.show('progress'); UI.previewThumbs(); $('pctBar').style.width = '38%';
      phase = 'edit'; UI.steps(2, 'run');
     } else {
      // --- AI availability (in the click chain) ---
      let sample = null, maxImg = 0;
      Cost.start();
      if (OPTS.ai && !S.aiOff && (hasClaude || CLOUD.on) && !quick) {
        sample = await Promise.race([samplePromise, sleep(10000).then(() => null)]);
        if (sample) { const lim = await (sample.limits ? sample.limits().catch(() => null) : null); maxImg = (lim && lim.images && lim.images.maxCount) ?? 0; }
      }
      if (!quick) {
        UI.setBadge(!!sample);
        UI.resetSteps(!!sample);
        $('skipAi').hidden = true;
        UI.show('progress');
        UI.previewThumbs();
      }
      // ---------- 1. analyze ----------
      t = performance.now();
      if (!S.analysis || (!quick && S.analysisAi !== !!sample)) {
        UI.steps(0, 'run');
        Ingest.applyVideoCap(false);
        const n0 = S.items.filter((i) => i.status === 'ok').length;
        if (!n0) throw codedErr('E-NOUSABLE');
        S.aiOnForRun = !!sample;
        // the eye detector downloads while the basic analysis runs (optional: ≤ 15 s, else today's heuristics)
        const eyesP = Eyes.load((p) => { if (Eyes.state === 'loading') UI.steps(0, 'run', `מכינה זיהוי עיניים… ${p}%`); });
        const { analysis, tmp } = await Analyzer.analyzeAll(S.items, (i, n) => { UI.steps(0, 'run', `בודקת חדות ותאורה · ${Math.round(100 * i / Math.max(1, n))}%`); $('pctBar').style.width = Math.round(30 * i / Math.max(1, n)) + '%'; }, ac.signal, !!sample && maxImg > 0);
        if (Eyes.state === 'loading') UI.steps(0, 'run', `מכינה זיהוי עיניים… ${Eyes.pct}%`);
        if (await eyesP) {
          try {
            await EyePass.run(analysis, ac.signal, (i, n) => { UI.steps(0, 'run', `מזהה עיניים וריסים · ${Math.round(100 * i / Math.max(1, n))}%`); $('pctBar').style.width = Math.round(30 + 5 * i / Math.max(1, n)) + '%'; });
          } catch (e) { if (e && e.code === 'E-ABORT') throw e; Log.warn('eyes_pass_failed', String((e && e.message) || e)); }
        }
        analysis.eyesState = Eyes.state;
        Categorize.heuristic(analysis, !!sample);
        S.analysis = analysis; S.tmp = tmp; S.aiCls = null; S.resultStrips = []; S.analysisAi = !!sample;
      }
      A = S.analysis;
      timings.analyze = Math.round(performance.now() - t);
      UI.steps(0, 'done', 'בודקת חדות ותאורה ✓'); $('pctBar').style.width = '35%';
      phase = 'select';
      if (!Storyboard.usableSegs(A).length && !sample) throw codedErr('E-NOUSABLE');
      if (!again && !TESTMODE.active) {
        if (A.usableVideoSec + 2 * A.stills < 6) {
          const v = await UI.sheet('יש מעט חומר – אאט את הרגעים היפים ואתקרב בעדינות לריסים. להמשיך?', [['צרי בכל זאת', 'go', 'primary'], ['להוסיף עוד', 'add', 'secondary']]);
          if (v !== 'go') throw abortErr();
        }
      }
      // ---------- 2. select ----------
      t = performance.now();
      UI.steps(1, 'run');
      if (!again) S.planSeen = [];
      // versions already shown on the preview screen count as recent (a "new version" really differs)
      const hist = [...Variety.history(), ...(S.planSeen || [])];
      seed = (OPTS.seed != null ? OPTS.seed : RNG.seedFrom(hist.length)) >>> 0;
      const rngV = RNG.derive(seed, 1), rngC = RNG.derive(seed, 2), rngS = RNG.derive(seed, 3), rngM = RNG.derive(seed, 4);
      audioCfg = OPTS.mood === 'silent' ? null : await Caps.audioFor(OPTS.audioCodec);
      let rc = Variety.chooseRecipe(rngV, A, OPTS.recipe, hist);
      if (rc.toast) UI.toast(rc.toast, 5000);
      let recipe = rc.id;
      const facts = Copy.norm(OPTS.facts).slice(0, 300);
      const recentHooks = Variety.recentHooks(hist);
      const tone = RNG.pick(rngC, ['חמים', 'יוקרתי', 'שובב', 'רגוע', 'נועז']);
      const mkReq = (rid, mood, angle) => ({
        recipe: rid, recipeHe: RECIPE_HE[rid], slots: copySlotsFor(rid), angle, tone, facts, recentHooks, recentIdeas: Variety.recentIdeas(hist),
        hasBefore: A.hasBefore, hasAfter: A.hasAfter, mood, hasAudio: !!audioCfg && mood !== 'silent', fixedHook: RECIPES[rid].fixedHook ? COUNTDOWN_HOOK : null,
        descs: Storyboard.usableSegs(A).slice(0, 10).map((s) => (s.ai && s.ai.desc) || (s.cat === 'result' ? `result close-up, eye ${s.eyeOpen >= 0.6 ? 'open' : 'closed'}` : s.cat === 'before' ? 'before photo, natural lashes' : s.cat === 'after' ? 'after photo, finished lashes' : 'process close-up')).join('; '),
      });
      let mood = Variety.chooseMood(rngV, recipe, OPTS.mood, hist);
      let angle = Variety.chooseAngle(rngV, recipe, hist);
      let tset = Variety.chooseTSet(rngV, recipe, hist);
      let tpack = Variety.chooseTPack(rngV, recipe, hist);
      let req = mkReq(recipe, mood, angle);
      let rawCopy = null;
      if (sample) {
        const aiAc = new AbortController(); S.aiAbort = aiAc;
        const onAbort = () => aiAc.abort(); ac.signal.addEventListener('abort', onAbort);
        const skipT = setTimeout(() => { $('skipAi').hidden = false; }, 20000);
        const clsP = (!S.aiCls && maxImg > 0 && !S.imagesUnavailable) ? AI.classify(A, S.tmp, sample, maxImg, aiAc.signal) : Promise.resolve(null);
        const resImgs = maxImg >= 2 ? (S.resultStrips || []).slice(0, 2) : [];
        const copyP = AI.writeCopy(req, sample, resImgs, aiAc.signal, rngC);
        const [cls, cp] = await Promise.all([clsP.catch(() => null), copyP.catch(() => null)]);
        clearTimeout(skipT); $('skipAi').hidden = true; ac.signal.removeEventListener('abort', onAbort);
        if (ac.signal.aborted) throw abortErr();
        if (cls) {
          S.aiCls = cls.results;
          S.resultStrips = Object.entries(cls.strips).filter(([id]) => { const sg = A.segments.find((s) => s.id === id); return sg && (sg.cat === 'result' || sg.cat === 'after'); }).map(([, b]) => b).slice(0, 2);
          Categorize.mergeAI(A, cls.results);
          if (!Variety.requires(recipe, A)) { recipe = Variety.chooseRecipe(rngV, A, 'auto', hist).id; mood = Variety.chooseMood(rngV, recipe, OPTS.mood, hist); angle = Variety.chooseAngle(rngV, recipe, hist); tset = Variety.chooseTSet(rngV, recipe, hist); tpack = Variety.chooseTPack(rngV, recipe, hist); req = mkReq(recipe, mood, angle); }
        }
        rawCopy = cp;
        // no visual classification (AI failed, refused, no image support): fall back to the basic rule so
        // low-skin footage (baby, room, objects) is still dropped
        if (!S.aiCls || !Object.keys(S.aiCls).length) Categorize.dropSoftIrrelevant(A);
      }
      // release analysis-time JPEGs once strips are built
      if (S.tmp) { for (const k in S.tmp) S.tmp[k].jpegs = null; }
      if (!Storyboard.usableSegs(A).length) throw codedErr('E-NOUSABLE');
      if (rawCopy) { const v = Copy.validate(rawCopy, req, rngC); copy = v.pack; if (v.errors.length) Log.warn('copy_fields_from_bank', v.errors.join(',')); }
      else copy = Copy.fallback(req, rngC);
      copy.angle = angle;
      Guard.checkCopy(copy, req, rngC);
      A.aiUsed = !!(S.aiCls && Object.keys(S.aiCls).length);
      timings.select = Math.round(performance.now() - t);
      UI.steps(1, 'done');
      // ---------- 3. edit ----------
      phase = 'edit'; $('pctBar').style.width = '38%';
      t = performance.now();
      UI.steps(2, 'run');
      const caps = await Caps.detect();
      let res1080 = (OPTS.resolution || (caps.deviceMemory != null && caps.deviceMemory <= 2 ? 720 : 1080)) === 1080 && !force720;
      if (!caps.video1080) res1080 = false;
      let W = res1080 ? 1080 : 720, H = res1080 ? 1920 : 1280;
      mplan = Music.plan(mood, rngM);
      const base = reuseSB ? (S.failedSB || S.lastSB) : null;
      if (base && base.copy) { sb = JSON.parse(JSON.stringify(base)); sb.W = W; sb.H = H; copy = sb.copy; if (sb.music) mplan = sb.music; }
      else {
        void rngS;
        let copyPre = JSON.parse(JSON.stringify(copy)), salt = 3;
        sb = Storyboard.build(A, recipe, { rng: RNG.derive(seed, 3), copy, mood, tset, tpack, plan: mplan, angle, seed, W, H, facts, handle: OPTS.handle });
        // a recipe whose required slots could not be filled is not that recipe any more: rebuild with a tolerant one
        const need = { countdown: ['reason1', 'reason2', 'reason3'], myth_truth: ['myth', 'truth'], this_or_that: ['opt1', 'opt2'] }[recipe] || [];
        if (need.some((k) => !sb.beats.some((b) => b.key === k))) {
          Log.warn('recipe_degraded', recipe);
          recipe = Variety.requires('makeover', A) ? 'makeover' : Variety.requires('calm_process', A) ? 'calm_process' : 'pov';
          angle = Variety.chooseAngle(rngV, recipe, hist); tset = Variety.chooseTSet(rngV, recipe, hist); tpack = Variety.chooseTPack(rngV, recipe, hist);
          req = mkReq(recipe, mood, angle); copy = Copy.fallback(req, rngC); copy.angle = angle; Guard.checkCopy(copy, req, rngC);
          copyPre = JSON.parse(JSON.stringify(copy)); salt = 6;
          sb = Storyboard.build(A, recipe, { rng: RNG.derive(seed, 6), copy, mood, tset, tpack, plan: mplan, angle, seed, W, H, facts, handle: OPTS.handle });
        }
        sb.music = mplan; // the exact music plan the beat grid was built on
        sb.copy = sb.copy || copy;
        const w2 = Guard.checkStoryboard(sb, A); w2.forEach((w) => Log.warn('storyboard', w));
        // the preview's choices: cover moments, opening lines (her own text stays locked)
        sb = Plan.init({ A, recipe, salt, copy0: copyPre, P0: { mood, tset, tpack, plan: mplan, angle, seed, W, H, facts, handle: OPTS.handle } }, sb);
        copy = sb.copy;
      }
      // test hook: storyboard only (no music, no export)
      if (TESTMODE.active && OPTS.buildOnly) {
        S.lastSB = sb; out.ok = true; out.analysis = A; out.storyboard = sb; out.copy = copy; out.narrative = Narrative.check(sb, A);
        out.classes = Object.fromEntries(Storyboard.usableSegs(A).map((g) => [g.id, [A.items.find((i) => i.id === g.itemId).name, g.cat, Storyboard.shotClass(A, g), Storyboard.shotClass(A, g, true)]]));
        out.warnings = [...Log.warnings]; out.plan = Plan.summary(); UI.show('upload'); return out;
      }
      if (stage === 'plan') {
        S.lastSB = sb;
        S.planSeen = [...(S.planSeen || []), { recipe: sb.recipe, mood: sb.mood, angle: sb.angle, tset: sb.tset, tpack: sb.tpack, hook: Copy.normHook(sb.copy.hook) }].slice(-4);
        timings.select = timings.select || 0; timings.total = Math.round(performance.now() - T0);
        UI.steps(2, 'done');
        out.ok = true; out.planned = true; out.analysis = A; out.storyboard = sb; out.copy = sb.copy; out.narrative = Narrative.check(sb, A); out.plan = Plan.summary();
        out.warnings = [...Log.warnings];
        PlanUI.show();
        return out;
      }
     }
      S.failedSB = sb; // cleared on success: "נסי שוב" re-exports this very reel
      let audio = null;
      if (audioCfg && sb.mood !== 'silent' && mplan.mood !== 'silent') {
        try {
          const endB = sb.beats.find((b) => b.kind === 'endcard');
          audio = await Music.render(mplan, sb.grid, endB ? endB.t0 : sb.duration - 2, sb.frames, audioCfg.sampleRate || 48000, RNG.derive(seed, 5));
        } catch (e) { Log.err('E-MUSIC', e); audio = null; }
      }
      timings.edit = Math.round(performance.now() - t);
      UI.steps(2, 'done');
      // ---------- 4. export ----------
      phase = 'export';
      t = performance.now();
      UI.steps(3, 'run', '0%');
      const prog = (p, sec, phase) => {
        const pct = Math.round(p * 100);
        let txt;
        if (phase === 'prep') txt = 'מכינה את הסרטונים…';
        else if (phase === 'retry') txt = 'מנסה שוב בהגדרות בטוחות יותר…';
        else if (phase === 'paused') txt = `${pct}% · מושהה – השאירי את המסך פתוח`;
        else if (sec == null) txt = `${pct}% · מחשבת זמן…`;
        else if (sec >= 90) txt = `${pct}% · נשארו בערך ${Math.round(sec / 60)} דקות`;
        else txt = `${pct}% · נשארו בערך ${Math.max(1, Math.round(sec / (sec > 20 ? 5 : 1)) * (sec > 20 ? 5 : 1))} שניות`;
        UI.steps(3, 'run', txt); $('pctBar').style.width = Math.round(40 + 0.6 * pct) + '%';
      };
      let res;
      try { res = await Encoder.render(sb, audio, audioCfg, prog, ac.signal, (c) => UI.drawPreview(c)); }
      catch (e) {
        if (e && (e.code === 'E-ABORT' || e.code === 'E-GUARD' || e.code === 'E-BG' || e.code === 'E-MP4')) throw e;
        Log.err('E-ENC', e);
        if (document.hidden) throw codedErr('E-BG', String(e && e.message || e));
        if (sb.W === 720) throw codedErr('E-ENC', String(e && e.message || e));
        const sb7 = JSON.parse(JSON.stringify(sb)); sb7.W = 720; sb7.H = 1280; sb = sb7;
        res = await Encoder.render(sb, audio, audioCfg, prog, ac.signal, (c) => UI.drawPreview(c));
      }
      timings.export = Math.round(performance.now() - t);
      UI.steps(3, 'done', '100%');
      S.lastBlobs = { main: res.main, silent: res.silent };
      S.lastSB = sb; S.lastCopy = copy; S.lastResult = res.meta; S.failedSB = null;
      const hkey = sb.seed + '|' + Copy.normHook(copy.hook);
      if (!reuseSB && S.pushedKey !== hkey) S.pushedKey = hkey, Variety.pushHistory({ ts: Date.now(), recipe: sb.recipe, mood: sb.mood, angle: sb.angle, tset: sb.tset, tpack: sb.tpack, hook: Copy.normHook(copy.hook), ideas: copy.ideas.map((i) => i.title) });
      // transparency lists
      const usedCount = {};
      for (const b of sb.beats) for (const s of b.sources) usedCount[s.itemId] = (usedCount[s.itemId] || 0) + 1;
      out.used = S.items.filter((i) => usedCount[i.id]).map((i) => ({ name: i.name, uses: usedCount[i.id] }));
      out.dropped = S.items.filter((i) => !usedCount[i.id]).map((i) => { const ai = A.items.find((x) => x.id === i.id) || i; return { name: i.name, reason: ai.status === 'dropped' ? ai.dropReason : (i.status === 'dropped' ? i.dropReason : 'not_needed') }; });
      timings.total = Math.round(performance.now() - T0);
      out.ok = true; out.analysis = A; out.storyboard = sb; out.copy = copy; out.drawLog = Compositor.drawLog;
      out.result = { mime: res.main.type, size: res.main.size, silentSize: res.silent.size, hasAudio: res.meta.hasAudio, audioCodec: res.meta.audioCodec, videoCodec: res.meta.videoCodec, width: res.meta.width, height: res.meta.height, frames: res.meta.frames, durationSec: res.meta.durationSec, path: 'webcodecs', ms: res.meta.ms, latencyMode: res.meta.latencyMode, src: res.meta.src, encBench: res.meta.encBench, attempts: res.meta.attempts, diag: TESTMODE.active ? Diag.data : undefined };
      out.warnings = [...Log.warnings];
      S.downloadsKnown = true;
      out.costIls = Cost.finish().lastIls;
      UI.showResult(res, sb, copy, A);
      return out;
    } catch (e) {
      const code = (e && e.code) || 'E-UNKNOWN';
      if (code === 'E-NOUSABLE') Log.warn(code); // an expected user-facing outcome (friendly toast), not a crash
      else if (code !== 'E-ABORT') Log.err(code, e);
      Sources.release();
      out.error = { code, message: String((e && e.message) || e) };
      if (TESTMODE.active) out.diag = Diag.data;
      out.analysis = S.analysis; out.warnings = [...Log.warnings];
      timings.total = Math.round(performance.now() - T0);
      if (code === 'E-ABORT') { if (stage === 'export' && Plan.st) PlanUI.show(); else if (!(quick && S.screen === 'plan')) UI.show('upload'); }
      else if (code === 'E-NOUSABLE') { UI.show('upload'); this.showRetry('לא מצאתי מספיק חומר חד שקשור לטיפול. הוסיפי סרטונים קרובים של העין, שצולמו באור טוב, ונסי שוב.', false); }
      else if (code === 'E-BG') { UI.show('upload'); this.showRetry('היצירה נעצרה כי המסך נכבה או שעברת לאפליקציה אחרת. הקישי "נסי שוב" והשאירי את המסך דלוק עד הסוף.'); }
      else if (code === 'E-MP4') { UI.show('upload'); this.showRetry('לא הצלחתי ליצור קובץ וידאו תקין בטלפון הזה. נסי שוב; אם זה חוזר – עדכני את הטלפון או פתחי בכרום. (לפרטים לתמיכה: לחיצה ארוכה על הלוגו)'); }
      else if (code === 'E-ENC') { UI.show('upload'); this.showRetry('הדפדפן הזה לא מצליח ליצור סרטון. פתחי את הקישור בספארי (אייפון) או בכרום (אנדרואיד) מעודכנים.', false); }
      else if (code === 'E-SEEK') { UI.show('upload'); this.showRetry('הסרטון כבד מדי לעריכה בטלפון (כנראה 4K). שלחי את הסרטון לעצמך בוואטסאפ, שמרי אותו מחדש ובחרי אותו שוב – או צלמי ב-1080p.', false); }
      else if (code === 'E-MEM') { UI.show('upload'); this.showRetry('לטלפון נגמר הזיכרון באמצע. סגרי אפליקציות אחרות ונסי שוב, או הסירי כמה סרטונים ארוכים.'); }
      else if (phase === 'analyze') { UI.show('upload'); this.showRetry('משהו השתבש בבדיקת הקבצים. הסירי את הקובץ האחרון שהוספת ונסי שוב.', false); }
      else { UI.show('upload'); this.showRetry('משהו השתבש ביצירת הסרטון. הקבצים שלך נשארו כאן – הקישי "נסי שוב".'); }
      $('debug').textContent = `error ${code} @${phase}: ${String((e && e.message) || e).slice(0, 120)}`;
      if (code !== 'E-ABORT') S.screen = 'error';
      return out;
    } finally {
      S.running = false; S.abort = null; S.aiAbort = null;
      UI.renderGrid();
    }
  },
  showRetry(msg, canRetry = true) { $('retryMsg').textContent = msg; $('retryBtn').hidden = !canRetry; $('retryBox').hidden = false; requestAnimationFrame(() => { try { $('retryBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) {} }); },
};

// every offline string the app can put on screen or in a caption, through the same guard as AI copy
function bankAudit() {
  const bad = [], hooks = Object.values(ANGLES).flatMap((a) => a.hooks); let checked = 0;
  const chk = (ok, s) => { checked++; if (!ok) bad.push(Array.isArray(s) ? s.join(' / ') : s); };
  for (const h of hooks) chk(Copy.validHook(h, '') && h.every((l) => Copy.words(l).length <= 6), h);
  for (const k of Object.keys(SLOT_PURPOSE)) {
    const [, maxW, bank] = SLOT_PURPOSE[k];
    const list = bank === 'myth' ? BANK.myths.map((m) => m.q) : bank === 'truth' ? BANK.myths.map((m) => m.a) : BANK[bank];
    for (const s of list) chk(Copy.validBeat(s, maxW, ''), s);
  }
  for (const m of BANK.myths) { chk(Copy.guardText(m.tq).ok, m.tq); chk(Copy.guardText(m.ta).ok, m.ta); }
  for (const s of [...BANK.before, ...BANK.tease]) chk(Copy.validBeat(s, 5, ''), s);
  // every bank line has a semantic kind (pool tags line up with their pools)
  for (const [k, tag] of Object.entries(BANK_KIND)) chk(KINDS.includes(tag) || (Array.isArray(tag) && Array.isArray(BANK[k]) && tag.length === BANK[k].length && tag.every((x) => KINDS.includes(x))), 'kinds:' + k);
  for (const k of Object.values(HOOK_KIND_DEFAULT)) chk(KINDS.includes(k), 'hookKind:' + k);
  for (const s of BANK.cta) chk(Copy.validCta(s, ''), s);
  for (const s of Object.values(BANK.labels)) chk(Copy.guardText(s).ok, s);
  for (const h of X_HEADS) chk(Copy.validHook(h, ''), h);
  for (const k of Object.keys(X_CAPS)) for (const t of X_CAPS[k]) { const c = t.replace('{HOOK}', 'המבט שלך').split('\n').filter((l) => l !== '{FACT}').join('\n'); chk(Copy.validCaption(c, ''), c); }
  for (const t of X_TAGS_BA) chk(Copy.guardText(t.slice(1), '', { allowHash: true }).ok && /^#[\p{L}\p{N}_]{2,30}$/u.test(t), t);
  chk(Copy.guardText('החליקי ←').ok && Copy.guardText('רוצה גם?').ok && Copy.guardText('התוצאה').ok, 'extras fixed');
  chk(Copy.guardText(TOT_CTA).ok, TOT_CTA); chk(Copy.guardText(END_CTA).ok, END_CTA);
  for (const k of Object.values(KICKER)) chk(Copy.guardText(k).ok, k);
  for (const rid of Object.keys(RECIPES)) {
    const tpls = Copy.captionTemplates(rid);
    for (let i = 0; i < tpls.length; i++) for (const h of RECIPES[rid].fixedHook ? [COUNTDOWN_HOOK] : hooks) { const c = Copy.caption(h, '', null, i, rid); chk(Copy.validCaption(c, ''), c); }
  }
  // weekly planner: every idea / shot / tip / hook / caption / hashtag
  for (const x of Planner.auditList()) {
    if (x.kind === 'text') chk(Copy.guardText(x.s, x.facts).ok, x.s);
    else if (x.kind === 'hook') chk(Copy.validHook(x.s, x.facts), x.s);
    else if (x.kind === 'cap') chk(Copy.validCaption(x.s, x.facts), x.s);
    else if (x.kind === 'tag') chk(/^#[\p{L}\p{N}_]{2,30}$/u.test(x.s) && Copy.guardText(x.s.slice(1), '', { allowHash: true }).ok, x.s);
    else chk(false, x.s);
  }
  return { hooks: hooks.length, angles: Object.keys(ANGLES).length, checked, bad };
}

// ---------------- unit tests ----------------
async function unitTests() {
  const out = [];
  const T = (name, fn) => {
    try { const r = fn(); const pass = r === true || (!!r && r.pass === true); const o = { name, pass }; if (r && r !== true && r.detail) o.detail = r.detail; else if (!pass) o.detail = JSON.stringify(r); out.push(o); }
    catch (e) { out.push({ name, pass: false, detail: String(e && e.message || e) }); }
  };
  T('mulberry32 determinism', () => { const a = mulberry32(42), b = mulberry32(42); const xs = [a(), a(), a()], ys = [b(), b(), b()]; return xs.every((v, i) => v === ys[i]) && xs[0] !== xs[1]; });
  T('frameMetrics flat/checker/skin', () => {
    const w = 64, h = 64, n = w * h;
    const flat = new Uint8ClampedArray(n * 4).fill(128); for (let i = 3; i < n * 4; i += 4) flat[i] = 255;
    const chk = new Uint8ClampedArray(n * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (x + y) % 2 ? 255 : 0, p = (y * w + x) * 4; chk[p] = chk[p + 1] = chk[p + 2] = v; chk[p + 3] = 255; }
    const sk = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { sk[i * 4] = 200; sk[i * 4 + 1] = 150; sk[i * 4 + 2] = 120; sk[i * 4 + 3] = 255; }
    const a = Metrics.frameMetrics(flat, w, h).m.lapVar, b = Metrics.frameMetrics(chk, w, h).m.lapVar, c = Metrics.frameMetrics(sk, w, h).m.skin;
    return { pass: a < 1 && b > 1000 && c > 0.9, detail: `flat ${a.toFixed(2)} checker ${b.toFixed(0)} skin ${c.toFixed(2)}` };
  });
  T('copy guard rejects', () => {
    const r = [Copy.guardText('רק 199 ₪').ok, Copy.guardText('תוצאה לשישה שבועות').ok, Copy.validBeat('#ריסים', 5, ''), Copy.validHook(['מבט מבט מבט מבט', 'מבט מבט מבט מבט'], ''), Copy.guardText('מחזיק חודש').ok];
    return { pass: r.every((x) => x === false), detail: JSON.stringify(r) };
  });
  T('copy guard accepts', () => { const r = [Copy.validHook(['POV: הגעת עייפה'], ''), Copy.guardText('היום על הכיסא').ok, Copy.guardText('זה משנה הכול').ok, Copy.guardText('סט 3 מלא', 'סט 3').ok, Copy.validCaption('3 סיבות שתתאהבי בזה ✨\nשלחי הודעה', ''), !Copy.guardText('3 ימים').ok]; return { pass: r.every(Boolean), detail: JSON.stringify(r) }; });
  T('every bank string passes the guard', () => {
    const bad = [];
    const r = bankAudit(); return { pass: r.bad.length === 0, detail: r.bad.join(' | ') || `${r.checked} strings ok` };
  });
  T('snap 120bpm 1.9s from 2.0 → 4.0', () => {
    const g = Music.grid({ bpm: 120 }, 2.0, 10);
    const target = 2.0 + 1.9; const c = g.beats.filter((x) => x >= 2.0 + 0.6 * 1.9 && x <= 2.0 + 1.6 * 1.9);
    const t1 = c.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    return { pass: Math.abs(t1 - 4.0) < 1e-6, detail: String(t1) };
  });
  T('checkDraw throws', () => {
    const prev = OPTS.strictGuard; OPTS.strictGuard = true; let a = false, b = false;
    try { Guard.checkDraw({ layer: 'card', mode: 'card', srcW: 1080, srcH: 960, sx: 0, sy: 0, sw: 1080, sh: 960, dw: 960, dh: 960 / 1080 * 960 * 1.1, fx: null, z: 1, zMax: 1.4 }); } catch (_) { a = true; }
    try { Guard.checkDraw({ layer: 'card', mode: 'card', srcW: 1080, srcH: 960, sx: 100, sy: 100, sw: 1080 / 1.6, sh: 960 / 1.6, dw: 960, dh: 853.33, fx: 'punchIn', z: 1.6, zMax: 1.4 }); } catch (_) { b = true; }
    OPTS.strictGuard = prev; Guard.violations = [];
    return { pass: a && b, detail: `nonuniform ${a} overzoom ${b}` };
  });
  T('layout card/full/ba_side', () => {
    const c = Layout.layoutFor(1080, 960), f = Layout.layoutFor(1080, 1920);
    const ba = Layout.baLayout({ w: 1080, h: 1920 }, { w: 1080, h: 1920 }, 'ba_side');
    const ok = c.mode === 'card' && Math.abs(c.rect.x - 60) < 0.01 && Math.abs(c.rect.y - 453.5) < 0.25 && Math.abs(c.rect.w - 960) < 0.01 && Math.abs(c.rect.h - 853.33) < 0.05 && f.mode === 'full' && ba.kind === 'ba_side' && ba.before.x > ba.after.x;
    return { pass: ok, detail: JSON.stringify({ c: c.rect, f: f.mode, before: ba.before.x, after: ba.after.x }) };
  });
  T('bidi: POV: is right of the Hebrew run', () => {
    const w = 900, h = 140; const font = '900 84px Heebo';
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = font; x.textBaseline = 'middle'; return [c, x]; };
    const [c1, x1] = mk(); x1.direction = 'rtl'; x1.textAlign = 'right'; x1.fillText(bidiFix('POV: קמת'), w - 10, h / 2);
    const [c2, x2] = mk(); x2.direction = 'ltr'; x2.textAlign = 'right'; x2.fillText('POV:', w - 10, h / 2);
    const [c3, x3] = mk(); x3.direction = 'rtl'; x3.textAlign = 'left'; x3.fillText('קמת', 10, h / 2);
    const d1 = x1.getImageData(0, 0, w, h).data, d2 = x2.getImageData(0, 0, w, h).data;
    let inB = 0, both = 0; for (let i = 0; i < d2.length; i += 4) if (d2[i] > 128) { inB++; if (d1[i] > 128) both++; }
    const ink = (d) => { let mn = w, mx = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4] > 128) { mn = Math.min(mn, x); mx = Math.max(mx, x); } return [mn, mx]; };
    const [pl] = ink(d2); const [, hr] = ink(x3.getImageData(0, 0, w, h).data);
    const hebW = hr - 10; const [fl] = ink(d1);
    c1.width = c2.width = c3.width = 0;
    // POV: glyphs coincide with the right end of the full line, and the Hebrew run lies left of them
    return { pass: inB > 0 && both / inB > 0.9 && fl < pl - hebW * 0.8, detail: `overlap ${(both / Math.max(1, inB)).toFixed(2)} povLeft ${pl} lineLeft ${fl}` };
  });
  T('text zones inside x 60..940', () => {
    const bad = [];
    for (const [w, h] of [[1080, 960], [1080, 1920], [1080, 1440], [1920, 1080]]) {
      const L0 = Layout.layoutFor(w, h); const z = Layout.textZones(L0.mode === 'card' ? L0.rect : null);
      for (const st of ['hook', 'beat', 'calm', 'calmHook']) for (const zn of ['top', 'bottom']) {
        const L = TextLayout.layout(['עכשיו את מוכנה לגמרי וזה', 'המבט שחיכית לו כל הזמן'], st, SAFE.maxW);
        const x0 = SAFE.cx - L.w / 2, x1 = SAFE.cx + L.w / 2;
        if (x0 < 60 || x1 > 940) bad.push(`${w}x${h} ${st} ${zn} ${x0.toFixed(0)}-${x1.toFixed(0)}`);
        void z;
      }
    }
    return { pass: !bad.length, detail: bad.join('; ') };
  });
  T('mp4: Annex-B + B-frames → avcC rebuilt, ctts, valid MP4', () => {
    const sps = new Uint8Array([0x67, 0x64, 0x00, 0x28, 0xac, 0xd9]), pps = new Uint8Array([0x68, 0xeb, 0xe3, 0xcb]);
    const ab = (...nals) => { const parts = []; for (const n of nals) parts.push(0, 0, 0, 1, ...n); return new Uint8Array(parts); };
    const order = [0, 3, 1, 2, 6, 4, 5];
    const ch = order.map((pi, i) => ({ data: i === 0 ? ab([0x09, 0xf0], sps, pps, [0x65, 0x88, 1, 2, 3]) : ab([0x41, 0x9a, i, 7]), type: i === 0 ? 'key' : 'delta', ts: Math.round(pi * 1e6 / 30) }));
    const v = normalizeVideo(ch, null, 7);
    const p = H264.parseAvcC(v.avcC);
    const okIn = v.descSrc === 'built' && v.annexB && v.reorder === 1 && p && p.sps[0].length === sps.length && v.codec === 'avc1.640028';
    const dts = v.samples.map((c) => c.pts - c.cto);
    const mono = dts.every((d, i) => i === 0 || d > dts[i - 1]) && v.samples.every((c) => c.cto >= 0);
    const mp4 = muxMp4(v, null, 64, 64, 0, null);
    const ck = Mp4Check.validate(mp4, { frames: 7 });
    return { pass: okIn && mono && ck.reason === 'video_too_small', detail: JSON.stringify({ desc: v.descSrc, reorder: v.reorder, codec: v.codec, mono, ck: ck.reason || 'ok', tracks: ck.tracks }) };
  });
  T('mp4: AAC ADTS stripped + ASC rebuilt, muxed with video', () => {
    const adts = (i) => new Uint8Array([0xff, 0xf1, 0x4c, 0x80, 0x02, 0x1f, 0xfc, 0x21, 0x10, i]);
    const a = normalizeAudio([0, 1, 2].map((i) => ({ data: adts(i), ts: Math.round(i * 1024e6 / 48000), dur: Math.round(1024e6 / 48000) })), null, 'aac', 48000, 2);
    const okA = a && a.adts && a.descSrc === 'built' && a.description[0] === 0x11 && a.description[1] === 0x90 && a.samples[0].data.length === 3;
    const sps = new Uint8Array([0x67, 0x42, 0x00, 0x1f, 0xac]), pps = new Uint8Array([0x68, 0xce]);
    const v = normalizeVideo([{ data: H264.toAvcc([sps, pps, new Uint8Array([0x65, ...new Array(60).fill(7)])]), type: 'key', ts: 0 }], null, 1);
    const ck = Mp4Check.validate(muxMp4(v, a, 64, 64, 0, { codec: 'aac', sampleRate: 48000, channels: 2 }), { frames: 1, audio: 3 });
    return { pass: okA && ck.ok, detail: JSON.stringify({ okA, ck: ck.reason || 'ok', tracks: ck.tracks }) };
  });
  T('mp4: missing avcC is rejected', () => {
    let r = null; try { normalizeVideo([{ data: new Uint8Array([0, 0, 0, 5, 0x65, 1, 2, 3, 4]), type: 'key', ts: 0 }], null, 1); } catch (e) { r = e.message; }
    return { pass: r === 'no_avcC', detail: r };
  });
  return out;
}

// ---------------- test hook ----------------
async function blobToB64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const summary = (it) => ({ id: it.id, name: it.name, kind: it.kind, w: it.w, h: it.h, duration: it.duration, status: it.status, ...(it.dropReason ? { dropReason: it.dropReason } : {}) });
let readyResolve; const readyPromise = new Promise((r) => (readyResolve = r));
window.__haniTest = {
  version: '2.0',
  ready: readyPromise,
  async caps() { await readyPromise; const c = await Caps.detect(); return { secure: c.secure, webcodecs: c.webcodecs, muxer: c.muxer, video: c.video1080 || c.video720, audio: await Caps.audioFor(OPTS.audioCodec), hasClaude }; },
  reset(o = {}) { if (S.abort) S.abort.abort(); Ingest.clear(); S.analysis = null; S.aiCls = null; S.lastSB = null; S.lastBlobs = null; S.lastResult = null; if (o.clearHistory) { Store.del(KEY_HISTORY); } UI.show('upload'); UI.renderGrid(); },
  async loadFromUrls(urls) {
    await readyPromise;
    const files = [];
    for (const u of urls) { const r = await fetch(u); const b = await r.blob(); const name = decodeURIComponent(u.split('?')[0].split('/').pop()); const type = b.type || (/\.mp4$/i.test(name) ? 'video/mp4' : /\.mov$/i.test(name) ? 'video/quicktime' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : /\.png$/i.test(name) ? 'image/png' : ''); files.push(new File([b], name, { type })); }
    const added = await Ingest.addFiles(files);
    return added.map(summary);
  },
  async loadFiles(files) { await readyPromise; return (await Ingest.addFiles(files)).map(summary); },
  items() { return S.items.map((it) => ({ ...summary(it), anaDur: it.anaDur || 0, probing: !!it.probing })); },
  setMark(name, mark) { const it = S.items.find((i) => i.name === name); if (it) { it.mark = mark; S.analysis = null; S.aiCls = null; UI.renderGrid(); } },
  setOptions(o) {
    TESTMODE.active = true;
    if ('strictGuard' in o) OPTS._strictSet = true; else if (!OPTS._strictSet) OPTS.strictGuard = true;
    for (const k of Object.keys(o)) OPTS[k] = o[k];
  },
  async run() { await readyPromise; TESTMODE.active = true; if (!OPTS._strictSet) OPTS.strictGuard = true; const r = await Pipeline.run({ again: !!S.analysis }); return JSON.parse(JSON.stringify(r)); },
  async getResultBase64(which = 'main', offset = 0, length) {
    const b = S.lastBlobs && (which === 'silent' ? S.lastBlobs.silent : S.lastBlobs.main);
    if (!b) return { total: 0, b64: '' };
    const end = length != null ? Math.min(b.size, offset + length) : b.size;
    return { total: b.size, b64: await blobToB64(b.slice(offset, end)) };
  },
  async renderFrame(f) {
    const sb = S.lastSB; if (!sb) throw new Error('no storyboard');
    const c = document.createElement('canvas'); c.width = sb.W; c.height = sb.H;
    const ctx = c.getContext('2d', { alpha: false });
    Compositor.setup(sb);
    try { await Compositor.renderFrame(ctx, clamp(Math.round(f), 0, sb.frames - 1)); return c.toDataURL('image/png'); }
    finally { Sources.release(); Compositor.teardown(); c.width = c.height = 0; }
  },
  // test-only helper (B4): a single full-length beat of one item at speed 1, no text
  useTestStoryboard(name) {
    const it = S.items.find((i) => i.name === name); if (!it) throw new Error('no item ' + name);
    const lay = Layout.layoutFor(it.w, it.h); const frames = Math.floor(it.duration * FPS);
    S.lastSB = { version: 2, seed: 0, recipe: 'test', mood: 'silent', tset: 'snappy', angle: 'pov', fps: 30, W: 1080, H: 1920, duration: frames / FPS, frames, grid: null, copy: null,
      beats: [{ key: 'test', kind: it.kind === 'video' ? 'clip' : 'still', t0: 0, t1: frames / FPS, f0: 0, f1: frames, layout: lay.mode, tIn: 'cut', tDur: 0, fx: [], texts: [],
        sources: [{ itemId: it.id, segId: 'test', srcStart: 0, srcEnd: it.duration, speed: { from: 1, to: 1 }, rect: lay.rect, mode: lay.mode, crop: lay.crop, zMax: 1.25, focus: null }] }] };
    return S.lastSB;
  },
  plan() { return Plan.summary(); },
  // test-only: the lash band of one frame, marked (band = blue dots, dark strand pixels = red) for visual QA of the measurement
  async eyesDebug(name, t) {
    const it = S.items.find((i) => i.name === name); if (!it || Eyes.state !== 'ready') return null;
    let h = null, src; if (it.kind === 'video') { h = await Frames.openVideo(it); await h.seekTo(t, 4000); src = h.el; } else src = S.side[it.id].bitmap;
    try {
      const W = src.videoWidth || src.width, H = src.videoHeight || src.height, k = Math.min(1, 640 / Math.max(W, H));
      const det = document.createElement('canvas'), wk = document.createElement('canvas'); det.width = Math.round(W * k); det.height = Math.round(H * k);
      det.getContext('2d').drawImage(src, 0, 0, det.width, det.height);
      const lm = Eyes.detect(det); if (!lm) return { face: false };
      const out = {};
      for (const e of ['R', 'L']) {
        const g = Eyes.geom(lm, EYE_IDX[e], W, H), dbg = []; const r = Eyes.lashBand(src, g, wk, dbg);
        if (!dbg.cw) { out[e] = { r }; continue; }
        const c = document.createElement('canvas'); c.width = dbg.cw * 3; c.height = dbg.ch * 3; const x = c.getContext('2d');
        x.imageSmoothingEnabled = false; x.drawImage(wk, 0, 0, c.width, c.height);
        for (let j = 0; j < dbg.length; j += 2) { const yy = Math.floor(dbg[j] / dbg.cw), xx = dbg[j] % dbg.cw; x.fillStyle = dbg[j + 1] === 2 ? 'rgba(255,0,0,.8)' : 'rgba(0,80,255,.35)'; x.fillRect(xx * 3 + 1, yy * 3 + 1, 1, 1); }
        out[e] = { r, ear: r3(g.ear), ew: Math.round(g.ew), img: c.toDataURL('image/png') };
      }
      return out;
    } finally { if (h) h.close(); }
  },
  eyes() { const A = S.analysis; return { state: Eyes.state, err: Eyes.err, ms: Eyes.ms, pct: Eyes.pct, used: !!(A && A.eyesUsed), passMs: A && A.eyesMs,
    ask: ((A && A.askIds) || []).map((id) => { const it = S.items.find((i) => i.id === id); return it && { name: it.name, mark: it.mark }; }),
    cls: A ? Object.fromEntries(A.items.filter((i) => A.perItem[i.id] && A.perItem[i.id].eyeCls).map((i) => [i.name, A.perItem[i.id].eyeCls])) : {} }; },
  async answer(name, mark) { const it = S.items.find((i) => i.name === name); if (!it) throw new Error('no item ' + name); await PlanUI.answer(it.id, mark); return { plan: Plan.summary(), sb: S.lastSB && { recipe: S.lastSB.recipe, duration: S.lastSB.duration, narrative: Narrative.check(S.lastSB, S.analysis), beats: S.lastSB.beats.map((b) => ({ key: b.key, kind: b.kind, cls: b.sources.map((x) => x.cls), texts: b.texts.filter((t) => ['hook', 'beat', 'label'].includes(t.role)).map((t) => t.text) })) } }; },
  extras: {
    info() { return Extras.info(); },
    out() { const o = Extras.out; return { post: o.post && { mode: o.post.mode, layout: o.post.layout, layouts: o.post.layouts, variants: o.post.variants, headline: o.post.headline, caption: o.post.caption, log: o.post.log },
      car: o.car && { mode: o.car.mode, n: o.car.slides.length, hook: o.car.hook, caption: o.car.caption, logs: o.car.logs },
      story: o.story && { meta: o.story.meta, caption: o.story.caption }, reelSaved: !!S.saved }; },
    async b64(kind, i = 0) { const o = Extras.out[kind]; const b = kind === 'car' ? o.slides[i] : o.blob; return blobToB64(b); },
  },
  planCover(k) { Log.warnings = []; Plan.chooseCover(k); return { plan: Plan.summary(), warnings: [...Log.warnings] }; },
  lastHook() { const sb = S.lastSB; return sb ? { hook: sb.copy.hook, custom: !!sb.copy.hookCustom, b0: sb.beats[0] && { key: sb.beats[0].key, src: sb.beats[0].sources[0] && { segId: sb.beats[0].sources[0].segId, srcStart: sb.beats[0].sources[0].srcStart, lead: sb.beats[0].sources[0].lead || 0 }, coverHold: sb.beats[0].coverHold || 0 }, W: sb.W } : null; },
  history() { return Variety.history(); },
  bankAudit() { return bankAudit(); },
  planner: {
    setDate(d) { Planner.now = d ? new Date(d) : null; if (S.screen === 'ideas') PlannerUI.render(); },
    summary() { return Planner.summary(); },
    open() { PlannerUI.open(); return S.screen; },
  },
  unit() { return readyPromise.then(unitTests); },
  state() { return S.screen; },
};

// ---------------- boot ----------------
(async () => {
  try {
    await loadAssets();
    await Caps.detect();
    UI.init();
  } catch (e) { Log.err('E-BOOT', e); }
  readyResolve();
})();
