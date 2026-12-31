'use strict';
// People's saved information, in a real browser. tests/unit/data.test.js and model.test.js cover many more failures.
const fs = require('node:fs'), { test, expect, saved, menu, playing } = require('./site.js'), samples = require('../unit/samples.js'), GAME = JSON.parse(samples.now);
const pick = async (page, name, text) => page.locator('#pick').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) }), keep = page => page.getByRole('button', { name: /Keep playing/ });

test('damaged information is explained, can be saved as a file, and is never overwritten', async ({ page, site }) => {
  const bad = samples.now.slice(0, 400); await site.open(page, { [site.key]: bad }); await expect(page.getByRole('heading', { name: 'Your saved game needs attention' })).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a copy of what’s here' }).click()]); expect(fs.readFileSync(await file.path(), 'utf8')).toBe(bad); expect(await page.evaluate(k => localStorage.getItem(k), site.key)).toBe(bad);
  await page.getByRole('button', { name: 'Start fresh' }).click(); await page.locator('#ksheet').getByRole('button', { name: 'Start fresh' }).click(); await page.getByRole('radio', { name: 'Hard' }).check(); expect((await saved(page, site.key)).settings.level).toBe('hard'); expect(await page.evaluate(b => Object.values(localStorage).includes(b), bad)).toBe(true);
});

test('information from a newer version is left alone', async ({ page, site }) => {
  const newer = '{"schema":99,"game":null}'; await site.open(page, { [site.key]: newer }); await expect(page.getByRole('heading', { name: 'This game needs an update' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Start fresh' })).toHaveCount(0); expect(await page.evaluate(k => localStorage.getItem(k), site.key)).toBe(newer);
});

test('a backup file can be saved, brought back, and undone', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await menu(page, 'Backup'); const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup file' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^eight-tile-huzzah-backup-\d{4}-\d\d-\d\d\.json$/); const text = fs.readFileSync(await file.path(), 'utf8'); expect(JSON.parse(text).data).toEqual(GAME);
  await page.getByRole('radio', { name: 'Hard' }).check(); const later = await saved(page, site.key); await menu(page, 'Backup'); await pick(page, 'backup.json', text); await expect(page.locator('#ksheet')).toContainText('It has 6 finished games'); expect(await saved(page, site.key)).toEqual(later);
  await page.getByRole('button', { name: 'Bring it back' }).click(); await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked(); expect(await saved(page, site.key)).toEqual(GAME);
  await menu(page, 'Backup'); await page.getByRole('button', { name: /^Bring back the copy/ }).first().click(); await page.getByRole('button', { name: 'Bring it back' }).click(); await expect(page.getByRole('radio', { name: 'Hard' })).toBeChecked(); expect(await saved(page, site.key)).toEqual(later);
});

test('bad backup files are explained, and nothing changes', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); const good = await page.evaluate(() => { const d = Data.create(Model); return d.backup(d.load().state); });
  for (const [text, why] of [[good.slice(0, 300), 'damaged or incomplete'], ['', 'empty'], ['{"a":1}', 'isn’t a backup file'], [good.replace('CARD', 'CARE'), 'changed or damaged'], [good.replace('"schema": 4', '"schema": 9'), 'newer version'], [good.replace(/"app": "[^"]+"/, '"app": "x"'), 'different app']]) {
    await menu(page, 'Backup'); await pick(page, 'bad.json', text); await expect(page.locator('dialog.working p')).toContainText(why); await page.getByRole('button', { name: 'OK' }).click(); await page.locator('#ksheet').getByRole('button', { name: 'Close' }).click(); expect(await saved(page, site.key)).toEqual(GAME);
  }
});

test('a game played in another window is never saved over', async ({ page, context, site }) => {
  await site.open(page, { [site.key]: samples.now }); await playing(page); const other = await context.newPage(); await other.goto(site.url); await playing(other); await other.getByRole('button', { name: 'Swap' }).click(); await other.getByRole('button', { name: 'Pass without swapping' }).click();
  await expect(page.locator('.home')).toBeVisible(); await expect.poll(async () => (await saved(page, site.key)).game.log.length).toBeGreaterThanOrEqual(3);
});

test('a full phone is reported, and the game goes on', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await playing(page); await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); }; }); await page.getByRole('button', { name: 'Shuffle' }).click(); await expect(page.locator('#ktoast')).toContainText('wouldn’t save'); await expect(page.locator('.rack button')).toHaveCount(8); expect(await saved(page, site.key)).toEqual(GAME);
});

test('erasing asks first, and only removes this app’s information', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now, 'another-app.data': 'keep me' }); await menu(page, 'Backup'); await page.getByRole('button', { name: 'Erase everything' }).click(); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(keep(page)).toBeVisible();
  await menu(page, 'Backup'); await page.getByRole('button', { name: 'Erase everything' }).click(); await page.locator('#ksheet').getByRole('button', { name: 'Erase everything' }).click(); await expect(keep(page)).toHaveCount(0); expect(await page.evaluate(k => [localStorage.getItem(k), localStorage.getItem('another-app.data')], site.key)).toEqual([null, 'keep me']);
});
