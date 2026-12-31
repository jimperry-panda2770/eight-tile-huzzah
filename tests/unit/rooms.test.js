'use strict';
// The room script: it deals fairly, keeps secrets, counts each turn once, and clears old rooms.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { google } = require('./google.js'), { ROOT, load, plain } = require('./helpers.js');
const { Engine } = load('boards.js', 'engine.js'), tree = Engine.readWords(fs.readFileSync(path.join(ROOT, 'words.txt'), 'utf8'));
const A = 'a'.repeat(20), B = 'b'.repeat(20), C = 'c'.repeat(20), bonus = Engine.bonusFor('rings', 'standard', 'balanced'), options = { length: 'full', layout: 'rings', frequency: 'standard', mix: 'balanced', family: true };
const start = (more = {}, clock) => { const g = google(clock), a = g.post({ act: 'create', id: A, name: 'Ann', options, bonus, ...more }); assert.equal(a.ok, true, JSON.stringify(a)); return { g, code: a.code, a }; };
const pair = (more, clock) => { const r = start(more, clock), b = r.g.post({ act: 'join', id: B, code: r.code, name: 'Bo' }); assert.equal(b.ok, true); return { ...r, b, see: id => r.g.post({ act: 'state', id, code: r.code, rev: -1 }) }; };
const move = (r, id) => { const v = r.see(id), g = v.game, m = Engine.think(tree, { board: g.board, bonus: g.bonus, rack: g.rack, bag: g.bag, level: 'medium', family: true }), base = { id, code: r.code, round: v.round, turn: g.log.length }; return m.type === 'play' ? { ...base, act: 'play', tiles: plain(m.tiles) } : m.type === 'swap' ? { ...base, act: 'swap', letters: m.tiles } : { ...base, act: 'pass' }; };
const up = r => (r.see(A).game.turn === 0 ? A : B);

test('a room has a one-word code, and a second person can join it', () => {
  const { g, code, a } = start(); assert.match(code, /^[A-Z]{3,8}\d\d$/); assert.equal(a.joined, false); assert.equal(a.game.rack.length, 8); assert.equal(a.game.bag, 72);
  assert.deepEqual(g.post({ act: 'look', id: B, code }), { ok: true, code, name: 'Ann', mine: false, length: 'full', layout: 'rings', family: true }); const b = g.post({ act: 'join', id: B, code: code.toLowerCase(), name: '  Bo<b> ' }); assert.equal(b.other, 'Ann'); assert.equal(b.name, 'Bob'); assert.notEqual(b.game.turn, g.post({ act: 'state', id: A, code, rev: 0 }).game.turn);
  assert.equal(g.post({ act: 'join', id: B, code, name: 'Bo' }).ok, true, 'joining twice is fine'); for (const act of ['join', 'look']) assert.equal(g.post({ act, id: C, code, name: 'Cy' }).error, 'full'); assert.equal(g.post({ act: 'state', id: C, code }).error, 'noroom', 'a stranger sees nothing');
});

test('no phone is sent the other rack, the bag, or anyone’s number', () => {
  const r = pair(), kept = JSON.parse(r.g.rows[1][2]); for (const [id, other] of [[A, 1], [B, 0]]) { const text = JSON.stringify(r.see(id)); assert.ok(!text.includes(kept.game.racks[other]) || kept.game.racks[0] === kept.game.racks[1]); assert.ok(!text.includes(kept.game.bag)); assert.ok(!text.includes(A) && !text.includes(B)); }
});

test('whole games between two phones finish, agree, and lose no tiles', () => {
  for (const length of ['full', 'quick']) {
    const r = pair({ options: { ...options, length } }); let n = 0;
    while (!r.see(A).game.over && n++ < 150) { const v = r.g.post(move(r, up(r))); assert.equal(v.ok, true, JSON.stringify(v).slice(0, 200)); const k = JSON.parse(r.g.rows[1][2]).game; assert.equal((k.board.replace(/\./g, '') + k.bag + k.racks.join('')).length, 88); }
    const a = r.see(A).game, b = r.see(B).game; assert.ok(a.over && b.over); assert.deepEqual(a.scores, [...b.scores].reverse()); if (a.over.winner !== null) assert.equal(a.over.winner, 1 - b.over.winner); assert.equal(a.board, b.board); assert.deepEqual(r.g.errors, []);
  }
});

test('a turn sent twice counts once, and turns out of order are refused', () => {
  const r = pair(), id = up(r), other = id === A ? B : A, m = move(r, id), first = r.g.post(m), again = r.g.post(m); assert.deepEqual(again.game, first.game); assert.equal(first.game.log.length, 1);
  assert.equal(r.g.post({ act: 'pass', id, code: r.code, round: 1, turn: 1 }).error, 'turn', 'not their turn'); assert.equal(r.g.post({ act: 'pass', id: other, code: r.code, round: 1, turn: 0 }).error, 'turn', 'an old screen'); assert.equal(r.g.post({ act: 'pass', id: C, code: r.code, round: 1, turn: 1 }).error, 'noroom'); assert.equal(r.see(A).game.log.length, 1);
});

test('tiles a player doesn’t have, or can’t put there, are refused', () => {
  const r = pair(), id = up(r), v = r.see(id), base = { act: 'play', id, code: r.code, round: 1, turn: 0 }, missing = [...'QZXJKV'].find(l => !v.game.rack.includes(l)), rack = v.game.rack.replace(/\?/g, 'e');
  if (!v.game.rack.includes('?')) assert.equal(r.g.post({ ...base, tiles: [[84, missing], [85, missing]] }).error, 'move'); assert.equal(r.g.post({ ...base, tiles: [[0, rack[0]], [1, rack[1]]] }).error, 'move', 'not on the star');
  for (const tiles of [[], 'x', [[84]], [[169, 'A']], [[84, '<']], [[-1, 'A']], Array(9).fill([84, 'A'])]) assert.equal(r.g.post({ ...base, tiles }).error, 'data'); assert.equal(r.g.post({ ...base, act: 'swap', letters: '<b>' }).error, 'data'); assert.equal(r.see(id).game.log.length, 0);
});

test('another game keeps the players, and swaps who goes first', () => {
  const r = pair(); let last; for (let i = 0; i < 4; i++) { const id = up(r), v = r.see(id); last = r.g.post({ act: 'pass', id, code: r.code, round: 1, turn: v.game.log.length }); } assert.equal(last.game.over.why, 'quiet'); const began = r.see(A).game.log[0].who; assert.equal(r.g.post({ act: 'again', id: A, code: r.code, round: 1, layout: 'rings', bonus: 'x' }).error, 'data');
  const next = r.g.post({ act: 'again', id: A, code: r.code, round: 1, layout: 'rings', bonus }); assert.equal(next.round, 2); assert.equal(next.game.log.length, 0); assert.equal(next.game.turn, 1 - began); assert.equal(r.g.post({ act: 'again', id: B, code: r.code, round: 1, layout: 'rings', bonus }).round, 2, 'both tapping it makes one game');
});

test('leaving tells the other player, and the last one out clears the room', () => {
  const r = pair(); assert.equal(r.g.post({ act: 'leave', id: A, code: r.code }).ok, true); assert.equal(r.see(B).gone, 1); assert.equal(r.g.rows.length, 2); r.g.post({ act: 'leave', id: B, code: r.code }); assert.equal(r.g.rows.length, 1); assert.equal(r.see(B).error, 'noroom'); const lone = start(); lone.g.post({ act: 'leave', id: A, code: lone.code }); assert.equal(lone.g.rows.length, 1);
});

test('rooms last 14 days after the last move, then they are cleared', () => {
  let now = Date.parse('2027-01-01T12:00:00Z'); const r = pair({}, { now: () => now }), day = 86400000; now += 13 * day; assert.equal(r.g.post(move(r, up(r))).ok, true); now += 13 * day; assert.equal(r.see(A).ok, true); r.g.cache.clear(); assert.equal(r.see(A).ok, true, 'it is in the Sheet, not only the cache'); now += 2 * day; assert.equal(r.see(A).error, 'noroom'); r.g.post({ act: 'create', id: C, name: 'Cy', options, bonus }); assert.equal(r.g.rows.length, 2); assert.ok(!JSON.stringify(r.g.rows).includes('Ann'));
});

test('bad messages get a short answer, and nothing is saved', () => {
  const g = google(); for (const [m, why] of [['', 'size'], ['x'.repeat(5000), 'size'], ['{', 'failed'], ['null', 'act'], [{ act: 'toString', id: A }, 'act'], [{ act: 'create', id: 'x' }, 'id'], [{ act: 'join', id: A, code: '=1+1' }, 'noroom'], [{ act: 'create', id: A, name: '<>', options, bonus }, 'data'], [{ act: 'create', id: A, name: 'Ann', options: { ...options, layout: 'nope' }, bonus }, 'data'], [{ act: 'create', id: A, name: 'Ann', options, bonus: `${bonus.slice(1)}d` }, 'data']]) assert.equal(g.post(m).error, why, JSON.stringify(m).slice(0, 60)); assert.equal(g.rows.length, 1);
});
test('guessing codes stops working after a while', () => { const { g, code } = start(); for (let i = 0; i < 320; i++) g.post({ act: 'look', id: C, code: 'NOPE11' }); assert.equal(g.post({ act: 'look', id: C, code }).error, 'busy'); assert.equal(g.post({ act: 'state', id: A, code, rev: 0 }).ok, true, 'people already playing aren’t bothered'); });
test('there is a limit on new rooms in a day', () => { const g = google(); let last; for (let i = 0; i < 151; i++) last = g.post({ act: 'create', id: A, name: 'Ann', options, bonus }); assert.equal(last.error, 'toomany'); });
