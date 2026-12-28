'use strict';
// Laufliste – alle Daten bleiben im localStorage dieses Geräts.
const KEY = 'laufliste-v1';
const LEVELS = ['Nicht da', 'Angetroffen', 'Reingekommen', 'Beratung', 'Abschluss'];
const STEP_NAMES = ['WE', 'angetroffen', 'reingekommen', 'Beratungen', 'Abschlüsse'];
const STEP_ONE = ['WE', 'angetroffen', 'reingekommen', 'Beratung', 'Abschluss'];
const PRODUCTS = ['Kabel', 'CableMax', 'GigaTV', 'Mobil', 'FamilyCard', 'DSL', 'Glasfaser', 'GigaCube', 'Upsell'];
// Produkte mit mehreren Arten: gespeichert wird die genaue Art, z. B. „Mobil XS“. Ältere Einträge heißen nur „Mobil“ und bleiben gültig.
const VARIANTS = {
  Mobil: ['Mobil XS', 'Mobil S', 'Mobil M', 'Mobil L', 'Mobil XL', 'Red+ Data'],
  FamilyCard: ['FamilyCard S', 'FamilyCard M', 'FamilyCard L', 'FamilyCard XL'],
  Upsell: ['Upsell unter 5 €', 'Upsell 5 bis 9,99 €', 'Upsell 10 bis 14,99 €', 'Upsell ab 15 €']
};
const BACKUP_DAYS = 7, SNOOZE_DAYS = 2; // Erinnerung an die Sicherung
const OSM_NOTE = '<p class="muted osm noprint">Adressdaten: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende (ODbL)</p>';
const OUTCOMES = { kein: 'Kein Interesse', nie: 'Nicht mehr klingeln', termin: 'Termin', wv: 'Wiedervorlage' };

// Was aus einem Termin geworden ist (steht in b.history, bleibt für Statistik und PDF erhalten)
const RESULTS = { abschluss: 'Abschluss', kein: 'kein Abschluss', ausgefallen: 'nicht stattgefunden', wv: 'Wiedervorlage danach', erledigt: 'erledigt' };
const RES_CLS = { abschluss: 'p-ok', kein: 'p-ac', ausgefallen: 'p-wa', wv: 'p-bl', erledigt: 'p-li' };
const KTYP = { neu: 'Neukunde', bestand: 'Bestandskunde' };
// Kopien der Daten, die die App selbst anlegt (als Datei speicherbar unter „Mehr“)
// Angaben für Impressum und Datenschutz. Alles in eckigen Klammern muss vor dem Veröffentlichen ersetzt werden.
const OPERATOR = { name: '[NAME EINTRAGEN]', address: '[STRASSE, PLZ UND ORT EINTRAGEN]', mail: '[E-MAIL EINTRAGEN]' };
const COPY_V5 = 'laufliste-kopie-vor-v6', COPY_IMPORT = 'laufliste-kopie-vor-laden', COPY_BAD = 'laufliste-kopie-unlesbar';

let S = load();
const ui = { open: {}, side: 'alle', period: 'tag', listMode: 'termine', q: '', sq: '', hotArea: '*', months: {} };
migrate();

function load() {
  const raw = localStorage.getItem(KEY);
  try {
    const d = JSON.parse(raw);
    if (d && d.v === 1) return d;
  } catch (e) {}
  // Unlesbare Daten nie überschreiben, ohne sie vorher beiseitezulegen
  if (raw) keepCopy(COPY_BAD + '-' + Date.now(), raw);
  return { v: 1, streets: [], bells: [], settings: { goalsOn: false, goals: [60, 30, 15, 5, 2] } };
}
function keepCopy(key, raw) {
  try { localStorage.setItem(key, raw); return true; } catch (e) { return false; }
}
// Nur ergänzen, nie etwas entfernen oder umbenennen: ältere Versionen und Sicherungen müssen lesbar bleiben.
function migrate() {
  const raw = localStorage.getItem(KEY);
  if (raw && S.bells.length && !S.settings.v6) keepCopy(COPY_V5, raw);
  let changed = false;
  S.bells.forEach(b => {
    // Alte Termine wissen nicht, wann sie gelegt wurden: letzter Kontakt an der Tür kommt dem am nächsten
    if (b.followUp && !b.followUp.made) {
      const v = [...b.visits].reverse().find(x => x.level >= 1);
      b.followUp.made = v ? v.ts : b.created || Date.now(); changed = true;
    }
  });
  if (S.bells.length && !S.settings.v6) { S.settings.v6 = true; changed = true; }
  if (changed) save();
}
function save() {
  const raw = JSON.stringify(S);
  try { localStorage.setItem(KEY, raw); return; } catch (e) {}
  // Speicher voll: die Kopie von vor dem Update macht Platz, die echten Daten gehen vor
  localStorage.removeItem(COPY_V5);
  try { localStorage.setItem(KEY, raw); } catch (e) { toast('Speicher voll! Bitte unter „Mehr“ eine Sicherung speichern.'); }
}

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
const ortOf = s => (s && s.ort) || 'Ohne Ort';
const pct = (part, whole) => whole ? Math.round(part / whole * 100) + ' %' : '–';
const lastVisit = b => b.visits[b.visits.length - 1];

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function bellStatus(b) {
  if (b.outcome === 'nie') return ['Nicht klingeln', 'p-dk'];
  const lv = Math.max(-1, ...b.visits.map(v => v.level));
  const last = (b.history || []).filter(a => a.type === 'termin' && !a.after).pop();
  if (lv === 4) return b.followUp ? ['Abschluss · Termin ' + deShort(b.followUp.date), 'p-li'] : [last && last.result === 'abschluss' ? 'Termin → Abschluss' : 'Abschluss', 'p-ok'];
  if (b.followUp) return [(b.followUp.type === 'termin' ? 'Termin ' : 'WV ') + deShort(b.followUp.date), 'p-bl'];
  if (b.outcome === 'kein') return [last && last.result === 'kein' ? 'Termin → kein Abschluss' : 'Kein Interesse', 'p-ac'];
  if (last && last.result === 'ausgefallen') return ['Termin ausgefallen', 'p-wa'];
  if (lv === 0) { const n = b.visits.length; return [n > 1 ? n + '× nicht da' : 'Nicht da', 'p-wa']; }
  if (lv >= 1) return [LEVELS[lv], ''];
  return ['offen', ''];
}
// Auch „NK“, „BK“ oder „HOTSALE“ im Namen zählt, solange nichts angetippt wurde. Am Eintrag selbst ändert das nichts.
const isHot = b => b.hot ?? /\bhot ?sale\b/i.test(b.name);
const ktypOf = b => b.ktyp ?? (/\b(NK|Neukunde)\b/i.test(b.name) ? 'neu' : /\b(BK|Bestandskunde)\b/i.test(b.name) ? 'bestand' : '');
// Farbige Marken: HOTSALE, Neukunde, Bestandskunde
function tags(b) {
  return (isHot(b) ? '<span class="tag t-hot">🔥 HOTSALE</span>' : '') + (KTYP[ktypOf(b)] ? `<span class="tag t-${ktypOf(b)}">${KTYP[ktypOf(b)]}</span>` : '');
}
// Zeile farbig hinterlegen; HOTSALE geht vor
const hotCls = b => isHot(b) ? ' hot' : ktypOf(b) ? ' r-' + ktypOf(b) : '';
// Kurztext für Listen: erst die HOTSALE-Beschreibung, dann die Bemerkung
const info = b => [isHot(b) && b.hotNote, b.note].filter(Boolean).map(x => ' · ' + esc(x)).join('');

// ---------- Termine abhaken: der Termin bleibt mit Ergebnis im Verlauf stehen ----------
function resolveAppt(b, result) {
  const f = b.followUp; if (!f) return;
  if (f.after && result !== 'ausgefallen') result = 'erledigt';
  const e = { ...f, resolved: Date.now(), result };
  // Künftige Termine auch aus dem Google Kalender nehmen, vergangene bleiben dort stehen
  if (f.gcal && f.date > today()) { gcalDelete(f.gcal); delete e.gcal; delete e.gcalDirty; }
  (b.history = b.history || []).push(e);
  b.followUp = null;
}
// Vertippt: heute abgehakten Termin wieder öffnen
function reopenAppt(b, result) {
  const h = b.history || [], e = h[h.length - 1];
  if (b.followUp || !e || e.result !== result || ymd(e.resolved) !== today()) return;
  const { resolved, result: _, ...f } = e;
  h.pop(); b.followUp = f;
}
function setVisit(b, level) {
  const v = todayVisit(b);
  if (v) v.level = Math.max(v.level, level); else b.visits.push({ ts: Date.now(), level });
}
function finishAppt(b, result) {
  if (result === 'versehen') dropFollowUp(b);
  else {
    const after = b.followUp.after;
    resolveAppt(b, result);
    if (!after && result === 'abschluss') { setVisit(b, 4); b.outcome = null; }
    if (!after && result === 'kein') { setVisit(b, 1); b.outcome = 'kein'; b.outcomeTs = Date.now(); }
  }
  b.closed = b.visits.some(x => x.level === 4) || b.outcome === 'kein' || b.outcome === 'nie';
}
const resultChoices = f => f.after ? [['erledigt', 'Erledigt', 'r-ok'], ['ausgefallen', 'Nicht stattgefunden', 'r-wa']]
  : [['abschluss', '✓ Abschluss', 'r-ok'], ['kein', '✗ Kein Abschluss', 'r-ac'], ['ausgefallen', 'Nicht stattgefunden', 'r-wa']];
const apptName = f => f.type === 'termin' ? (f.after ? 'Kundentermin' : 'Termin') : 'Wiedervorlage';
const apptWhen = f => deShort(f.date) + (f.time ? ' ' + f.time : '');
function askResult(b) {
  const f = b.followUp;
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div class="box"><h3>Was ist mit dem Eintrag „${apptName(f)} ${apptWhen(f)}“?</h3><p class="muted">Das Ergebnis bleibt im Verlauf und im PDF stehen.</p>
      ${resultChoices(f).map(([k, l, c]) => `<button class="full ${c}" data-r="${k}" style="margin-top:8px">${l}</button>`).join('')}
      <button class="full" data-r="versehen" style="margin-top:8px">War ein Versehen, nicht mitzählen</button>
      <button class="full" data-r="" style="margin-top:8px">Abbrechen</button></div>`;
    document.body.appendChild(d);
    const done = v => { d.remove(); res(v); };
    d.querySelectorAll('[data-r]').forEach(x => x.onclick = () => done(x.dataset.r));
    d.onclick = e => { if (e.target === d) done(''); };
  });
}
// Alle echten Termine (ohne Wiedervorlagen und ohne Kundentermine nach Abschluss), offen und abgehakt
function allAppts() {
  return S.bells.flatMap(b => [...(b.history || []), ...(b.followUp ? [b.followUp] : [])].filter(a => a.type === 'termin' && !a.after).map(a => ({ b, a })));
}

// ---------- Suche ----------
const norm = x => String(x ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/str(asse|\.)/g, 'str');
// Alle Wörter müssen passen; Zahlen treffen Hausnummer oder PLZ von vorne ("12" findet 12a, nicht 112)
function matcher(q) {
  const words = norm(q).split(/[\s,]+/).filter(Boolean);
  return (s, b) => {
    s = s || {};
    const txt = norm([s.strasse, s.ort, b && b.name, b && b.note, b && b.hotNote].join(' '));
    return words.every(w => /^\d/.test(w)
      ? (b && norm(b.nr).replace(/\s/g, '').startsWith(w)) || String(s.plz || '').startsWith(w) || txt.split(/[\s,]+/).some(x => x.startsWith(w))
      : txt.includes(w));
  };
}

// Grobe Art einer Klingel: abschluss, kein, termin, angetroffen, nichtda, offen
function bellKind(b) {
  if (b.visits.some(v => v.level === 4)) return 'abschluss';
  if (b.outcome === 'kein' || b.outcome === 'nie') return 'kein';
  if (b.followUp) return 'termin';
  const lv = Math.max(-1, ...b.visits.map(v => v.level));
  return lv === 0 ? 'nichtda' : lv >= 1 ? 'angetroffen' : 'offen';
}
// Gebiet, in dem man gerade unterwegs ist: Ort der zuletzt benutzten Straße
function currentOrt() {
  const s = S.streets.reduce((m, x) => !m || (x.lastUsed || 0) > (m.lastUsed || 0) ? x : m, null);
  return s ? ortOf(s) : '*';
}
const nochmal = () => S.bells.filter(b => bellKind(b) === 'nichtda' && street(b.streetId));
// "heute 18:10", "gestern 18:10" oder "Di 09.12., 18:10"
function whenTxt(ts) {
  const k = ymd(ts);
  const d = k === today() ? 'heute' : k === addDays(today(), -1) ? 'gestern' : wd(k) + ' ' + deShort(k) + ',';
  return d + ' ' + hm(ts) + ' Uhr';
}
// Zusammenfassung einer Straße für die Übersicht
function streetSummary(s) {
  const bs = bellsOf(s.id);
  const c = { nichtda: 0, kein: 0, termin: 0, abschluss: 0, angetroffen: 0 };
  bs.forEach(b => { const k = bellKind(b); if (k in c) c[k]++; });
  const offen = s.houses.filter(n => { const h = bs.filter(b => b.nr === n); return !h.length || h.every(b => !b.visits.length && !b.outcome && !b.followUp); }).length;
  const parts = [];
  if (c.nichtda) parts.push(c.nichtda + ' nicht da');
  if (c.angetroffen) parts.push(c.angetroffen + ' angetroffen');
  if (c.kein) parts.push(c.kein + ' kein Int.');
  if (c.termin) parts.push(c.termin + ' Termin');
  if (c.abschluss) parts.push(c.abschluss + ' Abschl.');
  parts.push(offen + ' von ' + s.houses.length + ' Häusern offen');
  return { text: parts.join(' · '), c };
}
// Sicherheitsabfrage mit eigenem Knopf (statt Browser-Popup)
function askSure(title, text, yes) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div class="box"><h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
      <button class="danger full" data-y>${esc(yes)}</button><button class="full" data-n style="margin-top:8px">Abbrechen</button></div>`;
    document.body.appendChild(d);
    const done = v => { d.remove(); res(v); };
    d.querySelector('[data-y]').onclick = () => done(true);
    d.querySelector('[data-n]').onclick = () => done(false);
    d.onclick = e => { if (e.target === d) done(false); };
  });
}

// ---------- Router ----------
function go(h) { location.hash = h; }
window.addEventListener('hashchange', render);
function render() {
  document.title = 'Laufliste';
  const h = location.hash.replace(/^#\/?/, '');
  const [p, a, b] = h.split('/').map(decodeURIComponent);
  let tab = 'start';
  if (p === 's' && street(a)) viewStreet(a);
  else if (p === 'k' && bell(a)) viewBell(a);
  else if (p === 't' && street(a)) viewDoor(a);
  else if (p === 'liste') { tab = 'liste'; if (['hot', 'nochmal'].includes(ui.listMode)) ui.listMode = 'termine'; viewList(); }
  else if (p === 'nochmal') { tab = 'liste'; ui.listMode = 'nochmal'; viewList(); }
  else if (p === 'hot') { tab = 'liste'; ui.listMode = 'hot'; viewList(); }
  else if (p === 'suche') { tab = 'suche'; viewSearch(); }
  else if (p === 'bericht' && a && b) { tab = 'stat'; viewReport(a, b); }
  else if (p === 'gebiet') { tab = 'stat'; viewArea(); }
  else if (p === 'stat') { tab = 'stat'; viewStats(); }
  else if (p === 'druck') { tab = 'stat'; viewPrint(a || today()); }
  else if (p === 'einst') { tab = 'einst'; viewSettings(); }
  else if (p === 'alt') { tab = 'einst'; viewOld(); }
  else if (p === 'impressum') { tab = 'einst'; viewImprint(); }
  else if (p === 'datenschutz') { tab = 'einst'; viewPrivacy(); }
  else viewStart();
  document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
  window.scrollTo(0, ui.keepScroll || 0);
  // Zurück aus der Klingel: wieder beim selben Haus landen
  if (p === 's' && ui.jump && ui.jump.sid === a) { if (!ui.keepScroll) jumpToHouse(ui.jump.nr); ui.jump = null; }
  else if (p !== 'k') ui.jump = null;
  ui.keepScroll = 0;
}

// ---------- Start ----------
function viewStart() {
  const t = today();
  const due = S.bells.filter(b => b.followUp && b.followUp.date <= t)
    .sort((x, y) => (x.followUp.date + (x.followUp.time || '')).localeCompare(y.followUp.date + (y.followUp.time || '')));
  const soon = S.bells.filter(b => b.followUp && b.followUp.date > t)
    .sort((x, y) => (x.followUp.date + (x.followUp.time || '')).localeCompare(y.followUp.date + (y.followUp.time || '')));
  // Straßen nach Ort gruppieren, zuletzt benutzter Ort zuerst
  const until = addDays(t, S.settings.soonDays || 7);
  const near = soon.filter(b => b.followUp.date <= until), later = soon.length - near.length;
  const byOrt = {};
  S.streets.forEach(s => { const o = ortOf(s); (byOrt[o] = byOrt[o] || []).push(s); });
  const last = o => Math.max(...byOrt[o].map(s => s.lastUsed || 0));
  const orte = Object.keys(byOrt).sort((a, b) => last(b) - last(a));
  if (!(ui.openOrt in byOrt) && ui.openOrt !== '') ui.openOrt = orte[0];
  const area = currentOrt();
  const nm = nochmal().filter(b => ortOf(street(b.streetId)) === area).length;
  const hot = S.bells.filter(b => isHot(b) && ['offen', 'nichtda'].includes(bellKind(b))).length;
  const c = countDay(t);
  $('#app').innerHTML = `
    <h1>Laufliste</h1>
    <p class="sub">${wd(t)}, ${deDate(t)} · heute ${c[0]} Türen, ${c[4]} ${c[4] === 1 ? 'Abschluss' : 'Abschlüsse'}</p>
    <button class="prim" id="here">📍 Hier starten</button>
    <p id="hereMsg" class="muted" style="margin:6px 2px 0"></p>
    <button class="full searchbtn" data-go="#/suche">🔍 Name oder Adresse suchen</button>
    ${backupDue() ? `<div class="card" id="bkCard" style="margin-top:10px"><b>Sicherung speichern?</b><p class="muted" style="margin:4px 0 8px">${S.settings.lastBackup ? 'Die letzte ist vom ' + deDate(ymd(S.settings.lastBackup)) + '.' : 'Du hast noch keine gespeichert.'} Geht das Handy verloren, sind sonst alle Daten weg.</p>
      <div class="grid2"><button id="bkNow">Jetzt speichern</button><button id="bkLater">Später</button></div></div>` : ''}
    ${due.length ? `<h2>Heute fällig</h2><div class="card due">${due.map(fuRow).join('')}</div>` : ''}
    ${soon.length ? `<h2>Demnächst</h2><div class="card">${near.slice(0, 5).map(fuRow).join('')}
      <div class="row" data-go="#/liste"><span class="muted">${near.length ? `Alle ${soon.length + due.length} Termine ansehen` : `Nichts in den nächsten ${S.settings.soonDays || 7} Tagen`}${later ? ` · ${later} später` : ''}</span><span class="pill">›</span></div></div>` : ''}
    ${hot ? `<div class="card"><div class="row hot" data-go="#/hot"><div class="l"><div class="t">🔥 HOTSALE</div>
      <div class="s">${hot} ${hot === 1 ? 'Kunde' : 'Kunden'} noch nicht angetroffen</div></div><span class="pill">›</span></div></div>` : ''}
    ${nm ? `<div class="card"><div class="row" data-go="#/nochmal"><div class="l"><div class="t">🔁 Nochmal klingeln</div>
      <div class="s">${nm} ${nm === 1 ? 'Klingel' : 'Klingeln'} in ${esc(area)} nicht angetroffen</div></div><span class="pill p-wa">›</span></div></div>` : ''}
    <h2>Orte und Straßen</h2>
    ${orte.length ? orte.map(o => {
      const open = ui.openOrt === o;
      const list = byOrt[o].sort((a, b) => natSort(a.strasse, b.strasse));
      const nd = list.reduce((n, s) => n + bellsOf(s.id).filter(b => bellKind(b) === 'nichtda').length, 0);
      return `<div class="ort"><div class="ohd" data-ort="${esc(o)}"><div class="l"><div class="t">${esc(o)}</div>
        <div class="s">${list.length} ${list.length === 1 ? 'Straße' : 'Straßen'}${nd ? ' · ' + nd + ' nicht da' : ''}</div></div><span class="pill">${open ? '▾' : '▸'}</span></div>
        ${open ? `<div class="obd">${list.map(s => `<div class="row" data-go="#/s/${s.id}"><div class="l"><div class="t">${esc(s.strasse)}</div>
          <div class="s">${streetSummary(s).text}</div></div><span class="pill">›</span></div>`).join('')}</div>` : ''}</div>`;
    }).join('') : '<div class="card"><p class="muted" style="margin:4px">Noch keine Straße. Tipp oben auf „Hier starten“.</p></div>'}
    <details class="card"><summary class="muted">Straße von Hand suchen</summary>
      <label for="mStr">Straße</label><input id="mStr" placeholder="Kaiserstraße" autocomplete="off">
      <label for="mOrt">Ort</label><input id="mOrt" placeholder="Karlsruhe" autocomplete="off">
      <button class="full enter" id="mGo" style="margin-top:10px">Hausnummern laden</button>
      <p id="mMsg" class="muted"></p>
    </details>${OSM_NOTE}
    <p class="muted osm"><a href="#/impressum">Impressum</a> · <a href="#/datenschutz">Datenschutz</a></p>`;
  if ($('#bkCard')) {
    $('#bkNow').onclick = () => { saveBackup(); viewStart(); };
    $('#bkLater').onclick = () => { S.settings.backupSnooze = Date.now() + SNOOZE_DAYS * 864e5; save(); viewStart(); };
  }
  $('#here').onclick = startHere;
  $('#mGo').onclick = startManual;
  document.querySelectorAll('[data-ort]').forEach(h => h.onclick = () => {
    ui.openOrt = ui.openOrt === h.dataset.ort ? '' : h.dataset.ort; ui.keepScroll = scrollY; viewStart(); window.scrollTo(0, ui.keepScroll); ui.keepScroll = 0;
  });
  bindGo();
}
function fuRow(b) {
  const s = street(b.streetId) || {};
  const f = b.followUp;
  return `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name || 'Klingel')} · ${esc(s.strasse)} ${esc(b.nr)}</div>${tags(b)}
    <div class="s">${f.type === 'termin' ? 'Termin' : 'Wiedervorlage'} ${wd(f.date)} ${deShort(f.date)}${f.time ? ', ' + f.time + ' Uhr' : ''}${info(b)}</div></div><span class="pill p-bl">›</span></div>`;
}
function bindGo() {
  document.querySelectorAll('[data-go]').forEach(el => el.onclick = () => {
    // Von der Klingel geht „Zurück“ dahin, wo man herkam
    if (el.dataset.go.startsWith('#/k/')) ui.backTo = /^#\/[st]\//.test(location.hash) ? null : location.hash || '#/';
    go(el.dataset.go);
  });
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
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=de`, { signal: AbortSignal.timeout?.(15000) }).then(r => r.json());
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
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=de&limit=1&street=${encodeURIComponent(str)}&city=${encodeURIComponent(ort)}`, { signal: AbortSignal.timeout?.(15000) }).then(r => r.json());
    if (!r.length) { msg.textContent = 'Straße nicht gefunden. Schreibweise prüfen.'; return; }
    const a = r[0].address || {};
    await openOrCreate(a.road || str, a.city || a.town || a.village || ort, a.postcode || '', +r[0].lat, +r[0].lon, msg);
  } catch (e) { msg.textContent = 'Keine Verbindung. Versuch es gleich noch mal.'; }
}
async function openOrCreate(strasse, ort, plz, lat, lon, msg) {
  ui.area = undefined; ui.plz = '';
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
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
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
// "1-40" oder "1 bis 40" -> alle Nummern; "5a-l" oder "5a bis 5l" -> 5a, 5b … 5l; "12a" -> eine Nummer
function parseNumbers(txt) {
  txt = txt.trim();
  const l = txt.match(/^(\d+)\s*([a-z])\s*(?:-|–|bis)\s*(\d+)?\s*([a-z])$/i);
  if (l && (!l[3] || l[3] === l[1])) {
    const a = l[2].toLowerCase().charCodeAt(0), z = l[4].toLowerCase().charCodeAt(0);
    if (z < a) return [];
    return Array.from({ length: z - a + 1 }, (_, i) => l[1] + String.fromCharCode(a + i));
  }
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
  ui.openOrt = s.ort || 'Ohne Ort'; ui.backTo = null;
  // Filter: alle Häuser, nur noch offene, nur nicht angetroffene Klingeln
  const F = { alle: null, offen: b => bellKind(b) === 'offen', nichtda: b => bellKind(b) === 'nichtda' };
  if (!(ui.side in F)) ui.side = 'alle';
  const only = F[ui.side];
  const list = s.houses.filter(n => {
    if (!only) return true;
    const bs = bellsOf(id, n);
    return bs.some(only) || (ui.side === 'offen' && !bs.length);
  });
  const sum = streetSummary(s);
  $('#app').innerHTML = `
    <div class="sbar"><a class="back" href="#/" aria-label="Zurück zum Start">‹ Start</a><input id="newNr" placeholder="Nr. z. B. 61, 1-40" autocomplete="off"><button id="addNr" class="enter">Los</button></div>
    <h1>${esc(s.strasse)}</h1>
    <p class="sub">${esc(s.plz)} ${esc(s.ort)} · ${sum.text}</p>
    ${s.houses.length ? `<button class="prim" id="door" style="margin-top:10px">🚪 Tür-Modus${ui.side === 'nichtda' ? ': nur Nicht da' : ui.side === 'offen' ? ': nur offene' : ''}</button>` : ''}
    <div class="seg">${[['alle', 'Alle'], ['offen', 'Noch offen'], ['nichtda', 'Nicht da' + (sum.c.nichtda ? ' (' + sum.c.nichtda + ')' : '')]].map(([k, l]) => `<button data-side="${k}" class="${ui.side === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${list.length > 1 ? `<div style="text-align:right"><button id="foldAll" class="small">${list.some(n => ui.open[id + '|' + n]) ? 'Alle zuklappen' : 'Alle aufklappen'}</button></div>` : ''}
    ${list.map(n => houseCard(s, n, only)).join('') || `<p class="muted">${s.houses.length ? 'Hier ist gerade nichts.' : 'Keine Hausnummern aus der Karte. Trag oben eine ein oder gleich mehrere, z. B. 1-40.'}</p>`}
    <details class="card" style="margin-top:16px"><summary class="muted">Hausnummern entfernen</summary>
      <p class="muted" style="margin:8px 0 0">Eine Nummer oder mehrere, z. B. 1a-j. Nummern mit Klingeln bleiben stehen.</p>
      <div class="add"><input id="rmNr" placeholder="1a-j" autocomplete="off"><button id="rmGo">Entfernen</button></div></details>
    <details class="card"><summary class="muted">Ort ändern</summary>
      <div class="add"><input id="ortEd" value="${esc(s.ort)}" autocomplete="off"><button id="ortSave" class="enter">OK</button></div></details>
    <div class="grid2" style="margin-top:6px">
      <button id="reload">Nummern neu laden</button>
      <button id="delStreet" class="del">Straße löschen</button>
    </div>${OSM_NOTE}`;
  document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { ui.side = b.dataset.side; viewStreet(id); });
  if ($('#foldAll')) $('#foldAll').onclick = () => {
    const close = list.some(n => ui.open[id + '|' + n]);
    list.forEach(n => ui.open[id + '|' + n] = !close); viewStreet(id);
  };
  $('#newNr').onkeydown = e => { if (e.key === 'Enter') $('#addNr').click(); };
  const removeNrs = async nrs => {
    const hits = nrs.filter(n => s.houses.includes(n));
    if (!hits.length) { toast('Diese Nummer gibt es hier nicht.'); return; }
    const keep = hits.filter(n => bellsOf(id, n).length), gone = hits.filter(n => !bellsOf(id, n).length);
    if (!gone.length) { toast('Da sind Klingeln eingetragen. Erst die Klingeln löschen.'); return; }
    const txt = gone.length === 1 ? 'Nr. ' + gone[0] : gone.length + ' Nummern (' + gone[0] + ' bis ' + gone[gone.length - 1] + ')';
    if (!await askSure('Sicher, dass Sie ' + txt + ' entfernen wollen?', 'Dort ist keine Klingel eingetragen, es geht also nichts verloren.' + (keep.length ? ' Nr. ' + keep.join(', ') + ' bleibt, weil dort Klingeln eingetragen sind.' : ''), 'Ja, entfernen')) return;
    s.houses = s.houses.filter(n => !gone.includes(n));
    gone.forEach(n => delete ui.open[id + '|' + n]);
    save(); toast(txt + ' entfernt'); viewStreet(id);
  };
  $('#rmGo').onclick = () => { const v = $('#rmNr').value.trim(); if (v) removeNrs(parseNumbers(v)); };
  document.querySelectorAll('[data-rmnr]').forEach(b => b.onclick = () => removeNrs([b.dataset.rmnr]));
  $('#ortSave').onclick = () => { const v = $('#ortEd').value.trim(); if (!v) return; s.ort = v; save(); toast('Ort geändert'); viewStreet(id); };
  // Haus zur Seite wischen -> Mülleimer, antippen -> Nummer weg (nur ohne Klingeln, mit Rückgängig)
  document.querySelectorAll('.house.swipe').forEach(card => {
    const fg = card.querySelector('.sw-fg');
    let x0 = null, y0 = 0, dx = 0, drag = false, base = 0;
    const setOff = off => { fg.dataset.off = off; fg.style.transform = off ? `translateX(${off}px)` : ''; if (off) card.classList.add('sw-on'); else setTimeout(() => +fg.dataset.off || card.classList.remove('sw-on'), 220); };
    fg.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; base = +(fg.dataset.off || 0); fg.dataset.moved = ''; });
    fg.addEventListener('pointermove', e => {
      if (x0 === null) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!drag && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) {
        drag = true; fg.style.transition = 'none'; card.classList.add('sw-on');
        document.querySelectorAll('.sw-fg').forEach(o => { if (o !== fg) { o.dataset.off = 0; o.style.transform = ''; o.parentElement.classList.remove('sw-on'); } });
      }
      if (drag) { dx = Math.max(-84, Math.min(84, base + mx)); fg.style.transform = `translateX(${dx}px)`; }
    });
    const end = () => {
      if (x0 === null) return; x0 = null; fg.style.transition = '';
      if (!drag) return;
      fg.dataset.moved = '1';
      setOff(Math.abs(dx) > 40 ? Math.sign(dx) * 84 : 0);
    };
    fg.addEventListener('pointerup', end); fg.addEventListener('pointercancel', end);
    // Nach dem Wischen keinen Klick auslösen; ein Tipp auf das offene Haus schiebt es zurück
    fg.addEventListener('click', e => {
      if (fg.dataset.moved || +fg.dataset.off) { e.stopPropagation(); e.preventDefault(); if (!fg.dataset.moved) setOff(0); fg.dataset.moved = ''; }
    }, true);
  });
  document.querySelectorAll('[data-trash]').forEach(btn => btn.onclick = () => {
    const nr = btn.dataset.trash;
    if (bellsOf(id, nr).length) { toast('Bei Nr. ' + nr + ' sind Klingeln eingetragen. Erst die Klingeln löschen.'); viewStreet(id); return; }
    const before = [...s.houses];
    s.houses = s.houses.filter(n => n !== nr); delete ui.open[id + '|' + nr];
    save(); ui.keepScroll = scrollY; viewStreet(id); window.scrollTo(0, ui.keepScroll); ui.keepScroll = 0;
    undoToast('Nr. ' + nr + ' gelöscht', () => { s.houses = before; save(); viewStreet(id); });
  });
  document.querySelectorAll('.house .hd').forEach(h => h.onclick = () => {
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
  if ($('#door')) $('#door').onclick = () => go('#/t/' + id);
  $('#addNr').onclick = () => {
    const nrs = parseNumbers($('#newNr').value.trim()); if (!nrs[0]) return;
    // Vorhandene Nummer (auch 12A statt 12a): nur hinspringen
    const known = nrs.length === 1 && s.houses.find(n => n.toLowerCase() === nrs[0].toLowerCase());
    if (known) nrs[0] = known;
    const fresh = nrs.filter(nr => !s.houses.includes(nr));
    s.houses.push(...fresh); s.houses.sort(natSort);
    if (nrs.length === 1) ui.open[id + '|' + nrs[0]] = true;
    toast(fresh.length > 1 ? fresh.length + ' Nummern dazu' : fresh.length ? 'Nr. ' + fresh[0] + ' dazu' : 'Schon da');
    save(); ui.side = 'alle'; viewStreet(id); jumpToHouse(nrs[0], nrs.length === 1);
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
  $('#delStreet').onclick = async () => {
    const n = bellsOf(id).length;
    if (!await askSure('Sicher, dass Sie die Straße löschen wollen?', `${s.strasse} mit ${n} ${n === 1 ? 'Klingel' : 'Klingeln'} wird endgültig gelöscht. Das geht nicht rückgängig, auch die Statistik dazu ist dann weg.`, 'Ja, Straße löschen')) return;
    S.bells = S.bells.filter(b => b.streetId !== id);
    S.streets = S.streets.filter(x => x.id !== id); save(); go('#/');
  };
  bindGo();
}
// Haus als eine schmale Zeile mit Namen und Stand; antippen klappt Klingeln und Eingabefeld auf.
function houseCard(s, nr, only) {
  const all = bellsOf(s.id, nr);
  const bs = only ? all.filter(only) : all;
  const open = ui.open[s.id + '|' + nr];
  const sum = {};
  bs.forEach(b => { const [l, c] = bellStatus(b); (sum[l] = sum[l] || { n: 0, c }).n++; });
  const mark = bs.find(isHot) || bs.find(ktypOf);
  return `<div class="house swipe${open ? ' open' : ''}" data-house="${esc(nr)}"><div class="sw-bg"><button data-trash="${esc(nr)}" aria-label="Nr. ${esc(nr)} löschen">🗑</button><button data-trash="${esc(nr)}" aria-label="Nr. ${esc(nr)} löschen">🗑</button></div><div class="sw-fg"><div class="hd${!open && mark ? ' row' + hotCls(mark) : ''}" data-nr="${esc(nr)}"><b>${esc(nr)}</b>
    <span class="names">${open ? '' : bs.length ? bs.map(b => esc(b.name)).join(', ') : 'noch keine Klingel'}</span>
    ${open ? '' : Object.entries(sum).slice(0, 2).map(([l, x]) => `<span class="pill ${x.c}">${x.n > 1 ? x.n + '× ' : ''}${l}</span>`).join('') + (Object.keys(sum).length > 2 ? '<span class="pill">…</span>' : '')}<span class="arr">${open ? '▾' : '▸'}</span></div>
    ${open && bs.length ? `<div class="bells">${bs.map(bellRow).join('')}</div>` : ''}
    ${open ? `<div class="bd"><div class="add"><input placeholder="Name vom Klingelschild" autocomplete="off"><button class="mic" data-mic aria-label="Sprechen">🎤</button><button class="enter" data-addbell="${esc(nr)}" aria-label="Klingel eintragen">✓</button></div>${all.length ? '' : `<button class="full" data-rmnr="${esc(nr)}" style="margin-top:8px;color:var(--ac)">Nr. ${esc(nr)} entfernen</button>`}</div>` : ''}</div></div>`;
}
// Zu einer Hausnummer springen
function jumpToHouse(nr, focus) {
  const el = [...document.querySelectorAll('[data-house]')].find(x => x.dataset.house === nr);
  if (!el) return;
  el.scrollIntoView({ block: 'center' });
  el.classList.add('flash');
  if (focus) el.querySelector('.add input')?.focus({ preventScroll: true });
}
function bellRow(b) {
  const [t, c] = bellStatus(b); const lv = lastVisit(b);
  return `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name)}</div>${tags(b)}
    <div class="s">${lv ? whenTxt(lv.ts) : 'noch nicht geklingelt'}${info(b)}</div></div><span class="pill ${c}">${t}</span></div>`;
}

// ---------- Tür-Modus: eine Tür nach der anderen, große Knöpfe, nichts tippen ----------
function doorHouses(s) {
  const F = { offen: b => bellKind(b) === 'offen', nichtda: b => bellKind(b) === 'nichtda' };
  const only = F[ui.side];
  if (!only) return s.houses;
  return s.houses.filter(n => { const bs = bellsOf(s.id, n); return bs.some(only) || (ui.side === 'offen' && !bs.length); });
}
const doneToday = b => !!todayVisit(b) || b.closed;
function viewDoor(id) {
  const s = street(id); s.lastUsed = Date.now(); save();
  ui.backTo = null;
  const hs = doorHouses(s);
  const d = ui.door && ui.door.sid === id ? ui.door : (ui.door = { sid: id });
  if (!hs.length) {
    $('#app').innerHTML = `<a class="back" href="#/s/${id}">‹ ${esc(s.strasse)}</a><h1>Tür-Modus</h1><p class="muted">Hier ist nichts mehr offen.</p>`;
    return;
  }
  if (!hs.includes(d.nr)) {
    d.nr = hs.find(n => { const bs = bellsOf(id, n); return !bs.length || bs.some(b => !doneToday(b)); }) || hs[0];
    d.sel = null;
  }
  const i = hs.indexOf(d.nr);
  const bs = bellsOf(id, d.nr);
  if (d.sel !== 'new' && !bs.some(b => b.id === d.sel)) d.sel = (bs.find(b => !doneToday(b)) || bs[0] || { id: 'new' }).id;
  const cur = bell(d.sel);
  $('#app').innerHTML = `
    <a class="back" href="#/s/${id}">‹ ${esc(s.strasse)}</a>
    <p class="sub" style="margin:2px 0 0">Tür ${i + 1} von ${hs.length}${ui.side === 'nichtda' ? ' · nur Nicht da' : ui.side === 'offen' ? ' · nur offene' : ''}</p>
    <div class="door-nr"><button id="dPrev" aria-label="Vorherige Nummer" ${i ? '' : 'disabled'}>‹</button><b>Nr. ${esc(d.nr)}</b><button id="dNext" aria-label="Nächste Nummer" ${i < hs.length - 1 ? '' : 'disabled'}>›</button></div>
    <div class="chips door-sel">${bs.map(b => { const [t] = bellStatus(b); return `<button data-sel="${b.id}" class="${d.sel === b.id ? 'on' : ''}">${esc(b.name)} · ${esc(t)}</button>`; }).join('')}
      <button data-sel="new" class="${d.sel === 'new' ? 'on' : ''}">+ ${bs.length ? 'Weitere Klingel' : 'Klingel'}</button></div>
    <div class="add"><input id="dName" placeholder="Name (optional)" value="${cur ? esc(cur.name) : ''}" autocomplete="off"><button class="mic big" id="dMic" aria-label="Name sprechen">🎤</button></div>
    <div class="grid2 door-btns">
      <button data-act="nd" class="b-nd">Nicht da</button><button data-act="kein" class="b-kein">Kein Interesse</button>
      <button data-act="an">Angetroffen</button><button data-act="termin" class="b-ter">Termin</button>
    </div>
    <button class="full" id="dMore" style="margin-top:8px">Rein · Beratung · Abschluss ›</button>
    <button class="full hotbtn${cur && isHot(cur) ? ' on' : ''}" id="dHot" style="margin-top:8px">🔥 HOTSALE${cur && isHot(cur) ? ' ansehen' : ' markieren'} ›</button>`;
  const move = n => { d.nr = n; d.sel = null; viewDoor(id); };
  $('#dPrev').onclick = () => i && move(hs[i - 1]);
  $('#dNext').onclick = () => i < hs.length - 1 && move(hs[i + 1]);
  document.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { d.sel = b.dataset.sel; viewDoor(id); });
  setupMic($('#dMic'), $('#dName'));
  const getBell = () => {
    const name = $('#dName').value.trim();
    if (d.sel === 'new') {
      const b = { id: uid(), streetId: id, nr: d.nr, name: name || 'Klingel ' + (bellsOf(id, d.nr).length + 1), visits: [], note: '', products: [], followUp: null, outcome: null, closed: false, created: Date.now() };
      S.bells.push(b); return { b, before: null };
    }
    const b = bell(d.sel), before = JSON.stringify(b);
    if (name && name !== b.name) b.name = name;
    return { b, before };
  };
  document.querySelectorAll('[data-act]').forEach(btn => btn.onclick = () => {
    const k = btn.dataset.act, { b, before } = getBell();
    const v = todayVisit(b);
    if (k === 'nd') { if (v) v.level = 0; else b.visits.push({ ts: Date.now(), level: 0 }); }
    else {
      if (v) v.level = Math.max(v.level, 1); else b.visits.push({ ts: Date.now(), level: 1 });
      if (k === 'kein') { b.outcome = 'kein'; b.outcomeTs = Date.now(); resolveAppt(b, 'kein'); }
      if (k === 'termin' && !b.followUp) { const t = new Date(); t.setDate(t.getDate() + 1); b.followUp = { type: 'termin', date: ymd(t), time: '', made: Date.now() }; b.outcome = null; }
    }
    b.closed = b.visits.some(x => x.level === 4) || b.outcome === 'kein' || b.outcome === 'nie';
    save();
    if (k === 'termin') { ui.backTo = '#/t/' + id; go('#/k/' + b.id); return; }
    const nr = d.nr, label = { nd: 'Nicht da', kein: 'Kein Interesse', an: 'Angetroffen' }[k];
    const rest = bellsOf(id, nr).filter(x => !doneToday(x)), last = !rest.length && i === hs.length - 1;
    undoToast(`Nr. ${nr} · ${b.name}: ${label}${last ? ' · letzte Tür' : ''}`, () => {
      if (before) { const j = S.bells.findIndex(x => x.id === b.id); S.bells[j] = JSON.parse(before); }
      else S.bells = S.bells.filter(x => x.id !== b.id);
      save(); d.nr = nr; d.sel = before ? b.id : 'new'; viewDoor(id);
    });
    if (rest.length) { d.sel = rest[0].id; viewDoor(id); }
    else if (i < hs.length - 1) move(hs[i + 1]);
    else { d.sel = b.id; viewDoor(id); }
  });
  $('#dHot').onclick = () => { const { b } = getBell(); b.hot = true; save(); ui.backTo = '#/t/' + id; go('#/k/' + b.id); };
  $('#dMore').onclick = () => { const { b } = getBell(); save(); ui.backTo = '#/t/' + id; go('#/k/' + b.id); };
}
function undoToast(msg, undo) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast undo'; t.innerHTML = `<span>${esc(msg)}</span><button>Rückgängig</button>`;
  t.querySelector('button').onclick = () => { t.remove(); undo(); };
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 6000);
}

// ---------- Klingel ----------
function viewBell(id) {
  const b = bell(id), s = street(b.streetId);
  const v = todayVisit(b);
  const f = b.followUp || {};
  ui.jump = { sid: s.id, nr: b.nr };
  const back = ui.backTo || '#/s/' + s.id;
  const backName = !ui.backTo ? esc(s.strasse) : { t: 'Tür-Modus', liste: 'Liste', nochmal: 'Nicht da', hot: 'HOTSALE', suche: 'Suche' }[back.split('/')[1]] || 'Start';
  $('#app').innerHTML = `
    <a class="back" href="${back}">‹ ${backName}</a>
    <div class="add" style="margin-top:4px"><input id="name" aria-label="Name" value="${esc(b.name)}" style="font-size:20px;font-weight:600"><button class="mic" id="nameMic" aria-label="Sprechen">🎤</button></div>
    <p class="sub" style="margin-top:6px">Nr. ${esc(b.nr)} · ${esc(s.strasse)}${v ? ' · heute ' + hm(v.ts) + ' Uhr' : ''}</p>
    <div class="grid2 marks">
      <button id="hot" class="hotbtn${isHot(b) ? ' on' : ''}">🔥 HOTSALE</button>
      ${Object.entries(KTYP).map(([k, l]) => `<button data-kt="${k}" class="k-${k}${ktypOf(b) === k ? ' on' : ''}">${l}</button>`).join('')}</div>
    ${isHot(b) ? `<div class="hotbox"><label for="hotNote">Was geht hier?</label>
      <div class="add" style="margin-top:0"><textarea id="hotNote" placeholder="Vertrag läuft im März aus, will Glasfaser">${esc(b.hotNote || '')}</textarea><button class="mic" id="hotMic" aria-label="Sprechen">🎤</button></div></div>` : ''}
    ${b.followUp && f.date <= today() ? `<div class="card due" style="margin-top:12px"><b>Wie ist der Eintrag „${apptName(f)} ${apptWhen(f)}“ ausgegangen?</b>
      ${resultChoices(f).map(([k, l, c]) => `<button class="full ${c}" data-res="${k}" style="margin-top:8px">${l}</button>`).join('')}</div>` : ''}
    <h2>Wie weit bist du heute gekommen?</h2>
    <div class="grid2 steps">${LEVELS.map((l, i) => `<button data-lv="${i}" class="${v && v.level === i ? 'on' : ''} ${i === 4 ? 'win' : ''}" ${i === 4 ? 'style="grid-column:span 2"' : ''}>${l}</button>`).join('')}</div>
    ${b.visits.some(x => x.level === 4) || b.products.length ? `<h2>Verträge</h2><div class="card">
      ${b.products.length ? b.products.map(p => `<div class="row" style="cursor:default"><span>${esc(p)}</span><b>${qtyOf(b, p)}×</b></div>`).join('') : '<p class="muted" style="margin:2px 2px 8px">Noch keine Verträge eingetragen. Zählt als ein Vertrag.</p>'}
      <button class="full${b.products.length ? '' : ' enter'}" id="deals" style="margin-top:8px">${b.products.length ? `Verträge ändern · zusammen ${contractSum(b)}` : 'Verträge eintragen'}</button></div>` : ''}
    <h2>Ergebnis</h2>
    <div class="grid2 outs">${Object.entries(OUTCOMES).map(([k, l]) => `<button data-out="${k}" class="${(k === 'termin' || k === 'wv') ? (f.type === k ? 'on' : '') : (b.outcome === k ? 'on' : '')}">${l}</button>`).join('')}</div>
    ${b.followUp ? `<div class="card" style="margin-top:10px">${f.after ? '<p class="muted" style="margin:0 0 4px">Termin mit Kunde nach Abschluss · im Kalender lila</p>' : ''}
      <div class="grid2"><div><label for="fuDate">Datum</label><input type="date" id="fuDate" value="${f.date || ''}"></div>
      <div><label for="fuTime">Uhrzeit</label><input type="time" id="fuTime" value="${f.time || ''}"></div></div>
      <button class="full" id="ics" style="margin-top:10px">${!f.gcal ? '📅 In Google Kalender eintragen' : f.gcalDirty ? '📅 Im Google Kalender ändern' : '✓ Im Google Kalender · neu senden'}</button>
      <button class="full" id="fuDone" style="margin-top:8px">${apptName(f)} abhaken oder löschen …</button></div>` : ''}
    <h2>Bemerkung</h2>
    <div class="add" style="margin-top:0"><textarea id="note" placeholder="Ehemann ab 17 Uhr da">${esc(b.note)}</textarea><button class="mic" id="noteMic" aria-label="Sprechen">🎤</button></div>
    ${(b.history || []).length ? `<h2>Termin-Verlauf</h2><div class="card">${[...b.history].reverse().map(a => `<div class="row" style="cursor:default"><div class="l"><div>${apptName(a)} ${wd(a.date)} ${apptWhen(a)}</div>
      <div class="s">vereinbart ${deShort(ymd(a.made))} · abgehakt ${deShort(ymd(a.resolved))}</div></div><span class="pill ${RES_CLS[a.result] || ''}">${RESULTS[a.result] || ''}</span></div>`).join('')}</div>` : ''}
    ${b.visits.length ? `<h2>Besuche</h2><div class="card">${[...b.visits].reverse().map(x => `<div class="row" style="cursor:default"><span>${wd(ymd(x.ts))} ${deShort(ymd(x.ts))} · ${hm(x.ts)} Uhr</span><span class="pill">${LEVELS[x.level]}</span></div>`).join('')}</div>` : ''}
    <a class="btn prim" href="${back}" style="margin-top:16px">✓ Fertig</a>
    <button class="full del" id="delBell" style="margin-top:16px">Klingel löschen</button>`;

  const upd = (fn, rerender = true) => { fn(); save(); if (rerender) { ui.keepScroll = scrollY; viewBell(id); } };
  $('#name').onchange = e => upd(() => b.name = e.target.value.trim() || b.name, false);
  $('#note').oninput = e => upd(() => b.note = e.target.value, false);
  $('#hot').onclick = () => upd(() => b.hot = !isHot(b));
  document.querySelectorAll('[data-kt]').forEach(x => x.onclick = () => upd(() => b.ktyp = ktypOf(b) === x.dataset.kt ? '' : x.dataset.kt));
  if ($('#hotNote')) { $('#hotNote').oninput = e => upd(() => b.hotNote = e.target.value, false); setupMic($('#hotMic'), $('#hotNote')); }
  const finish = x => { upd(() => finishAppt(b, x)); if (x === 'abschluss') askDeals(); };
  document.querySelectorAll('[data-res]').forEach(x => x.onclick = () => finish(x.dataset.res));
  const askDone = async () => { const x = await askResult(b); if (x) finish(x); };
  if ($('#fuDone')) $('#fuDone').onclick = askDone;
  setupMic($('#nameMic'), $('#name'));
  setupMic($('#noteMic'), $('#note'));
  document.querySelectorAll('[data-lv]').forEach(btn => btn.onclick = () => { upd(() => {
    const lv = +btn.dataset.lv;
    const cur = todayVisit(b);
    if (cur && cur.level === lv) { b.visits = b.visits.filter(x => x !== cur); }
    else if (cur) cur.level = lv;
    else b.visits.push({ ts: Date.now(), level: lv });
    b.closed = b.visits.some(x => x.level === 4) || b.outcome === 'kein' || b.outcome === 'nie';
    if (lv === 4 && todayVisit(b)?.level === 4 && b.followUp && !b.followUp.after) resolveAppt(b, 'abschluss');
    if (todayVisit(b)?.level !== 4) reopenAppt(b, 'abschluss');
  }); if (+btn.dataset.lv === 4 && todayVisit(b)?.level === 4) askDeals(); });
  const askDeals = async () => { await editDeals(b); ui.keepScroll = scrollY; if (location.hash === '#/k/' + id) viewBell(id); };
  if ($('#deals')) $('#deals').onclick = askDeals;
  document.querySelectorAll('[data-out]').forEach(btn => btn.onclick = () => b.followUp && b.followUp.type === btn.dataset.out ? askDone() : upd(() => {
    const k = btn.dataset.out;
    if (k === 'termin' || k === 'wv') {
      // Termin war schon und wird zur Wiedervorlage: der Termin bleibt im Verlauf
      if (k === 'wv' && b.followUp && b.followUp.date <= today()) resolveAppt(b, 'wv');
      const d = new Date(); d.setDate(d.getDate() + (k === 'termin' ? 1 : 7));
      const old = b.followUp || {};
      b.followUp = { type: k, date: old.date || ymd(d), time: old.time || '', gcal: old.gcal, gcalDirty: !!old.gcal, made: old.made || Date.now() };
      b.outcome = null; b.closed = b.visits.some(x => x.level === 4);
      b.followUp.after = b.closed;
      if (!todayVisit(b)) b.visits.push({ ts: Date.now(), level: 1 });
    } else {
      b.outcome = b.outcome === k ? null : k;
      b.outcomeTs = b.outcome ? Date.now() : null;
      if (!b.outcome) reopenAppt(b, 'kein');
      if (b.outcome) { resolveAppt(b, 'kein'); if (!todayVisit(b)) b.visits.push({ ts: Date.now(), level: 1 }); }
      b.closed = !!b.outcome || b.visits.some(x => x.level === 4);
    }
  }));
  if ($('#fuDate')) {
    const dirty = () => { if (b.followUp.gcal) b.followUp.gcalDirty = true; };
    $('#fuDate').onchange = e => upd(() => { b.followUp.date = e.target.value || b.followUp.date; dirty(); });
    $('#fuTime').onchange = e => upd(() => { b.followUp.time = e.target.value; dirty(); });
    $('#ics').onclick = () => gcalSave(b, s);
  }
  $('#delBell').onclick = async () => {
    if (!await askSure('Sicher, dass Sie die Klingel löschen wollen?', `${b.name} mit allen Besuchen wird endgültig gelöscht. Das geht nicht rückgängig.`, 'Ja, Klingel löschen')) return;
    dropFollowUp(b);
    S.bells = S.bells.filter(x => x.id !== id); save(); go('#/s/' + s.id);
  };
  gcalPreload();
}
// Verträge auswählen: öffnet sich beim Tippen auf „Abschluss“, jede Änderung ist sofort gespeichert
function editDeals(b) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'modal';
    const count = p => b.products.includes(p) ? qtyOf(b, p) : 0;
    const kinds = PRODUCTS.flatMap(p => VARIANTS[p] || [p]);
    const list = [...new Set([...kinds, ...b.products])];
    const kindsOf = p => [...(b.products.includes(p) || old.has(p) ? [p] : []), ...VARIANTS[p]];
    const old = new Set(b.products.filter(p => VARIANTS[p]));
    const open = new Set(Object.keys(VARIANTS).filter(p => kindsOf(p).some(count)));
    const row = (p, sub) => `<div class="deal${count(p) ? ' on' : ''}${sub ? ' sub' : ''}"><span>${esc(VARIANTS[p] ? p + ' (ohne Angabe)' : p)}</span><span class="qty"><button data-q="-1" data-i="${list.indexOf(p)}" aria-label="${esc(p)} weniger" ${count(p) ? '' : 'disabled'}>−</button><b>${count(p)}</b><button data-q="1" data-i="${list.indexOf(p)}" aria-label="${esc(p)} mehr">+</button></span></div>`;
    const group = p => {
      const n = kindsOf(p).reduce((x, k) => x + count(k), 0);
      return `<button class="deal grp${n ? ' on' : ''}" data-g="${p}"><span>${p}</span><span>${n ? n + ' ' : ''}${open.has(p) ? '▾' : '▸'}</span></button>${open.has(p) ? kindsOf(p).map(k => row(k, true)).join('') : ''}`;
    };
    const rest = b.products.filter(p => !kinds.includes(p) && !VARIANTS[p]);
    const draw = () => {
      d.innerHTML = `<div class="box"><h3>Welche Verträge waren es?</h3><p class="muted" style="margin:0 0 4px">${esc(b.name)}: Tipp auf + bei jedem Vertrag.</p>
        ${PRODUCTS.map(p => VARIANTS[p] ? group(p) : row(p)).join('')}${rest.map(p => row(p)).join('')}
        <button class="prim" data-ok style="margin-top:12px">✓ Fertig${contractSum(b) ? ` · ${contractSum(b)} ${contractSum(b) === 1 ? 'Vertrag' : 'Verträge'}` : ''}</button></div>`;
      d.querySelectorAll('[data-q]').forEach(x => x.onclick = () => {
        const p = list[x.dataset.i], n = count(p) + +x.dataset.q, y = d.firstChild.scrollTop;
        b.products = n < 1 ? b.products.filter(z => z !== p) : b.products.includes(p) ? b.products : [...b.products, p];
        b.qty = { ...b.qty, [p]: n }; if (n < 2) delete b.qty[p];
        save(); draw(); d.firstChild.scrollTop = y;
      });
      d.querySelectorAll('[data-g]').forEach(x => x.onclick = () => {
        const y = d.firstChild.scrollTop, g = x.dataset.g;
        if (!open.delete(g)) open.add(g);
        draw(); d.firstChild.scrollTop = y;
        // Aufgeklappte Arten ganz ins Bild holen
        if (open.has(g)) [...d.querySelectorAll(`[data-g="${g}"] ~ .sub`)].slice(0, kindsOf(g).length).pop().scrollIntoView({ block: 'nearest' });
      });
      d.querySelector('[data-ok]').onclick = done;
    };
    const done = () => { d.remove(); window.removeEventListener('hashchange', done); res(); };
    window.addEventListener('hashchange', done);
    d.onclick = e => { if (e.target === d) done(); };
    draw(); document.body.appendChild(d);
  });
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
    <div class="seg">${[['termine', 'Termine'], ['hot', '🔥 Hot'], ['nochmal', 'Nicht da'], ['kontakte', 'Angetroffen']].map(([k, l]) => `<button data-lm="${k}" class="${ui.listMode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input id="q" type="search" placeholder="Name oder Straße suchen" value="${esc(ui.q || '')}" autocomplete="off">
    <div id="area"></div>
    <div id="lst" style="margin-top:10px"></div>`;
  document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => {
    ui.listMode = b.dataset.lm;
    history.replaceState(null, '', { nochmal: '#/nochmal', hot: '#/hot' }[ui.listMode] || '#/liste'); viewList();
  });
  $('#q').oninput = e => { ui.q = e.target.value; fillList(); };
  fillList();
}
// Gebiet wählen: Ort, bei mehreren Postleitzahlen auch die. Gibt die gefilterten Klingeln zurück.
function areaFilter(bs, hotList) {
  let ort = hotList ? ui.hotArea : ui.area ?? currentOrt();
  const count = (list, key) => list.reduce((m, b) => { const k = key(street(b.streetId)); m[k] = (m[k] || 0) + 1; return m; }, {});
  const orte = count(bs, ortOf);
  if (ort !== '*' && !(ort in orte)) orte[ort] = 0;
  const inOrt = ort === '*' ? bs : bs.filter(b => ortOf(street(b.streetId)) === ort);
  const plzs = ort === '*' ? {} : count(inOrt, s => s.plz || 'ohne PLZ');
  const showPlz = Object.keys(plzs).length > 1;
  const plz = showPlz && ui.plz in plzs ? ui.plz : '';
  const last = o => Math.max(0, ...S.streets.filter(s => ortOf(s) === o).map(s => s.lastUsed || 0));
  const names = Object.keys(orte).sort((a, b) => last(b) - last(a));
  $('#area').innerHTML = !bs.length ? '' : `<label>Gebiet</label><div class="chips">${names.map(o => `<button data-area="${esc(o)}" class="${o === ort ? 'on' : ''}">${esc(o)} (${orte[o]})</button>`).join('')}<button data-area="*" class="${ort === '*' ? 'on' : ''}">Alle (${bs.length})</button></div>
    ${showPlz ? `<div class="chips" style="margin-top:6px"><button data-plz="" class="${plz ? '' : 'on'}">Alle PLZ</button>${Object.keys(plzs).sort().map(z => `<button data-plz="${esc(z)}" class="${z === plz ? 'on' : ''}">${esc(z)} (${plzs[z]})</button>`).join('')}</div>` : ''}`;
  document.querySelectorAll('[data-area]').forEach(x => x.onclick = () => { ui[hotList ? 'hotArea' : 'area'] = x.dataset.area; ui.plz = ''; fillList(); });
  document.querySelectorAll('[data-plz]').forEach(x => x.onclick = () => { ui.plz = x.dataset.plz; fillList(); });
  return plz ? inOrt.filter(b => (street(b.streetId).plz || 'ohne PLZ') === plz) : inOrt;
}
const HOT_GROUPS = [['Noch nicht angetroffen', ['offen', 'nichtda']], ['Angetroffen', ['angetroffen']], ['Termin steht', ['termin']], ['Abschluss', ['abschluss']], ['Kein Interesse', ['kein']]];
// Ein Treffer mit Name, Marken, Adresse und Stand (HOTSALE-Liste und Suche)
function hitRow(b) {
  const s = street(b.streetId) || {}, [t, c] = bellStatus(b);
  return `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name)}</div>${tags(b)}
    <div class="s wrap">${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)}${info(b)}</div></div><span class="pill ${c}">${t}</span></div>`;
}
const byAddress = (x, y) => { const a = street(x.streetId) || {}, b = street(y.streetId) || {}; return natSort(ortOf(a) + '|' + a.strasse, ortOf(b) + '|' + b.strasse) || natSort(x.nr, y.nr); };

function fillList() {
  $('#area').innerHTML = '';
  const q = (ui.q || '').trim(), match = matcher(q);
  const hit = b => match(street(b.streetId), b);
  const until = addDays(today(), S.settings.soonDays || 7);
  const groups = {}; const order = [];
  const add = (k, html) => { if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(html); };
  if (ui.listMode === 'hot') {
    const list = areaFilter(S.bells.filter(b => isHot(b) && street(b.streetId) && hit(b)), true).sort(byAddress);
    HOT_GROUPS.forEach(([name, kinds]) => list.filter(b => kinds.includes(bellKind(b))).forEach(b => add(name, hitRow(b))));
  } else if (ui.listMode === 'nochmal') {
    // Alle Klingeln, an denen bisher nie jemand aufgemacht hat, nach Ort und Straße
    areaFilter(nochmal().filter(hit)).map(b => ({ b, s: street(b.streetId) }))
      .sort((x, y) => natSort(x.s.ort + '|' + x.s.strasse, y.s.ort + '|' + y.s.strasse) || natSort(x.b.nr, y.b.nr))
      .forEach(({ b, s }) => {
        const lv = lastVisit(b);
        const parts = [...new Set(b.visits.map(v => daypart(v.ts)))].sort().map(i => DAYPART[i]);
        add(s.strasse + ', ' + s.ort, `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">Nr. ${esc(b.nr)} · ${esc(b.name)}</div>${tags(b)}
          <div class="s" style="white-space:normal">zuletzt ${whenTxt(lv.ts)} · ${b.visits.length}× versucht (${parts.join(', ')})${info(b)}</div></div><span class="pill p-wa">Nicht da</span></div>`);
      });
  } else if (ui.listMode === 'kontakte') {
    const rows = [];
    S.bells.filter(hit).forEach(b => b.visits.forEach(v => { if (v.level >= 1) rows.push({ b, v }); }));
    rows.sort((x, y) => y.v.ts - x.v.ts);
    rows.forEach(({ b, v }) => {
      const s = street(b.streetId) || {}; const k = ymd(v.ts);
      const [st, cls] = v.level === 4 ? ['Abschluss', 'p-ok'] : [LEVELS[v.level], v.level === 3 ? 'p-bl' : ''];
      add(k === today() ? 'Heute' : wd(k) + ', ' + deDate(k), `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">${esc(b.name)}</div>${tags(b)}
        <div class="s">${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)} · ${hm(v.ts)} Uhr${info(b)}</div></div><span class="pill ${cls}">${st}</span></div>`);
    });
  } else {
    S.bells.filter(b => b.followUp && hit(b))
      .sort((x, y) => (x.followUp.date + (x.followUp.time || '99')).localeCompare(y.followUp.date + (y.followUp.time || '99')))
      .forEach(b => {
        const s = street(b.streetId) || {}, f = b.followUp;
        const far = f.date > until;
        add(far ? 'Später' : dayLabel(f.date), `<div class="row${hotCls(b)}" data-go="#/k/${b.id}"><div class="l"><div class="t">${far ? wd(f.date) + ' ' + deDate(f.date) + ' · ' : ''}${f.time ? f.time + ' · ' : ''}${esc(b.name)}</div>${tags(b)}
          <div class="s">${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)}${f.date < today() ? ' · ' + deShort(f.date) : ''}${info(b)}</div></div>
          <span class="pill ${f.after ? 'p-li' : f.type === 'termin' ? 'p-ac' : 'p-bl'}">${f.gcal ? '📅 ' : ''}${f.after ? 'Kunde' : f.type === 'termin' ? 'Termin' : 'WV'}</span></div>`);
      });
  }
  $('#lst').innerHTML = (order.length && ui.listMode === 'nochmal' ? '<p class="muted" style="margin:0 2px">Tipp: Versuch eine andere Tageszeit als beim letzten Mal.</p>' : '') + (order.length
    ? order.map(k => k === 'Später' ? `<details class="card" ${q || order.length === 1 ? 'open' : ''}><summary class="muted">Später (${groups[k].length})</summary>${groups[k].join('')}</details>` : `<h2${k === 'Überfällig' ? ' style="color:var(--ac)"' : ''}>${esc(k)}</h2><div class="card">${groups[k].join('')}</div>`).join('')
    : `<p class="muted">${q ? 'Nichts gefunden.' : ui.listMode === 'kontakte' ? 'Noch niemanden angetroffen.' : ui.listMode === 'hot' ? 'Noch kein HOTSALE. Öffne eine Klingel und tipp auf 🔥 HOTSALE.' : ui.listMode === 'nochmal' ? 'Hier ist niemand offen: Alle, bei denen du geklingelt hast, waren schon da.' : 'Keine offenen Termine.'}</p>`);
  bindGo();
}

// ---------- Suche über alles ----------
function viewSearch() {
  $('#app').innerHTML = `
    <h1>Suche</h1>
    <input id="sq" type="search" placeholder="Name, Straße, Nr. oder Ort" value="${esc(ui.sq)}" autocomplete="off">
    <div id="res" style="margin-top:10px"></div>`;
  $('#sq').oninput = e => { ui.sq = e.target.value; fillSearch(); };
  fillSearch();
  if (!ui.sq) $('#sq').focus();
}
function fillSearch() {
  const q = ui.sq.trim(), match = matcher(q), MAX = 100;
  if (!q) { $('#res').innerHTML = '<p class="muted">Zum Beispiel „Müller“ oder „Kaiserstr 12“. Bemerkungen werden mit durchsucht.</p>'; return; }
  const streets = S.streets.filter(s => match(s)).sort((a, b) => natSort(a.strasse, b.strasse));
  const bells = S.bells.filter(b => match(street(b.streetId), b)).sort((a, b) => !!isHot(b) - !!isHot(a) || byAddress(a, b));
  $('#res').innerHTML = (bells.length ? `<h2>Kunden (${bells.length})</h2><div class="card">${bells.slice(0, MAX).map(hitRow).join('')}</div>${bells.length > MAX ? `<p class="muted">Die ersten ${MAX}. Tipp mehr ein, um einzugrenzen.</p>` : ''}` : '')
    + (streets.length ? `<h2>Straßen</h2><div class="card">${streets.slice(0, MAX).map(s => `<div class="row" data-go="#/s/${s.id}"><div class="l"><div class="t">${esc(s.strasse)}</div><div class="s">${esc(s.plz)} ${esc(s.ort)}</div></div><span class="pill">›</span></div>`).join('')}</div>` : '')
    || '<p class="muted">Nichts gefunden.</p>';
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
// Reingekommen zählt von den Angetroffenen, alles andere von allen Türen
const stepPct = (c, i) => pct(c[i], c[i === 2 ? 1 : 0]);
// Verträge: jedes Produkt einer, mehrere vom selben stehen in b.qty
const qtyOf = (b, p) => (b.qty && b.qty[p]) || 1;
const contractSum = b => b.products.reduce((n, p) => n + qtyOf(b, p), 0);
const prodText = b => b.products.map(p => (qtyOf(b, p) > 1 ? qtyOf(b, p) + '× ' : '') + p).join(' + ');
// Verträge im Zeitraum. Ein Abschluss ohne eingetragenes Produkt zählt als ein Vertrag. Die Produkte stehen beim
// Kunden, nicht beim Besuch: Bei mehreren Abschluss-Tagen bekommt jeder frühere Tag einen, der letzte den Rest.
function contractsIn(bells, from, to) {
  return bells.reduce((sum, b) => {
    const wins = [...new Set(b.visits.filter(v => v.level === 4).map(v => ymd(v.ts)))].sort();
    const total = contractSum(b);
    return sum + wins.reduce((n, k, i) => n + (k < from || k > to ? 0 : i < wins.length - 1 ? 1 : Math.max(1, total - i)), 0);
  }, 0);
}
const avg = (contracts, deals) => deals ? 'Ø ' + (contracts / deals).toLocaleString('de-DE', { maximumFractionDigits: 1 }) : '–';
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
  const widths = [320, 280, 240, 200, 160];
  let y = 0, out = '';
  rows.forEach(i => {
    const w = widths[i], h = 50, x = (W - w) / 2;
    out += `<rect class="f${i}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
    const label = `${c[i]} ${(c[i] === 1 ? STEP_ONE : STEP_NAMES)[i]}${goals ? ` (${goals[i]})` : ''}`;
    const two = i && c[0];
    out += `<text class="f${i}" x="${W / 2}" y="${y + (two ? 22 : 30)}" text-anchor="middle" font-size="15" font-weight="${i === 4 ? 700 : 500}">${label}</text>`;
    if (two) out += `<text class="f${i}" x="${W / 2}" y="${y + 40}" text-anchor="middle" font-size="13">${stepPct(c, i)}</text>`;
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
  const contracts = contractsIn(S.bells, from, to);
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
      ${c[0] ? '<p class="muted" style="text-align:center">Prozent: Anteil an allen Türen (WE), „reingekommen“ an den Angetroffenen</p>' : ''}
      ${c[4] ? `<p style="text-align:center"><b>${contracts} ${contracts === 1 ? 'Vertrag' : 'Verträge'}</b> · ${avg(contracts, c[4])} pro Abschluss</p>` : ''}
      ${cmp(c[0], p && p[0], 'Türen')}${cmp(c[4], p && p[4], 'Abschlüsse')}${cmp(c[3], p && p[3], 'Beratungen')}</div>
    ${c[0] ? `<h2>Deine Quoten</h2><div class="card">
      ${rate(c[1], c[0], 'Tür geht auf')}${rate(c[2], c[1], 'Reingekommen')}${rate(c[3], c[2], 'Beratung daraus')}${rate(c[4], c[3], 'Abschluss aus Beratung')}</div>` : '<p class="muted">Noch keine Türen in diesem Zeitraum. Los geht\'s!</p>'}
    ${apptStats(from, to)}
    ${best && best.c[4] ? `<h2>Dein Rekord</h2><div class="card"><div class="row" data-go="#/druck/${best.k}"><span>${wd(best.k)} ${deDate(best.k)}</span><span class="pill p-ok">${best.c[4]} Abschl. · ${best.c[3]} Ber.</span></div></div>` : ''}
    <h2>Gebiet</h2><button class="full enter" data-go="#/gebiet">Gebiets-PDF für den Teamleiter</button>
    <h2>Tage und PDFs</h2>${dayArchive(m, days)}`;
  document.querySelectorAll('[data-month]').forEach(h => h.onclick = () => {
    const k = h.dataset.month; ui.months[k] = !(ui.months[k] ?? k === t.slice(0, 7)); const y = scrollY; viewStats(); window.scrollTo(0, y);
  });
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { ui.period = b.dataset.p; viewStats(); });
  bindGo();
}
const inRange = (ts, from, to) => { const k = ymd(ts); return k >= from && k <= to; };
// Termine im Zeitraum: wie viele vereinbart, und wie die abgehakten ausgegangen sind
function apptCounts(from, to) {
  const all = allAppts(), done = all.filter(({ a }) => a.resolved && inRange(a.resolved, from, to));
  const n = r => done.filter(({ a }) => a.result === r).length;
  return { made: all.filter(({ a }) => inRange(a.made, from, to)).length, done: done.length, open: all.filter(({ a }) => !a.resolved).length,
    res: ['abschluss', 'kein', 'ausgefallen', 'wv'].map(r => [r, n(r)]).filter(([r, x]) => x || r === 'abschluss' || r === 'kein') };
}
function apptStats(from, to) {
  const x = apptCounts(from, to);
  if (!x.made && !x.done && !x.open) return '';
  const row = (l, v, c = '') => `<div class="row" style="cursor:default"><span>${l}</span><span class="pill ${c}">${v}</span></div>`;
  return `<h2>Termine</h2><div class="card">${row('Neu vereinbart', x.made)}
    ${x.done ? x.res.map(([r, n]) => row('Termin → ' + RESULTS[r], `${n} · ${pct(n, x.done)}`, RES_CLS[r])).join('') : ''}
    <div class="row" data-go="#/liste"><span>Insgesamt noch offen</span><span class="pill">${x.open} ›</span></div></div>`;
}
// Kalenderwoche nach ISO
function isoWeek(k) {
  const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const j4 = new Date(d.getFullYear(), 0, 4, 12);
  return 1 + Math.round(((d - j4) / 864e5 - 3 + (j4.getDay() + 6) % 7) / 7);
}
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monthName = k => MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
const monthEnd = k => ymd(new Date(+k.slice(0, 4), +k.slice(5, 7), 0, 12));
const dayLine = (x, vt) => `${x[0]} WE · ${x[1]} angetr. (${pct(x[1], x[0])}) · ${x[3]} Ber. · ${x[4]} Abschl. (${pct(x[4], x[0])})${vt ? ` · ${vt} ${vt === 1 ? 'Vertrag' : 'Verträge'}` : ''}`;
// Alle Tage nach Monat und Woche sortiert, mit einem PDF pro Tag, Woche und Monat
function dayArchive(m, days) {
  if (!days.length) return '<div class="card"><p class="muted" style="margin:4px">Noch keine Tage.</p></div>';
  const sum = ks => countLevels(ks.flatMap(k => Object.values(m[k])));
  const group = (ks, key) => ks.reduce((g, k) => { const x = key(k); (g[x] = g[x] || []).push(k); return g; }, {});
  const months = group(days, k => k.slice(0, 7));
  return Object.keys(months).sort().reverse().map(mo => {
    const ks = months[mo], open = ui.months[mo] ?? mo === today().slice(0, 7);
    const weeks = group(ks, weekStart);
    return `<div class="ort"><div class="ohd" data-month="${mo}"><div class="l"><div class="t">${monthName(mo)}</div>
      <div class="s">${ks.length} ${ks.length === 1 ? 'Tag' : 'Tage'} · ${dayLine(sum(ks), contractsIn(S.bells, mo + '-01', monthEnd(mo)))}</div></div><span class="pill">${open ? '▾' : '▸'}</span></div>
      ${open ? `<div class="obd"><button class="full enter" data-go="#/bericht/${mo}-01/${monthEnd(mo)}" style="margin:10px 0">${monthName(mo)} als ein PDF</button>
      ${Object.keys(weeks).sort().reverse().map(w => `<div class="week"><div class="l"><b>KW ${isoWeek(w)}</b> <span class="muted">${deShort(w)} bis ${deShort(addDays(w, 6))}</span></div><button data-go="#/bericht/${w}/${addDays(w, 6)}">Woche PDF</button></div>
        ${weeks[w].map(k => `<div class="row" data-go="#/druck/${k}"><div class="l"><div class="t">${wd(k)} ${deDate(k)}</div><div class="s">${dayLine(countLevels(Object.values(m[k])), contractsIn(S.bells, k, k))}</div></div><span class="pill">PDF ›</span></div>`).join('')}`).join('')}</div>` : ''}</div>`;
  }).join('');
}
// Sammelbericht für Woche oder Monat: eine Zeile pro Tag, dazu Termine und Abschlüsse
function viewReport(from, to) {
  const m = dayLevels(), days = Object.keys(m).filter(k => k >= from && k <= to).sort();
  const c = countRange(from, to), x = apptCounts(from, to);
  const line = (l, n, a, z) => `<tr><td>${l}</td><td class="c">${n[0]}</td>${[1, 2, 3, 4].map(i => `<td class="c">${n[i]} <small>(${stepPct(n, i)})</small></td>`).join('')}<td class="c">${contractsIn(S.bells, a, z)}</td></tr>`;
  const who = b => { const s = street(b.streetId) || {}; return `<td>${esc(b.name)}</td><td>${esc(s.strasse)} ${esc(b.nr)}, ${esc(s.ort)}</td>`; };
  const appts = allAppts().filter(({ a }) => inRange(a.made, from, to) || (a.resolved && inRange(a.resolved, from, to))).sort((p, q) => (p.a.date + (p.a.time || '')).localeCompare(q.a.date + (q.a.time || '')));
  const wins = S.bells.flatMap(b => b.visits.filter(v => v.level === 4 && inRange(v.ts, from, to)).map(v => ({ b, v }))).sort((p, q) => p.v.ts - q.v.ts);
  const title = from.endsWith('-01') && to === monthEnd(from) ? monthName(from) : 'KW ' + isoWeek(from) + ' ' + addDays(from, 3).slice(0, 4);
  document.title = 'Laufliste ' + title;
  $('#app').innerHTML = `
    <a class="back noprint" href="#/stat">‹ Statistik</a>
    <div class="phead"><h1>${title}</h1><b>${deDate(from)} bis ${deDate(to)}</b></div>
    ${kpiTiles(c, contractsIn(S.bells, from, to))}
    <button class="prim noprint" style="margin-bottom:14px" data-print>Als PDF speichern / drucken</button>
    ${days.length ? `<div style="overflow-x:auto"><table class="print"><thead><tr><th>Tag</th>${STEP_NAMES.map(n => `<th class="c">${n}</th>`).join('')}<th class="c">Verträge</th></tr></thead><tbody>
      ${days.map(k => line(wd(k) + ' ' + deDate(k), countLevels(Object.values(m[k])), k, k)).join('')}${line('<b>Gesamt</b>', c, from, to)}</tbody></table></div>` : '<p class="muted">In diesem Zeitraum gibt es keine Einträge.</p>'}
    ${appts.length ? `<h2>Termine</h2><p class="sub">${x.made} vereinbart${x.done ? ' · ' + x.res.map(([r, n]) => `${n} ${RESULTS[r]} (${pct(n, x.done)})`).join(' · ') : ''}</p>
      <div style="overflow-x:auto"><table class="print"><thead><tr><th>Termin</th><th>Name</th><th>Adresse</th><th>vereinbart</th><th>Ergebnis</th></tr></thead><tbody>
      ${appts.map(({ b, a }) => `<tr><td>${apptWhen(a)}</td>${who(b)}<td>${deShort(ymd(a.made))}</td><td>${a.resolved ? RESULTS[a.result] + ' (' + deShort(ymd(a.resolved)) + ')' : 'noch offen'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${wins.length ? `<h2>Abschlüsse</h2><div style="overflow-x:auto"><table class="print"><thead><tr><th>Tag</th><th>Name</th><th>Adresse</th><th>Produkte</th></tr></thead><tbody>
      ${wins.map(({ b, v }) => `<tr><td>${deShort(ymd(v.ts))}</td>${who(b)}<td>${esc(prodText(b))}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
// Was an Tag k an dieser Klingel war, und was später daraus wurde
function dayRemarks(b, k, lv) {
  const rem = [];
  if (isHot(b) && b.hotNote) rem.push(b.hotNote);
  if (lv >= 0) rem.push(LEVELS[lv]);
  if (b.products.length && lv === 4) rem.push(prodText(b));
  let told = false; // Ergebnis steht schon beim Termin
  [...(b.history || []), ...(b.followUp ? [b.followUp] : [])].forEach(a => {
    const made = ymd(a.made), res = a.resolved && ymd(a.resolved);
    if (made !== k && res !== k && a.resolved) return;
    if (!a.resolved && made > k) return;
    const end = !a.resolved ? '' : ' → ' + RESULTS[a.result] + (res !== k ? ' (' + deShort(res) + ')' : '');
    if (a.result === 'kein') told = true;
    rem.push(apptName(a) + ' ' + apptWhen(a) + end);
  });
  if (b.outcome && !(told && b.outcome === 'kein')) {
    const o = b.outcomeTs && ymd(b.outcomeTs);
    rem.push((o && o > k ? 'später (' + deShort(o) + '): ' : '') + OUTCOMES[b.outcome]);
  }
  if (b.note) rem.push(b.note);
  return rem;
}
function rate(part, whole, word) {
  if (!whole) return '';
  const p = Math.round(part / whole * 100);
  const every = part ? whole / part : 0;
  const txt = !part ? '' : p >= 85 ? ' · fast jedes Mal' : every >= 1.5 ? ` · jede ${Math.round(every)}.` : '';
  return `<div class="row" style="cursor:default"><span>${word}</span><span class="pill">${p} %${txt}</span></div>`;
}

// ---------- Tagesliste zum Drucken / PDF ----------
// Kennzahlen als Kacheln, stehen in jedem PDF ganz oben
function kpiTiles(c, contracts) {
  const names = ['Türen (WE)', 'angetroffen', 'reingekommen', 'Beratungen', 'Abschlüsse'];
  return `<div class="tiles">${c.map((n, i) => `<div class="t${i}"><b>${n}</b><span>${names[i]}</span><small>${i ? stepPct(c, i) : '&nbsp;'}</small><i>${i ? (i === 2 ? 'der Angetroffenen' : 'der WE') : '&nbsp;'}</i></div>`).join('')}
    <div class="t4"><b>${contracts}</b><span>Verträge</span><small>${avg(contracts, c[4])}</small><i>pro Abschluss</i></div></div>`;
}
// Stand einer Klingel an Tag k: Text und Farbe
function dayState(b, k, lv) {
  if (lv === 4) return ['Abschluss', 'p-ok'];
  const a = [...(b.history || []), ...(b.followUp ? [b.followUp] : [])].filter(x => (x.resolved && ymd(x.resolved) === k) || ymd(x.made) === k).pop();
  if (a) {
    const res = a.resolved && ymd(a.resolved);
    return [apptName(a) + ' ' + apptWhen(a) + (res ? ' → ' + RESULTS[a.result] + (res !== k ? ' (' + deShort(res) + ')' : '') : ''), res ? RES_CLS[a.result] : 'p-bl'];
  }
  if (b.outcome && !(b.outcomeTs && ymd(b.outcomeTs) > k)) return [OUTCOMES[b.outcome], b.outcome === 'nie' ? 'p-dk' : 'p-ac'];
  return lv >= 0 ? [LEVELS[lv], lv ? '' : 'p-wa'] : ['', ''];
}
// Kundentabelle einer Straße; when(x) füllt die Zeit-Spalte
function streetTable(title, sub, list, head, when) {
  const row = x => `<tr class="${hotCls(x.b).trim()}"><td class="nr">${esc(x.b.nr)}</td><td><b>${esc(x.b.name)}</b> ${tags(x.b)}</td><td class="c">${when(x)}</td>
    <td><span class="pill ${x.cls}">${esc(x.st)}</span></td><td>${esc(x.rem.join(' · '))}</td></tr>`;
  return `<div class="tbl" tabindex="0"><table class="print day"><colgroup><col style="width:9%"><col style="width:25%"><col style="width:${head === 'Uhrzeit' ? 10 : 13}%"><col style="width:21%"><col></colgroup>
    <thead><tr class="cap"><th colspan="5">${esc(title)} <small>${esc(sub)}</small></th></tr><tr><th>Nr.</th><th>Name</th><th class="c">${head}</th><th>Stand</th><th>Bemerkung</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`;
}
const topList = top => top.length ? `<h2>Wichtig</h2><ul class="top">${top.map(x => `<li><b>${esc(x.b.name)}</b>, ${esc(x.s.strasse)} ${esc(x.b.nr)} ${tags(x.b)}<span class="pill ${x.cls}">${esc(x.st)}</span>${x.rem.length ? ' ' + esc(x.rem.join(' · ')) : ''}</li>`).join('')}</ul>` : '';
const countPills = count => `<p class="counts">${Object.entries(count).sort((a, b) => b[1].n - a[1].n).map(([l, x]) => `<span class="pill ${x.cls}">${x.n} × ${esc(l)}</span>`).join(' ')}</p>`;
function viewPrint(k) {
  const m = dayLevels()[k] || {};
  // Auch Klingeln, an denen an dem Tag nur ein Termin abgehakt wurde
  const ids = [...new Set([...Object.keys(m), ...S.bells.filter(b => (b.history || []).some(a => ymd(a.resolved) === k)).map(b => b.id)])];
  const c = countLevels(Object.values(m));
  const rows = ids.map(bell).filter(b => b && street(b.streetId)).map(b => {
    const ts = b.visits.filter(v => ymd(v.ts) === k), lv = Math.max(...ts.map(v => v.level));
    const [st, cls] = dayState(b, k, lv);
    // Was schon im Stand steht, nicht in der Bemerkung wiederholen
    const rem = dayRemarks(b, k, lv).filter(x => x !== st && !(x === LEVELS[1] && st));
    return { b, s: street(b.streetId), times: ts.map(v => v.ts), st, cls, rem };
  });
  const times = rows.flatMap(x => x.times).sort((a, b) => a - b);
  const first = list => Math.min(...list.flatMap(x => x.times), Infinity);
  const groups = Object.values(rows.reduce((g, x) => { (g[x.s.id] = g[x.s.id] || []).push(x); return g; }, {})).sort((a, b) => first(a) - first(b) || 0);
  const orte = [...new Set(groups.map(g => ortOf(g[0].s)))];
  const count = {};
  rows.forEach(x => { const key = x.cls === 'p-bl' ? 'Termin / Wiedervorlage' : x.st; if (key) (count[key] = count[key] || { n: 0, cls: x.cls }).n++; });
  const blocks = groups.map(g => {
    g.sort((x, y) => natSort(x.b.nr, y.b.nr));
    const met = g.filter(x => m[x.b.id] >= 1).length;
    return streetTable(g[0].s.strasse, `${ortOf(g[0].s)} · ${g.length} ${g.length === 1 ? 'Klingel' : 'Klingeln'} · ${met} angetroffen`, g, 'Uhrzeit', x => x.times.map(hm).join(', '));
  }).join('');
  // Das Wichtigste vorweg: HOTSALE, Termine und Abschlüsse des Tages
  const top = rows.filter(x => isHot(x.b) || ['p-bl', 'p-ok'].includes(x.cls));
  document.title = `Laufliste ${deDate(k)}${orte.length ? ' ' + orte.join(', ') : ''}`; // wird der Dateiname vom PDF
  $('#app').innerHTML = `
    <a class="back noprint" href="#/stat">‹ Statistik</a>
    <div class="phead"><h1>Tages-Laufliste</h1><b>${wd(k)}, ${deDate(k)}</b></div>
    <p class="sub">${esc(orte.join(', '))}${groups.length ? ` · ${groups.length} ${groups.length === 1 ? 'Straße' : 'Straßen'}` : ''}${times.length ? ` · ${hm(times[0])} bis ${hm(times[times.length - 1])} Uhr` : ''}</p>
    ${kpiTiles(c, contractsIn(S.bells, k, k))}
    ${countPills(count)}
    <button class="prim noprint" data-print>Als PDF speichern / drucken</button>
    <p class="muted noprint">Im Druckfenster „Als PDF sichern“ bzw. „Teilen“ wählen.</p>
    ${topList(top)}
    ${blocks || '<p class="muted">An diesem Tag gibt es keine Einträge.</p>'}`;
}

// ---------- Gebiets-Auswertung (für den Teamleiter): jede Klingel zählt einmal ----------
// Dieselbe Person an anderen Tagen neu eingetragen (gleiche Adresse, gleicher Name) wird zusammengefasst.
// Am selben Tag zweimal derselbe Name sind zwei Klingeln.
function mergeUnits(bells) {
  const units = [];
  const byKey = {};
  bells.forEach(b => {
    const s = street(b.streetId), key = [ortOf(s), s.strasse, b.nr, b.name].map(x => norm(x).trim()).join('|');
    const days = new Set(b.visits.map(v => ymd(v.ts)));
    const hit = (byKey[key] = byKey[key] || []).find(u => !u.visits.some(v => days.has(ymd(v.ts))));
    if (!hit) { const u = { ...b, parts: [b], visits: [...b.visits], history: [...(b.history || [])] }; byKey[key].push(u); units.push(u); return; }
    const end = x => Math.max(0, ...x.visits.map(v => v.ts)), newer = end(b) >= end(hit) ? b : hit, older = newer === b ? hit : b;
    const qty = {};
    hit.parts.push(b);
    hit.parts.forEach(x => x.products.forEach(p => qty[p] = (qty[p] || 0) + qtyOf(x, p)));
    Object.assign(hit, {
      qty,
      visits: [...hit.visits, ...b.visits].sort((x, y) => x.ts - y.ts), history: [...hit.history, ...(b.history || [])].sort((x, y) => x.resolved - y.resolved),
      followUp: newer.followUp || older.followUp, outcome: newer.outcome || (newer.followUp ? null : older.outcome), outcomeTs: newer.outcome ? newer.outcomeTs : older.outcomeTs,
      products: [...new Set([...hit.products, ...b.products])], note: [...new Set([hit.note, b.note].filter(Boolean))].join(' · '),
      hot: isHot(hit) || isHot(b), hotNote: newer.hotNote || older.hotNote, ktyp: ktypOf(newer) || ktypOf(older)
    });
  });
  return units;
}
// Letzter Stand bis zum Tag „to“
function stateUntil(b, lv, to) {
  if (lv === 4) return ['Abschluss', 'p-ok'];
  const by = ts => !ts || ymd(ts) <= to;
  const last = (b.history || []).filter(a => by(a.resolved)).pop();
  if (b.followUp && by(b.followUp.made)) return [apptName(b.followUp) + ' ' + apptWhen(b.followUp), 'p-bl'];
  if (b.outcome && by(b.outcomeTs)) return last && last.result === 'kein' && b.outcome === 'kein' ? [apptName(last) + ' → kein Abschluss', 'p-ac'] : [OUTCOMES[b.outcome], b.outcome === 'nie' ? 'p-dk' : 'p-ac'];
  if (last && last.result === 'ausgefallen') return [apptName(last) + ' nicht stattgefunden', 'p-wa'];
  return [LEVELS[Math.max(lv, 0)], lv > 0 ? '' : 'p-wa'];
}
function areaReport(streets, from, to) {
  const ids = new Set(streets.map(s => s.id));
  const units = mergeUnits(S.bells.filter(b => ids.has(b.streetId))).map(b => {
    const vs = b.visits.filter(v => inRange(v.ts, from, to));
    if (!vs.length) return null;
    const lv = Math.max(...vs.map(v => v.level)), [st, cls] = stateUntil(b, lv, to);
    const rem = [];
    if (b.hot && b.hotNote) rem.push(b.hotNote);
    if (lv > 1 && st !== LEVELS[lv]) rem.push(LEVELS[lv]);
    if (lv === 4 && b.products.length) rem.push(prodText(b));
    if (b.note) rem.push(b.note);
    return { b, s: street(b.streetId), vs, lv, st, cls, rem };
  }).filter(Boolean);
  const appts = units.flatMap(x => [...(x.b.history || []), ...(x.b.followUp ? [x.b.followUp] : [])]).filter(a => a.type === 'termin' && !a.after && inRange(a.made, from, to)).length;
  return { units, appts, c: countLevels(units.map(x => x.lv)), rings: units.reduce((n, x) => n + x.vs.length, 0) };
}
function viewArea() {
  const orte = [...new Set(S.streets.map(ortOf))].sort(natSort);
  if (!orte.length) { $('#app').innerHTML = '<a class="back" href="#/stat">‹ Statistik</a><h1>Gebiets-PDF</h1><p class="muted">Noch keine Straße eingetragen.</p>'; return; }
  const R = ui.rep = ui.rep && orte.includes(ui.rep.ort) ? ui.rep : { ort: currentOrt(), off: new Set(), list: true };
  const all = S.streets.filter(s => ortOf(s) === R.ort).sort((a, b) => natSort(a.strasse, b.strasse));
  // Vorschlag: vom ersten bis zum letzten Tag in diesem Gebiet
  const allIds = new Set(all.map(s => s.id));
  const days = S.bells.filter(b => allIds.has(b.streetId)).flatMap(b => b.visits.map(v => ymd(v.ts))).sort();
  const from = R.from || days[0] || today(), to = R.to || days[days.length - 1] || today();
  const streets = all.filter(s => !R.off.has(s.id));
  const { units, appts, c, rings } = areaReport(streets, from, to);
  const count = {};
  units.forEach(x => { const key = x.cls === 'p-bl' ? 'Termin / Wiedervorlage' : x.st; (count[key] = count[key] || { n: 0, cls: x.cls }).n++; });
  const groups = Object.values(units.reduce((g, x) => { const k = norm(x.s.strasse); (g[k] = g[k] || []).push(x); return g; }, {})).sort((a, b) => natSort(a[0].s.strasse, b[0].s.strasse));
  groups.forEach(g => g.sort((x, y) => natSort(x.b.nr, y.b.nr)));
  const deals = (list, a = from, z = to) => contractsIn(list.flatMap(x => x.b.parts), a, z);
  const cells = (n, vt) => `<td class="c">${n[0]}</td>${[1, 2, 3, 4].map(i => `<td class="c">${n[i]} <small>(${stepPct(n, i)})</small></td>`).join('')}<td class="c">${vt}</td>`;
  const head = first => `<thead><tr><th>${first}</th><th class="c">WE</th>${STEP_NAMES.slice(1).map(n => `<th class="c">${n}</th>`).join('')}<th class="c">Verträge</th></tr></thead>`;
  const perDay = {};
  units.forEach(x => x.vs.forEach(v => { const k = ymd(v.ts), d = perDay[k] = perDay[k] || new Map(); d.set(x.b.id, Math.max(d.get(x.b.id) ?? 0, v.level)); }));
  const dayKeys = Object.keys(perDay).sort();
  document.title = `Gebiet ${R.ort} ${deDate(from)} bis ${deDate(to)}`;
  $('#app').innerHTML = `
    <a class="back noprint" href="#/stat">‹ Statistik</a>
    <div class="card noprint"><b>Gebiets-PDF erstellen</b>
      <label for="rOrt">Gebiet</label><select id="rOrt">${orte.map(o => `<option ${o === R.ort ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <div class="grid2"><div><label for="rFrom">Von</label><input type="date" id="rFrom" value="${from}"></div><div><label for="rTo">Bis</label><input type="date" id="rTo" value="${to}"></div></div>
      ${all.length > 1 ? `<details ${R.pick ? 'open' : ''} id="rPick"><summary class="muted" style="padding:12px 0 6px">Straßen: ${streets.length === all.length ? 'alle ' + all.length : streets.length + ' von ' + all.length}</summary>
        ${all.map(s => `<label class="chk"><input type="checkbox" data-st="${s.id}" ${R.off.has(s.id) ? '' : 'checked'}> ${esc(s.strasse)}</label>`).join('')}</details>` : ''}
      <label class="chk"><input type="checkbox" id="rList" ${R.list ? 'checked' : ''}> Kundenliste mit Namen anhängen</label>
      <button class="prim" style="margin-top:10px" data-print>Als PDF speichern / drucken</button></div>
    <div class="phead"><h1>Gebiet ${esc(R.ort)}</h1><b>${from === to ? deDate(from) : deDate(from) + ' bis ' + deDate(to)}</b></div>
    ${units.length ? `<p class="sub">${units.length} ${units.length === 1 ? 'Wohneinheit' : 'Wohneinheiten'} · ${rings}-mal geklingelt · ${groups.length} ${groups.length === 1 ? 'Straße' : 'Straßen'} · ${dayKeys.length} ${dayKeys.length === 1 ? 'Tag' : 'Tage'} · ${appts} ${appts === 1 ? 'Termin' : 'Termine'} vereinbart</p>
    ${kpiTiles(c, deals(units))}${countPills(count)}
    ${topList(units.filter(x => isHot(x.b) || ['p-bl', 'p-ok'].includes(x.cls)))}
    <h2>Nach Straße</h2><div class="tbl" tabindex="0"><table class="print sum">${head('Straße')}<tbody>${groups.map(g => `<tr><td>${esc(g[0].s.strasse)}</td>${cells(countLevels(g.map(x => x.lv)), deals(g))}</tr>`).join('')}<tr class="total"><td>Gesamt</td>${cells(c, deals(units))}</tr></tbody></table></div>
    ${dayKeys.length > 1 ? `<h2>Nach Tag</h2><div class="tbl" tabindex="0"><table class="print sum">${head('Tag')}<tbody>${dayKeys.map(k => `<tr><td>${wd(k)} ${deDate(k)}</td>${cells(countLevels([...perDay[k].values()]), deals(units, k, k))}</tr>`).join('')}</tbody></table></div>
      <p class="muted">Wer an mehreren Tagen besucht wurde, steht hier bei jedem Tag. In der Gesamtauswertung zählt jede Wohneinheit nur einmal.</p>` : ''}
    ${R.list ? groups.map(g => streetTable(g[0].s.strasse, `${g.length} WE · ${g.filter(x => x.lv >= 1).length} angetroffen`, g, 'Besuche', x => (x.vs.length > 1 ? x.vs.length + '×, ' : '') + deShort(ymd(Math.max(...x.vs.map(v => v.ts)))))).join('') : ''}` : '<p class="muted">In diesem Zeitraum gibt es hier keine Einträge.</p>'}`;
  const redo = () => { const y = scrollY; viewArea(); window.scrollTo(0, y); };
  $('#rOrt').onchange = e => { ui.rep = { ort: e.target.value, off: new Set(), list: R.list }; redo(); };
  const setDates = () => { const a = $('#rFrom').value || from, z = $('#rTo').value || to; [R.from, R.to] = a <= z ? [a, z] : [z, a]; redo(); };
  $('#rFrom').onchange = setDates; $('#rTo').onchange = setDates;
  $('#rList').onchange = e => { R.list = e.target.checked; redo(); };
  if ($('#rPick')) $('#rPick').ontoggle = e => R.pick = e.target.open;
  document.querySelectorAll('[data-st]').forEach(x => x.onchange = () => { x.checked ? R.off.delete(x.dataset.st) : R.off.add(x.dataset.st); redo(); });
}

// ---------- Einstellungen ----------
function viewSettings() {
  const g = S.settings;
  const copies = Object.keys(localStorage).map(k => [k, k === COPY_V5 ? 'Stand vor Version 6' : k === COPY_IMPORT ? 'Stand vor dem letzten Laden' : k.startsWith(COPY_BAD) ? 'Unlesbare alte Daten' : '']).filter(x => x[1]);
  $('#app').innerHTML = `
    <h1>Mehr</h1>
    <h2>Aussehen</h2>
    <div class="seg">${[['hell', '☀️ Hell'], ['dunkel', '🌙 Dunkel'], ['auto', 'Wie Handy']].map(([k, l]) => `<button data-theme-set="${k}" class="${(g.theme || 'hell') === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <h2>„Demnächst“ zeigt Termine der nächsten</h2>
    <div class="seg">${[7, 14, 30].map(n => `<button data-soon="${n}" class="${(g.soonDays || 7) === n ? 'on' : ''}">${n} Tage</button>`).join('')}</div>
    <h2>Ziele</h2>
    <div class="card">
      <label style="display:flex;align-items:center;gap:10px;color:var(--tx);margin:0"><input type="checkbox" id="goalsOn" style="width:auto" ${g.goalsOn ? 'checked' : ''}> Ziele im Trichter zeigen</label>
      ${g.goalsOn ? `<div class="grid3" style="margin-top:8px">${STEP_NAMES.map((n, i) => `<div><label for="goal${i}">${n}</label><input id="goal${i}" type="number" inputmode="numeric" min="0" data-goal="${i}" value="${g.goals[i]}"></div>`).join('')}</div>` : '<p class="muted">Aus. Schalt sie ein, wenn du so weit bist.</p>'}
    </div>
    <h2>Google Kalender</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">${gcalId() ? 'Verbunden: Termine gehen direkt in deinen Google Kalender, in Rot.' : 'Noch nicht eingerichtet. Bis dahin öffnet „In Google Kalender eintragen“ den Kalender mit dem fertigen Termin, du tippst nur auf Speichern (Farbe dann von Hand).'}</p>
      <label for="gcid">Client-ID</label><input id="gcid" value="${esc(g.gClientId || '')}" placeholder="123…apps.googleusercontent.com" autocomplete="off">
      <div class="grid2" style="margin-top:8px"><button id="gsave" class="enter">Speichern</button><button id="gtest">Verbindung testen</button></div>
      <p class="muted" style="margin-bottom:0">Name, Adresse und Bemerkung des Termins landen dabei in deinem Google Kalender.</p>
    </div>
    <h2>Sicherung</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">Deine Daten liegen nur auf diesem Handy. Speicher ab und zu eine Sicherung, falls das Handy verloren geht. In der Datei stehen Namen und Adressen lesbar, bewahr sie sicher auf.${g.lastBackup ? ' Letzte Sicherung: ' + deDate(ymd(g.lastBackup)) + '.' : ''}</p>
      <div class="grid2"><button id="exp">Sicherung speichern</button><button id="imp">Sicherung laden</button></div>
      ${copies.map(([k, l]) => `<button class="full" data-copy="${esc(k)}" style="margin-top:8px">${l} als Datei speichern</button><button class="full del" data-copy-del="${esc(k)}" style="margin-top:4px">${l} löschen</button>`).join('')}
      <input type="file" id="impFile" accept="application/json,.json" style="display:none">
    </div>
    <h2>Datenschutz</h2>
    <div class="card">
      <div class="row" data-go="#/alt"><div class="l"><div class="t">Alte Einträge löschen</div></div><span class="pill">›</span></div>
      <div class="row" data-go="#/datenschutz"><div class="l"><div class="t">Datenschutzerklärung</div></div><span class="pill">›</span></div>
      <div class="row" data-go="#/impressum"><div class="l"><div class="t">Impressum</div></div><span class="pill">›</span></div>
    </div>
    <h2>So funktioniert's</h2>
    <div class="card muted">
      <p style="margin-top:0">📍 <b>Hier starten</b> erkennt die Straße und lädt die Hausnummern aus OpenStreetMap. Dafür gehen dein Standort und die Straße an OpenStreetMap-Dienste, keine Namen.</p>
      <p>🔔 Pro Haus <b>+ Klingel</b>, Namen eintippen oder einsprechen, dann antippen, wie weit du gekommen bist. In der Straße steht jedes Haus in einer Zeile mit dem Stand, antippen klappt es auf. Oben eine Nummer eingeben springt direkt hin oder legt sie neu an.</p>
      <p>📄 <b>Gebiets-PDF</b> (Statistik): Gebiet und Zeitraum wählen, jede Wohneinheit zählt nur einmal.</p>
      <p>🚪 <b>Tür-Modus</b> (in der Straße): Nummer für Nummer, ein Tipp pro Tür, springt selbst weiter. Vertippt? „Rückgängig“ antippen.</p>
      <p>🔁 <b>Nochmal klingeln</b> (Start oder Liste) zeigt alle, die nicht da waren, in dem Ort, in dem du zuletzt warst. Andere Orte kannst du oben antippen.</p>
      <p>🔥 <b>HOTSALE</b> markierst du in der Klingel und schreibst dazu, was geht. Alle zusammen stehen unter Liste.</p>
      <p>✓ <b>Termin abhaken</b>: Abschluss, kein Abschluss oder nicht stattgefunden. Das steht dann in Statistik und PDF.</p>
      <p style="margin-bottom:0">📅 Termine und Wiedervorlagen tauchen am Tag selbst oben unter „Heute fällig“ auf.</p>
    </div>
    <p class="muted" style="text-align:center">Laufliste · Version 6.2</p>`;
  bindGo();
  document.querySelectorAll('[data-theme-set]').forEach(x => x.onclick = () => { g.theme = x.dataset.themeSet; save(); applyTheme(); viewSettings(); });
  document.querySelectorAll('[data-soon]').forEach(x => x.onclick = () => { g.soonDays = +x.dataset.soon; save(); viewSettings(); });
  document.querySelectorAll('[data-copy]').forEach(x => x.onclick = () => download(localStorage.getItem(x.dataset.copy), x.dataset.copy + '.json'));
  $('#gsave').onclick = () => { g.gClientId = $('#gcid').value.trim(); save(); gcalPreload(); toast(g.gClientId ? 'Gespeichert' : 'Entfernt'); viewSettings(); };
  $('#gtest').onclick = async () => {
    if (!gcalId()) { toast('Erst die Client-ID speichern.'); return; }
    try { const r = await gcalFetch(GCAL_API + '?maxResults=1'); toast(r.ok ? 'Google Kalender verbunden' : 'Fehler ' + r.status); }
    catch (e) { toast(e.message); }
  };
  gcalPreload();
  $('#goalsOn').onchange = e => { g.goalsOn = e.target.checked; save(); viewSettings(); };
  document.querySelectorAll('[data-goal]').forEach(i => i.onchange = () => { g.goals[+i.dataset.goal] = Math.max(0, +i.value || 0); save(); });
  $('#exp').onclick = () => { saveBackup(); viewSettings(); };
  document.querySelectorAll('[data-copy-del]').forEach(x => x.onclick = async () => {
    if (!await askSure('Sicher, dass Sie diese Kopie löschen wollen?', 'Deine aktuellen Einträge bleiben, wie sie sind. Nur die alte Kopie wird endgültig gelöscht.', 'Ja, Kopie löschen')) return;
    localStorage.removeItem(x.dataset.copyDel); toast('Kopie gelöscht'); viewSettings();
  });
  $('#imp').onclick = () => $('#impFile').click();
  $('#impFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!validBackup(d)) throw 0;
      if (!await askSure('Sicher, dass Sie die Sicherung laden wollen?', 'Die jetzigen Daten auf diesem Handy werden dabei ersetzt. Speicher vorher eine Sicherung, wenn du unsicher bist.', 'Ja, Sicherung laden')) return;
      if (S.bells.length && !keepCopy(COPY_IMPORT, JSON.stringify(S)) && !await askSure('Kein Platz für eine Kopie der jetzigen Daten', 'Wenn du weitermachst, sind die jetzigen Daten weg. Brich ab und speichere vorher eine Sicherung.', 'Trotzdem laden')) return;
      S = d; S.settings = { goalsOn: false, goals: [60, 30, 15, 5, 2], ...S.settings }; S.settings.v6 = true; save(); migrate(); applyTheme(); toast('Sicherung geladen'); go('#/');
    } catch (err) { toast('Das ist keine Laufliste-Sicherung.'); }
  };
}
// ---------- Sicherung ----------
// Erst erinnern, wenn die ältesten Einträge schon so alt sind, dass sich eine Sicherung lohnt
function backupDue() {
  if (!S.bells.length) return false;
  const since = S.settings.lastBackup || Math.min(...S.bells.map(b => b.created || (b.visits[0] || {}).ts || 0));
  return Date.now() - since > BACKUP_DAYS * 864e5 && Date.now() > (S.settings.backupSnooze || 0);
}
function saveBackup() {
  S.settings.lastBackup = Date.now(); save();
  download(JSON.stringify(S), 'laufliste-sicherung-' + today() + '.json');
}

// Beschädigte oder manipulierte Dateien ablehnen, bevor sie die jetzigen Daten ersetzen
function validBackup(d) {
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), opt = (x, ok) => x === undefined || x === null || ok(x);
  const id = x => typeof x === 'string' && /^[\w-]{1,80}$/.test(x), num = x => Number.isFinite(x), txt = x => typeof x === 'string';
  const appt = a => obj(a) && /^\d{4}-\d\d-\d\d$/.test(a.date) && opt(a.time, t => /^(\d\d:\d\d(:\d\d)?)?$/.test(t)) && opt(a.made, num) && opt(a.resolved, num);
  const visit = v => obj(v) && num(v.ts) && Number.isInteger(v.level) && v.level >= 0 && v.level <= 4;
  return obj(d) && d.v === 1 && Array.isArray(d.streets) && Array.isArray(d.bells)
    && d.streets.every(s => obj(s) && id(s.id) && txt(s.strasse) && Array.isArray(s.houses) && s.houses.every(txt))
    && d.bells.every(b => obj(b) && id(b.id) && id(b.streetId) && txt(b.nr) && txt(b.name) && Array.isArray(b.visits) && b.visits.every(visit)
      && Array.isArray(b.products) && b.products.every(txt) && opt(b.qty, q => obj(q) && Object.values(q).every(num))
      && opt(b.followUp, appt) && opt(b.history, h => Array.isArray(h) && h.every(appt)))
    && opt(d.settings, g => obj(g) && opt(g.goals, x => Array.isArray(x) && x.every(num)) && opt(g.soonDays, num) && opt(g.lastBackup, num) && opt(g.backupSnooze, num));
}

// ---------- Alte Einträge löschen: nur auf Knopfdruck und nach Rückfrage ----------
// Letztes Datum, an dem bei der Klingel etwas passiert ist oder noch ansteht
function lastActivity(b) {
  return Math.max(b.created || 0, b.outcomeTs || 0, ...b.visits.map(v => v.ts), ...(b.history || []).map(a => a.resolved || 0),
    b.followUp ? new Date(b.followUp.date + 'T23:59').getTime() || Infinity : 0);
}
// „Nicht mehr klingeln“ bleibt immer stehen, sonst klingelt man dort aus Versehen wieder
function oldBells(months, withDeals) {
  const lim = new Date(); lim.setMonth(lim.getMonth() - months);
  return S.bells.filter(b => b.outcome !== 'nie' && lastActivity(b) < lim.getTime() && (withDeals || bellKind(b) !== 'abschluss'));
}
function viewOld() {
  const months = ui.oldMonths || 12, deals = !!ui.oldDeals, list = oldBells(months, deals), n = list.length;
  const what = `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`;
  $('#app').innerHTML = `
    <a class="back" href="#/einst">‹ Mehr</a>
    <h1>Alte Einträge löschen</h1>
    <p class="muted">Namen und Bemerkungen nur so lange aufheben, wie du sie brauchst. Von selbst löscht die App nichts.</p>
    <h2>Nichts passiert seit</h2>
    <div class="seg">${[3, 6, 12, 24].map(m => `<button data-months="${m}" class="${m === months ? 'on' : ''}">${m} Mon.</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="oldDeals" ${deals ? 'checked' : ''}> Auch Kunden mit Abschluss löschen</label>
    <div class="card"><b>${what} gefunden</b>
      ${list.slice(0, 50).map(b => { const s = street(b.streetId) || {}; return `<div class="row" style="cursor:default"><div class="l"><div class="t">${esc(b.name)}</div><div class="s">${esc(s.strasse)} ${esc(b.nr)} · zuletzt ${deDate(ymd(lastActivity(b)))}</div></div></div>`; }).join('')}
      ${n > 50 ? `<p class="muted">Und ${n - 50} weitere.</p>` : ''}</div>
    <p class="muted">Einträge mit „Nicht mehr klingeln“ und mit künftigen Terminen bleiben stehen. Gelöschte Einträge fehlen auch in Statistik und PDF. Termine im Google Kalender, gespeicherte Sicherungen und die Kopien unter „Mehr“ löschst du getrennt.</p>
    ${n ? `<button class="full" id="oldSave">Vorher Sicherung speichern</button>
    <button class="full danger" id="oldGo" style="margin-top:8px">${what} löschen</button>` : ''}`;
  document.querySelectorAll('[data-months]').forEach(x => x.onclick = () => { ui.oldMonths = +x.dataset.months; viewOld(); });
  $('#oldDeals').onchange = e => { ui.oldDeals = e.target.checked; viewOld(); };
  if (!n) return;
  $('#oldSave').onclick = saveBackup;
  $('#oldGo').onclick = async () => {
    if (!await askSure(`Sicher, dass Sie ${what} löschen wollen?`, 'Name, Besuche, Bemerkungen und Verträge dazu werden endgültig gelöscht. Das geht nicht rückgängig.', `Ja, ${what} löschen`)) return;
    const ids = new Set(list.map(b => b.id));
    S.bells = S.bells.filter(b => !ids.has(b.id)); save(); toast(what + ' gelöscht'); viewOld();
  };
}

// ---------- Impressum und Datenschutz ----------
const op = k => /^\[/.test(OPERATOR[k]) ? `<mark>${esc(OPERATOR[k])}</mark>` : esc(OPERATOR[k]);
const operator = () => `<p>${op('name')}<br>${op('address')}<br>E-Mail: ${op('mail')}</p>`;
function viewImprint() {
  $('#app').innerHTML = `
    <a class="back" href="#/einst">‹ Mehr</a><h1>Impressum</h1>
    <div class="card legal"><p><b>Angaben nach § 5 DDG</b></p>${operator()}</div>`;
}
function viewPrivacy() {
  $('#app').innerHTML = `
    <a class="back" href="#/einst">‹ Mehr</a><h1>Datenschutzerklärung</h1>
    <div class="card legal">
      <h2>Verantwortlich für diese App</h2>${operator()}
      <h2>Deine Einträge</h2>
      <p>Namen, Adressen, Besuche, Bemerkungen, Termine und Verträge, die du einträgst, liegen nur im Speicher deines Browsers auf diesem Gerät. Der Betreiber der App bekommt sie nicht und kann sie nicht sehen. Es gibt kein Konto, keine Werbung und keine Auswertung deines Verhaltens. Der Speicher ist nötig, damit die App funktioniert (§ 25 Abs. 2 Nr. 2 TDDDG).</p>
      <p>Für die Daten der Personen, die du einträgst, bist du oder deine Firma verantwortlich. Trag nur ein, was du für die Arbeit brauchst, und klär mit deiner Firma, ob du die App dafür nutzen darfst.</p>
      <h2>Aufruf der App</h2>
      <p>Die App liegt bei GitHub Pages (GitHub, USA). Beim Aufruf verarbeitet GitHub deine IP-Adresse und speichert sie aus Sicherheitsgründen. Rechtsgrundlage ist das berechtigte Interesse an einer sicheren und erreichbaren App (Art. 6 Abs. 1 lit. f DSGVO). Mehr dazu in der <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">Datenschutzerklärung von GitHub</a>.</p>
      <h2>Straße und Hausnummern laden</h2>
      <p>Tippst du auf „Hier starten“, fragt dein Handy, ob die App den Standort nutzen darf. Dein Standort geht dann an Nominatim (OpenStreetMap Foundation). Suchst du von Hand, gehen Straße und Ort dorthin. Für die Hausnummern gehen Straße und Position der Straße an overpass-api.de oder, wenn der Dienst ausfällt, an overpass.private.coffee. Die Dienste sehen dabei deine IP-Adresse. Namen und Bemerkungen gehen nicht mit. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, weil du die Funktion selbst startest. Mehr dazu in der <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener">Datenschutzerklärung der OpenStreetMap Foundation</a>.</p>
      <h2>Google Kalender</h2>
      <p>Nur wenn du einen Termin einträgst, gehen Name, Adresse, Zeit und Bemerkung an deinen Google Kalender. Hast du eine Client-ID gespeichert, lädt die App dafür ein Anmeldeskript von Google, sobald du eine Klingel oder „Mehr“ öffnest. Es gilt die <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noopener">Datenschutzerklärung von Google</a>.</p>
      <h2>Spracheingabe</h2>
      <p>Tippst du auf das Mikrofon, wandelt dein Browser die Sprache in Text um. Je nach Browser geht die Aufnahme dafür an dessen Anbieter, zum Beispiel Google oder Apple. Willst du das nicht, tipp den Text ein.</p>
      <h2>Löschen</h2>
      <p>Einzelne Klingeln löschst du in der Klingel selbst, ältere gesammelt unter <a href="#/alt">Alte Einträge löschen</a>. Löschst du die Website-Daten im Browser, ist alles weg.</p>
      <h2>Deine Rechte</h2>
      <p>Du kannst Auskunft, Berichtigung, Löschung, Einschränkung und Übertragung deiner Daten verlangen und einer Verarbeitung aus berechtigtem Interesse widersprechen. Du kannst dich auch bei einer Datenschutzbehörde beschweren.</p>
      <p class="muted">Stand: Dezember 2026</p>
    </div>`;
}

function download(txt, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- Hell / Dunkel ----------
const darkMq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const th = S.settings.theme || 'hell', dark = th === 'dunkel' || (th === 'auto' && darkMq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#1f1f1d' : '#ffffff';
}
darkMq.addEventListener?.('change', applyTheme);

// Browser bitten, die Daten bei Platzmangel nicht von selbst wegzuräumen
navigator.storage?.persist?.().catch(() => {});
applyTheme();

// ---------- Bedienung per Tastatur und Vorlese-Funktion: antippbare Zeilen sind Knöpfe ----------
const TAPPABLE = '[data-go], .ohd, .house .hd';
function markTappable() {
  document.querySelectorAll(TAPPABLE).forEach(x => { if (x.matches('button, a') || x.hasAttribute('tabindex') || x.querySelector('button, a, input')) return; x.tabIndex = 0; x.setAttribute('role', 'button'); });
}
new MutationObserver(markTappable).observe(document.body, { childList: true, subtree: true });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('click', e => { if (e.target.closest('[data-print]')) window.print(); });
// App in zwei Fenstern offen: Änderungen übernehmen, statt sie beim nächsten Speichern zu überschreiben
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = load(); applyTheme(); render(); } });

// ---------- Pfeile: ganz hoch, ganz runter (nur auf langen Seiten) ----------
const jumpBox = document.createElement('div');
jumpBox.className = 'jump noprint';
jumpBox.innerHTML = '<button aria-label="Ganz nach oben">↑</button><button aria-label="Ganz nach unten">↓</button>';
document.body.appendChild(jumpBox);
const [jumpUp, jumpDown] = jumpBox.children;
jumpUp.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
jumpDown.onclick = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
function showJump() {
  const max = document.documentElement.scrollHeight - innerHeight;
  jumpBox.style.display = max > innerHeight * 0.6 ? '' : 'none';
  jumpUp.disabled = scrollY < 40; jumpDown.disabled = scrollY > max - 40;
}
window.addEventListener('scroll', showJump, { passive: true });
window.addEventListener('resize', showJump);
new ResizeObserver(showJump).observe($('#app'));
render();
