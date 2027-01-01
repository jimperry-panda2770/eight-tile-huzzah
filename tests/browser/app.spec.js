'use strict';
// What a person does in the game, from the first screen to the end. Dragging and the arrow are in drag.spec.js.
const { test, expect, saved, menu, playing, spell, score } = require('./site.js'), samples = require('../unit/samples.js');
const status = page => page.locator('.status'), tool = (page, name) => page.locator('.tools').getByRole('button', { name }), game = async (page, site) => (await saved(page, site.key)).game;
const open = async (page, site, state = samples.now) => { await site.open(page, { [site.key]: state }); await playing(page); };

test('choose a computer player and a board, and start', async ({ page, site }) => {
  await site.open(page); await page.getByRole('radio', { name: 'Hard' }).check(); await page.getByRole('radio', { name: 'Quick, to 250' }).check(); await page.locator('.boardrow').click();
  await page.getByRole('radio', { name: 'Rings' }).check(); await page.getByRole('radio', { name: 'Loaded' }).check(); await page.getByRole('radio', { name: 'More words' }).check(); await page.getByRole('button', { name: 'Done' }).click(); await expect(page.locator('.boardrow')).toContainText('Rings'); await expect(page.locator('.boardrow')).toContainText('Loaded bonus squares, more words');
  await page.getByRole('button', { name: 'New game' }).click(); await expect(page.locator('.rack button')).toHaveCount(8); expect(await game(page, site)).toMatchObject({ level: 'hard', length: 'quick', layout: 'rings', frequency: 'loaded', mix: 'words', family: true }); await expect(page.locator('.cell')).toHaveCount(169);
});

test('Surprise me never picks the same layout twice in a row', async ({ page, site }) => {
  await site.open(page); let last = ''; for (let i = 0; i < 6; i++) { await page.getByRole('button', { name: 'New game' }).click(); if (await page.locator('#ksheet[open]').count()) await page.locator('#ksheet').getByRole('button', { name: 'New game' }).click(); await expect(page.locator('.board')).toBeVisible(); const { layout } = await game(page, site); expect(layout).not.toBe(last); last = layout; await page.getByRole('button', { name: 'First screen' }).click(); }
});

test('play a word: the score shows first, then counts, and the computer answers', async ({ page, site }) => {
  await open(page, site); await page.locator('[data-cell="86"]').waitFor(); await page.locator('.rack [data-slot="3"]').click(); await page.locator('[data-cell="86"]').click(); await expect(status(page)).toContainText('CARDS'); const points = Number((await tool(page, /^Play/).textContent()).replace(/\D/g, '')); expect(points).toBeGreaterThan(0);
  await tool(page, /^Play/).click(); await expect.poll(() => score(page).then(s => s[0])).toBe(18 + points); await expect(status(page)).toContainText('Your turn', { timeout: 15000 }); const now = await game(page, site); expect(now.log.length).toBeGreaterThanOrEqual(4); expect(now.racks[0]).toHaveLength(8); expect((now.board.replace(/\./g, '') + now.bag + now.racks.join('')).length).toBe(88);
});

test('a word that isn’t in the list costs nothing', async ({ page, site }) => {
  await open(page, site); await page.locator('.rack [data-slot="5"]').click(); await page.locator('[data-cell="86"]').click(); await expect(status(page)).toContainText('CARDP isn’t in the word list'); await tool(page, /^Play/).click(); await expect(page.locator('#ktoast')).toContainText('isn’t in the word list'); expect(await score(page)).toEqual([18, 12]); await tool(page, 'Undo').click(); await expect(page.locator('.rack button')).toHaveCount(8); expect((await game(page, site)).turn).toBe(0);
});

test('tiles in the wrong place are explained', async ({ page, site }) => {
  await open(page, site); await tool(page, /^Play/).click(); await expect(page.locator('#ktoast')).toContainText('Put some tiles on the board first'); await spell(page, 0, [0, 1]); await tool(page, /^Play/).click(); await expect(page.locator('#ktoast')).toContainText('has to touch');
});

test('a blank tile asks for its letter, and can be cancelled', async ({ page, site }) => {
  await open(page, site); await page.locator('.rack [data-slot="7"]').click(); await page.locator('[data-cell="86"]').click(); await expect(page.locator('#sheet-title')).toHaveText('Which letter?'); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(page.locator('.rack button')).toHaveCount(8);
  await page.locator('[data-cell="86"]').click(); await page.locator('[data-letter="S"]').click(); await expect(page.locator('[data-cell="86"] .tile.blank')).toContainText('S'); await expect(status(page)).toContainText('CARDS');
});

test('all eight tiles is a huzzah, with 50 extra', async ({ page, site }) => {
  const state = JSON.parse(samples.make(['QUESTION', 'EEAITNRS']));
  await site.open(page, { [site.key]: JSON.stringify({ ...state, game: await fresh(state.game) }) }); await playing(page); await spell(page, 80, [0, 1, 2, 3, 4, 5, 6, 7]); await expect(status(page)).toContainText('with 50 for all eight'); await tool(page, /^Play/).click(); await expect(page.locator('.huzzah')).toBeVisible(); expect((await game(page, site)).log[0].all).toBe(true);
});
// The same tiles with an empty board, at the first turn.
async function fresh(game) { const back = game.board.replace(/\./g, ''); return { ...game, board: '.'.repeat(169), bag: game.bag + back, scores: [0, 0], log: [], quiet: 0 }; }

test('swap and pass each use a turn', async ({ page, site }) => {
  await open(page, site); await tool(page, 'Swap').click(); await page.getByRole('button', { name: 'Swap these tiles' }).click(); await expect(page.locator('#ktoast')).toContainText('at least one'); await page.locator('.swaps button').nth(0).click(); await page.locator('.swaps button').nth(1).click(); await page.getByRole('button', { name: 'Swap these tiles' }).click(); await expect.poll(async () => (await game(page, site)).log[2]).toEqual({ who: 0, type: 'swap', many: 2 });
  await expect(status(page)).toContainText('Your turn', { timeout: 15000 }); await tool(page, 'Swap').click(); await page.getByRole('button', { name: 'Pass without swapping' }).click(); await expect.poll(async () => (await game(page, site)).log[4]).toEqual({ who: 0, type: 'pass' });
});

test('a hint marks the tiles, then places them, and hints run out', async ({ page, site }) => {
  await open(page, site, samples.make(undefined, { hints: 5 })); await expect(tool(page, 'Hint 1')).toBeVisible(); await tool(page, 'Hint 1').click(); expect(await page.locator('.cell.tip').count()).toBeGreaterThan(0); expect(await page.locator('.rack .tip').count()).toBe(await page.locator('.cell.tip').count()); await tool(page, 'Hint 0').click(); await expect(status(page)).toContainText('scores'); await tool(page, 'Undo').click(); while (await page.locator('.tile.fresh').count()) await tool(page, 'Undo').click(); await tool(page, 'Hint 0').click(); await expect(page.locator('#ksheet')).toContainText('You’ve used all 6 hints'); await page.getByRole('button', { name: 'No limit' }).click(); expect((await saved(page, site.key)).settings.hints).toBe(99); await expect(tool(page, 'Hint')).toBeVisible(); expect(await page.locator('.cell.tip').count()).toBeGreaterThan(0);
});

test('tap a word to see what it means, and look one up', async ({ page, site }) => {
  await open(page, site); await page.locator('[data-cell="83"]').click(); await expect(page.locator('#ksheet .meaning h3')).toHaveText('CARD'); await page.locator('#ksheet .foot .btn').click(); await menu(page, 'Words and meanings'); await expect(page.locator('.turns')).toContainText('CARD');
  const look = async word => { await page.getByLabel('Look up a word').fill(word); await page.getByRole('button', { name: 'Look up' }).click(); }; await look('huzzah'); await expect(page.locator('#found')).toContainText('A shout of joy.'); await look('ran'); await expect(page.locator('#found')).toContainText('from “run”'); await look('zzqx'); await expect(page.locator('#found')).toContainText('isn’t in the word list'); await look('<b>x</b>'); await expect(page.locator('#found b')).toHaveCount(0);
});

test('the timer passes the turn, and waits while something is open', async ({ page, site }) => {
  await page.clock.install(); await site.open(page, { [site.key]: samples.make(undefined, {}, { timer: 60 }) }); await page.getByRole('button', { name: /Keep playing/ }).click(); await expect(page.locator('.clock')).toHaveText('1:00'); await page.clock.runFor(5000); await expect(page.locator('.clock')).toHaveText('0:55');
  await page.getByRole('button', { name: 'Help' }).click(); await page.clock.runFor(20000); await page.locator('#ksheet .foot .btn').click(); await expect(page.locator('.clock')).toHaveText('0:55'); await page.clock.runFor(56000); await expect.poll(async () => (await game(page, site)).log[2]).toEqual({ who: 0, type: 'pass' });
});

test('a finished game is counted once, and can be played again on the same board', async ({ page, site }) => {
  const state = JSON.parse(samples.now), all = [...state.game.bag]; state.game.quiet = 3; state.game.scores = [300, 12]; expect(all.length).toBeGreaterThan(0); await open(page, site, JSON.stringify(state)); await tool(page, 'Swap').click(); await page.getByRole('button', { name: 'Pass without swapping' }).click();
  await expect(page.locator('#sheet-title')).toHaveText('Huzzah! You won!'); expect((await saved(page, site.key)).stats).toMatchObject({ played: 7, won: 5, streak: 3 }); await page.reload(); expect((await saved(page, site.key)).stats.played).toBe(7); await expect(page.getByRole('button', { name: /Keep playing/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Your results' }).click(); await expect(page.locator('#ksheet')).toContainText('5 (71%)'); await page.locator('#ksheet .foot .btn').click(); await page.evaluate(() => Kit.ACTIONS.sameboard()); await expect(page.locator('.rack button')).toHaveCount(8); const next = await game(page, site); expect(next.bonus).toBe(state.game.bonus); expect(next.over).toBeNull();
});

test('starting over asks first when a game is going', async ({ page, site }) => {
  await site.open(page, { [site.key]: samples.now }); await page.getByRole('button', { name: 'New game' }).click(); await expect(page.locator('#sheet-title')).toHaveText('Start a new game?'); await page.getByRole('button', { name: 'Cancel' }).click(); expect((await game(page, site)).scores).toEqual([18, 12]);
});

test('leaving while the computer is thinking loses nothing', async ({ page, site }) => {
  await open(page, site); await tool(page, 'Swap').click(); await page.getByRole('button', { name: 'Pass without swapping' }).click(); await expect(status(page)).toContainText('thinking'); await page.getByRole('button', { name: 'First screen' }).click(); await page.waitForTimeout(1500); expect((await game(page, site)).log).toHaveLength(3); await playing(page); await expect(status(page)).toContainText('Your turn', { timeout: 15000 });
});

test('it can all be played from the keyboard', async ({ page, site }) => {
  await open(page, site); await page.locator('[data-cell="84"]').focus(); await page.evaluate(() => { document.querySelector('[data-cell="84"]').tabIndex = 0; }); for (const key of ['ArrowRight', 'ArrowRight']) await page.keyboard.press(key); await expect(page.locator('[data-cell="86"]')).toBeFocused(); await page.keyboard.press('Enter'); await page.keyboard.type('s'); await expect(status(page)).toContainText('CARDS'); await page.keyboard.press('Backspace'); await expect(page.locator('.tile.fresh')).toHaveCount(0); await page.keyboard.type('s'); await page.locator('[data-cell="86"]').focus();
  await tool(page, /^Play/).focus(); await page.keyboard.press('Enter'); await expect.poll(async () => (await game(page, site)).log.length).toBeGreaterThanOrEqual(3);
});

test('the walkthrough shows once, and again when asked', async ({ page, site }) => {
  await site.open(page, {}, { walk: true }); const title = page.locator('#ksheet .step h3'); await expect(page.locator('#sheet-title')).toHaveText('Show me around'); await expect(title).toHaveText('Welcome'); for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Next' }).click(); await expect(title).toHaveText('Need a hand?'); await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('#ksheet')).toBeHidden(); await expect.poll(() => page.evaluate(id => localStorage.getItem(`${id}.walked`), site.app.id)).toBe('true'); await page.reload(); await expect(page.locator('.home')).toBeVisible(); await expect(page.locator('#ksheet')).toBeHidden(); await page.getByRole('button', { name: 'Help' }).click(); await page.getByRole('button', { name: 'Show me around' }).click(); await expect(title).toHaveText('Welcome');
});

test('help shows the version first, and can be searched', async ({ page, site }) => {
  await site.open(page); await page.getByRole('button', { name: 'Help' }).click(); await expect(page.locator('#ksheet .ver')).toHaveText(`Version ${site.app.version}`); await page.getByRole('searchbox').fill('arrow'); await expect(page.locator('#hl h3').first()).toBeVisible(); await expect(page.locator('#hl')).not.toContainText('Tester checklist');
  await page.getByRole('searchbox').fill('zebra'); await expect(page.getByText('Nothing found. Try a different word.')).toBeVisible();
});

test('colors, light and dark, contrast and text size are remembered', async ({ page, site }) => {
  await site.open(page); await menu(page, 'Colors and text size'); for (const name of ['Fantastic', 'Dark', 'Largest']) await page.getByRole('radio', { name, exact: true }).check(); await page.getByRole('checkbox', { name: 'High contrast' }).check(); await page.getByRole('button', { name: 'Done' }).click(); await page.reload();
  for (const [name, value] of Object.entries({ look: 'fantastic', mode: 'dark', text: 'xxl', contrast: 'high' })) await expect(page.locator('html')).toHaveAttribute(`data-${name}`, value);
});

test('the board stays light in every theme, while the rest can be dark', async ({ page, site }) => {
  const bright = selector => page.locator(selector).first().evaluate(e => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(e).backgroundColor; c.fillRect(0, 0, 1, 1); return Math.min(...c.getImageData(0, 0, 1, 1).data.slice(0, 3)); });
  await page.emulateMedia({ colorScheme: 'dark' }); await site.open(page, { [site.key]: samples.now }); await page.locator('.boardrow').click(); expect(await bright('.looks6 .mini')).toBeGreaterThan(190); await page.getByRole('button', { name: 'Done' }).click(); await playing(page);
  for (const look of ['harbor', 'meadow', 'sunset', 'fantastic']) for (const mode of ['auto', 'light', 'dark']) { await page.evaluate(([l, m]) => Object.assign(document.documentElement.dataset, { look: l, mode: m }), [look, mode]); expect(await bright('.cell:not(.a, .b, .c, .d, .s, .at)'), `${look}, ${mode}`).toBeGreaterThan(190); const around = await bright('.scores .bag'); if (mode === 'light') expect(around).toBeGreaterThan(200); else expect(around, `${look}, ${mode}`).toBeLessThan(80); }
});

test('Settings leads to Colors and text size', async ({ page, site }) => { await site.open(page); await page.getByRole('button', { name: 'Settings' }).click(); await page.locator('#ksheet').getByRole('button', { name: 'Colors and text size' }).click(); await expect(page.locator('#sheet-title')).toHaveText('Colors and text size'); await expect(page.getByRole('radio', { name: 'System' })).toBeChecked(); });

test('About this app gives credit in the right order', async ({ page, site }) => { await site.open(page); await menu(page, 'About this app'); await expect(page.locator('#ksheet dt').first()).toHaveText('Jim Perry'); await expect(page.locator('#ksheet dt').nth(1)).toHaveText('Claude'); await expect(page.locator('#ksheet')).toContainText('SCOWL'); await expect(page.locator('#ksheet')).toContainText('WordNet'); });

test('a game can be ended early. It isn’t a loss, and it isn’t kept', async ({ page, site }) => {
  await open(page, site); await menu(page, 'End this game'); await expect(page.locator('#ksheet')).toContainText('18 to 12'); await page.getByRole('button', { name: 'Cancel' }).click(); expect((await game(page, site)).scores).toEqual([18, 12]);
  await menu(page, 'End this game'); await page.getByRole('button', { name: 'End it' }).click(); await expect(page.locator('.home')).toBeVisible(); await expect(page.getByRole('button', { name: /Keep playing/ })).toHaveCount(0); const now = await saved(page, site.key); expect(now.game).toBeNull(); expect(now.stats).toEqual(JSON.parse(samples.now).stats);
  await page.getByRole('button', { name: 'Menu', exact: true }).click(); await expect(page.locator('#ksheet .menu')).not.toContainText('End this game');
});

test('the bag shows how many are left out of how many', async ({ page, site }) => {
  await open(page, site); await page.locator('[data-do=tilesleft]').click(); const line = l => page.locator('#ksheet .left li').nth('ABCDEFGHIJKLMNOPQRSTUVWXYZ?'.indexOf(l)); await expect(line('E').locator(':scope > span:last-child')).toHaveText('E: 9 of /10'); await expect(line('?').locator(':scope > span:last-child')).toHaveText('blank: 1 of /2');
  await page.keyboard.press('Escape'); await page.locator('[data-do=home]').click(); await page.getByRole('button', { name: 'New game' }).click(); await page.locator('#ksheet').getByRole('button', { name: 'New game' }).click(); await expect(page.locator('.rack button').first()).toBeVisible(); await page.locator('[data-do=tilesleft]').click(); await expect(line('E').locator(':scope > span:last-child')).toContainText('/11');
});

test('words people use for themselves count, and slurs don’t', async ({ page, site }) => {
  await site.open(page); expect(await page.evaluate(async () => { const tree = Engine.readWords(await (await fetch('words.txt')).text()); return ['QUEER', 'GAY', 'LESBIAN', 'TRANS', 'NONBINARY', 'PANSY', 'PADDY', 'SAPPHIC', 'FAG'].map(w => Engine.isWord(tree, w, { family: true })); })).toEqual([true, true, true, true, true, true, true, true, false]);
  await menu(page, 'Words and meanings'); await page.getByLabel('Look up a word').fill('pansy'); await page.getByRole('button', { name: 'Look up' }).click(); await expect(page.locator('#found')).toContainText('garden flower');
});
