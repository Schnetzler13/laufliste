'use strict';
// Laufliste – alle Daten bleiben im localStorage dieses Geräts.
const KEY = 'laufliste-v1';
const LEVELS = ['Nicht da', 'Angetroffen', 'Reingekommen', 'Beratung', 'Abschluss'];
const STEP_NAMES = ['WE', 'angetroffen', 'reingekommen', 'Beratungen', 'Abschlüsse'];
const STEP_ONE = ['WE', 'angetroffen', 'reingekommen', 'Beratung', 'Abschluss'];
const PRODUCTS = ['Kabel', 'CableMax', 'GigaTV', 'Mobil', 'FamilyCard', 'DSL', 'Glasfaser', 'GigaCube', 'Upsell'];
const OUTCOMES = { kein: 'Kein Interesse', nie: 'Nicht mehr klingeln', termin: 'Termin', wv: 'Wiedervorlage' };

let S = load();
const ui = { open: {}, side: 'alle', period: 'tag', listMode: 'termine', q: '' };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.v === 1) return d;
  } catch (e) {}
  return { v: 1, streets: [], bells: [], settings: { goalsOn: false, goals: [60, 30, 15, 5, 2] } };
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

// ---------- Helfer ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const ymd = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const today = () => ymd(Date.now());
const deDate = k => { const [y, m, d] = k.split('-'); return d + '.' + m + '.' + y; };
const deShort = k => { const [, m, d] = k.split('-'); return d + '.' + m + '.'; };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const wd = k => WD[new Date(k + 'T12:00').getDay()];
const daypart = ts => { const h = new Date(ts).getHours(); return h < 12 ? 0 : h < 17 ? 1 : 2; };
const DAYPART = ['Vorm.', 'Nachm.', 'Abend'];
const hm = ts => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const natSort = (a, b) => a.localeCompare(b, 'de', { numeric: true });
const street = id => S.streets.find(s => s.id === id);
const bell = id => S.bells.find(b => b.id === id);
const bellsOf = (sid, nr) => S.bells.filter(b => b.streetId === sid && (nr === undefined || b.nr === nr));
const todayVisit = b => b.visits.find(v => ymd(v.ts) === today());
const lastVisit = b => b.visits[b.visits.length - 1];

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function bellStatus(b) {
  if (b.outcome === 'nie') return ['Nicht klingeln', 'p-ac'];
  const lv = Math.max(-1, ...b.visits.map(v => v.level));
  if (lv === 4) return b.followUp ? ['Abschluss · Termin ' + deShort(b.followUp.date), 'p-li'] : ['Abschluss', 'p-ok'];
  if (b.followUp) return [(b.followUp.type === 'termin' ? 'Termin ' : 'WV ') + deShort(b.followUp.date), 'p-bl'];
  if (b.outcome === 'kein') return ['Kein Interesse', ''];
  if (lv >= 0) return [LEVELS[lv], lv === 0 ? 'p-wa' : ''];
  return ['offen', ''];
}

// ---------- Router ----------
function go(h) { location.hash = h; }
window.addEventListener('hashchange', render);
function render() {
  const h = location.hash.replace(/^#\/?/, '');
  const [p, a, b] = h.split('/').map(decodeURIComponent);
  let tab = 'start';
  if (p === 's' && street(a)) viewStreet(a);
  else if (p === 'k' && bell(a)) viewBell(a);
  else if (p === 'liste') { tab = 'liste'; viewList(); }
  else if (p === 'stat') { tab = 'stat'; viewStats(); }
  else if (p === 'druck') { tab = 'stat'; viewPrint(a || today()); }
  else if (p === 'einst') { tab = 'einst'; viewSettings(); }
  else viewStart();
  document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
  window.scrollTo(0, ui.keepScroll || 0); ui.keepScroll = 0;
}

// ---------- Start ----------
function viewStart() {
  const t = today();
  const due = S.bells.filter(b => b.followUp && b.followUp.date <= t)
    .sort((x, y) => (x.followUp.date + (x.followUp.time || '')).localeCompare(y.followUp.date + (y.followUp.time || '')));
  const soon = S.bells.filter(b => b.followUp && b.followUp.date > t)
    .sort((x, y) => (x.followUp.date + (x.followUp.time || '')).localeCompare(y.followUp.date + (y.followUp.time || '')));
  const streets = [...S.streets].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
  const c = countDay(t);
  $('#app').innerHTML = `
    <h1>Laufliste</h1>
    <p class="sub">${wd(t)}, ${deDate(t)} · heute ${c[0]} Türen, ${c[4]} ${c[4] === 1 ? 'Abschluss' : 'Abschlüsse'}</p>
    <button class="prim" id="here">📍 Hier starten</button>
    <p id="hereMsg" class="muted" style="margin:6px 2px 0"></p>
    ${due.length ? `<h2>Heute fällig</h2><div class="card due">${due.map(fuRow).join('')}</div>` : ''}
    ${soon.length ? `<h2>Demnächst</h2><div class="card">${soon.slice(0, 3).map(fuRow).join('')}
      <div class="row" data-go="#/liste"><span class="muted">Alle ${soon.length + due.length} Termine ansehen</span><span class="pill">›</span></div></div>` : ''}
    <h2>Straßen</h2>
    <div class="card">${streets.length ? streets.map(s => {
      const bs = bellsOf(s.id);
      return `<div class="row" data-go="#/s/${s.id}"><div class="l"><div class="t">${esc(s.strasse)}</div>
        <div class="s">${esc(s.ort)} · ${s.houses.length} Häuser · ${bs.length} Klingeln</div></div><span class="pill">›</span></div>`;
    }).join('') : '<p class="muted" style="margin:4px">Noch keine Straße. Tipp oben auf „Hier starten“.</p>'}</div>
    <details class="card"><summary class="muted">Straße von Hand suchen</summary>
      <label>Straße</label><input id="mStr" placeholder="Kaiserstraße" autocomplete="off">
      <label>Ort</label><input id="mOrt" placeholder="Karlsruhe" autocomplete="off">
      <button class="full" id="mGo" style="margin-top:10px">Hausnummern laden</button>
      <p id="mMsg" class="muted"></p>
    </details>`;
  $('#here').onclick = startHere;
  $('#mGo').onclick = startManual;
  bindGo();
}
function fuRow(b) {
  const s = street(b.streetId) || {};
  const f = b.followUp;
  return `<div class="row" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name || 'Klingel')} · ${esc(s.strasse)} ${esc(b.nr)}</div>
    <div class="s">${f.type === 'termin' ? 'Termin' : 'Wiedervorlage'} ${wd(f.date)} ${deShort(f.date)}${f.time ? ', ' + f.time + ' Uhr' : ''}${b.note ? ' · ' + esc(b.note) : ''}</div></div><span class="pill p-bl">›</span></div>`;
}
function bindGo() {
  document.querySelectorAll('[data-go]').forEach(el => el.onclick = () => go(el.dataset.go));
}

// ---------- Straße laden (OpenStreetMap) ----------
async function startHere() {
  const msg = $('#hereMsg');
  if (!navigator.geolocation) { msg.textContent = 'Dein Handy gibt keinen Standort frei.'; return; }
  msg.textContent = 'Suche deinen Standort …';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    try {
      msg.textContent = 'Erkenne die Straße …';
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=de`).then(r => r.json());
      const a = r.address || {};
      const strasse = a.road || a.pedestrian || a.footway;
      if (!strasse) { msg.textContent = 'Keine Straße gefunden. Such sie unten von Hand.'; return; }
      const ort = a.city || a.town || a.village || a.municipality || '';
      await openOrCreate(strasse, ort, a.postcode || '', lat, lon, msg);
    } catch (e) { msg.textContent = 'Keine Verbindung. Versuch es gleich noch mal.'; }
  }, err => {
    msg.textContent = err.code === 1 ? 'Standort ist blockiert. Erlaub ihn in den Handy-Einstellungen.' : 'Standort nicht gefunden. Versuch es noch mal.';
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}
async function startManual() {
  const str = $('#mStr').value.trim(), ort = $('#mOrt').value.trim(), msg = $('#mMsg');
  if (!str || !ort) { msg.textContent = 'Gib Straße und Ort ein.'; msg.className = 'err'; return; }
  msg.className = 'muted'; msg.textContent = 'Suche …';
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=de&limit=1&street=${encodeURIComponent(str)}&city=${encodeURIComponent(ort)}`).then(r => r.json());
    if (!r.length) { msg.textContent = 'Straße nicht gefunden. Schreibweise prüfen.'; return; }
    const a = r[0].address || {};
    await openOrCreate(a.road || str, a.city || a.town || a.village || ort, a.postcode || '', +r[0].lat, +r[0].lon, msg);
  } catch (e) { msg.textContent = 'Keine Verbindung. Versuch es gleich noch mal.'; }
}
async function openOrCreate(strasse, ort, plz, lat, lon, msg) {
  let s = S.streets.find(x => x.strasse === strasse && (x.plz === plz || x.ort === ort));
  if (s) { s.lastUsed = Date.now(); save(); go('#/s/' + s.id); return; }
  msg.textContent = `${strasse}: lade Hausnummern …`;
  let houses = [];
  try { houses = await fetchHouses(strasse, plz, lat, lon); } catch (e) {}
  s = { id: uid(), strasse, ort, plz, lat, lon, houses, created: Date.now(), lastUsed: Date.now() };
  S.streets.push(s); save();
  if (!houses.length) toast('Keine Hausnummern gefunden. Unten z. B. 1-40 eintragen.');
  go('#/s/' + s.id);
}
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function fetchHouses(strasse, plz, lat, lon) {
  const name = strasse.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const q = `[out:json][timeout:20];nwr["addr:street"="${name}"]["addr:housenumber"](around:2000,${lat},${lon});out tags;`;
  for (const url of OVERPASS) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!res.ok) continue;
      const r = await res.json();
      if (r.remark && !(r.elements || []).length) continue;
      const set = new Set();
      (r.elements || []).forEach(e => {
        const t = e.tags || {};
        if (plz && t['addr:postcode'] && t['addr:postcode'] !== plz) return;
        String(t['addr:housenumber']).split(/[;,]/).forEach(n => { n = n.trim(); if (n) set.add(n); });
      });
      return [...set].sort(natSort);
    } catch (e) { } finally { clearTimeout(timer); }
  }
  throw new Error('offline');
}
// "1-40" oder "1 bis 40" -> alle Nummern; "12a" -> eine Nummer
function parseNumbers(txt) {
  const m = txt.match(/^(\d+)\s*(?:-|–|bis)\s*(\d+)$/i);
  if (!m) return [txt];
  const a = +m[1], b = +m[2];
  if (b < a || b - a > 300) return [];
  return Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
}

// ---------- Straße ----------
function viewStreet(id) {
  const s = street(id);
  s.lastUsed = Date.now(); save();
  const isOdd = n => parseInt(n, 10) % 2 === 1;
  const list = s.houses.filter(n => ui.side === 'alle' || (ui.side === 'ungerade') === isOdd(n));
  $('#app').innerHTML = `
    <a class="back" href="#/">‹ Start</a>
    <h1>${esc(s.strasse)}</h1>
    <p class="sub">${esc(s.plz)} ${esc(s.ort)}</p>
    <div class="seg">${['alle', 'ungerade', 'gerade'].map(k => `<button data-side="${k}" class="${ui.side === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    ${list.map(n => houseCard(s, n)).join('') || '<p class="muted">Keine Hausnummern aus der Karte. Trag unten eine ein oder gleich mehrere, z. B. 1-40.</p>'}
    <div class="add"><input id="newNr" placeholder="12a oder 1-40" autocomplete="off"><button id="addNr">+ Nr.</button></div>
    <div class="grid2" style="margin-top:16px">
      <button id="reload">Nummern neu laden</button>
      <button id="delStreet">Straße löschen</button>
    </div>`;
  document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { ui.side = b.dataset.side; viewStreet(id); });
  document.querySelectorAll('.house>.hd').forEach(h => h.onclick = () => {
    const k = id + '|' + h.dataset.nr; ui.open[k] = !ui.open[k]; ui.keepScroll = scrollY; render();
  });
  document.querySelectorAll('[data-addbell]').forEach(btn => {
    const nr = btn.dataset.addbell, inp = btn.parentElement.querySelector('input');
    const add = () => {
      const name = inp.value.trim() || 'Klingel ' + (bellsOf(id, nr).length + 1);
      const b = { id: uid(), streetId: id, nr, name, visits: [], note: '', products: [], followUp: null, outcome: null, closed: false, created: Date.now() };
      S.bells.push(b); save(); go('#/k/' + b.id);
    };
    btn.onclick = add;
    inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  });
  document.querySelectorAll('[data-mic]').forEach(m => setupMic(m, m.parentElement.querySelector('input')));
  $('#addNr').onclick = () => {
    const nrs = parseNumbers($('#newNr').value.trim()); if (!nrs[0]) return;
    nrs.forEach(nr => { if (!s.houses.includes(nr)) s.houses.push(nr); });
    s.houses.sort(natSort);
    if (nrs.length === 1) ui.open[id + '|' + nrs[0]] = true;
    save(); viewStreet(id);
  };
  $('#reload').onclick = async () => {
    $('#reload').textContent = 'Lädt …';
    try {
      const h = await fetchHouses(s.strasse, s.plz, s.lat, s.lon);
      const before = s.houses.length;
      s.houses = [...new Set([...s.houses, ...h])].sort(natSort); save();
      toast(`${s.houses.length - before} neue Nummern`);
    } catch (e) { toast('Keine Verbindung'); }
    viewStreet(id);
  };
  $('#delStreet').onclick = () => {
    const n = bellsOf(id).length;
    if (!confirm(`${s.strasse} mit ${n} Klingeln endgültig löschen? Das geht nicht rückgängig, auch die Statistik dazu ist dann weg.`)) return;
    S.bells = S.bells.filter(b => b.streetId !== id);
    S.streets = S.streets.filter(x => x.id !== id); save(); go('#/');
  };
  bindGo();
}
function houseCard(s, nr) {
  const bs = bellsOf(s.id, nr);
  const open = ui.open[s.id + '|' + nr];
  const done = bs.filter(b => b.visits.length).length;
  let pill = '<span class="pill">offen</span>';
  if (bs.some(b => b.visits.some(v => v.level === 4))) pill = '<span class="pill p-ok">Abschluss</span>';
  else if (bs.some(b => b.followUp)) pill = '<span class="pill p-bl">Termin/WV</span>';
  else if (bs.length) pill = `<span class="pill">${done}/${bs.length} Klingeln</span>`;
  return `<div class="house"><div class="hd" data-nr="${esc(nr)}"><b>Nr. ${esc(nr)}</b>${pill}</div>
    ${open ? `<div class="bd">${bs.map(b => {
      const [t, c] = bellStatus(b); const lv = lastVisit(b);
      return `<div class="row" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name)}</div>
        <div class="s">${lv ? deShort(ymd(lv.ts)) + ', ' + hm(lv.ts) + ' Uhr' : 'noch nicht geklingelt'}${b.note ? ' · ' + esc(b.note) : ''}</div></div><span class="pill ${c}">${t}</span></div>`;
    }).join('')}
    <div class="add"><input placeholder="Name vom Klingelschild" autocomplete="off"><button class="mic" data-mic aria-label="Sprechen">🎤</button><button data-addbell="${esc(nr)}">+</button></div></div>` : ''}</div>`;
}

// ---------- Klingel ----------
function viewBell(id) {
  const b = bell(id), s = street(b.streetId);
  const v = todayVisit(b);
  const f = b.followUp || {};
  $('#app').innerHTML = `
    <a class="back" href="#/s/${s.id}">‹ ${esc(s.strasse)}</a>
    <div class="add" style="margin-top:4px"><input id="name" value="${esc(b.name)}" style="font-size:20px;font-weight:600"><button class="mic" id="nameMic" aria-label="Sprechen">🎤</button></div>
    <p class="sub" style="margin-top:6px">Nr. ${esc(b.nr)} · ${esc(s.strasse)}${v ? ' · heute ' + hm(v.ts) + ' Uhr' : ''}</p>
    <h2>Wie weit bist du heute gekommen?</h2>
    <div class="grid2 steps">${LEVELS.map((l, i) => `<button data-lv="${i}" class="${v && v.level === i ? 'on' : ''} ${i === 4 ? 'win' : ''}" ${i === 4 ? 'style="grid-column:span 2"' : ''}>${l}</button>`).join('')}</div>
    ${v && v.level === 4 || b.products.length ? `<h2>Was hat er genommen?</h2><div class="chips">${PRODUCTS.map(p => `<button data-pr="${p}" class="${b.products.includes(p) ? 'on' : ''}">${p}</button>`).join('')}</div>` : ''}
    <h2>Ergebnis</h2>
    <div class="grid2 outs">${Object.entries(OUTCOMES).map(([k, l]) => `<button data-out="${k}" class="${(k === 'termin' || k === 'wv') ? (f.type === k ? 'on' : '') : (b.outcome === k ? 'on' : '')}">${l}</button>`).join('')}</div>
    ${b.followUp ? `<div class="card" style="margin-top:10px">${f.after ? '<p class="muted" style="margin:0 0 4px">Termin mit Kunde nach Abschluss · im Kalender lila</p>' : ''}
      <div class="grid2"><div><label>Datum</label><input type="date" id="fuDate" value="${f.date || ''}"></div>
      <div><label>Uhrzeit</label><input type="time" id="fuTime" value="${f.time || ''}"></div></div>
      <button class="full" id="ics" style="margin-top:10px">${!f.gcal ? '📅 In Google Kalender eintragen' : f.gcalDirty ? '📅 Im Google Kalender ändern' : '✓ Im Google Kalender · neu senden'}</button></div>` : ''}
    <h2>Bemerkung</h2>
    <div class="add" style="margin-top:0"><textarea id="note" placeholder="Ehemann ab 17 Uhr da">${esc(b.note)}</textarea><button class="mic" id="noteMic" aria-label="Sprechen">🎤</button></div>
    ${b.visits.length ? `<h2>Besuche</h2><div class="card">${[...b.visits].reverse().map(x => `<div class="row" style="cursor:default"><span>${wd(ymd(x.ts))} ${deShort(ymd(x.ts))} · ${hm(x.ts)} Uhr</span><span class="pill">${LEVELS[x.level]}</span></div>`).join('')}</div>` : ''}
    <button class="full" id="delBell" style="margin-top:16px;color:var(--ac)">Klingel löschen</button>`;

  const upd = (fn, rerender = true) => { fn(); save(); if (rerender) { ui.keepScroll = scrollY; viewBell(id); } };
  $('#name').onchange = e => upd(() => b.name = e.target.value.trim() || b.name, false);
  $('#note').oninput = e => upd(() => b.note = e.target.value, false);
  setupMic($('#nameMic'), $('#name'));
  setupMic($('#noteMic'), $('#note'));
  document.querySelectorAll('[data-lv]').forEach(btn => btn.onclick = () => upd(() => {
    const lv = +btn.dataset.lv;
    const cur = todayVisit(b);
    if (cur && cur.level === lv) { b.visits = b.visits.filter(x => x !== cur); }
    else if (cur) cur.level = lv;
    else b.visits.push({ ts: Date.now(), level: lv });
    b.closed = b.visits.some(x => x.level === 4) || b.outcome === 'kein' || b.outcome === 'nie';
    if (lv === 4 && todayVisit(b)?.level === 4 && b.followUp && !b.followUp.after) dropFollowUp(b);
  }));
  document.querySelectorAll('[data-pr]').forEach(btn => btn.onclick = () => upd(() => {
    const p = btn.dataset.pr;
    b.products = b.products.includes(p) ? b.products.filter(x => x !== p) : [...b.products, p];
  }));
  document.querySelectorAll('[data-out]').forEach(btn => btn.onclick = () => upd(() => {
    const k = btn.dataset.out;
    if (k === 'termin' || k === 'wv') {
      if (b.followUp && b.followUp.type === k) { dropFollowUp(b); return; }
      const d = new Date(); d.setDate(d.getDate() + (k === 'termin' ? 1 : 7));
      const old = b.followUp || {};
      b.followUp = { type: k, date: old.date || ymd(d), time: old.time || '', gcal: old.gcal, gcalDirty: !!old.gcal };
      b.outcome = null; b.closed = b.visits.some(x => x.level === 4);
      b.followUp.after = b.closed;
      if (!todayVisit(b)) b.visits.push({ ts: Date.now(), level: 1 });
    } else {
      b.outcome = b.outcome === k ? null : k;
      if (b.outcome) { dropFollowUp(b); if (!todayVisit(b)) b.visits.push({ ts: Date.now(), level: 1 }); }
      b.closed = !!b.outcome || b.visits.some(x => x.level === 4);
    }
  }));
  if ($('#fuDate')) {
    const dirty = () => { if (b.followUp.gcal) b.followUp.gcalDirty = true; };
    $('#fuDate').onchange = e => upd(() => { b.followUp.date = e.target.value || b.followUp.date; dirty(); });
    $('#fuTime').onchange = e => upd(() => { b.followUp.time = e.target.value; dirty(); });
    $('#ics').onclick = () => gcalSave(b, s);
  }
  $('#delBell').onclick = () => {
    if (!confirm(`${b.name} endgültig löschen? Das geht nicht rückgängig.`)) return;
    dropFollowUp(b);
    S.bells = S.bells.filter(x => x.id !== id); save(); go('#/s/' + s.id);
  };
  gcalPreload();
}
function dropFollowUp(b) {
  if (b.followUp && b.followUp.gcal) gcalDelete(b.followUp.gcal);
  b.followUp = null;
}

// ---------- Spracheingabe ----------
function setupMic(btn, input) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || !btn) { if (btn) btn.remove(); return; }
  btn.onclick = e => {
    e.stopPropagation();
    const r = new SR(); r.lang = 'de-DE'; r.interimResults = false;
    btn.classList.add('live');
    r.onresult = ev => {
      const t = ev.results[0][0].transcript;
      input.value = input.tagName === 'TEXTAREA' && input.value ? input.value + ' ' + t : t;
      input.dispatchEvent(new Event(input.tagName === 'TEXTAREA' ? 'input' : 'change'));
    };
    r.onend = () => btn.classList.remove('live');
    r.onerror = () => { btn.classList.remove('live'); toast('Mikrofon nicht verfügbar. Nutz die Diktiertaste der Tastatur.'); };
    r.start();
  };
}

// ---------- Liste: alle Termine und Kontakte, über alle Straßen ----------
function dayLabel(k) {
  const t = today();
  if (k < t) return 'Überfällig';
  if (k === t) return 'Heute';
  if (k === addDays(t, 1)) return 'Morgen';
  return wd(k) + ', ' + deDate(k);
}
function viewList() {
  $('#app').innerHTML = `
    <h1>Liste</h1>
    <div class="seg">${[['termine', 'Termine'], ['kontakte', 'Angetroffen']].map(([k, l]) => `<button data-lm="${k}" class="${ui.listMode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input id="q" type="search" placeholder="Name oder Straße suchen" value="${esc(ui.q || '')}" autocomplete="off">
    <div id="lst" style="margin-top:10px"></div>`;
  document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { ui.listMode = b.dataset.lm; viewList(); });
  $('#q').oninput = e => { ui.q = e.target.value; fillList(); };
  fillList();
}
function fillList() {
  const q = (ui.q || '').toLowerCase().trim();
  const hit = b => { const s = street(b.streetId) || {}; return !q || (b.name + ' ' + s.strasse + ' ' + b.nr + ' ' + s.ort + ' ' + (b.note || '')).toLowerCase().includes(q); };
  const groups = {}; const order = [];
  const add = (k, html) => { if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(html); };
  if (ui.listMode === 'kontakte') {
    const rows = [];
    S.bells.filter(hit).forEach(b => b.visits.forEach(v => { if (v.level >= 1) rows.push({ b, v }); }));
    rows.sort((x, y) => y.v.ts - x.v.ts);
    rows.forEach(({ b, v }) => {
      const s = street(b.streetId) || {}; const k = ymd(v.ts);
      const [st, cls] = v.level === 4 ? ['Abschluss', 'p-ok'] : [LEVELS[v.level], v.level === 3 ? 'p-bl' : ''];
      add(k === today() ? 'Heute' : wd(k) + ', ' + deDate(k), `<div class="row" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name)}</div>
        <div class="s">${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)} · ${hm(v.ts)} Uhr${b.note ? ' · ' + esc(b.note) : ''}</div></div><span class="pill ${cls}">${st}</span></div>`);
    });
  } else {
    S.bells.filter(b => b.followUp && hit(b))
      .sort((x, y) => (x.followUp.date + (x.followUp.time || '99')).localeCompare(y.followUp.date + (y.followUp.time || '99')))
      .forEach(b => {
        const s = street(b.streetId) || {}, f = b.followUp;
        add(dayLabel(f.date), `<div class="row" data-go="#/k/${b.id}"><div class="l"><div class="t">${f.time ? f.time + ' · ' : ''}${esc(b.name)}</div>
          <div class="s">${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)}${f.date < today() ? ' · ' + deShort(f.date) : ''}${b.note ? ' · ' + esc(b.note) : ''}</div></div>
          <span class="pill ${f.after ? 'p-li' : f.type === 'termin' ? 'p-ac' : 'p-bl'}">${f.gcal ? '📅 ' : ''}${f.after ? 'Kunde' : f.type === 'termin' ? 'Termin' : 'WV'}</span></div>`);
      });
  }
  $('#lst').innerHTML = order.length
    ? order.map(k => `<h2${k === 'Überfällig' ? ' style="color:var(--ac)"' : ''}>${k}</h2><div class="card">${groups[k].join('')}</div>`).join('')
    : `<p class="muted">${q ? 'Nichts gefunden.' : ui.listMode === 'kontakte' ? 'Noch niemanden angetroffen.' : 'Keine offenen Termine.'}</p>`;
  bindGo();
}

// ---------- Statistik ----------
// Pro Tag und Klingel zählt die höchste Stufe: 0 = Tür (WE), 1 = angetroffen, 2 = rein, 3 = Beratung, 4 = Abschluss.
function dayLevels() {
  const m = {};
  S.bells.forEach(b => b.visits.forEach(v => {
    const k = ymd(v.ts); m[k] = m[k] || {};
    m[k][b.id] = Math.max(m[k][b.id] ?? -1, v.level);
  }));
  return m;
}
function countLevels(levels) {
  const c = [0, 0, 0, 0, 0];
  levels.forEach(l => { for (let i = 0; i <= l; i++) c[i]++; });
  return c;
}
function countDay(k) { return countLevels(Object.values(dayLevels()[k] || {})); }
function countRange(from, to) {
  const m = dayLevels(); const all = [];
  Object.keys(m).forEach(k => { if (k >= from && k <= to) all.push(...Object.values(m[k])); });
  return countLevels(all);
}
function weekStart(d) { d = new Date(d); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return ymd(d); }
function addDays(k, n) { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); }

function funnelSvg(c) {
  const goals = S.settings.goalsOn ? S.settings.goals : null;
  const W = 320, rows = [0, 1, 2, 3, 4];
  const widths = [320, 268, 216, 164, 112];
  const fills = ['#efeeea', '#e6e4de', '#dcdad2', '#f6d5d2', '#d4342c'];
  const txt = ['#1d1d1b', '#1d1d1b', '#1d1d1b', '#8f1f19', '#ffffff'];
  let y = 0, out = '';
  rows.forEach(i => {
    const w = widths[i], h = i === 4 ? 58 : 44, x = (W - w) / 2;
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fills[i]}"/>`;
    const label = `${c[i]} ${(c[i] === 1 ? STEP_ONE : STEP_NAMES)[i]}${goals ? ` (${goals[i]})` : ''}`;
    out += `<text x="${W / 2}" y="${y + h / 2 + 5}" text-anchor="middle" font-size="${i === 4 ? 17 : 15}" font-weight="${i === 4 ? 700 : 500}" fill="${txt[i]}">${label}</text>`;
    y += h + 6;
  });
  return `<svg class="funnel" viewBox="0 0 ${W} ${y}" role="img" aria-label="Trichter">${out}</svg>`;
}
function viewStats() {
  const t = today();
  let from = t, to = t, prevFrom, prevTo, label;
  if (ui.period === 'tag') { prevFrom = prevTo = addDays(t, -1); label = 'gestern'; }
  if (ui.period === 'woche') { from = weekStart(t); prevFrom = addDays(from, -7); prevTo = addDays(from, -1); label = 'letzte Woche'; }
  if (ui.period === 'monat') { from = t.slice(0, 8) + '01'; const d = new Date(from + 'T12:00'); d.setMonth(d.getMonth() - 1); prevFrom = ymd(d); prevTo = addDays(from, -1); label = 'letzten Monat'; }
  if (ui.period === 'alles') { from = '0000'; }
  const c = countRange(from, to);
  const p = prevFrom ? countRange(prevFrom, prevTo) : null;
  const m = dayLevels();
  const days = Object.keys(m).sort().reverse();
  let best = null;
  days.forEach(k => { const x = countLevels(Object.values(m[k])); if (!best || x[4] > best.c[4] || (x[4] === best.c[4] && x[3] > best.c[3])) best = { k, c: x }; });
  const cmp = (now, before, word) => {
    if (!p) return '';
    if (now > before) return `<p class="muted">↑ ${now - before} mehr ${word} als ${label}</p>`;
    return '';
  };
  $('#app').innerHTML = `
    <h1>Statistik</h1>
    <div class="seg">${[['tag', 'Heute'], ['woche', 'Woche'], ['monat', 'Monat'], ['alles', 'Gesamt']].map(([k, l]) => `<button data-p="${k}" class="${ui.period === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="card">${funnelSvg(c)}
      ${cmp(c[0], p && p[0], 'Türen')}${cmp(c[4], p && p[4], 'Abschlüsse')}${cmp(c[3], p && p[3], 'Beratungen')}</div>
    ${c[0] ? `<h2>Deine Quoten</h2><div class="card">
      ${rate(c[1], c[0], 'Tür geht auf')}${rate(c[2], c[1], 'Reingekommen')}${rate(c[3], c[2], 'Beratung daraus')}${rate(c[4], c[3], 'Abschluss aus Beratung')}</div>` : '<p class="muted">Noch keine Türen in diesem Zeitraum. Los geht\'s!</p>'}
    ${best && best.c[4] ? `<h2>Dein Rekord</h2><div class="card"><div class="row" data-go="#/druck/${best.k}"><span>${wd(best.k)} ${deDate(best.k)}</span><span class="pill p-ok">${best.c[4]} Abschl. · ${best.c[3]} Ber.</span></div></div>` : ''}
    <h2>Tage</h2><div class="card">${days.length ? days.slice(0, 30).map(k => {
      const x = countLevels(Object.values(m[k]));
      return `<div class="row" data-go="#/druck/${k}"><div class="l"><div class="t">${wd(k)} ${deDate(k)}</div><div class="s">${x[0]} WE · ${x[1]} angetr. · ${x[2]} rein · ${x[3]} Ber. · ${x[4]} Abschl.</div></div><span class="pill">PDF ›</span></div>`;
    }).join('') : '<p class="muted" style="margin:4px">Noch keine Tage.</p>'}</div>`;
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { ui.period = b.dataset.p; viewStats(); });
  bindGo();
}
function rate(part, whole, word) {
  if (!whole) return '';
  const pct = Math.round(part / whole * 100);
  const every = part ? whole / part : 0;
  const txt = !part ? '' : pct >= 85 ? ' · fast jedes Mal' : every >= 1.5 ? ` · jede ${Math.round(every)}.` : '';
  return `<div class="row" style="cursor:default"><span>${word}</span><span class="pill">${pct} %${txt}</span></div>`;
}

// ---------- Tagesliste zum Drucken / PDF ----------
function viewPrint(k) {
  const m = dayLevels()[k] || {};
  const ids = Object.keys(m);
  const byStreet = {};
  ids.forEach(id => { const b = bell(id); if (!b) return; (byStreet[b.streetId] = byStreet[b.streetId] || []).push(b); });
  const c = countLevels(Object.values(m));
  const blocks = Object.entries(byStreet).map(([sid, bs]) => {
    const s = street(sid);
    bs.sort((a, b) => natSort(a.nr, b.nr));
    return `<p style="margin:14px 0 6px"><b>Ort:</b> ${esc(s.ort)} &nbsp; <b>Straße:</b> ${esc(s.strasse)} &nbsp; <b>Datum:</b> ${deDate(k)}</p>
    <div style="overflow-x:auto"><table class="print"><thead><tr><th>Nr.</th><th>Name</th><th>Vorm.</th><th>Nachm.</th><th>Abend</th><th>erledigt</th><th>Bemerkung</th></tr></thead><tbody>
    ${bs.map(b => {
      const vs = b.visits.filter(v => ymd(v.ts) === k);
      const parts = {}; vs.forEach(v => { const i = daypart(v.ts); if (!parts[i]) parts[i] = hm(v.ts); });
      const lv = Math.max(...vs.map(v => v.level));
      const rem = [];
      if (lv >= 0) rem.push(LEVELS[lv]);
      if (b.products.length && lv === 4) rem.push(b.products.join(' + '));
      if (b.outcome) rem.push(OUTCOMES[b.outcome]);
      if (b.followUp) rem.push((b.followUp.type === 'termin' ? 'Termin ' : 'WV ') + deShort(b.followUp.date) + (b.followUp.time ? ' ' + b.followUp.time : ''));
      if (b.note) rem.push(b.note);
      return `<tr><td>${esc(b.nr)}</td><td>${esc(b.name)}</td>${[0, 1, 2].map(i => `<td class="c">${parts[i] || ''}</td>`).join('')}<td class="c">${b.closed ? '✓' : ''}</td><td>${esc(rem.join(' · '))}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }).join('');
  $('#app').innerHTML = `
    <a class="back noprint" href="#/stat">‹ Statistik</a>
    <h1>Tages-Laufliste</h1>
    ${blocks || '<p class="muted">An diesem Tag gibt es keine Einträge.</p>'}
    <div class="printfoot"><span><b>WE:</b> ${c[0]}</span><span><b>angetroffen:</b> ${c[1]}</span><span><b>reingekommen:</b> ${c[2]}</span><span><b>Beratungen:</b> ${c[3]}</span><span><b>Abschlüsse:</b> ${c[4]}</span></div>
    <button class="prim noprint" style="margin-top:16px" onclick="window.print()">Als PDF speichern / drucken</button>
    <p class="muted noprint">Im Druckfenster „Als PDF sichern“ bzw. „Teilen“ wählen.</p>`;
}

// ---------- Einstellungen ----------
function viewSettings() {
  const g = S.settings;
  $('#app').innerHTML = `
    <h1>Mehr</h1>
    <div class="card">
      <label style="display:flex;align-items:center;gap:10px;color:var(--tx);margin:0"><input type="checkbox" id="goalsOn" style="width:auto" ${g.goalsOn ? 'checked' : ''}> Ziele im Trichter zeigen</label>
      ${g.goalsOn ? `<div class="grid3" style="margin-top:8px">${STEP_NAMES.map((n, i) => `<div><label>${n}</label><input type="number" inputmode="numeric" min="0" data-goal="${i}" value="${g.goals[i]}"></div>`).join('')}</div>` : '<p class="muted">Aus. Schalt sie ein, wenn du so weit bist.</p>'}
    </div>
    <h2>Google Kalender</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">${gcalId() ? 'Verbunden: Termine gehen direkt in deinen Google Kalender, in Rot.' : 'Noch nicht eingerichtet. Bis dahin öffnet „In Google Kalender eintragen“ den Kalender mit dem fertigen Termin, du tippst nur auf Speichern (Farbe dann von Hand).'}</p>
      <label>Client-ID</label><input id="gcid" value="${esc(g.gClientId || '')}" placeholder="123…apps.googleusercontent.com" autocomplete="off">
      <div class="grid2" style="margin-top:8px"><button id="gsave">Speichern</button><button id="gtest">Verbindung testen</button></div>
      <p class="muted" style="margin-bottom:0">Name, Adresse und Bemerkung des Termins landen dabei in deinem Google Kalender.</p>
    </div>
    <h2>Sicherung</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">Deine Daten liegen nur auf diesem Handy. Speicher ab und zu eine Sicherung, falls das Handy verloren geht.</p>
      <div class="grid2"><button id="exp">Sicherung speichern</button><button id="imp">Sicherung laden</button></div>
      <input type="file" id="impFile" accept="application/json,.json" style="display:none">
    </div>
    <h2>So funktioniert's</h2>
    <div class="card muted">
      <p style="margin-top:0">📍 <b>Hier starten</b> erkennt die Straße und lädt die Hausnummern aus OpenStreetMap. Dafür geht nur dein Standort raus, keine Namen.</p>
      <p>🔔 Pro Haus <b>+ Klingel</b>, Namen eintippen oder einsprechen, dann antippen, wie weit du gekommen bist.</p>
      <p style="margin-bottom:0">📅 Termine und Wiedervorlagen tauchen am Tag selbst oben unter „Heute fällig“ auf.</p>
    </div>
    <p class="muted" style="text-align:center">Laufliste · Version 4</p>`;
  $('#gsave').onclick = () => { g.gClientId = $('#gcid').value.trim(); save(); gcalPreload(); toast(g.gClientId ? 'Gespeichert' : 'Entfernt'); viewSettings(); };
  $('#gtest').onclick = async () => {
    if (!gcalId()) { toast('Erst die Client-ID speichern.'); return; }
    try { const r = await gcalFetch(GCAL_API + '?maxResults=1'); toast(r.ok ? 'Google Kalender verbunden' : 'Fehler ' + r.status); }
    catch (e) { toast(e.message); }
  };
  gcalPreload();
  $('#goalsOn').onchange = e => { g.goalsOn = e.target.checked; save(); viewSettings(); };
  document.querySelectorAll('[data-goal]').forEach(i => i.onchange = () => { g.goals[+i.dataset.goal] = Math.max(0, +i.value || 0); save(); });
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = 'laufliste-sicherung-' + today() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
  };
  $('#imp').onclick = () => $('#impFile').click();
  $('#impFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.v !== 1 || !Array.isArray(d.bells)) throw 0;
      if (!confirm('Sicherung laden? Die jetzigen Daten auf diesem Handy werden dabei ersetzt.')) return;
      S = d; save(); toast('Sicherung geladen'); go('#/');
    } catch (err) { toast('Das ist keine Laufliste-Sicherung.'); }
  };
}

render();
