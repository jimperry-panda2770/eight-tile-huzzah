'use strict';
/* Gives every test its own copy of the app, on its own address, in a folder like GitHub Pages uses.
   The copy can be changed while the app is open, which is how a published update looks to a phone. */
const base = require('@playwright/test'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { serve } = require('../../scripts/serve.js'), { readApp } = require('../../scripts/project.js');
const ROOT = path.join(__dirname, '..', '..'), APP = readApp(ROOT), FOLDER = 'example-app';
const SKIP = /^(node_modules|\.git|test-results|playwright-report|docs)([\\/]|$)/;

const test = base.test.extend({
  // Every page is watched for errors and blocked content. A test that expects some can empty the list.
  errors: [async ({ context }, use) => {
    const errors = [];
    const watch = page => { page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
    context.on('page', watch);
    await use(errors);
    base.expect(errors, 'errors in the page').toEqual([]);
  }, { auto: true }],

  site: async ({ context, errors }, use) => {
    void errors;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-site-')), broken = new Set(), outside = [], allowed = new Set();
    fs.cpSync(ROOT, root, { recursive: true, filter: from => !SKIP.test(path.relative(ROOT, from)) });
    const server = await serve({ getRoot: () => root, folder: FOLDER, answer: name => (broken.has(name) ? 500 : 0) });
    // Nothing in a test may reach the internet. Any attempt is written down.
    // The app's own security policy stops outside requests too, and a blocked one shows up as an error.
    allowed.add(new URL(server.url).origin);
    await context.route(url => !allowed.has(url.origin) && /^https?:/.test(url.href), route => { outside.push({ url: route.request().url(), body: route.request().postData() }); return route.abort(); });

    // The room script is an approved address. Here it always says that nothing is new, unless a test plays real rooms (rooms.spec.js).
    const asked = []; if (APP.rooms) await context.route(APP.rooms, route => { asked.push(route.request().postData()); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true,"same":true}' }); });

    const site = {
      asked,
      url: server.url, root, broken, outside, app: APP,
      allow: origin => allowed.add(origin), // another server on this computer
      edit(name, from, to) { const file = path.join(root, name), text = fs.readFileSync(file, 'utf8'), next = text.replace(from, to); if (next === text) throw new Error(`Nothing changed in ${name}`); fs.writeFileSync(file, next); },
      // Publishes a new version, the way a release would.
      publish(version, main = 'Something new.') {
        site.edit('version.js', /\n {2}version: '[^']+'/, `\n  version: '${version}'`);
        site.edit('version.js', 'notes: [', `notes: [\n    { version: '${version}', date: 'January 1, 2027', main: '${main}', items: ['${main}'] },`);
      },
      // Opens the app with the walkthrough already seen, and anything else that was saved before.
      async open(page, saved = {}, { walk = false } = {}) {
        const start = { ...(walk ? {} : { [`${APP.id}.walked`]: 'true' }), ...saved };
        await page.goto(`${server.url}icon-192.png`);
        await page.evaluate(all => { for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, start);
        await page.goto(server.url); await page.locator('#main').waitFor();
      },
      // Waits until the app is saved on the device and in charge of its own page.
      ready: page => page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true })); }),
      key: `${APP.id}.data`
    };
    await use(site);
    base.expect(outside, 'requests to other websites').toEqual([]);
    await server.close(); fs.rmSync(root, { recursive: true, force: true });
  }
});

const { expect } = base;
const saved = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const menu = async (page, name) => { await page.getByRole('button', { name: 'Menu', exact: true }).click(); await page.locator('#ksheet .menu').getByRole('button', { name }).click(); }; // a line in the menu, not the speech bubble above it
const playing = async page => { await page.getByRole('button', { name: /Keep playing/ }).click(); await expect(page.locator('.rack button').first()).toBeVisible(); }; // carries on with the saved game
const spell = async (page, cell, slots) => { await page.locator(`[data-cell="${cell}"]`).click(); for (const slot of slots) await page.locator(`.rack [data-slot="${slot}"]`).click(); }; // with the arrow, across
const score = async page => (await page.locator('.who b').allTextContents()).map(Number);

module.exports = { test, expect, APP, ROOT, FOLDER, saved, menu, playing, spell, score };
