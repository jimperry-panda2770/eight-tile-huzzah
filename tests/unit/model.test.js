'use strict';
// What this game saves: checked before it is used, and never changed by opening it.
const test = require('node:test'), assert = require('node:assert/strict');
const { FakeStorage, load, plain } = require('./helpers.js'), samples = require('./samples.js');
const { Data, Model } = load('version.js', 'data.js', 'boards.js', 'engine.js', 'model.js'), KEY = `${Model.id}.data`, make = storage => Data.create(Model, { storage, appVersion: '1.0.0' });

test('a new phone starts ready to play, and nothing is written', () => { const storage = new FakeStorage(), { status, state } = make(storage).load(); assert.equal(status, 'new'); assert.equal(state.game, null); assert.equal(state.settings.family, true); assert.equal(storage.writes, 0); assert.deepEqual(plain(Model.tidy(state)), plain(state)); });
test('a game, settings and results come back exactly as they were', () => { const storage = new FakeStorage({ [KEY]: samples[1] }), data = make(storage), { status, state } = data.load(); assert.equal(status, 'ok'); assert.deepEqual(plain(state), JSON.parse(samples[1])); assert.equal(storage.writes, 0); assert.equal(data.save(state), true); assert.deepEqual(JSON.parse(storage.getItem(KEY)), JSON.parse(samples[1])); });
test('a backup brings the same game back on another phone', () => { const first = make(new FakeStorage({ [KEY]: samples[1] })), file = first.backup(first.load().state), second = make(new FakeStorage()); second.load(); assert.deepEqual(plain(second.readBackup(file).state), JSON.parse(samples[1])); });

const breaks = {
  'a tile too many': s => { s.game.bag += 'E'; }, 'a missing tile': s => { s.game.racks[0] = s.game.racks[0].slice(1); }, 'nine tiles on a rack': s => { s.game.racks[0] += s.game.bag[0]; s.game.bag = s.game.bag.slice(1); }, 'a short board': s => { s.game.board = s.game.board.slice(1); }, 'a made-up bonus': s => { s.game.bonus = `x${s.game.bonus.slice(1)}`; },
  'code in a word': s => { s.game.log[0].words[0][0] = '<img src=x>'; }, 'code in the best word': s => { s.stats.word[0] = '<b>'; }, 'a negative score': s => { s.game.scores[0] = -5; }, 'a third player': s => { s.game.turn = 2; }, 'an unknown level': s => { s.settings.level = 'extreme'; }, 'no settings': s => { delete s.settings; }, 'no results': s => { delete s.stats; }, 'an odd ending': s => { s.game.over = { why: 'bored' }; }
};
for (const [name, spoil] of Object.entries(breaks)) test(`${name} is noticed, and the original is left alone`, () => { const state = JSON.parse(samples[1]); spoil(state); const storage = new FakeStorage({ [KEY]: JSON.stringify(state) }), data = make(storage); assert.equal(data.load().status, 'damaged'); assert.equal(data.save(Model.fresh()), false); assert.equal(storage.getItem(KEY), JSON.stringify(state)); });
test('unknown parts are dropped', () => { const state = JSON.parse(samples[1]); state.extra = 1; state.game.extra = 1; state.settings.extra = 1; assert.deepEqual(plain(Model.tidy(state)), JSON.parse(samples[1])); });

test('results add up after a win, a loss and a tie', () => {
  const log = [{ who: 0, type: 'play', words: [['CAT', 9], ['ZOO', 99]], total: 158, cells: [], all: true }, { who: 1, type: 'play', words: [['QUIZZES', 200]], total: 200, cells: [], all: true }], end = (winner, mine) => ({ level: 'easy', scores: [mine, 50], log, over: { winner } });
  let s = Model.record(samples.stats, end(0, 400)); assert.equal(s.played, 7); assert.equal(s.won, 5); assert.equal(s.streak, 3); assert.equal(s.best, 400); assert.deepEqual(plain(s.word), ['ZOO', 99], 'only the player’s words'); assert.equal(s.eights, 2); assert.deepEqual(plain(s.levels.easy), [5, 4]);
  s = Model.record(s, end(0, 10)); assert.equal(s.longest, 4); assert.equal(s.best, 400); s = Model.record(s, end(1, 10)); assert.equal(s.streak, 0); assert.equal(s.longest, 4); s = Model.record(s, end(null, 50)); assert.equal(s.won, 6); assert.equal(s.played, 10); assert.equal(samples.stats.played, 6);
});
