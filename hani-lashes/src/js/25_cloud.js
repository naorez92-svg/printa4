// ===================== 25 CLOUD: Claude via server, cost per reel, voice brief, Instagram =====================
// Outside the Claude app there is no `sample` capability, so the public site talks to two
// Supabase Edge Functions: hani-ai (Claude) and hani-ig (Instagram). No secret lives in this file.
const CLOUD = {
  base: 'https://gywpdzkvkdisonuzhsib.supabase.co/functions/v1/',
  on: typeof fetch === 'function' && /^https?:$/.test(location.protocol),
  async post(fn, body, signal) {
    const r = await fetch(this.base + fn, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || ('http_' + r.status)); e.code = j.error === 'rate_limited' ? 'rate_limited' : (j.error || 'error'); e.detail = j.detail; throw e; }
    return j;
  },
};
const USD_ILS = 3.7; // approximate; the cost shown is an estimate

// ---- cost of the current reel and the running total (kept on the device) ----
const KEY_COSTS = 'hani.costs.v1';
const Cost = {
  cur: 0,
  start() { this.cur = 0; },
  add(usd) { if (Number.isFinite(usd) && usd > 0) this.cur += usd; },
  // called when a reel is ready
  finish() {
    const list = Store.get(KEY_COSTS, []) || [];
    list.push({ t: Date.now(), usd: Math.round(this.cur * 10000) / 10000 });
    while (list.length > 500) list.shift();
    Store.set(KEY_COSTS, list);
    return this.summary();
  },
  summary() {
    const list = Store.get(KEY_COSTS, []) || [];
    const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const month = list.filter((x) => x.t >= m0);
    const sum = (a) => a.reduce((s, x) => s + (x.usd || 0), 0);
    return { lastIls: this.cur * USD_ILS, monthIls: sum(month) * USD_ILS, monthReels: month.length, totalReels: list.length };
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
    const r = await CLOUD.post('hani-ai', { prompt, images }, opts.signal);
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
    r.onend = () => { this.rec = null; btn.classList.remove('rec'); btn.textContent = '🎤 ספרי בקול'; };
    try { r.start(); this.rec = r; btn.classList.add('rec'); btn.textContent = '⏹ סיימתי'; } catch (_) { this.rec = null; }
  },
  init() {
    const btn = $('micBtn'); if (!btn) return;
    btn.addEventListener('click', () => this.toggle());
    document.querySelectorAll('#briefChips button').forEach((b) => b.addEventListener('click', () => this.append(b.dataset.t)));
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
    location.href = CLOUD.base + 'hani-ig?login=1&state=' + encodeURIComponent(this.key());
  },
  async disconnect() {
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
    const pub = $('igPublish'); if (pub) pub.hidden = !st.connected;
  },
  // read ?ig=… after Instagram sends her back
  readReturn() {
    const m = /[?&]ig=([a-z_]+)/.exec(location.search); if (!m) return;
    const msg = { connected: 'אינסטגרם מחובר ✓', cancelled: 'החיבור לאינסטגרם בוטל', not_configured: 'החיבור לאינסטגרם עוד בהקמה', error: 'החיבור לאינסטגרם לא הצליח. ודאי שהחשבון עסקי או יוצר, ונסי שוב.' }[m[1]];
    if (msg) setTimeout(() => UI.toast(msg), 600);
    try { history.replaceState(null, '', location.pathname); } catch (_) {}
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
      await sleep(i < 5 ? 3000 : 5000);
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
    btn.disabled = true; st.hidden = false;
    try {
      const link = await this.publish(blob, $('caption').value, (t) => { st.textContent = t; });
      st.textContent = 'הריל עלה לאינסטגרם 🎉';
      if (link) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = ' לצפייה בפוסט'; st.appendChild(a); }
    } catch (e) {
      const why = { not_connected: 'צריך לחבר שוב את אינסטגרם', daily_limit: 'הגעת למגבלה של 10 העלאות ביום', upload_failed: 'ההעלאה נכשלה – בדקי חיבור לאינטרנט', ig_processing_failed: 'אינסטגרם לא קיבל את הסרטון', timeout: 'אינסטגרם עוד מעבד – בדקי באפליקציה בעוד כמה דקות' }[e.code] || 'הפרסום לא הצליח';
      st.textContent = why + '. אפשר תמיד לשמור לגלריה ולהעלות ידנית.';
      if (e.code === 'not_connected') this.refresh();
    } finally { btn.disabled = false; }
  },
  init() {
    if (!$('igBox')) return;
    $('igConnect').addEventListener('click', () => this.connect());
    $('igDisconnect').addEventListener('click', () => this.disconnect());
    $('igPublish').addEventListener('click', () => this.publishClick());
    this.readReturn();
    this.refresh();
  },
};
