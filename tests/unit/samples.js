'use strict';
// Realistic saved information, exactly as each version of this game stores it.
// When you change a saved shape, add a sample of the OLD shape here first. Never edit an old sample.
const { load, plain } = require('./helpers.js');
const { Engine } = load('boards.js', 'engine.js');

// A game partway through: the player and the computer have each had two turns, and it is the player's turn.
function game(racks = ['HOUSEPL?', 'EEAITNRS'], more = {}) {
  const fresh = plain(Engine.newGame({ layout: 'starburst', first: 0 }, () => 0.5)); delete fresh.first; delete fresh.tiles; // shapes 1 and 2 had only the first bag, and didn't name it
  const pool = Object.entries(plain(Engine.BAGS[1])).flatMap(([l, many]) => Array(many).fill(l)); const take = letters => { for (const l of letters) { const at = pool.indexOf(l); if (at < 0) throw new Error(`No ${l} left`); pool.splice(at, 1); } };
  take('CARD'); take('OZY'); racks.forEach(take);
  const board = Engine.put(fresh.board, [[82, 'C'], [83, 'A'], [84, 'R'], [85, 'D'], [70, 'O'], [96, 'Z'], [109, 'Y']].slice(0, 4));
  pool.push('O', 'Z', 'Y');
  return { ...fresh, board, racks, bag: pool.join(''), scores: [18, 12], turn: 0, log: [{ who: 0, type: 'play', words: [['CARD', 18]], total: 18, cells: [82, 83, 84, 85], all: false }, { who: 1, type: 'swap', many: 3 }], quiet: 1, ...more };
}
const settings = { level: 'medium', length: 'full', layout: 'starburst', frequency: 'standard', mix: 'balanced', hints: 6, timer: 0, family: true, sound: false };
const stats = { played: 6, won: 4, streak: 2, longest: 3, best: 312, word: ['QUIZ', 88], eights: 1, levels: { easy: [4, 3], medium: [2, 1], hard: [0, 0] } };
const make = (racks, more, how = {}) => JSON.stringify({ schema: 1, game: game(racks, more), settings: { ...settings, ...how }, stats });


// Shape 2, from 1.1.0: a name, a random number for rooms, and a room where the other player's tiles are only counted.
const room = () => { const g = game(); return { code: 'PANDA42', round: 1, rev: 5, joined: true, name: 'Ann', other: 'Bo', gone: false, counted: false, at: 1798700000000, game: { ...g, level: 'easy', bag: '?'.repeat(g.bag.length), racks: [g.racks[0], '????????'] } }; };
const two = JSON.stringify({ ...JSON.parse(make()), schema: 2, stats: { ...stats, people: [2, 1] }, name: 'Ann', player: '0f8fad5b-d9cb-469f-a165-70867728950e', rooms: [room()] });

// Shape 3, from 1.2.0: each game says which bag of tiles it has. The game with the computer was started before, and the room after.
const three = (() => {
  const old = JSON.parse(two), r = old.rooms[0], left = { ...plain(Engine.BAGS[2]) }; for (const l of 'CARDHOUSEPL?') left[l]--; if (Object.values(left).some(n => n < 0)) throw new Error('Too many of a letter');
  return JSON.stringify({ ...old, schema: 3, game: { ...old.game, tiles: 1 }, rooms: [{ ...r, game: { ...r.game, tiles: 2 } }] });
})();

// Shape 4, from 1.3.0: finished games for a few days, and favorites for longer. One favorite with a person, then one with the computer. "at" is when each ended.
const four = at => {
  const old = JSON.parse(three), over = { why: 'quiet', winner: 0, out: null, left: [9, 8] }, end = game => ({ ...game, quiet: 4, over });
  return JSON.stringify({ ...old, schema: 4, past: [{ at, person: true, other: 'Bo', fav: true, game: end(old.rooms[0].game) }, { at: at - 3600000, person: false, other: '', fav: false, game: { ...end(old.game), over: { ...over, winner: 1 }, scores: [90, 104] } }] });
};

// "now" is the newest shape with games that ended just now, for tests that open the real app.
module.exports = { make, settings, stats, 1: make(), 2: two, 3: three, 4: four(1798740000000), now: four(Date.now() - 60000) };
