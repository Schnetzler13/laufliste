const { test, expect } = require('@playwright/test');
const http = require('http'), fs = require('fs'), path = require('path');
test.use({ serviceWorkers: 'allow' });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let server, base, delay, mode;
test.beforeEach(async ({ page }) => {
  delay = 0; mode = 'ok';
  server = http.createServer((req, res) => setTimeout(() => {
    if (mode === 'kaputt') { res.writeHead(500); return res.end('Fehler'); }
    const p = new URL(req.url, 'http://x').pathname, f = path.join(__dirname, '..', p === '/' ? 'index.html' : path.basename(p));
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); res.end(fs.readFileSync(f));
  }, delay));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  await page.goto(base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
});
test.afterEach(() => { server.closeAllConnections(); server.close(); });

test('startet ohne Netz', async ({ page, context }) => {
  await context.setOffline(true);
  server.closeAllConnections(); server.close();
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Laufliste');
});
test('startet bei Serverfehler mit der gespeicherten Version', async ({ page }) => {
  mode = 'kaputt';
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Laufliste');
});
test('startet bei sehr langsamem Netz nach wenigen Sekunden', async ({ page }) => {
  delay = 60000;
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('h1')).toHaveText('Laufliste', { timeout: 12000 });
});
