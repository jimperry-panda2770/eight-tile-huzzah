'use strict';
// Offline use, the service worker and installing.
const fs = require('node:fs'), { test, expect, FOLDER, menu, playing, saved } = require('./site.js'), { offlineFiles } = require('../../scripts/project.js'), samples = require('../unit/samples.js');

test('every file is kept on the device, in this app’s own folder', async ({ page, site }) => {
  await site.open(page); await site.ready(page);
  const state = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready, names = await caches.keys(), kept = []; for (const n of names) for (const q of await (await caches.open(n)).keys()) kept.push(new URL(q.url).pathname); return { scope: new URL(r.scope).pathname, script: new URL(r.active.scriptURL).pathname, names, kept: kept.sort() }; });
  expect(state.scope).toBe(`/${FOLDER}/`); expect(state.script).toBe(`/${FOLDER}/sw.js`); expect(state.names).toEqual([`${site.app.id}-${site.app.version}`]);
  expect(state.kept).toEqual(offlineFiles(fs.readFileSync(`${site.root}/sw.js`, 'utf8')).map(f => `/${FOLDER}/${f === './' ? '' : f}`).sort());
});

test('without a signal it opens, plays, saves and shows every screen', async ({ page, context, site }) => {
  await site.open(page, { [site.key]: samples.now }); await site.ready(page); await context.setOffline(true); await page.reload(); await playing(page);
  await page.locator('[data-cell="82"]').click(); await expect(page.locator('#ksheet .meaning')).toContainText('CARD'); await page.locator('#ksheet .foot .btn').click();
  await page.getByRole('button', { name: /^Hint/ }).click(); await page.getByRole('button', { name: /^Hint/ }).click(); await page.getByRole('button', { name: /^Play/ }).click(); await expect.poll(async () => (await saved(page, site.key)).game.log.length).toBeGreaterThan(2);
  const now = (await saved(page, site.key)).game.scores[0]; expect(now).toBeGreaterThan(18); await page.reload(); await expect(page.getByRole('button', { name: new RegExp(`Keep playing, ${now} to`) })).toBeVisible();
  for (const name of ['Words and meanings', 'Settings', 'Colors and text size', 'Backup', 'Feedback', 'Put it on your phone', 'What’s new', 'Privacy', 'About this app']) { await menu(page, name); if (name === 'Feedback') { await page.keyboard.press('Escape'); await page.locator('#ksheet .foot .btn').click(); } else { await expect(page.locator('#sheet-title')).toBeVisible(); await page.locator('#ksheet .foot .btn').click(); } }
  const second = await context.newPage(); for (const end of ['?from=home', 'index.html']) { await second.goto(`${site.url}${end}`); await expect(second.getByRole('button', { name: /Keep playing/ })).toBeVisible(); }
  expect(await page.evaluate(async () => (await Promise.all(['icon-192.png', 'icon-512.png', 'manifest.webmanifest'].map(f => fetch(f)))).every(r => r.ok))).toBe(true);
});

test('a backup can be made and brought back without a signal', async ({ page, context, site }) => {
  await site.open(page, { [site.key]: samples.now }); await site.ready(page); await context.setOffline(true); await page.reload(); await menu(page, 'Backup');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]); const text = fs.readFileSync(await file.path());
  await page.getByRole('radio', { name: 'Hard' }).check(); await menu(page, 'Backup'); await page.locator('#pick').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: text }); await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked(); expect(await saved(page, site.key)).toEqual(JSON.parse(samples.now));
});

test('Chromium says the app can be installed', async ({ page, context, site }) => {
  await site.open(page); await site.ready(page); const tools = await context.newCDPSession(page);
  const { errors, data } = await tools.send('Page.getAppManifest'); expect(errors).toEqual([]); expect(JSON.parse(data).name).toBe(site.app.name);
  const { installabilityErrors } = await tools.send('Page.getInstallabilityErrors'); expect(installabilityErrors.map(e => e.errorId).filter(id => id !== 'in-incognito')).toEqual([]); // tests always run in a private window
});

test('the install button uses the browser’s own question', async ({ page, site }) => {
  await site.open(page); await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { document.documentElement.dataset.asked = 'yes'; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); dispatchEvent(e); });
  await menu(page, 'Put it on your phone'); await page.getByRole('button', { name: 'Install now' }).click(); await expect(page.locator('html')).toHaveAttribute('data-asked', 'yes');
});

test('nothing is loaded from outside the app’s folder', async ({ page, site }) => {
  const asked = []; page.on('request', r => { if (r.url().startsWith('http')) asked.push(new URL(r.url()).pathname); }); await site.open(page); await site.ready(page); expect(asked.length).toBeGreaterThan(5); expect(asked.filter(p => !p.startsWith(`/${FOLDER}/`))).toEqual([]);
});
