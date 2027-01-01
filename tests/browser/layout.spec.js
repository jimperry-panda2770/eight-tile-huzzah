'use strict';
// Fits every screen, and can be used by everyone. The automatic check finds many problems, but not all of them.
const { AxeBuilder } = require('@axe-core/playwright'), { test, expect, menu, playing, APP } = require('./site.js'), samples = require('../unit/samples.js');
const SCREENS = [[320, 568, 'small phone'], [390, 844, 'phone'], [844, 390, 'phone on its side'], [820, 1180, 'tablet'], [1440, 900, 'computer']];
const SHEETS = [...(APP.testing ? ['Tester checklist'] : []), 'Words and meanings', 'Settings', 'Colors and text size', 'Backup', 'Feedback', ...(APP.share ? ['Share'] : []), 'Put it on your phone', 'What’s new', 'Privacy', 'About this app'];
const look = (site, l) => ({ [`${site.app.id}.look`]: JSON.stringify(l) });
const tooWide = page => page.evaluate(() => { const box = document.querySelector('#kfeed[open]') || document.querySelector('#ksheet[open]') || document.documentElement, wide = box.clientWidth; return [...box.querySelectorAll('*')].filter(e => !e.closest('.sr') && e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(e => e.outerHTML.slice(0, 80)).concat(box.scrollWidth > wide + 1 ? ['sideways scrolling'] : []); });
const top = async page => ((await page.locator('#kfeed[open]').count()) ? '#kfeed' : '#ksheet'); // Feedback has its own window
async function shut(page) { if (await top(page) === '#kfeed') { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.locator('#kfeed')).toBeHidden(); } if (await page.locator('#ksheet[open]').count()) await page.locator('#ksheet .foot .btn').click(); }
async function axe(page) { const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze(); return violations.map(v => `${v.id}: ${v.nodes.map(n => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`); }

for (const [width, height, name] of SCREENS) test(`nothing is cut off on a ${name}, at any text size`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  for (const text of ['normal', 'xxl']) {
    await site.open(page, { [site.key]: samples.now, ...look(site, { text }) }); expect(await tooWide(page), `first screen, ${text}`).toEqual([]);
    for (const sheet of SHEETS) { await menu(page, sheet); expect(await tooWide(page), `${sheet}, ${text}`).toEqual([]); await expect(page.locator(`${await top(page)} .foot .btn`).last()).toBeInViewport(); await shut(page); }
    await page.getByRole('button', { name: 'Help' }).click(); expect(await tooWide(page), `Help, ${text}`).toEqual([]); await shut(page);
    await page.locator('.boardrow').click(); expect(await tooWide(page), `Board, ${text}`).toEqual([]); await shut(page);
    await playing(page); expect(await tooWide(page), `game, ${text}`).toEqual([]);
    const board = await page.locator('.board').boundingBox(); expect(Math.abs(board.width - board.height), 'the board is square').toBeLessThan(2); expect(board.width, `board, ${text}`).toBeGreaterThan(name.includes('side') ? 200 : 270);
    if (name !== 'phone on its side') { await expect(page.locator('.rack')).toBeInViewport({ ratio: 1 }); if (height > 600 || text === 'normal') await expect(page.locator('.tools .go')).toBeInViewport({ ratio: 1 }); }
    for (const action of ['swap', 'tilesleft', 'words', 'past']) { await page.evaluate(a => Kit.ACTIONS[a](), action); expect(await tooWide(page), `${action}, ${text}`).toEqual([]); await shut(page); }
  }
});

for (const mode of ['light', 'dark']) for (const theme of ['harbor', 'meadow', 'sunset', 'fantastic', 'high contrast']) test(`accessibility: ${theme}, ${mode}`, async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await site.open(page, { [site.key]: samples.now, ...look(site, { look: theme === 'high contrast' ? 'harbor' : theme, mode, contrast: theme === 'high contrast' }) }); expect(await axe(page), 'first screen').toEqual([]);
  await page.getByRole('button', { name: 'Menu', exact: true }).click(); expect(await axe(page), 'menu').toEqual([]); await page.keyboard.press('Escape');
  for (const sheet of SHEETS) { await menu(page, sheet); expect(await axe(page), sheet).toEqual([]); await shut(page); }
  await page.getByRole('button', { name: 'Help' }).click(); await page.locator('#ksheet summary').first().click(); expect(await axe(page), 'Help').toEqual([]);
  await shut(page); await page.locator('.boardrow').click(); expect(await axe(page), 'Board').toEqual([]); await shut(page); await page.getByRole('button', { name: 'Your results' }).click(); expect(await axe(page), 'results').toEqual([]); await shut(page);
  await playing(page); expect(await axe(page), 'game').toEqual([]); await page.getByRole('button', { name: /^Hint/ }).click(); expect(await axe(page), 'hint').toEqual([]); await page.getByRole('button', { name: /^Hint/ }).click(); expect(await axe(page), 'tiles put down').toEqual([]);
  for (const action of ['swap', 'tilesleft', 'words', 'past']) { await page.evaluate(a => Kit.ACTIONS[a](), action); expect(await axe(page), action).toEqual([]); await shut(page); }
});

// The 169 squares and the eight tiles can't all be 44 wide on a phone. Tiles can be dragged with the square outlined, or tapped in along the arrow, so no small target is the only way.
test('buttons are big enough for a finger', async ({ page, site }) => {
  await page.setViewportSize({ width: 360, height: 640 }); await site.open(page, { [site.key]: samples.now });
  const small = () => page.evaluate(() => [...document.querySelectorAll('button:not(.cell, .tile), .btn, #ksheet summary, .segs label, .looks6 label, #ksheet .seg label')].filter(e => e.getClientRects().length && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).map(e => `${e.outerHTML.slice(0, 80)} ${e.getBoundingClientRect().width}x${e.getBoundingClientRect().height}`));
  expect(await small()).toEqual([]); for (const sheet of SHEETS) { await menu(page, sheet); expect(await small(), sheet).toEqual([]); await shut(page); } await page.locator('.boardrow').click(); expect(await small(), 'Board').toEqual([]); await shut(page);
  await playing(page); expect(await small(), 'game').toEqual([]); const wide = await page.evaluate(() => [document.querySelector('.rack .tile').offsetWidth, document.querySelector('.cell').offsetWidth]); expect(wide[0]).toBeGreaterThanOrEqual(38); expect(wide[1]).toBeGreaterThanOrEqual(24);
});

for (const [width, height] of [[320, 568], [360, 640], [390, 780], [844, 390], [1280, 720]]) test(`short messages leave the scores, tiles and buttons in view at ${width} by ${height}`, async ({ page, site }) => {
  await page.setViewportSize({ width, height }); await site.open(page, { [site.key]: samples.now }); await playing(page); await page.evaluate(() => Kit.toast('It’s not your turn yet. Your tiles stay here until it is.')); await expect(page.locator('#ktoast')).toBeVisible();
  const covered = () => page.evaluate(() => { const t = document.querySelector('#ktoast').getBoundingClientRect(); return ['.scores', '.rack', '.tools'].filter(x => { const b = document.querySelector(x).getBoundingClientRect(); return b.left < t.right && b.right > t.left && b.top < t.bottom - 1 && b.bottom > t.top + 1; }); }); await expect.poll(covered).toEqual([]);
});
