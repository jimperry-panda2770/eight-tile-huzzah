'use strict';
// Dragging tiles with a finger. A tile once stayed floating on the screen when a phone stopped reporting the finger partway.
const { test, expect } = require('./site.js');

test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

async function start(page, site) {
  await page.addInitScript(() => localStorage.setItem('eight-tile-huzzah.walked', 'true'));
  await page.goto(site.url);
  // A game where it is the player's turn, with known tiles.
  await page.evaluate(() => {
    const game = Engine.newGame({ layout: 'starburst', first: 0 }), pool = [...(game.bag + game.racks.join(''))];
    const take = letters => { for (const l of letters) pool.splice(pool.indexOf(l), 1); return letters; };
    game.racks = [take('HOUSEPLA'), take('EEAITNRS')]; game.bag = pool.join('');
    localStorage.setItem('eight-tile-huzzah.data', JSON.stringify({ ...Model.fresh(), game }));
  });
  await page.reload(); await page.getByRole('button', { name: /Keep playing/ }).tap(); await expect(page.locator('.rack button')).toHaveCount(8);
  const send = await page.context().newCDPSession(page);
  const middle = async selector => { const b = await page.locator(selector).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const touch = (type, ...touchPoints) => send.send('Input.dispatchTouchEvent', { type, touchPoints });
  return { middle, touch };
}
const ghosts = page => page.locator('.ghost');

test('a dragged tile lands on its square and nothing is left floating', async ({ page, site }) => {
  const { middle, touch } = await start(page, site), from = await middle('.rack [data-slot="0"]'), to = await middle('[data-cell="84"]');
  await touch('touchStart', from); for (let i = 1; i <= 6; i++) await touch('touchMove', { x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y + 34 - from.y) * i / 6 }); await touch('touchEnd');
  await expect(page.locator('[data-cell="84"] .tile b')).toHaveText('H'); await expect(ghosts(page)).toHaveCount(0); await expect(page.locator('.rack button')).toHaveCount(7);
});

test('the tile under the finger stays in the page while it is dragged', async ({ page, site }) => {
  const { middle, touch } = await start(page, site), from = await middle('.rack [data-slot="1"]');
  await page.evaluate(() => { window.held = document.querySelector('.rack [data-slot="1"]'); });
  await touch('touchStart', from); await touch('touchMove', { x: from.x, y: from.y - 40 }); await expect(ghosts(page)).toHaveCount(1);
  expect(await page.evaluate(() => window.held.isConnected), 'phones stop reporting the finger when its tile is removed').toBe(true);
  await touch('touchEnd'); await expect(ghosts(page)).toHaveCount(0); await expect(page.locator('.rack button')).toHaveCount(8);
});

test('a drag the phone never finishes is cleared by the next touch', async ({ page, site }) => {
  await start(page, site);
  const point = (type, selector, id, y = 0) => page.evaluate(([kind, where, pointerId, up]) => {
    const node = document.querySelector(where), b = node.getBoundingClientRect();
    node.dispatchEvent(new PointerEvent(kind, { bubbles: true, pointerId, pointerType: 'touch', isPrimary: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 - up }));
  }, [type, selector, id, y]);
  for (const [slot, id] of [[0, 51], [3, 52], [6, 53]]) { await point('pointerdown', `.rack [data-slot="${slot}"]`, id); await point('pointermove', '.rack', id, 60); }
  expect(await ghosts(page).count()).toBeLessThanOrEqual(1);
  await page.locator('.scores .who').first().tap(); await expect(ghosts(page)).toHaveCount(0); await expect(page.locator('.rack button')).toHaveCount(8);
});

test('leaving the game or the app clears a tile being dragged', async ({ page, site }) => {
  const { middle, touch } = await start(page, site), from = await middle('.rack [data-slot="2"]');
  await touch('touchStart', from); await touch('touchMove', { x: from.x, y: from.y - 60 }); await expect(ghosts(page)).toHaveCount(1);
  await page.evaluate(() => dispatchEvent(new Event('blur'))); await expect(ghosts(page)).toHaveCount(0);
  await touch('touchEnd'); await expect(page.locator('.rack button')).toHaveCount(8);
});

test('a tile on the board can be moved, or dragged back to the rack', async ({ page, site }) => {
  const { middle, touch } = await start(page, site);
  await page.locator('.rack [data-slot="0"]').tap(); await page.locator('[data-cell="84"]').tap();
  const go = async (a, b, lift) => { const from = await middle(a), to = await middle(b); await touch('touchStart', from); for (let i = 1; i <= 6; i++) await touch('touchMove', { x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y + lift - from.y) * i / 6 }); await touch('touchEnd'); };
  await go('[data-cell="84"]', '[data-cell="45"]', 34); await expect(page.locator('[data-cell="45"] .tile b')).toHaveText('H'); await expect(page.locator('[data-cell="84"] .tile')).toHaveCount(0);
  await go('[data-cell="45"]', '.rack', 0); await expect(page.locator('.rack button')).toHaveCount(8); await expect(page.locator('.board .tile')).toHaveCount(0); await expect(ghosts(page)).toHaveCount(0);
});

test('the arrow explains itself, turns, and fills in a word', async ({ page, site }) => {
  await start(page, site); const square = page.locator('[data-cell="84"]'), status = page.locator('.status');
  const top = async () => (await page.locator('.board').boundingBox()).y, before = await top();
  await square.tap(); await expect(square).toHaveText('→'); expect(await top(), 'the board stays still under the finger').toBe(before); await expect(status).toContainText('across'); await expect(status).toContainText('Tap the arrow');
  await square.tap(); await expect(square).toHaveText('↓'); await expect(status).toContainText('down');
  for (const slot of [0, 1, 2, 3, 4]) await page.locator(`.rack [data-slot="${slot}"]`).tap();
  await expect(status).toContainText('HOUSE'); await expect(page.locator('[data-cell="136"] .tile b')).toHaveText('E');
  await page.locator('[data-cell="149"]').tap(); await expect(page.locator('.cell.at')).toHaveCount(0); await expect(status).toContainText('HOUSE');
});

test('the walkthrough shows how to spell with the arrow', async ({ page, site }) => {
  await page.goto(site.url); const sheet = page.locator('#ksheet');
  for (let i = 0; i < 2; i++) await sheet.getByRole('button', { name: 'Next' }).tap();
  await expect(sheet).toContainText('Spell a whole word'); await expect(sheet.locator('.demo')).toHaveCount(3);
});

test('the search box in Help is a normal size', async ({ page, site }) => {
  await start(page, site); await page.getByRole('button', { name: 'Help', exact: true }).tap();
  expect((await page.locator('#ksheet .field').boundingBox()).height).toBeLessThan(90);
});
