'use strict';
// Past games: what is kept, for how long, and what each one shows.
const { test, expect, saved, playing } = require('./site.js'), { AxeBuilder } = require('@axe-core/playwright'), samples = require('../unit/samples.js'), { watch } = require('./private.js');
const DAY = 86400000, state = change => { const s = JSON.parse(samples.now); change?.(s); return JSON.stringify(s); }, sheet = page => page.locator('#ksheet'), list = page => page.locator('#ksheet .people li');
async function open(page) { await page.getByRole('button', { name: 'Your results' }).click(); await sheet(page).getByRole('button', { name: /^Past games/ }).click(); await expect(page.locator('#sheet-title')).toHaveText('Past games'); }

test('each past game shows who you played, when, the scores and who won', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await open(page); await expect(list(page)).toHaveCount(2); await expect(list(page).first()).toContainText('Bo'); await expect(list(page).first()).toContainText('You won'); await expect(list(page).first()).toContainText('18 to 12'); await expect(list(page).nth(1)).toContainText('Easy computer'); await expect(list(page).nth(1)).toContainText('Computer won'); await expect(list(page).nth(1)).toContainText('90 to 104');
  await expect(sheet(page)).toContainText('kept for 3 days, up to 50');
});

test('a past game shows its board, its turns, and what a word means', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await open(page); await list(page).nth(1).getByRole('button').click(); await expect(page.locator('#sheet-title')).toHaveText('Computer won'); expect((await page.locator('.oldboard b').allTextContents()).join('')).toBe('CARD'); await expect(page.locator('.oldboard > *')).toHaveCount(169); await expect(page.locator('.turns')).toContainText('CARD');
  await page.locator('.oldboard b').first().click(); await expect(page.locator('.meaning h3')).toHaveText('CARD'); await sheet(page).getByRole('button', { name: 'Back to the game' }).click(); await expect(page.locator('.oldboard')).toBeVisible(); await page.locator('.turns').getByRole('button', { name: 'CARD' }).click(); await sheet(page).getByRole('button', { name: 'Back to the game' }).click();
  await sheet(page).getByRole('button', { name: 'Back to past games' }).click(); await expect(list(page)).toHaveCount(2); await sheet(page).getByRole('button', { name: 'Back to your results' }).click(); await expect(page.locator('#sheet-title')).toHaveText('Your results');
});

test('games older than 3 days clear by themselves, and the results stay', async ({ page, site }) => {
  await site.open(page, { [site.key]: state(s => { s.past[1].at = Date.now() - 3 * DAY - 60000; s.past[0].at = Date.now() - 30 * DAY; }) }); await expect.poll(async () => (await saved(page, site.key)).past.length).toBe(1); expect((await saved(page, site.key)).stats).toEqual(JSON.parse(samples.now).stats); await open(page); await expect(list(page)).toHaveCount(1); await expect(list(page)).toContainText('Bo');
});

test('a finished game with the computer is added once, and a game ended early isn’t', async ({ page, site }) => {
  await site.open(page, { [site.key]: state(s => { s.past = []; s.game.quiet = 3; s.game.scores = [300, 12]; }) }); await playing(page); await page.locator('.tools').getByRole('button', { name: 'Swap' }).click(); await page.getByRole('button', { name: 'Pass without swapping' }).click(); await expect(page.locator('#sheet-title')).toHaveText('Huzzah! You won!');
  await page.reload(); const kept = (await saved(page, site.key)).past; expect(kept.length).toBe(1); expect(kept[0]).toMatchObject({ person: false, other: '' }); expect(kept[0].game.scores).toEqual((await saved(page, site.key)).game.scores);
  await page.getByRole('button', { name: 'New game' }).click(); await expect(page.locator('.rack button').first()).toBeVisible(); await page.evaluate(() => Kit.ACTIONS.endgame()); await page.getByRole('button', { name: 'End it' }).click(); expect((await saved(page, site.key)).past.length).toBe(1);
});

test('one past game can be deleted, or all of them, and the results don’t change', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await open(page); await list(page).first().getByRole('button').click(); await sheet(page).getByRole('button', { name: 'Delete this game' }).click(); await sheet(page).getByRole('button', { name: 'Delete', exact: true }).click(); await expect(list(page)).toHaveCount(1); await expect(list(page)).toContainText('computer');
  await expect(sheet(page).getByRole('status')).toHaveText('The game was deleted.'); await sheet(page).getByRole('button', { name: 'Delete all of these' }).click(); await sheet(page).getByRole('button', { name: 'Delete all', exact: true }).click(); await expect(sheet(page)).toContainText('No finished games from the last few days'); const now = await saved(page, site.key); expect(now.past).toEqual([]); expect(now.stats).toEqual(JSON.parse(samples.now).stats); expect(now.game).toEqual(JSON.parse(samples.now).game);
});

test('a favorite stays through Delete all, and only its own trash can deletes it', async ({ page, site }) => {
  const ages = state(s => { s.past = [...s.past, { ...s.past[1], at: s.past[1].at - 1000 }]; s.past[0].fav = false; }); await site.open(page, { [site.key]: ages }); await open(page); await list(page).first().getByRole('button').click(); const star = sheet(page).getByRole('button', { name: 'Favorite' }); await expect(star).toHaveAttribute('aria-pressed', 'false'); await star.click(); await expect(star).toHaveAttribute('aria-pressed', 'true'); await expect(sheet(page).getByRole('status')).toContainText('stays until you delete it');
  await page.reload(); await open(page); await expect(list(page).first()).toContainText('Favorite.'); await sheet(page).getByRole('button', { name: 'Delete all but favorites' }).click(); await sheet(page).getByRole('button', { name: 'Delete all', exact: true }).click(); await expect(list(page)).toHaveCount(1); await expect(list(page)).toContainText('Bo'); await expect(sheet(page).getByRole('button', { name: /^Delete all/ })).toHaveCount(0);
  await list(page).getByRole('button').click(); await sheet(page).getByRole('button', { name: 'Delete this game' }).click(); await expect(sheet(page)).toContainText('one of your favorites'); await sheet(page).getByRole('button', { name: 'Delete', exact: true }).click(); await expect(list(page)).toHaveCount(0); expect((await saved(page, site.key)).past).toEqual([]);
});

test('taking the star off an old game says it will clear, and there can be 50 favorites', async ({ page, site }) => {
  await site.open(page, { [site.key]: state(s => { s.past = Array.from({ length: 50 }, (_, i) => ({ ...s.past[0], at: Date.now() - 10 * DAY - i * 1000 })); s.past.unshift({ ...s.past[0], fav: false, at: Date.now() - 1000 }); }) }); await open(page); await expect(list(page)).toHaveCount(51); const star = sheet(page).getByRole('button', { name: 'Favorite' });
  await list(page).first().getByRole('button').click(); await star.click(); await expect(star).toHaveAttribute('aria-pressed', 'false'); await expect(sheet(page).getByRole('status')).toContainText('You have 50 favorites'); await sheet(page).getByRole('button', { name: 'Back to past games' }).click();
  await list(page).nth(1).getByRole('button').click(); await star.click(); await expect(sheet(page).getByRole('status')).toContainText('clears when you leave'); await sheet(page).getByRole('button', { name: 'Back to past games' }).click(); await expect(list(page)).toHaveCount(50);
});

test('the star and trash can stay in view while the game scrolls', async ({ page, site }) => {
  await page.setViewportSize({ width: 360, height: 640 }); await site.open(page, { [site.key]: samples.now }); await open(page); await list(page).first().getByRole('button').click(); await page.evaluate(() => { const b = document.querySelector('#ksheet .body'); b.scrollTop = b.scrollHeight; }); for (const name of ['Favorite', 'Delete this game']) { await expect(sheet(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 }); const box = await sheet(page).getByRole('button', { name }).boundingBox(); expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44); }
});

test('the other player’s name is covered in a picture of past games', async ({ page, site }) => {
  await watch(page); await site.open(page, { [site.key]: state(s => { s.past[0].other = 'Wolfgang Yax'; }) }); const words = async () => { await page.evaluate(async () => { self.painted.words = []; await Snapshot.take(); }); return (await page.evaluate(() => self.painted.words)).join(' '); };
  await open(page); const first = await words(); expect(first).toContain('Past'); expect(first).not.toMatch(/Wolfgang|Yax/); await list(page).first().getByRole('button').click(); expect(await words()).not.toMatch(/Wolfgang|Yax/);
});

for (const [width, height] of [[320, 568], [390, 780], [1280, 720]]) test(`past games fit at ${width} by ${height}, with the largest text`, async ({ page, site }) => {
  await page.setViewportSize({ width, height }); await site.open(page, { [site.key]: state(s => { s.past[0].other = 'Bartholomew Longname'; }) }); for (const text of ['normal', 'xxl']) {
    await page.evaluate(t => { document.documentElement.dataset.text = t; Kit.ACTIONS.past(); }, text); const wide = () => page.evaluate(() => Math.max(...['.body', '.bar'].map(x => { const b = document.querySelector(`#ksheet ${x}`); return b.scrollWidth - b.clientWidth; }))); expect(await wide()).toBeLessThanOrEqual(0); if (text === 'normal') await page.screenshot({ path: `/tmp/past1-${width}.png` });
    await list(page).first().getByRole('button').click(); await page.evaluate(() => { document.documentElement.dataset.voice = 'yes'; document.querySelector('#sheet-title').textContent = 'Computer won'; }); expect(await page.evaluate(() => { const h = document.querySelector('#sheet-title'), r = document.createRange(); r.selectNodeContents(h); return r.getClientRects().length <= 2 && h.scrollWidth <= h.clientWidth + 1; }), 'the title keeps its words whole').toBe(true); expect(await wide()).toBeLessThanOrEqual(0); expect(await page.evaluate(() => [...document.querySelectorAll('.final b')].every(b => { const r = document.createRange(); r.selectNodeContents(b); return r.getClientRects().length === 1 && b.scrollWidth <= b.clientWidth + 1; })), 'a score stays on one line').toBe(true); await page.screenshot({ path: `/tmp/past2-${width}-${text}.png` });
  }
});

test('the finished board has no accessibility problems, in light and dark', async ({ page, site }) => {
  for (const colorScheme of ['light', 'dark']) { await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); await site.open(page, { [site.key]: samples.now }); await open(page); await list(page).first().getByRole('button').click(); await expect(page.locator('.oldboard')).toBeVisible(); expect((await new AxeBuilder({ page }).include('#ksheet').analyze()).violations.map(v => `${v.id}: ${v.nodes[0].html}`)).toEqual([]); }
});
