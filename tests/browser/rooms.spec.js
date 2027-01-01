'use strict';
// Two simulated phones play each other through the real room script, running in a pretend Google.
const fs = require('node:fs'), path = require('node:path');
const { test, expect, saved, menu, ROOT } = require('./site.js'), samples = require('../unit/samples.js'), { google } = require('../unit/google.js'), { load } = require('../unit/helpers.js'), { watch } = require('./private.js');
const { Engine } = load('boards.js', 'engine.js'), tree = Engine.readWords(fs.readFileSync(path.join(ROOT, 'words.txt'), 'utf8')), ADDRESS = 'https://script.google.com/macros/s/TEST-ROOMS/exec';

// A phone of its own, with its own storage. room.off makes the signal fail.
async function phone(browser, site, room, info, name, before = {}) {
  const context = await browser.newContext({ ...info.project.use, serviceWorkers: 'block' }), page = await context.newPage(); page.problems = []; page.on('pageerror', e => page.problems.push(e.message)); await watch(page);
  await context.route(url => url.origin === 'https://script.google.com', route => { if (room.off) return route.abort(); room.asked.push(route.request().postData()); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(room.g.post(route.request().postData())) }); });
  await site.open(page, { [site.key]: JSON.stringify({ ...JSON.parse(samples.now), game: null, rooms: [], past: [], player: '', name, ...before }) }); return page;
}
const ready = site => { if (!site.practice) site.edit('version.js', /rooms: '[^']*'/, `rooms: '${ADDRESS}'`); site.practice = true; return { g: google(), asked: [], off: false }; };
const go = (page, name) => page.locator('#ksheet').getByRole('button', { name }).click();
async function start(page) { await page.locator('.home [data-do=people]').click(); await go(page, 'Start a new room'); await expect(page.locator('#sheet-title')).toHaveText(/^Room [A-Z]+\d\d$/); await quiet(page); return (await page.locator('#sheet-title').textContent()).slice(5); }
const quiet = page => expect(page.locator('dialog.working[open]')).toHaveCount(0, { timeout: 8000 });
async function join(page, code) { await page.locator('.home [data-do=people]').click(); await go(page, 'Join with a code'); await page.locator('#roomcode').fill(code.toLowerCase()); await go(page, 'Join'); await expect(page.locator('.rack button').first()).toBeVisible(); await quiet(page); }
async function pair(browser, site, info) { const room = ready(site), ann = await phone(browser, site, room, info, 'Ann'), code = await start(ann); await ann.keyboard.press('Escape'); const bo = await phone(browser, site, room, info, 'Bo'); await join(bo, code); const g = kept(room).game; if (!Engine.hint(tree, { board: g.board, bonus: g.bonus, rack: g.racks[g.turn], family: true })) return pair(browser, site, info); return { room, ann, bo, code }; } // deals again when the first rack has no word
const view = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)).rooms[0], `${require('./site.js').APP.id}.data`);
const kept = room => JSON.parse(room.g.rows[1][2]);
const turnOf = async r => ((await view(r.ann)).game.turn === 0 ? [r.ann, r.bo] : [r.bo, r.ann]);
// Puts a real word on the board by tapping, as a person would, without playing it.
async function word(page) {
  const { game: g } = await view(page), ask = { board: g.board, bonus: g.bonus, rack: g.racks[0], family: g.family }, best = Engine.hint(tree, ask) || Engine.think(tree, { ...ask, bag: 0, level: 'hard' }), used = new Set();
  for (const [cell, letter] of best.tiles) { const slot = [...g.racks[0]].findIndex((l, i) => !used.has(i) && l === (letter > 'Z' ? '?' : letter)); used.add(slot); await page.locator(`.rack [data-slot="${slot}"]`).click(); await page.locator(`[data-cell="${cell}"]`).click(); if (letter > 'Z') await page.locator(`#ksheet [data-letter="${letter.toUpperCase()}"]`).click(); }
  return best;
}
const play = page => page.locator('.tools [data-do=play]').click();

test('two phones share a game: names, turns, scores, and nobody’s tiles leak', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info); await expect(r.ann.locator('.scores')).toContainText('Bo', { timeout: 9000 }); await expect(r.bo.locator('.scores')).toContainText('Ann');
  for (let n = 0; n < 3; n++) {
    const [now, next] = await turnOf(r); await expect(now.locator('.status')).toContainText('Your turn'); await expect(next.locator('.status')).toContainText(n ? 'Waiting for' : 'goes first'); await word(now); await play(now);
    await expect.poll(async () => (await view(next)).game.log.length, { timeout: 9000 }).toBe(n + 1); expect((await view(next)).game.board).toBe((await view(now)).game.board); await expect(next.locator('.status')).toContainText('Your turn');
  }
  const a = await view(r.ann), b = await view(r.bo); expect(a.game.scores).toEqual([...b.game.scores].reverse()); expect(a.game.racks[1]).toMatch(/^\?+$/); expect(b.game.racks[1]).toMatch(/^\?+$/); expect(r.ann.problems.concat(r.bo.problems)).toEqual([]);
});

test('a turn that doesn’t send keeps the tiles, says so, and counts once when it does', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now] = await turnOf(r); await word(now); const tiles = await now.locator('.cell .fresh').count(); r.room.off = true; await play(now); await expect(now.locator('body')).toContainText('didn’t send'); await expect(now.locator('.cell .fresh')).toHaveCount(tiles);
  r.room.off = false; await play(now); await expect(now.locator('.cell .fresh')).toHaveCount(0); expect(kept(r.room).game.log.length).toBe(1);
});

test('the order you put your tiles in is kept when news comes', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now, next] = await turnOf(r); await next.locator('[data-do=shuffle]').click(); const mine = (await view(next)).game.racks[0]; await word(now); await play(now); await expect(next.locator('.status')).toContainText('Your turn', { timeout: 9000 }); expect((await view(next)).game.racks[0]).toBe(mine);
});

test('a finished game counts once, and Play again starts the next on both phones', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info); for (let n = 0; n < 4; n++) { const [now, next] = await turnOf(r); await now.locator('[data-do=swap]').click(); await go(now, 'Pass without swapping'); await expect.poll(async () => (await view(next)).game.log.length, { timeout: 9000 }).toBe(n + 1); }
  await expect(r.ann.locator('#sheet-title')).toHaveText(/won|tie/, { timeout: 9000 }); for (const p of [r.ann, r.bo]) expect((await saved(p, site.key)).stats.people[0]).toBe(3);
  await expect(r.bo.locator('#sheet-title')).toHaveText(/won|tie/, { timeout: 9000 }); await go(r.ann, /Play again/); await expect.poll(async () => (await view(r.bo)).round, { timeout: 9000 }).toBe(2); await quiet(r.ann); expect((await view(r.ann)).round).toBe(2); expect((await saved(r.ann, site.key)).stats.people[0]).toBe(3);
  for (const [p, name] of [[r.ann, 'Bo'], [r.bo, 'Ann']]) { const { past } = await saved(p, site.key); expect(past.map(x => [x.person, x.other])).toEqual([[true, name]]); }
});

test('a room is kept when the game is closed, and shows whose turn it is', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now, next] = await turnOf(r); await next.locator('[data-do=home]').click(); await word(now); await play(now); await next.goto(site.url); const button = next.locator('.home [data-do=current]'); await expect(button).toContainText('Your turn', { timeout: 9000 });
  await button.click(); await next.locator('#ksheet [data-do=openroom]').click(); await expect(next.locator('.status')).toContainText('Your turn');
});

test('leaving tells the other player, and clears the room when both have gone', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info); await r.ann.locator('header [data-do=room]').click(); await go(r.ann, 'End this game'); await go(r.ann, 'End it'); await expect(r.ann.locator('.home')).toBeVisible(); expect((await saved(r.ann, site.key)).rooms).toEqual([]);
  await expect.poll(async () => { await r.bo.evaluate(() => dispatchEvent(new Event('online'))); return r.bo.locator('.status').textContent(); }, { timeout: 20000 }).toContain('ended this game'); await r.bo.locator('header [data-do=room]').click(); await go(r.bo, 'Leave the room'); await go(r.bo, 'Leave'); await expect(r.bo.locator('.home')).toBeVisible(); expect(r.room.g.rows.length).toBe(1);
});

test('a room link fills in the code, asks a name first, and leaves the address clean', async ({ browser, site }, info) => {
  const room = ready(site), ann = await phone(browser, site, room, info, 'Ann'), code = await start(ann); await expect(ann.locator('.roomqr')).toBeVisible(); const bo = await phone(browser, site, room, info, ''); await bo.goto('about:blank'); await bo.goto(`${site.url}#${code}`);
  await bo.locator('#myname').fill('<b>Bo</b>'); await go(bo, 'Save'); await expect(bo.locator('#roomcode')).toHaveValue(code); expect(bo.url()).toBe(site.url); await go(bo, 'Join'); await expect(bo.locator('.scores')).toContainText('Ann'); expect((await saved(bo, site.key)).name).toBe('bBob');
});

test('a room link on a new phone shows the walkthrough first, then the room', async ({ browser, site }, info) => {
  const room = ready(site), ann = await phone(browser, site, room, info, 'Ann'), code = await start(ann), bo = await phone(browser, site, room, info, 'Bo'); await bo.evaluate(id => localStorage.removeItem(`${id}.walked`), site.app.id); await bo.goto('about:blank'); await bo.goto(`${site.url}#${code}`);
  await expect(bo.locator('#ksheet .step h3')).toHaveText('Welcome'); await go(bo, 'Next'); await bo.locator('#ksheet .bar').getByRole('button', { name: 'Close' }).click(); await expect(bo.locator('#roomcode')).toHaveValue(code); await go(bo, 'Join'); await expect(bo.locator('.scores')).toContainText('Ann');
});

test('a wrong code, a full room and no signal each get a plain answer', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), cy = await phone(browser, site, r.room, info, 'Cy'), err = cy.locator('#joining .err'); await cy.locator('.home [data-do=people]').click(); await go(cy, 'Join with a code');
  for (const [code, words] of [['cat', 'a word and two numbers'], ['PANDA10', 'no room with that code'], [r.code, 'already playing']]) { await cy.locator('#roomcode').fill(code); await go(cy, 'Join'); await expect(err).toContainText(words); } r.room.off = true; await go(cy, 'Join'); await expect(err).toContainText('Check your signal');
});

test('pictures for feedback and its details never hold a name or a code', async ({ browser, site }, info) => {
  const room = ready(site), ann = await phone(browser, site, room, info, 'Zelda Quixote'), code = await start(ann), bo = await phone(browser, site, room, info, 'Wolfgang Yax'); await join(bo, code); await expect(ann.locator('.scores')).toContainText('Wolfgang', { timeout: 9000 }); const shot = async () => { await ann.evaluate(async () => { self.painted.words = []; await Snapshot.take(); }); return (await ann.evaluate(() => self.painted.words)).join(' '); };
  for (const step of [async () => {}, () => ann.keyboard.press('Escape'), () => ann.locator('[data-do=words], [data-do=tilesleft]').first().click(), async () => { await ann.keyboard.press('Escape'); await ann.locator('[data-do=home]').click(); await ann.locator('.home [data-do=people]').click(); }]) { await step(); expect(await shot()).not.toMatch(new RegExp(`Zelda|Quixote|Wolfgang|Yax|${code}`, 'i')); }
  await ann.locator('#ksheet [data-do=openroom]').click(); expect(await ann.evaluate(() => APP.context())).not.toMatch(new RegExp(`Zelda|Wolfgang|${code}`, 'i'));
});

test('a game with the computer goes on beside a room', async ({ browser, site }, info) => {
  const room = ready(site), page = await phone(browser, site, room, info, 'Ann', { game: JSON.parse(samples.now).game }); await start(page); await page.keyboard.press('Escape'); await page.locator('[data-do=home]').click(); await page.getByRole('button', { name: /Keep playing, 18 to 12/ }).click(); await expect(page.locator('.scores')).toContainText('Computer'); await expect(page.locator('[data-cell="82"] .tile')).toBeVisible();
  const state = await saved(page, site.key); expect(state.game).toEqual(JSON.parse(samples.now).game); expect(state.rooms.length).toBe(1);
});

for (const [width, height] of [[320, 568], [360, 640], [390, 780], [1280, 720]]) test(`room screens fit at ${width} by ${height}, with long names and the largest text`, async ({ browser, site }, info) => {
  const room = ready(site), ann = await phone(browser, site, room, info, 'Maximiliana Longname'); await ann.setViewportSize({ width, height }); for (const text of ['normal', 'xxl']) { await ann.evaluate(t => { document.documentElement.dataset.text = t; }, text); await ann.screenshot({ path: `/tmp/home-${width}-${text}.png` }); expect(await ann.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); }
  const code = await start(ann), bo = await phone(browser, site, room, info, 'Bartholomew Longname'); await join(bo, code); expect(await ann.evaluate(() => { const b = document.querySelector('#ksheet .body'); return b.scrollWidth - b.clientWidth; })).toBeLessThanOrEqual(0); await ann.keyboard.press('Escape'); await expect(ann.locator('.scores')).toContainText('Barth', { timeout: 9000 });
  expect(await ann.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); const go2 = await ann.locator('.tools .go').boundingBox(); if (height > 600) expect(go2.y + go2.height).toBeLessThanOrEqual(height); await ann.screenshot({ path: `/tmp/room-${width}.png` });
});

test('without an address there are no rooms', async ({ page, site }) => { site.edit('version.js', /rooms: '[^']*'/, "rooms:  ''"); await site.open(page); await expect(page.locator('[data-do=people]')).toHaveCount(0); await menu(page, 'Privacy'); await expect(page.locator('#ksheet')).not.toContainText('room'); });

test('only a real room code in the address opens the join screen', async ({ page, site }) => {
  ready(site); await site.open(page); for (const part of ['room=DUCK42', 'help', 'DUCK', 'x-DUCK42']) { await page.evaluate(h => { location.hash = h; }, part); await page.waitForTimeout(120); await expect(page.locator('#ksheet')).toBeHidden(); }
  await page.evaluate(() => { location.hash = 'duck42'; }); await expect(page.locator('#sheet-title')).toHaveText('What’s your name?');
});

test('with no signal it stops asking and says so, and catches up when the signal is back', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [, next] = await turnOf(r); await next.context().setOffline(true); await next.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await expect(next.locator('.status')).toContainText('No signal', { timeout: 9000 });
  await next.context().setOffline(false); await expect(next.locator('.status')).not.toContainText('No signal', { timeout: 9000 });
});

test('the room code is at the top of the game, and the first screen lists current games', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now] = await turnOf(r); await expect(now.locator('header .code')).toHaveText(`Room ${r.code}`); await now.locator('header .code').click(); await expect(now.locator('#sheet-title')).toHaveText(`Room ${r.code}`); await now.keyboard.press('Escape');
  await now.locator('[data-do=home]').click(); await expect(now.locator('.home [data-do=current]')).toContainText('Your turn'); await now.locator('.home [data-do=current]').click(); const line = now.locator('#ksheet .people .go'); await expect(line).toContainText(r.code); await expect(line).toContainText(now === r.ann ? 'Bo' : 'Ann'); await expect(line).toContainText('0 to 0'); expect(await line.evaluate(b => new Set([b, ...b.querySelectorAll('small, b')].map(x => getComputedStyle(x).color)).size)).toBe(1);
});

test('words can be tried while waiting, and stay put when the turn comes', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now, next] = await turnOf(r); await now.waitForTimeout(100); const best = await word(now); const used = new Set(best.tiles.map(t => t[0])), clear = [0, 1, 2].find(c => !used.has(c));
  await next.locator('.rack [data-slot="0"]').click(); await next.locator(`[data-cell="${clear}"]`).click(); if (await next.locator('#ksheet .letters').isVisible()) await next.locator('#ksheet [data-letter="E"]').click(); await expect(next.locator('.cell .fresh')).toHaveCount(1);
  await next.locator('.tools [data-do=play]').click(); await expect(next.locator('#ktoast')).toContainText('not your turn yet'); expect(kept(r.room).game.log.length).toBe(0); await play(now);
  await expect(next.locator('#ktoast')).toContainText('Your turn', { timeout: 9000 }); await expect(next.locator('.cell .fresh')).toHaveCount(1); await expect(next.locator('.rack button')).toHaveCount(7); expect(r.ann.problems.concat(r.bo.problems)).toEqual([]);
});

test('tiles go back when the other player uses the same squares', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now, next] = await turnOf(r), best = await word(now); await next.locator('.rack [data-slot="0"]').click(); await next.locator(`[data-cell="${best.tiles[0][0]}"]`).click(); if (await next.locator('#ksheet .letters').isVisible()) await next.locator('#ksheet [data-letter="E"]').click(); await expect(next.locator('.cell .fresh')).toHaveCount(1);
  await play(now); await expect(next.locator('#ktoast')).toContainText('back on your rack', { timeout: 9000 }); await expect(next.locator('.cell .fresh')).toHaveCount(0); await expect(next.locator('.rack button')).toHaveCount(8);
});

test('ending a room game tells the other player, counts for nobody, and clears both phones', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), [now, next] = await turnOf(r); await word(now); await play(now); await expect(now.locator('.status')).toContainText('Waiting for'); await menu(now, 'End this game'); await go(now, 'End it'); await expect(now.locator('.home')).toBeVisible();
  await expect.poll(async () => { await next.evaluate(() => dispatchEvent(new Event('online'))); return next.locator('.status').textContent(); }, { timeout: 20000 }).toContain('ended this game'); await next.locator('[data-do=home]').click(); await expect.poll(() => r.room.g.rows.length).toBe(1);
  for (const p of [now, next]) { const s = await saved(p, site.key); expect(s.rooms).toEqual([]); expect(s.past).toEqual([]); expect(s.stats.people).toEqual([2, 1]); }
});

test('a room started before 1.2.0 keeps its tiles', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info), row = r.room.g.rows[1], room = JSON.parse(row[2]); delete room.game.tiles; room.rev++; row[2] = JSON.stringify(room); r.room.g.cache.delete(r.code); const [now] = await turnOf(r); await word(now); await play(now); await expect(now.locator('.status')).toContainText('Waiting for'); expect((await view(now)).game.tiles).toBe(1);
});

test('a long room code fits at the top of a small phone', async ({ browser, site }, info) => {
  const r = await pair(browser, site, info); await r.ann.setViewportSize({ width: 320, height: 568 }); for (const text of ['normal', 'xxl']) { await r.ann.evaluate(t => { document.documentElement.dataset.text = t; document.querySelector('header .code span').textContent = 'SPARROW42'; }, text); expect(await r.ann.evaluate(() => { const c = document.querySelector('header .code'); return c.scrollWidth - c.clientWidth; })).toBeLessThanOrEqual(0); expect((await r.ann.locator('header .code').boundingBox()).width).toBeGreaterThan(60); }
});
