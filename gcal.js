'use strict';
// Google Kalender: Termine direkt eintragen (rot = colorId 11 „Tomate“, nach Abschluss lila = colorId 3 „Weintraube“).
// Braucht eine eigene OAuth-Client-ID (unter „Mehr“ eingetragen). Ohne ID: Google-Kalender-Link als Notlösung.
const GCAL = { token: null, exp: 0 };
const GCAL_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const gcalId = () => (S.settings.gClientId || '').trim();

function gcalPreload() {
  if (!gcalId() || window.google?.accounts?.oauth2 || document.getElementById('gsi')) return;
  const s = document.createElement('script');
  s.id = 'gsi'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  document.head.appendChild(s);
}

// Muss direkt aus einem Klick kommen, sonst blockt das Handy das Google-Fenster.
function gcalToken() {
  if (GCAL.token && Date.now() < GCAL.exp) return Promise.resolve(GCAL.token);
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error('Google lädt noch. Tipp gleich noch mal.'));
  return new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: gcalId(),
      scope: 'https://www.googleapis.com/auth/calendar.events',
      callback: r => {
        if (r.error) return rej(new Error('Google hat abgelehnt: ' + r.error));
        GCAL.token = r.access_token; GCAL.exp = Date.now() + (r.expires_in - 60) * 1000; res(GCAL.token);
      },
      error_callback: e => rej(new Error(e.type === 'popup_closed' ? 'Google-Fenster geschlossen.' : 'Google-Anmeldung ging nicht.'))
    });
    c.requestAccessToken({ prompt: '' });
  });
}
async function gcalFetch(url, opt = {}) {
  const tok = await gcalToken();
  const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } });
  if (r.status === 401) { GCAL.token = null; throw new Error('Google-Anmeldung abgelaufen. Tipp noch mal.'); }
  return r;
}

function gcalEvent(b, s) {
  const f = b.followUp;
  const ev = {
    summary: (f.after ? 'Kundentermin ' : f.type === 'termin' ? 'Termin ' : 'Wiedervorlage ') + b.name,
    location: `${s.strasse} ${b.nr}, ${s.plz || ''} ${s.ort}`.replace(/\s+/g, ' ').trim(),
    description: (b.note ? b.note + '\n\n' : '') + 'Aus der Laufliste',
    colorId: f.after ? '3' : '11'
  };
  if (f.time) {
    const start = new Date(`${f.date}T${f.time}`);
    const end = new Date(start.getTime() + 45 * 60000);
    ev.start = { dateTime: start.toISOString(), timeZone: 'Europe/Berlin' };
    ev.end = { dateTime: end.toISOString(), timeZone: 'Europe/Berlin' };
  } else {
    ev.start = { date: f.date }; ev.end = { date: addDays(f.date, 1) };
  }
  return ev;
}

// Ohne Client-ID: Google Kalender mit ausgefülltem Termin öffnen (Farbe dann von Hand).
function gcalLink(b, s) {
  const f = b.followUp, ev = gcalEvent(b, s);
  const compact = d => d.replace(/[-:]/g, '');
  let dates;
  if (f.time) {
    const end = new Date(new Date(`${f.date}T${f.time}`).getTime() + 45 * 60000);
    dates = `${compact(f.date)}T${compact(f.time)}00/${compact(ymd(end))}T${pad(end.getHours())}${pad(end.getMinutes())}00`;
  } else dates = `${compact(f.date)}/${compact(addDays(f.date, 1))}`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=Europe/Berlin'
    + '&text=' + encodeURIComponent(ev.summary) + '&dates=' + dates
    + '&location=' + encodeURIComponent(ev.location) + '&details=' + encodeURIComponent(ev.description);
}

async function gcalSave(b, s) {
  const f = b.followUp; if (!f || !f.date) return;
  if (!gcalId()) { window.open(gcalLink(b, s), '_blank'); return; }
  try {
    const body = JSON.stringify(gcalEvent(b, s));
    let r = null;
    if (f.gcal) {
      r = await gcalFetch(GCAL_API + '/' + encodeURIComponent(f.gcal), { method: 'PATCH', body });
      if (r.status === 404 || r.status === 410) r = null;
    }
    if (!r) r = await gcalFetch(GCAL_API, { method: 'POST', body });
    if (!r.ok) throw new Error('Google-Kalender meldet Fehler ' + r.status);
    const ev = await r.json();
    f.gcal = ev.id; f.gcalDirty = false; save();
    toast('Im Google Kalender eingetragen');
  } catch (e) { toast(e.message); }
  render();
}

function gcalDelete(eventId) {
  if (!eventId || !gcalId()) return;
  gcalFetch(GCAL_API + '/' + encodeURIComponent(eventId), { method: 'DELETE' })
    .then(r => { if (r.ok || r.status === 410) toast('Auch aus dem Google Kalender gelöscht'); })
    .catch(() => toast('Im Google Kalender bitte von Hand löschen'));
}
