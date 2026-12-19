// ===================== 26 BOOK: appointments & repeat fills (no login needed) =====================
// Saves a short list of appointments on the device and puts each one into her own calendar:
// Google Calendar (prefilled event, with repeat) or the iPhone calendar (.ics file), plus a WhatsApp
// confirmation to the client. A real two-way calendar connection needs a Google app review – later.
const KEY_APPTS = 'hani.appts.v1';
const BOOK_TYPES = { full: { he: 'סט חדש', min: 120 }, fill: { he: 'מילוי', min: 75 }, lift: { he: 'הרמת ריסים', min: 60 }, remove: { he: 'הסרה', min: 30 } };
const Book = {
  list() { return (Store.get(KEY_APPTS, []) || []).filter((a) => a && a.start); },
  save(list) { Store.set(KEY_APPTS, list.slice(-300)); },
  read() {
    const name = $('bkName').value.trim(), phone = $('bkPhone').value.replace(/[^\d+]/g, '');
    const date = $('bkDate').value, time = $('bkTime').value;
    if (!name || !date || !time) { UI.toast('חסרים שם, תאריך או שעה'); return null; }
    const type = $('bkType').value, every = +$('bkEvery').value || 0;
    const start = new Date(date + 'T' + time);
    if (isNaN(start)) { UI.toast('התאריך או השעה לא תקינים'); return null; }
    return { id: Date.now().toString(36), name, phone, type, every, start: start.getTime(), min: BOOK_TYPES[type].min };
  },
  pad: (n) => String(n).padStart(2, '0'),
  local(t) { const d = new Date(t); return `${d.getFullYear()}${this.pad(d.getMonth() + 1)}${this.pad(d.getDate())}T${this.pad(d.getHours())}${this.pad(d.getMinutes())}00`; },
  title(a) { return `${BOOK_TYPES[a.type].he} – ${a.name}`; },
  details(a) { return [a.phone ? 'טלפון: ' + a.phone : '', a.every ? `מילוי חוזר כל ${a.every} שבועות` : ''].filter(Boolean).join('\n'); },
  rrule(a) { return a.every ? `RRULE:FREQ=WEEKLY;INTERVAL=${a.every};COUNT=8` : ''; },
  googleUrl(a) {
    const p = new URLSearchParams({ action: 'TEMPLATE', text: this.title(a), dates: this.local(a.start) + '/' + this.local(a.start + a.min * 60000), ctz: 'Asia/Jerusalem', details: this.details(a) });
    if (a.every) p.set('recur', this.rrule(a));
    return 'https://calendar.google.com/calendar/render?' + p.toString();
  },
  ics(a) {
    const esc = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hani Lashes//HE', 'BEGIN:VEVENT', `UID:${a.id}@hani.beshvili.com`, `DTSTAMP:${now}`,
      `DTSTART;TZID=Asia/Jerusalem:${this.local(a.start)}`, `DTEND;TZID=Asia/Jerusalem:${this.local(a.start + a.min * 60000)}`,
      `SUMMARY:${esc(this.title(a))}`, `DESCRIPTION:${esc(this.details(a))}`, ...(a.every ? [this.rrule(a)] : []),
      'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:תור בעוד שעה', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  },
  waUrl(a) {
    const d = new Date(a.start);
    const day = d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
    const tm = `${this.pad(d.getHours())}:${this.pad(d.getMinutes())}`;
    const txt = `היי ${a.name} 💕 מאשרת את התור שלך ל${BOOK_TYPES[a.type].he} ביום ${day} בשעה ${tm}. מחכה לך!`;
    let ph = a.phone.replace(/^\+/, ''); if (/^0\d{8,9}$/.test(ph)) ph = '972' + ph.slice(1);
    return 'https://wa.me/' + ph + '?text=' + encodeURIComponent(txt);
  },
  add(kind) {
    const a = this.read(); if (!a) return;
    const list = this.list().filter((x) => !(x.name === a.name && x.start === a.start)); list.push(a); this.save(list);
    if (kind === 'google') window.open(this.googleUrl(a), '_blank', 'noopener');
    else if (kind === 'ical') {
      const blob = new Blob([this.ics(a)], { type: 'text/calendar' });
      const url = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = url; l.download = `tor-${a.id}.ics`; document.body.appendChild(l); l.click(); l.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    UI.toast('התור נשמר ✓');
    this.render();
  },
  remove(id) { this.save(this.list().filter((x) => x.id !== id)); this.render(); },
  render() {
    const box = $('bkList'); if (!box) return;
    box.textContent = '';
    const now = Date.now() - 3600000;
    const up = this.list().filter((a) => a.start >= now || a.every).sort((x, y) => x.start - y.start).slice(0, 30);
    $('bkEmpty').hidden = up.length > 0;
    for (const a of up) {
      const d = new Date(a.start);
      const row = document.createElement('div'); row.className = 'bk-row';
      const t = document.createElement('div');
      const b = document.createElement('b'); b.textContent = this.title(a);
      const s = document.createElement('span'); s.textContent = d.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' · ' + this.pad(d.getHours()) + ':' + this.pad(d.getMinutes()) + (a.every ? ` · חוזר כל ${a.every} שב׳` : '');
      t.append(b, s);
      const acts = document.createElement('div'); acts.className = 'bk-acts';
      if (a.phone) { const w = document.createElement('a'); w.href = this.waUrl(a); w.target = '_blank'; w.rel = 'noopener'; w.textContent = 'וואטסאפ'; w.className = 'mini'; acts.appendChild(w); }
      const x = document.createElement('button'); x.type = 'button'; x.className = 'linkish'; x.textContent = 'מחיקה'; x.addEventListener('click', () => this.remove(a.id)); acts.appendChild(x);
      row.append(t, acts); box.appendChild(row);
    }
  },
  init() {
    if (!$('scrBook')) return;
    const d = new Date(Date.now() + 86400000);
    $('bkDate').value = `${d.getFullYear()}-${this.pad(d.getMonth() + 1)}-${this.pad(d.getDate())}`;
    $('bkTime').value = '10:00';
    $('bookBtn').addEventListener('click', () => { this.render(); UI.show('book'); });
    $('bkBack').addEventListener('click', () => UI.show('upload'));
    $('bkGoogle').addEventListener('click', () => this.add('google'));
    $('bkIcal').addEventListener('click', () => this.add('ical'));
    $('bkSave').addEventListener('click', () => this.add('save'));
    $('bkType').addEventListener('change', () => { if ($('bkType').value === 'full' && $('bkEvery').value === '0') $('bkEvery').value = '3'; });
  },
};
