const { test, expect } = require('@playwright/test');
const fs = require('fs');

const DAY = 864e5, KEY = 'laufliste-v1';
const ago = d => Date.now() - d * DAY;
const day = d => new Date(Date.now() + d * DAY).toISOString().slice(0, 10);
const bell = (id, age, more = {}) => ({
  id, streetId: 's1', nr: '1', name: 'Kunde ' + id, visits: [{ ts: ago(age), level: 1 }], note: '', products: [],
  followUp: null, outcome: null, closed: false, created: ago(age), ...more
});
const data = (bells, settings = {}) => ({
  v: 1, streets: [{ id: 's1', strasse: 'Teststraße', ort: 'Musterstadt', plz: '12345', lat: 49, lon: 8.4, houses: ['1', '2'], created: ago(900), lastUsed: ago(1) }],
  bells, settings: { goalsOn: false, goals: [60, 30, 15, 5, 2], v6: true, ...settings }
});
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const ids = async page => (await stored(page)).bells.map(b => b.id).sort();

let errors, external;
test.beforeEach(async ({ page }) => {
  errors = []; external = [];
  page.on('pageerror', e => errors.push(e.message));
  // Kein Test spricht mit fremden Servern
  await page.route(u => u.hostname !== '127.0.0.1', r => { external.push(r.request().url()); return r.abort(); });
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page, d, hash = '#/') {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(d)]);
  await page.goto('/' + hash);
}

test('alle Seiten öffnen ohne Fehler und ohne fremde Server', async ({ page }) => {
  await open(page, data([bell('a', 1)]));
  for (const h of ['#/', '#/s/s1', '#/t/s1', '#/k/a', '#/liste', '#/nochmal', '#/hot', '#/suche', '#/stat', '#/gebiet', '#/druck', '#/einst', '#/alt', '#/impressum', '#/datenschutz']) {
    await page.goto('/' + h);
    await expect(page.locator('#app')).not.toBeEmpty();
  }
  expect(external).toEqual([]);
});

test('Daten aus Version 5 bleiben vollständig erhalten', async ({ page }) => {
  const d = data([bell('a', 800, { note: 'Hund', products: ['Mobil'], followUp: { type: 'termin', date: day(-790), time: '' } })]);
  delete d.settings.v6;
  await open(page, d);
  const s = await stored(page);
  expect(s.bells[0]).toMatchObject(d.bells[0]);
  expect(s.streets[0]).toMatchObject({ strasse: 'Teststraße', houses: ['1', '2'] });
});

test('Klingel anlegen und im Tür-Modus abhaken', async ({ page }) => {
  await open(page, data([]), '#/t/s1');
  await page.fill('#dName', 'Müller');
  await page.click('[data-act="nd"]');
  const s = await stored(page);
  expect(s.bells).toHaveLength(1);
  expect(s.bells[0]).toMatchObject({ name: 'Müller', nr: '1' });
  expect(s.bells[0].visits[0].level).toBe(0);
});

test('Hausnummern kommen nur von den beiden erlaubten Diensten', async ({ page }) => {
  await open(page, data([]));
  await page.evaluate(() => fetchHouses('Teststraße', '12345', 49, 8.4).catch(() => {}));
  expect(external.map(u => new URL(u).hostname)).toEqual(['overpass-api.de', 'overpass.private.coffee']);
});

const mixed = () => data([
  bell('neu', 10), bell('alt', 500), bell('nie', 500, { outcome: 'nie', outcomeTs: ago(500) }),
  bell('termin', 500, { followUp: { type: 'termin', date: day(5), time: '', made: ago(500) } }),
  bell('deal', 500, { visits: [{ ts: ago(500), level: 4 }] })
]);

test('Alte Einträge: ohne Bestätigung wird nichts gelöscht', async ({ page }) => {
  await open(page, mixed(), '#/alt');
  await expect(page.locator('#app')).toContainText('1 Eintrag gefunden');
  await page.click('#oldGo');
  await page.click('.modal [data-n]');
  expect(await ids(page)).toEqual(['alt', 'deal', 'neu', 'nie', 'termin']);
});

test('Alte Einträge: Sperren, künftige Termine und Abschlüsse bleiben', async ({ page }) => {
  await open(page, mixed(), '#/alt');
  await page.click('#oldGo');
  await page.click('.modal [data-y]');
  expect(await ids(page)).toEqual(['deal', 'neu', 'nie', 'termin']);
  await page.check('#oldDeals');
  await page.click('#oldGo');
  await page.click('.modal [data-y]');
  expect(await ids(page)).toEqual(['neu', 'nie', 'termin']);
});

test('Sicherung: Erinnerung, Speichern und Laden', async ({ page }) => {
  await open(page, data([bell('a', 20)]));
  await expect(page.locator('#bkCard')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkNow')]);
  const file = await dl.path();
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).bells[0].name).toBe('Kunde a');
  await expect(page.locator('#bkCard')).toHaveCount(0);
  await page.evaluate(() => { S.bells = []; save(); });
  await page.goto('/#/einst');
  await page.setInputFiles('#impFile', { name: 's.json', mimeType: 'application/json', buffer: fs.readFileSync(file) });
  await page.click('.modal [data-y]');
  await expect.poll(() => ids(page)).toEqual(['a']);
});

test('Sicherung: „Später“ blendet aus, neue Nutzer sehen keine Erinnerung', async ({ page }) => {
  await open(page, data([bell('a', 20)]));
  await page.click('#bkLater');
  await expect(page.locator('#bkCard')).toHaveCount(0);
  await page.evaluate(() => { S.settings.backupSnooze = 0; S.bells[0].created = Date.now(); viewStart(); });
  await expect(page.locator('#bkCard')).toHaveCount(0);
});

test('Interne Kopie löschen lässt die Einträge stehen', async ({ page }) => {
  await open(page, data([bell('a', 1)]));
  await page.evaluate(() => localStorage.setItem('laufliste-kopie-vor-v6', '{}'));
  await page.goto('/#/einst');
  await page.click('[data-copy-del]');
  await page.click('.modal [data-y]');
  expect(await page.evaluate(() => localStorage.getItem('laufliste-kopie-vor-v6'))).toBeNull();
  expect(await ids(page)).toEqual(['a']);
});
