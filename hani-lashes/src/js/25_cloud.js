// ===================== 25 CLOUD: Claude via server, cost per reel, voice brief =====================
// Outside the Claude app there is no `sample` capability, so the public site talks to two
// Supabase Edge Function hani-ai (Claude). No secret lives in this file.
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
    const ci = $('accessCode'); if (ci) { ci.value = CLOUD.code(); ci.addEventListener('change', () => { Store.set(KEY_CODE, ci.value.trim()); CLOUD.warned = false; S.aiOff = false; }); }
    const btn = $('micBtn'); if (!btn) return;
    btn.addEventListener('click', () => this.toggle());
    document.querySelectorAll('#briefChips button').forEach((b) => b.addEventListener('click', () => { this.append(b.dataset.t); b.setAttribute('aria-pressed', 'true'); }));
    $('facts').addEventListener('input', () => { const v = $('facts').value; document.querySelectorAll('#briefChips button').forEach((b) => b.setAttribute('aria-pressed', v.includes(b.dataset.t) ? 'true' : 'false')); });
  },
};
