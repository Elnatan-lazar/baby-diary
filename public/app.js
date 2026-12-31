'use strict';
/* הכתובת /f/<קוד>/ היא היומן עצמו. מי שנכנס לדף הבית חוזר ליומן שלו, או מקבל חדש. */
const LAST = 'baby-diary.code';
const stored = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
const newCode = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
const CODE = (location.pathname.match(/^\/f\/([A-Za-z0-9_-]{22})\/$/) || [])[1] || stored() || newCode();
try { localStorage.setItem(LAST, CODE); } catch { /* הקוד נשאר בכתובת */ }
if (!location.pathname.startsWith('/f/')) location.replace('/f/' + CODE + '/' + location.hash);
const KEY = 'baby-diary.v2.' + CODE;
const MIN = 60000;
const $ = id => document.getElementById(id);

const ICONS = {
  nurse: '<path d="M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 7.200a4.600 4.600 0 0 1 8.500 2.400c0 6-8.500 10.900-8.500 10.900z"/><path d="M12 10.500c1.300 1.600 2 2.500 2 3.500a2 2 0 0 1-4 0c0-1 .7-1.900 2-3.500z"/>',
  diaper: '<path d="M4 5h16a1.500 1.500 0 0 1 1.500 1.500V10c0 .8-.6 1.300-1.300 1.500-2.600.7-4 2.300-4.400 5-.2 1.700-1.300 2.500-3.800 2.500s-3.600-.8-3.800-2.500c-.4-2.700-1.800-4.300-4.400-5C3.100 11.300 2.500 10.800 2.500 10V6.500A1.500 1.500 0 0 1 4 5z"/><path d="M2.500 8H6M21.500 8H18M9.500 8.500h5"/>',
  bottle: '<path d="M10 5.500c0-1 .6-1.500.8-2.500h2.400c.2 1 .8 1.500.8 2.500M8.500 5.500h7v3h-7zM8.500 8.500C7.500 9.500 7 10.500 7 12v7a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7c0-1.500-.5-2.500-1.500-3.500M7 13h3M7 16.500h3"/>',
  sleep: '<path d="M20 14.500A8.500 8.500 0 1 1 10 4a6.800 6.800 0 0 0 10 10.500z"/><path d="M15.500 4.500h4l-4 4.500h4"/>',
  vitamin: '<circle cx="12" cy="12" r="4"/><path d="M12 2.800v2M12 19.200v2M2.800 12h2M19.200 12h2M5.500 5.500l1.400 1.400M17.100 17.100l1.400 1.400M5.500 18.500l1.400-1.400M17.100 6.900l1.400-1.400"/>',
  bath: '<path d="M3 12h18v1.500a5.500 5.500 0 0 1-5.500 5.500h-7A5.500 5.500 0 0 1 3 13.500zM7 19l-1 2M17 19l1 2"/><circle cx="9" cy="8" r="1.500"/><circle cx="13.500" cy="5.500" r="2"/><circle cx="16.500" cy="9" r=".8"/>',
};
const mins = (...list) => list.map(m => [m, dur(m)]);
const TYPES = {
  nurse: { name: 'הנקה', when: 'מתי התחילה?', groups: [
    { k: 'side', q: 'מאיזה צד?', req: true, wide: true, o: [['right', 'ימין'], ['left', 'שמאל'], ['both', 'שניהם']] },
    { k: 'min', q: 'כמה זמן?', o: mins(5, 10, 15, 20, 30, 40, 60) },
  ] },
  diaper: { name: 'חיתול', when: 'מתי?', groups: [
    { k: 'what', q: 'מה היה שם?', req: true, wide: true, o: [['pee', 'פיפי'], ['poo', 'קקי'], ['both', 'שניהם'], ['dry', 'נקי']] },
    { k: 'color', q: 'צבע הקקי', poo: true, o: [['mustard', 'חרדל', '#dfa92f'], ['green', 'ירוק', '#7d8b45'], ['brown', 'חום', '#8a5a34'], ['black', 'שחור', '#2f2624'], ['red', 'אדום', '#c03a35'], ['white', 'לבן', '#f6f1e6']] },
    { k: 'tex', q: 'מרקם', poo: true, o: [['liquid', 'נוזלי'], ['soft', 'רך'], ['seedy', 'גרגירי'], ['hard', 'מוצק']] },
    { k: 'amount', q: 'כמות', wet: true, o: [['little', 'מעט'], ['normal', 'רגיל'], ['lots', 'הרבה']] },
  ] },
  bottle: { name: 'בקבוק', when: 'מתי?', groups: [
    { k: 'milk', q: 'מה היה בבקבוק?', wide: true, req: true, o: [['breast', 'חלב אם'], ['formula', 'תמ״ל']] },
    { k: 'ml', q: 'כמה שתתה? (מ״ל)', o: [10, 20, 30, 45, 60, 75, 90, 120, 150, 180].map(n => [n, String(n)]) },
  ] },
  sleep: { name: 'שינה', when: 'מתי נרדמה?', groups: [
    { k: 'min', q: 'כמה זמן ישנה?', o: mins(15, 30, 45, 60, 90, 120, 180, 240, 300) },
  ] },
  vitamin: { name: 'ויטמין D', when: 'מתי?', groups: [] },
  bath: { name: 'אמבטיה', when: 'מתי?', groups: [] },
};
const TIPS = {
  red: 'קקי אדום – כדאי לפנות לרופא/ת ילדים ולשמור את החיתול או לצלם אותו.',
  white: 'קקי לבן או חיוור מאוד – כדאי לפנות לרופא/ת ילדים בהקדם.',
  black: 'שחור הוא תקין בימים הראשונים. אם זה מופיע אחר כך – כדאי לפנות לרופא/ת ילדים.',
};

/* ---------- זמן ---------- */
function dur(m) {
  if (m < 60) return m + ' דק׳';
  const h = Math.floor(m / 60), r = m % 60;
  const hs = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h + ' שעות';
  return r === 0 ? hs : r === 30 ? hs + ' וחצי' : hs + ' ו־' + r + ' דק׳';
}
const pad = n => String(n).padStart(2, '0');
const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const iso = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const floorMin = t => Math.floor(t / MIN) * MIN;
const fmt = (t, o) => new Intl.DateTimeFormat('he-IL', o).format(t);
function dayName(t) {
  const today = dayOf(Date.now());
  if (dayOf(t) === today) return 'היום';
  if (dayOf(t) === addDays(today, -1)) return 'אתמול';
  return fmt(t, { weekday: 'long' });
}
const fullDate = t => fmt(t, { weekday: 'long', day: 'numeric', month: 'long' });

/* ---------- נתונים ---------- */
let db, entries;
const valid = e => e && typeof e.id === 'string' && Object.hasOwn(TYPES, e.type) &&
  Number.isFinite(e.t) && Math.abs(e.t) < 8e15 && Number.isFinite(e.u);
// db.items: כל הרישומים לפי id. u = זמן עדכון, del = נמחק, p = עוד לא נשלח לשרת.
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Number.isInteger(d.since) && d.items) {
      return { since: d.since, items: Object.fromEntries(Object.values(d.items).filter(valid).map(e => [e.id, e])) };
    }
  } catch { /* אין אחסון מקומי: נשארים עם מה שבזיכרון ועם השרת */ }
  return db || { since: 0, items: {} };
}

function store(next) {
  db = next;
  entries = Object.values(db.items).filter(e => !e.del);
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* השרת הוא העותק הקבוע */ }
}
store(load());
function put(entry, del) {
  const d = load(), old = d.items[entry.id];
  const e = { ...entry, u: Math.max(Date.now(), old ? old.u + 1 : 0), p: true };
  if (del) e.del = true; else delete e.del;
  d.items[e.id] = e;
  store(d);
  render();
  sync();
}

/* ---------- סנכרון ---------- */
const BATCH = 200;
let syncing = false, again = false, online = null;
async function sync() {
  if (syncing) { again = true; return; }
  syncing = true; again = false;
  try {
    const d = load(), pending = Object.values(d.items).filter(e => e.p), sent = pending.slice(0, BATCH);
    const r = await fetch('/api/' + CODE + '/sync', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ since: d.since, changes: sent.map(({ p, ...e }) => e) }),
    });
    if (!r.ok) throw new Error('sync ' + r.status);
    const res = await r.json(), cur = load();
    if (res.seq < d.since) {            // השרת התחיל מחדש: שולחים לו את כל מה שיש כאן
      cur.since = 0;
      for (const e of Object.values(cur.items)) e.p = true;
      again = true;
    } else {
      for (const e of res.changes) {
        const mine = cur.items[e.id], was = sent.find(x => x.id === e.id);
        // שינוי מקומי שנעשה בזמן הסנכרון עוד בדרך – לא דורסים אותו
        if (valid(e) && !(mine && mine.p && (was ? mine.u !== was.u : mine.u > e.u))) cur.items[e.id] = e;
      }
      cur.since = res.seq;
      if (pending.length > sent.length) again = true;
    }
    online = true;
    store(cur);
    if (res.changes.length) render();
  } catch { online = false; again = false; }
  syncing = false;
  status();
  if (again) sync();
}
function status() {
  $('status').textContent = online === null ? 'מתחבר…' : online ? 'הכול שמור ומסונכרן' : 'אין חיבור כרגע. הרישומים יישלחו לבד כשהחיבור יחזור.';
}
const latest = (type, except) => entries.filter(e => e.type === type && e.id !== except && e.t <= Date.now())
  .reduce((a, b) => (!a || b.t > a.t ? b : a), null);

/* ---------- מסך ראשי ---------- */
let view = dayOf(Date.now());
let shownToday = view;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function icon(type) {
  const s = el('span', 'icon'); s.dataset.t = type;
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[type] + '</svg>';
  return s;
}
function details(e) {
  return TYPES[e.type].groups.flatMap(g => {
    const o = applies(g, e) && g.o.find(o => o[0] === e[g.k]);
    return o ? [{ text: g.k === 'ml' ? o[1] + ' מ״ל' : g.k === 'side' && e.side !== 'both' ? 'צד ' + o[1] : g.k === 'side' ? 'שני הצדדים' : g.k === 'what' && e.what === 'both' ? 'פיפי וקקי' : o[1], color: o[2] }] : [];
  });
}
const dayEntries = () => entries.filter(e => dayOf(e.t) === view).sort((a, b) => b.t - a.t);

const tileCount = {};
for (const [type, T] of Object.entries(TYPES)) {
  const b = el('button', 'tile' + (type === 'nurse' || type === 'diaper' ? ' big' : ''));
  b.dataset.t = type;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[type] + '</svg>';
  b.append(el('b', '', T.name), tileCount[type] = el('small'));
  b.onclick = () => openSheet(type);
  $('tiles').append(b);
}

function render() {
  const now = Date.now(), today = dayOf(now), isToday = view === today;
  $('dayName').textContent = dayName(view);
  $('dayDate').textContent = isToday || view === addDays(today, -1) ? fullDate(view) : fmt(view, { day: 'numeric', month: 'long', year: 'numeric' });
  $('jump').value = iso(view); $('jump').max = iso(today);
  $('next').disabled = view >= today;
  $('today').hidden = isToday;

  const list = dayEntries();
  for (const type in TYPES) {
    const n = list.filter(e => e.type === type).length;
    tileCount[type].textContent = type === 'vitamin' ? (n ? 'ניתן ✓' : 'עוד לא ניתן') : n === 0 ? 'עוד לא' : n === 1 ? 'פעם אחת' : n === 2 ? 'פעמיים' : n + ' פעמים';
  }

  const last = $('last'); last.replaceChildren();
  const a = latest('nurse'), b = latest('bottle');
  const feed = a && b ? (a.t > b.t ? a : b) : a || b;
  last.hidden = !isToday;
  if (feed) {
    const m = Math.floor((now - feed.t) / MIN);
    const ago = m < 1 ? 'ממש עכשיו' : m < 1440 ? 'לפני ' + (m < 60 ? dur(m) : Math.floor(m / 60) === 1 && m % 60 ? 'שעה' + (m % 60 === 30 ? ' וחצי' : ' ו־' + m % 60 + ' דק׳') : dur(m)) : 'לפני יותר מיממה';
    last.append('האכלה אחרונה', el('strong', '', ago));
    last.append(TYPES[feed.type].name + ' ב־' + hm(feed.t) + (feed.side ? ', ' + details(feed)[0].text : ''));
  } else last.append(el('strong', '', 'מה נרשום ראשון?'), 'נוגעים בכפתור, מסמנים ושומרים.');

  $('log').replaceChildren(...list.map(e => {
    const li = el('li'), btn = el('button'), box = el('span');
    const time = el('time', '', hm(e.t)); time.dateTime = iso(e.t) + 'T' + hm(e.t);
    box.append(el('b', '', TYPES[e.type].name));
    const d = details(e);
    if (d.length) {
      const line = el('span', 'detail');
      d.forEach((x, i) => {
        if (x.color) { const c = el('span', 'dot'); c.style.background = x.color; line.append(c); }
        line.append(el('span', '', x.text + (i < d.length - 1 ? ',' : '')));
      });
      box.append(line);
    }
    btn.append(time, icon(e.type), box);
    btn.onclick = () => openSheet(e.type, e);
    li.append(btn); return li;
  }));
  $('empty').hidden = list.length > 0;
  $('empty').textContent = isToday ? 'עוד לא נרשם כלום היום.' : 'לא נרשם כלום ביום הזה.';
  $('share').hidden = !list.length;
}
function go(t) { view = Math.min(dayOf(t), dayOf(Date.now())); render(); }
$('prev').onclick = () => go(addDays(view, -1));
$('next').onclick = () => go(addDays(view, 1));
$('today').onclick = () => go(Date.now());
$('jump').onchange = e => { if (e.target.value) go(new Date(e.target.value + 'T00:00').getTime()); };

/* ---------- חלון הרישום ---------- */
let draft = null, editing = null, refresh = [];
const applies = (g, d) => g.poo ? d.what === 'poo' || d.what === 'both' : g.wet ? !!d.what && d.what !== 'dry' : true;

function chip(label, color, onclick, pressed) {
  const b = el('button', 'chip'); b.type = 'button';
  if (color) { const c = el('span', 'dot'); c.style.background = color; b.append(c); }
  b.append(label);
  b.onclick = () => { onclick(); syncSheet(); };
  if (pressed) refresh.push(() => b.setAttribute('aria-pressed', pressed()));
  return b;
}
function openSheet(type, entry) {
  const T = TYPES[type], now = floorMin(Date.now());
  editing = entry || null;
  refresh = [];
  if (entry) draft = { ...entry };
  else {
    const c = new Date(now), d = new Date(view);
    d.setHours(c.getHours(), c.getMinutes());
    draft = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), type, t: view === dayOf(now) ? now : d.getTime() };
  }
  $('sheetTitle').textContent = entry ? 'עריכת ' + T.name : T.name;
  $('sheetIcon').replaceWith(Object.assign(icon(type), { id: 'sheetIcon' }));
  $('timeLegend').textContent = T.when;
  $('del').hidden = !entry;

  const quick = !entry && view === dayOf(now);
  $('quick').hidden = !quick;
  $('quick').replaceChildren(...(quick ? [[0, 'עכשיו'], [10, 'לפני 10 דק׳'], [20, 'לפני 20 דק׳'], [30, 'לפני חצי שעה'], [60, 'לפני שעה']].map(([m, l]) =>
    chip(l, null, () => { draft.t = now - m * MIN; }, () => draft.t === now - m * MIN)) : []));

  $('groups').replaceChildren(...T.groups.map(g => {
    const f = el('fieldset'), lg = el('legend', '', g.q), box = el('div', 'chips' + (g.wide ? ' wide' : ''));
    if (g.k === 'side') {
      const p = latest('nurse', draft.id);
      if (p && p.side) lg.append(' ', el('small', '', 'בפעם האחרונה: ' + details(p)[0].text));
    }
    if (!g.req) lg.append(' ', el('small', '', 'לא חובה'));
    box.append(...g.o.map(([v, l, c]) => chip(l, c, () => {
      if (draft[g.k] === v) delete draft[g.k]; else draft[g.k] = v;
    }, () => draft[g.k] === v)));
    f.append(lg, box);
    if (g.k === 'color') {
      const tip = el('p', 'tip'); tip.setAttribute('role', 'status'); f.append(tip);
      refresh.push(() => { tip.textContent = TIPS[draft.color] || ''; tip.hidden = !TIPS[draft.color]; });
    }
    refresh.push(() => { f.hidden = !applies(g, draft); });
    return f;
  }));
  syncSheet();
  $('sheet').showModal();
  document.querySelector('.sheetBody').scrollTop = 0;
}
function syncSheet() {
  refresh.forEach(f => f());
  $('time').value = $('timeText').textContent = hm(draft.t);
  $('timeDay').textContent = dayOf(draft.t) === dayOf(Date.now()) ? '' : dayName(draft.t);
  $('save').disabled = TYPES[draft.type].groups.some(g => g.req && !draft[g.k]);
}
document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
  draft.t = Math.min(draft.t + b.dataset.step * MIN, floorMin(Date.now())); syncSheet();
});
$('time').onchange = e => {
  if (e.target.value) {
    const [h, m] = e.target.value.split(':').map(Number), d = new Date(draft.t);
    d.setHours(h, m, 0, 0);
    // שעה שעוד לא הגיעה היום = הכוונה לאתמול (למשל רישום של 23:50 אחרי חצות)
    draft.t = d.getTime() > Date.now() ? addDays(d.getTime(), -1) : d.getTime();
  }
  syncSheet();
};
$('form').onsubmit = ev => {
  ev.preventDefault();
  if ($('save').disabled) return;
  const e = { id: draft.id, type: draft.type, t: draft.t };
  for (const g of TYPES[e.type].groups) if (applies(g, draft) && draft[g.k] != null) e[g.k] = draft[g.k];
  const was = editing;
  view = dayOf(e.t);
  put(e);
  $('sheet').close();
  toast(was ? 'העדכון נשמר' : TYPES[e.type].name + ' ב־' + hm(e.t) + ' נשמר ביומן', undoTo(was, e));
};
$('del').onclick = () => {
  const old = editing;
  put(old, true); $('sheet').close(); toast('הרישום נמחק', undoTo(old));
};
const undoTo = (old, e) => () => old ? put(old) : put(e, true);
$('close').onclick = () => $('sheet').close();
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };

let toastTimer;
function toast(msg, undo) {
  const t = $('toast'); clearTimeout(toastTimer);
  t.firstElementChild.textContent = msg;
  $('undo').hidden = !undo;
  $('undo').onclick = () => { t.classList.remove('on'); undo(); };
  t.classList.add('on');
  toastTimer = setTimeout(() => t.classList.remove('on'), 6000);
}

/* ---------- שיתוף ---------- */
$('share').onclick = async () => {
  const text = ['היומן של הקטנה – ' + fullDate(view), ...dayEntries().reverse().map(e =>
    hm(e.t) + ' ' + [TYPES[e.type].name, ...details(e).map(d => d.text)].join(', '))].join('\n');
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast('סיכום היום הועתק'); }
  } catch (err) { if (err.name !== 'AbortError') toast('השיתוף לא הצליח'); }
};
$('invite').onclick = async () => {
  const url = location.origin + '/f/' + CODE + '/';
  try {
    if (navigator.share) await navigator.share({ title: 'היומן של הקטנה', url });
    else { await navigator.clipboard.writeText(url); toast('הקישור הועתק. פותחים אותו בטלפון השני.'); }
  } catch (err) { if (err.name !== 'AbortError') toast('השיתוף לא הצליח'); }
};

/* ---------- רענון ---------- */
function tick() {
  const today = dayOf(Date.now());
  if (view === shownToday) view = today;   // אחרי חצות עוברים לבד ליום החדש
  shownToday = today;
  render();
}
setInterval(() => { if (!document.hidden && !$('sheet').open) tick(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('sheet').open) tick(); });
addEventListener('storage', e => { if (e.key === KEY) { store(load()); render(); } });
setInterval(() => { if (!document.hidden) sync(); }, 8000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
addEventListener('online', sync);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
render();
/* קליטה חד־פעמית של רישומים מהיומן הישן: ‎#import=<json> */
function importOld() {
  if (!location.pathname.startsWith('/f/') || !location.hash.startsWith('#import=')) return;
  let list = [];
  try { list = JSON.parse(decodeURIComponent(location.hash.slice(8))); } catch { /* קישור פגום */ }
  history.replaceState(null, '', location.pathname);
  const d = load();
  list = (Array.isArray(list) ? list : []).filter(e => e && !d.items[e.id]).map(e => ({ ...e, u: 1, p: true })).filter(valid);
  if (!list.length || !confirm('להעביר לכאן ' + list.length + ' רישומים מהיומן הקודם?')) return;
  for (const e of list) d.items[e.id] = e;
  store(d);
  render();
}
importOld();
status();
sync();
