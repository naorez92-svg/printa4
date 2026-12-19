// ===================== 25 CLOUD: Claude via server, cost per reel, voice brief, Instagram =====================
// Outside the Claude app there is no `sample` capability, so the public site talks to two
// Supabase Edge Functions: hani-ai (Claude) and hani-ig (Instagram). No secret lives in this file.
const CLOUD = {
  base: 'https://gywpdzkvkdisonuzhsib.supabase.co/functions/v1/',
  // only on the public site (inside the Claude app the built-in `sample` is used instead)
  on: typeof fetch === 'function' && !(window.claude && typeof window.claude.use === 'function')
    && (/^(hani\.beshvili\.com|www\.beshvili\.com|beshvili\.com)$/.test(location.hostname) || /[?&]cloudtest=1\b/.test(location.search)),
  code() { return Store.get(KEY_CODE, '') || ''; },
  warned: false,
  async post(fn, body, signal) {
    const r = await fetch(this.base + fn, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, code: this.code() }), signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(j.error || ('http_' + r.status)); e.code = j.error || 'error'; e.detail = j.detail;
      if (e.code === 'unauthorized' && !this.warned) { this.warned = true; setTimeout(() => UI.toast('כדי להפעיל את Claude צריך קוד גישה (באפשרויות)', 5000), 300); }
      throw e;
    }
    return j;
  },
};
const KEY_CODE = 'hani.code.v1';
// the access code can arrive in the link Naor sends: …/hani/?code=XXXX
(function takeCodeFromUrl() {
  const m = /[?&]code=([A-Za-z0-9_-]{6,64})\b/.exec(location.search);
  if (!m) return;
  Store.set(KEY_CODE, m[1]);
  try { const u = new URL(location.href); u.searchParams.delete('code'); history.replaceState(null, '', u.pathname + u.search); } catch (_) {}
})();
const USD_ILS = 3.7; // approximate; the cost shown is an estimate

// ---- cost of the current reel and the running total (kept on the device) ----
const KEY_COSTS = 'hani.costs.v1';
const Cost = {
  cur: 0,
  start() { this.cur = 0; this.last = 0; },
  add(usd) { if (Number.isFinite(usd) && usd > 0) this.cur += usd; },
  // called when a reel is ready
  last: 0,
  finish() {
    // a second export of the same plan makes no new Claude calls: count it once
    if (this.cur > 0) {
      const list = Store.get(KEY_COSTS, []) || [];
      list.push({ t: Date.now(), usd: Math.round(this.cur * 10000) / 10000 });
      while (list.length > 500) list.shift();
      Store.set(KEY_COSTS, list);
      this.last = this.cur; this.cur = 0;
    }
    return this.summary();
  },
  summary() {
    const list = Store.get(KEY_COSTS, []) || [];
    const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const month = list.filter((x) => x.t >= m0);
    const sum = (a) => a.reduce((s, x) => s + (x.usd || 0), 0);
    return { lastIls: this.last * USD_ILS, monthIls: sum(month) * USD_ILS, monthReels: month.length, totalReels: list.length };
  },
  fmt(ils) { return ils < 0.05 ? 'פחות מ-5 אגורות' : (ils < 1 ? `${Math.round(ils * 100)} אגורות` : `₪${ils.toFixed(2)}`); },
};

// ---- the `sample`-shaped adapter the existing AI code already knows how to use ----
async function cloudB64(b) {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const cloudSample = {
  cloud: true,
  async limits() { return { images: { maxCount: 16 } }; },
  async json(prompt, opts = {}) {
    const images = [];
    for (const im of (opts.images || []).slice(0, 16)) { if (im instanceof Blob) images.push(await cloudB64(im)); }
    let r;
    try { r = await CLOUD.post('hani-ai', { prompt, images }, opts.signal); }
    catch (e) { if (['unauthorized', 'not_configured', 'forbidden'].includes(e.code)) e.code = 'capability_disabled'; throw e; }
    Cost.add(r.cost_usd);
    const text = String(r.text || '');
    try { return JSON.parse(text); }
    catch (_) { const e = new Error('invalid_json'); e.code = 'invalid_json'; e.text = text; throw e; }
  },
};

// ---- voice brief: she says in a sentence what is special about this treatment ----
const Brief = {
  rec: null,
  supported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
  append(t) {
    const ta = $('facts'); if (!ta) return;
    const cur = ta.value.trim();
    if (cur.includes(t.trim())) return;
    ta.value = (cur ? cur + (/[.,!?]$/.test(cur) ? ' ' : ', ') : '') + t.trim();
    ta.value = ta.value.slice(0, 300);
    ta.dispatchEvent(new Event('input'));
  },
  toggle() {
    const btn = $('micBtn');
    if (this.rec) { try { this.rec.stop(); } catch (_) {} return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { UI.toast('בטלפון הזה אפשר להקליד, או ללחוץ על המיקרופון במקלדת'); $('facts').focus(); return; }
    const r = new SR(); r.lang = 'he-IL'; r.interimResults = false; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(' '); if (t) this.append(t); };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') UI.toast('צריך לאשר גישה למיקרופון'); };
    r.onend = () => { this.rec = null; btn.classList.remove('rec'); btn.textContent = '🎤'; };
    try { r.start(); this.rec = r; btn.classList.add('rec'); btn.textContent = '⏹'; } catch (_) { this.rec = null; }
  },
  init() {
    const btn = $('micBtn'); if (!btn) return;
    btn.addEventListener('click', () => this.toggle());
    document.querySelectorAll('#briefChips button').forEach((b) => b.addEventListener('click', () => { this.append(b.dataset.t); b.setAttribute('aria-pressed', 'true'); }));
    $('facts').addEventListener('input', () => { const v = $('facts').value; document.querySelectorAll('#briefChips button').forEach((b) => b.setAttribute('aria-pressed', v.includes(b.dataset.t) ? 'true' : 'false')); });
  },
};

// ---- Instagram: connect once, then publish a finished reel in one tap ----
const KEY_IGKEY = 'hani.igkey.v1';
const IG = {
  state: { configured: false, connected: false, username: null, account_type: null },
  key() {
    let k = Store.get(KEY_IGKEY, null);
    if (!k || !/^[A-Za-z0-9_-]{32,80}$/.test(k)) {
      const a = new Uint8Array(32); crypto.getRandomValues(a);
      k = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      Store.set(KEY_IGKEY, k);
    }
    return k;
  },
  async refresh() {
    if (!CLOUD.on) return this.state;
    try { this.state = await CLOUD.post('hani-ig', { action: 'status', key: this.key() }); } catch (_) {}
    this.render();
    return this.state;
  },
  connect() {
    if (this.state && this.state.configured === false) { UI.toast('החיבור לאינסטגרם עוד בהקמה – בינתיים שומרים ומעלים ידנית'); return; }
    // a new window, so an unsaved reel in this tab is not lost; this tab refreshes when she comes back
    const w = window.open(CLOUD.base + 'hani-ig?login=1', '_blank');
    if (!w) location.href = CLOUD.base + 'hani-ig?login=1';
  },
  async disconnect() {
    if (!confirm('לנתק את האינסטגרם מהאפליקציה?')) return;
    try { await CLOUD.post('hani-ig', { action: 'disconnect', key: this.key() }); } catch (_) {}
    await this.refresh();
  },
  render() {
    const st = this.state || {};
    const box = $('igBox'); if (!box) return;
    box.hidden = !CLOUD.on;
    $('igConnected').hidden = !st.connected;
    $('igConnectWrap').hidden = !!st.connected;
    if (st.connected) $('igUser').textContent = '@' + (st.username || 'instagram');
    // connected: publishing is the one main action, saving to the gallery becomes the backup
    const save = $('saveBtn'); if (save) { save.classList.toggle('primary', !st.connected); save.classList.toggle('secondary', !!st.connected); }
  },
  // read ?ig=… after Instagram sends her back
  async readReturn() {
    const m = /[?&]ig=([a-z_]+)/.exec(location.search); if (!m) return;
    const c = /[?&]c=([0-9a-f]{48})\b/.exec(location.search);
    try { history.replaceState(null, '', location.pathname); } catch (_) {}
    if (m[1] === 'claim' && c) {
      try { await CLOUD.post('hani-ig', { action: 'claim', key: this.key(), claim: c[1] }); m[1] = 'connected'; }
      catch (_) { m[1] = 'error'; }
    }
    const msg = { connected: 'אינסטגרם מחובר ✓', cancelled: 'החיבור לאינסטגרם בוטל', not_configured: 'החיבור לאינסטגרם עוד בהקמה', error: 'החיבור לאינסטגרם לא הצליח. ודאי שהחשבון עסקי או יוצר, ונסי שוב.' }[m[1]];
    if (msg) setTimeout(() => UI.toast(msg), 600);
  },
  async publish(blob, caption, onStep) {
    const key = this.key();
    onStep('מעלה את הריל…');
    const up = await CLOUD.post('hani-ig', { action: 'upload', key });
    const put = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'x-upsert': 'true' }, body: blob });
    if (!put.ok) throw Object.assign(new Error('upload_failed'), { code: 'upload_failed' });
    onStep('אינסטגרם מקבל את הסרטון…');
    const { container } = await CLOUD.post('hani-ig', { action: 'publish', key, path: up.path, caption });
    for (let i = 0; i < 60; i++) {
      await sleep(i < 3 ? 4000 : 8000);
      const r = await CLOUD.post('hani-ig', { action: 'check', key, container });
      if (r.done) return r.permalink || null;
      if (r.error) throw Object.assign(new Error(r.error), { code: r.error, detail: r.detail });
      onStep('אינסטגרם מעבד את הסרטון…');
    }
    throw Object.assign(new Error('timeout'), { code: 'timeout' });
  },
  async publishClick() {
    const blob = S.lastBlobs && (S.lastBlobs.main || S.lastBlobs[0]);
    if (!blob) { UI.toast('קודם צרי ריל'); return; }
    const btn = $('igPublish'), st = $('igStatus');
    btn.disabled = true; st.hidden = false; st.className = 'note run';
    let ok = false;
    try {
      const link = await this.publish(blob, $('caption').value, (t) => { st.textContent = t; });
      ok = true; S.saved = true;
      st.className = 'note ok'; st.textContent = 'הריל באוויר! ✨';
      btn.textContent = 'הריל פורסם ✓';
      if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.className = 'ideas-link'; a.textContent = 'לצפייה באינסטגרם'; st.appendChild(document.createElement('br')); st.appendChild(a); }
    } catch (e) {
      st.className = 'note';
      const why = { not_connected: 'צריך לחבר שוב את אינסטגרם', daily_limit: 'הגעת למגבלה של 10 העלאות ביום', upload_failed: 'ההעלאה נכשלה – בדקי חיבור לאינטרנט', ig_processing_failed: 'אינסטגרם לא קיבל את הסרטון', timeout: 'אינסטגרם עוד מעבד – בדקי באפליקציה בעוד כמה דקות' }[e.code] || 'הפרסום לא הצליח';
      st.textContent = why + '. אפשר תמיד לשמור לגלריה ולהעלות ידנית.';
      if (e.code === 'not_connected') this.refresh();
    } finally { if (!ok) btn.disabled = false; }
  },
  init() {
    if (!$('igBox')) return;
    $('igConnect').addEventListener('click', () => this.connect());
    $('igDisconnect').addEventListener('click', () => this.disconnect());
    $('igPublish').addEventListener('click', () => this.publishClick());
    this.readReturn().then(() => this.refresh());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); });
    const ci = $('accessCode'); if (ci) { ci.value = CLOUD.code(); ci.addEventListener('change', () => { Store.set(KEY_CODE, ci.value.trim()); CLOUD.warned = false; S.aiOff = false; this.refresh(); }); }
  },
};
