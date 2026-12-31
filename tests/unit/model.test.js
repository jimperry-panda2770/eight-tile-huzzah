'use strict';
// What this game saves: checked before it is used, and never changed by opening it.
const test = require('node:test'), assert = require('node:assert/strict');
const { FakeStorage, load, plain } = require('./helpers.js'), samples = require('./samples.js');
const { Engine, Data, Model } = load('version.js', 'data.js', 'boards.js', 'engine.js', 'rooms.js', 'model.js'), KEY = `${Model.id}.data`, make = storage => Data.create(Model, { storage, appVersion: '1.0.0' });

test('a new phone starts ready to play, and nothing is written', () => { const storage = new FakeStorage(), { status, state } = make(storage).load(); assert.equal(status, 'new'); assert.equal(state.game, null); assert.equal(state.settings.family, true); assert.equal(storage.writes, 0); assert.deepEqual(plain(Model.tidy(state)), plain(state)); });
test('a game, settings and results come back exactly as they were', () => { const storage = new FakeStorage({ [KEY]: samples[4] }), data = make(storage), { status, state } = data.load(); assert.equal(status, 'ok'); assert.deepEqual(plain(state), JSON.parse(samples[4])); assert.equal(storage.writes, 0); assert.equal(data.save(state), true); assert.deepEqual(JSON.parse(storage.getItem(KEY)), JSON.parse(samples[4])); });
test('a backup brings the same game back on another phone', () => { const first = make(new FakeStorage({ [KEY]: samples[4] })), file = first.backup(first.load().state), second = make(new FakeStorage()); second.load(); assert.deepEqual(plain(second.readBackup(file).state), JSON.parse(samples[4])); });

const breaks = {
  'a tile too many': s => { s.game.bag += 'E'; }, 'a missing tile': s => { s.game.racks[0] = s.game.racks[0].slice(1); }, 'nine tiles on a rack': s => { s.game.racks[0] += s.game.bag[0]; s.game.bag = s.game.bag.slice(1); }, 'a short board': s => { s.game.board = s.game.board.slice(1); }, 'a made-up bonus': s => { s.game.bonus = `x${s.game.bonus.slice(1)}`; },
  'code in a word': s => { s.game.log[0].words[0][0] = '<img src=x>'; }, 'code in the best word': s => { s.stats.word[0] = '<b>'; }, 'a negative score': s => { s.game.scores[0] = -5; }, 'a third player': s => { s.game.turn = 2; }, 'an unknown level': s => { s.settings.level = 'extreme'; }, 'no settings': s => { delete s.settings; }, 'no results': s => { delete s.stats; }, 'an odd ending': s => { s.game.over = { why: 'bored' }; }
};
for (const [name, spoil] of Object.entries(breaks)) test(`${name} is noticed, and the original is left alone`, () => { const state = JSON.parse(samples[4]); spoil(state); const storage = new FakeStorage({ [KEY]: JSON.stringify(state) }), data = make(storage); assert.equal(data.load().status, 'damaged'); assert.equal(data.save(Model.fresh()), false); assert.equal(storage.getItem(KEY), JSON.stringify(state)); });
test('unknown parts are dropped', () => { const state = JSON.parse(samples[4]); state.extra = 1; state.game.extra = 1; state.settings.extra = 1; assert.deepEqual(plain(Model.tidy(state)), JSON.parse(samples[4])); });

test('results add up after a win, a loss and a tie', () => {
  const log = [{ who: 0, type: 'play', words: [['CAT', 9], ['ZOO', 99]], total: 158, cells: [], all: true }, { who: 1, type: 'play', words: [['QUIZZES', 200]], total: 200, cells: [], all: true }], end = (winner, mine) => ({ level: 'easy', scores: [mine, 50], log, over: { winner } });
  let s = Model.record({ ...samples.stats, people: [0, 0] }, end(0, 400)); assert.equal(s.played, 7); assert.equal(s.won, 5); assert.equal(s.streak, 3); assert.equal(s.best, 400); assert.deepEqual(plain(s.word), ['ZOO', 99], 'only the player’s words'); assert.equal(s.eights, 2); assert.deepEqual(plain(s.levels.easy), [5, 4]);
  s = Model.record(s, end(0, 10)); assert.equal(s.longest, 4); assert.equal(s.best, 400); s = Model.record(s, end(1, 10)); assert.equal(s.streak, 0); assert.equal(s.longest, 4); s = Model.record(s, end(null, 50)); assert.equal(s.won, 6); assert.equal(s.played, 10); assert.equal(samples.stats.played, 6);
});

test('a game from before rooms is upgraded, with nothing lost and a copy of the original kept', () => {
  const storage = new FakeStorage({ [KEY]: samples[1] }), data = make(storage), { status, state } = data.load(), old = JSON.parse(samples[1]); assert.equal(status, 'upgraded');
  assert.deepEqual(plain(state), { ...old, schema: 4, game: { ...old.game, tiles: 1 }, stats: { ...old.stats, people: [0, 0] }, name: '', player: '', rooms: [], past: [] }); assert.equal(storage.getItem(data.copies()[0].key), samples[1]); assert.deepEqual(plain(make(storage).load().state), plain(state));
});
test('an upgrade that is stopped at any point leaves the original as it was', () => {
  for (let at = 1; at < 5; at++) { const storage = new FakeStorage({ [KEY]: samples[1] }); storage.failOn = (_k, _v, n) => n >= at; const result = make(storage).load(); if (result.status === 'failed') assert.equal(storage.getItem(KEY), samples[1]); else { assert.equal(result.status, 'upgraded'); assert.ok(at > 1); } }
});
test('a backup file from before rooms can still be brought back', () => {
  const old = JSON.parse(samples[1]), store = make(new FakeStorage()); store.load(); const file = JSON.stringify({ kind: 'pwa-backup', format: 1, app: Model.id, appVersion: '1.0.1', schema: 1, made: '2026-12-31T00:00:00.000Z', checksum: Data.checksum(JSON.stringify(old)), data: old });
  const { state } = store.readBackup(file); assert.deepEqual(plain(state.game), { ...old.game, tiles: 1 }); assert.deepEqual(plain(state.rooms), []);
});
const roomBreaks = { 'code in a name': r => { r.other = '<b>x'; }, 'a made-up code': r => { r.code = 'x'; }, 'the other player’s letters': r => { r.game.racks[1] = 'AAAAAAAA'; }, 'a lost tile in a room': r => { r.game.bag += '?'; }, 'a room with no game': r => { r.game = null; } };
for (const [name, spoil] of Object.entries(roomBreaks)) test(`${name} is noticed`, () => { const state = JSON.parse(samples[4]); spoil(state.rooms[0]); assert.throws(() => Model.tidy(state)); });
test('a game against a person is counted apart from the computer', () => { const log = [{ who: 0, type: 'play', words: [['CAT', 9]], total: 9, cells: [], all: false }], s = Model.record(JSON.parse(samples[4]).stats, { level: 'easy', scores: [90, 50], log, over: { winner: 0 } }, true); assert.deepEqual(plain(s.people), [3, 2]); assert.deepEqual(plain(s.levels.easy), [4, 3]); assert.equal(s.played, 7); });

test('a game and a room from 1.1.0 keep the tiles they started with', () => {
  const storage = new FakeStorage({ [KEY]: samples[2] }), data = make(storage), { status, state } = data.load(), old = JSON.parse(samples[2]); assert.equal(status, 'upgraded'); assert.equal(storage.getItem(data.copies()[0].key), samples[2]);
  assert.deepEqual(plain(state), { ...old, schema: 4, game: { ...old.game, tiles: 1 }, rooms: old.rooms.map(r => ({ ...r, game: { ...r.game, tiles: 1 } })), past: [] });
  for (let at = 1; at < 5; at++) { const again = new FakeStorage({ [KEY]: samples[2] }); again.failOn = (_k, _v, n) => n >= at; if (make(again).load().status === 'failed') assert.equal(again.getItem(KEY), samples[2]); }
});
test('a game can’t claim a different bag from the one it has', () => { for (const tiles of [2, 3, undefined, 'constructor']) { const state = JSON.parse(samples[4]); state.game.tiles = tiles; assert.throws(() => Model.tidy(state)); } });
test('a new game against the computer is saved and opened again', () => { const state = Model.fresh(); state.game = plain(Engine.newGame({})); delete state.game.first; assert.deepEqual(plain(Model.tidy(plain(state)).game), plain(state.game)); assert.equal(state.game.tiles, 2); });

test('1.2.0 is upgraded, and a finished room game becomes the first past game', () => {
  const before = JSON.parse(samples[3]); before.rooms[0].game.over = { why: 'quiet', winner: 0, out: null, left: [9, 8] }; const text = JSON.stringify(before), storage = new FakeStorage({ [KEY]: text }), data = make(storage), { status, state } = data.load(); assert.equal(status, 'upgraded'); assert.equal(storage.getItem(data.copies()[0].key), text);
  assert.deepEqual(plain(state), { ...before, schema: 4, past: [{ at: before.rooms[0].at, person: true, other: 'Bo', fav: false, game: before.rooms[0].game }] });
  assert.deepEqual(plain(make(new FakeStorage({ [KEY]: samples[3] })).load().state), { ...JSON.parse(samples[3]), schema: 4, past: [] });
  for (let at = 1; at < 5; at++) { const again = new FakeStorage({ [KEY]: text }); again.failOn = (_k, _v, n) => n >= at; if (make(again).load().status === 'failed') assert.equal(again.getItem(KEY), text); }
});
test('finished games are kept for 3 days, newest first, and never more than 50', () => {
  const now = 1798740000000, hour = 3600000, at = hours => ({ at: now - hours * hour }), kept = list => plain(Model.recent(list, now)).map(p => (now - p.at) / hour); assert.deepEqual(kept([at(1), at(80), at(71), at(0), at(72)]), [0, 1, 71]);
  assert.equal(Model.recent(Array.from({ length: 60 }, (_, i) => at(i / 10)), now).length, 50); assert.equal(Model.recent(Array.from({ length: 60 }, (_, i) => at(i / 10)), now)[49].at, now - 4.9 * hour); assert.deepEqual([Model.DAYS, Model.PAST], [3, 50]);
  const mixed = [...Array.from({ length: 60 }, (_, i) => at(i / 10)), { ...at(900), fav: true }, { ...at(100), fav: true }]; const left = Model.recent(mixed, now); assert.equal(left.length, 52); assert.deepEqual(plain(left).filter(p => p.fav).map(p => (now - p.at) / hour), [100, 900]);
});
const pastBreaks = { 'a past game that isn’t finished': s => { s.past[0].game.over = null; }, 'code in a past name': s => { s.past[0].other = '<b>x'; }, 'a past game with no day': s => { delete s.past[0].at; }, 'too many past games': s => { s.past = Array(101).fill(s.past[0]); }, 'no list of past games': s => { delete s.past; } };
for (const [name, spoil] of Object.entries(pastBreaks)) test(`${name} is noticed`, () => { const state = JSON.parse(samples[4]); spoil(state); assert.throws(() => Model.tidy(state)); });
