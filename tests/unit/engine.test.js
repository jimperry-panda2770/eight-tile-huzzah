'use strict';
// The rules: tiles, bonus squares, scoring, finding moves, the computer player, and how a game ends.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { ROOT, load, plain } = require('./helpers.js');
const { Engine: E, BOARDS } = load('boards.js', 'engine.js');
const text = fs.readFileSync(path.join(ROOT, 'words.txt'), 'utf8'), lines = text.trim().split('\n'), tree = E.readWords(text);
const chance = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; // the same "random" numbers every time
const plainBoard = '.'.repeat(84) + '*' + '.'.repeat(84), at = (r, c) => r * 13 + c;
const across = (word, r, c) => [...word].map((l, i) => [at(r, c + i), l]);
const tiles = game => (game.board.replace(/\./g, '') + game.bag + game.racks.join('')).length;

test('there are 88 tiles, and each letter has points', () => {
  assert.equal(Object.values(E.TILES).reduce((sum, [, many]) => sum + many, 0), 88); assert.equal(Object.keys(E.TILES).length, 27); assert.equal(E.points('Q'), 10); assert.equal(E.points('q'), 0, 'a blank used as a Q');
});

test('every board is the right size, has a star, and looks the same from the other side', () => {
  const random = chance(5);
  for (const layout of E.LAYOUTS) for (const frequency of ['light', 'standard', 'loaded']) for (const mix of ['balanced', 'letters', 'words']) {
    const board = E.bonusFor(layout, frequency, mix, random), name = `${layout}, ${frequency}, ${mix}`, many = [...board].filter(x => 'abcd'.includes(x)).length;
    assert.match(board, /^[abcd.*]{169}$/, name); assert.equal(board[84], '*', name); assert.equal([...board].reverse().join(''), board, name);
    const [low, high] = { light: [22, 26], standard: [38, 42], loaded: [62, 70] }[frequency]; assert.ok(many >= low && many <= high, `${name} has ${many}`);
  }
  assert.deepEqual(Object.keys(plain(BOARDS)), plain(E.LAYOUTS).filter(l => l !== 'scatter')); assert.notEqual(E.bonusFor('scatter', 'standard', 'balanced', random), E.bonusFor('scatter', 'standard', 'balanced', random));
});

test('every word in the list can be found, with its level, and other letters can’t', () => {
  assert.equal(tree.words, lines.length); assert.ok(lines.length > 100000);
  for (const line of lines) assert.equal(E.levelOf(tree, line.slice(0, -1)), line.at(-1) === 'g' ? 4 : Number(line.at(-1)), line);
  for (const no of ['QZX', 'HOUSEP', 'A', 'HUZZA H', 'ZZZ']) assert.equal(E.levelOf(tree, no), 0, no); assert.ok(E.isWord(tree, 'huzzah'));
});

test('words for grown-ups only count when the family list is off', () => {
  const word = lines.find(l => l.endsWith('g')).slice(0, -1); assert.equal(E.isWord(tree, word), false); assert.equal(E.isWord(tree, word, { family: true }), false); assert.equal(E.isWord(tree, word, { family: false }), true);
});

test('bonus squares multiply letters, then words, and only count once', () => {
  const bonus = [...plainBoard]; bonus[at(6, 5)] = 'b'; bonus[at(6, 7)] = 'c'; bonus[at(7, 6)] = 'a'; const map = bonus.join('');
  const first = E.score(E.EMPTY, map, across('CAT', 6, 5)); assert.equal(first.total, (3 * 3 + 1 + 1) * 2); assert.equal(first.words[0].word, 'CAT');
  const board = E.put(E.EMPTY, across('CAT', 6, 5)), second = E.score(board, map, [[at(6, 8), 'S']]); assert.equal(second.total, 3 + 1 + 1 + 1, 'the squares under CAT are used up');
  const both = E.score(board, map, [[at(7, 6), 'M'], [at(7, 7), 'E']]); assert.deepEqual(plain(both.words.map(w => [w.word, w.score])), [['ME', 7], ['AM', 7], ['TE', 2]]); assert.equal(both.total, 16);
});

test('a blank tile scores nothing, and eight tiles score 50 extra', () => {
  assert.equal(E.score(E.EMPTY, plainBoard, [[at(6, 5), 'c'], [at(6, 6), 'A'], [at(6, 7), 'T']]).total, 2); const all = E.score(E.EMPTY, plainBoard, across('QUESTION', 6, 2)); assert.equal(all.all, true); assert.equal(all.total, 10 + 2 + 1 + 1 + 1 + 1 + 1 + 1 + 50);
});

test('tiles in the wrong place are explained', () => {
  const board = E.put(E.EMPTY, across('CAT', 6, 5)), why = (b, t) => E.score(b, plainBoard, t).problem;
  assert.equal(why(E.EMPTY, []), 'none'); assert.equal(why(E.EMPTY, across('CAT', 0, 0)), 'star'); assert.equal(why(E.EMPTY, [[84, 'A']]), 'short'); assert.equal(why(board, across('DOG', 0, 0)), 'apart');
  assert.equal(why(board, [[at(5, 5), 'A'], [at(4, 6), 'B']]), 'line'); assert.equal(why(board, [[at(5, 5), 'A'], [at(5, 8), 'B']]), 'gap'); assert.equal(why(board, [[at(6, 5), 'A']]), 'taken');
  assert.equal(why(E.put(E.EMPTY, across('CAT', 6, 10)), [[at(7, 0), 'S']]), 'apart', 'the end of one row isn’t next to the start of another');
});

// Tries every word in every place, the slow way, and expects exactly the same moves.
test('the move finder misses nothing and makes nothing up', () => {
  const random = chance(11); let game = E.newGame({ layout: 'rings' }, random);
  for (let i = 0; i < 6; i++) game = E.play(game, E.think(tree, { ...game, rack: game.racks[game.turn], bag: 9, level: 'hard' }, random).tiles, tree).game;
  const rack = 'CATSERI', name = t => t.map(x => x.join('')).sort().join(), found = new Map(); E.eachMove(tree, game.board, game.bonus, rack, { most: 3, family: true }, (t, total) => found.set(name(t), total));
  const slow = new Map();
  for (const line of lines) {
    if (line.endsWith('g')) continue; const word = line.slice(0, -1).toUpperCase();
    for (let cell = 0; cell < 169; cell++) for (const gap of [1, 13]) {
      if ((gap === 1 ? cell % 13 : Math.floor(cell / 13)) + word.length > 13) continue; const hand = [...rack], put = []; let good = true;
      for (let i = 0; i < word.length && good; i++) { const x = cell + i * gap, here = game.board[x]; if (here === '.') { const k = hand.indexOf(word[i]); if (k < 0) good = false; else { hand.splice(k, 1); put.push([x, word[i]]); } } else if (here.toUpperCase() !== word[i]) good = false; }
      if (!good || !put.length) continue; const r = E.score(game.board, game.bonus, put); if (!r.problem && r.words.every(w => E.isWord(tree, w.word))) slow.set(name(put), r.total);
    }
  }
  assert.ok(slow.size > 50); assert.deepEqual([...found].sort(), [...slow].sort());
});

for (const [level, length] of [['easy', 'full'], ['medium', 'quick'], ['hard', 'full']]) test(`whole games finish by the rules: ${level}, ${length}`, () => {
  const random = chance(level.length * 7);
  for (let n = 0; n < 4; n++) {
    let game = E.newGame({ level, length, layout: E.LAYOUTS[n], frequency: 'loaded' }, random), turns = 0;
    while (!game.over) {
      const move = E.think(tree, { ...game, rack: game.racks[game.turn], bag: game.bag.length, level }, random), next = move.type === 'play' ? E.play(game, move.tiles, tree) : move.type === 'swap' ? E.swap(game, move.tiles, random) : E.pass(game);
      assert.ok(next.game, JSON.stringify(next)); assert.equal(tiles(next.game), 88, 'no tile is lost or added'); assert.ok(next.game.racks.every(r => r.length === 8 || !next.game.bag)); game = next.game; assert.ok(++turns < 200);
    }
    if (game.over.why === 'quick') { assert.ok(Math.max(...game.scores) >= 250); assert.equal(game.log.filter(e => e.who === 0).length, game.log.filter(e => e.who === 1).length); }
  }
});

test('Hard scores more than Medium, and Medium more than Easy', () => {
  const random = chance(3), total = { easy: 0, medium: 0, hard: 0 };
  for (let n = 0; n < 40; n++) { const game = E.newGame({ layout: 'diamond' }, random); for (const level of Object.keys(total)) { const m = E.think(tree, { ...game, rack: game.racks[0], bag: 72, level }, random); if (m.tiles && m.type === 'play') total[level] += E.score(game.board, game.bonus, m.tiles).total; } }
  assert.ok(total.easy < total.medium && total.medium < total.hard, JSON.stringify(total));
});

const start = more => ({ ...plain(E.newGame({ layout: 'rings', first: 0 }, chance(2))), ...more });
test('a turn never changes the game it was given, and bad turns are refused', () => {
  const game = start({ racks: ['CATSXQZV', 'AAAAAAAA'] }), before = JSON.stringify(game); assert.equal(E.play(game, across('CATS', 6, 4), tree).game.turn, 1); assert.equal(JSON.stringify(game), before);
  assert.deepEqual(plain(E.play(game, across('QXZ', 6, 5), tree)), { problem: 'words', wrong: ['QXZ'] }); assert.equal(E.play(game, across('DOG', 6, 5), tree).problem, 'rack'); assert.equal(E.swap(game, 'B').problem, 'rack'); assert.equal(E.swap({ ...game, bag: 'A' }, 'CAT').problem, 'bag');
});
test('using the last tile ends the game, and moves the points left over', () => {
  const { over, scores } = E.play(start({ racks: ['CAT', 'QE'], bag: '', scores: [100, 100] }), across('CAT', 6, 5), tree).game; const word = E.score(E.EMPTY, start().bonus, across('CAT', 6, 5)).total; assert.equal(over.why, 'out'); assert.deepEqual(plain(scores), [100 + word + 11, 89]); assert.equal(over.winner, 0);
});
test('four turns with no points end the game, and a score never goes below zero', () => { let game = start({ racks: ['QQ', 'E'], scores: [5, 9] }); for (let i = 0; i < 4; i++) { assert.equal(game.over, null); game = E.pass(game).game; } assert.equal(game.over.why, 'quiet'); assert.deepEqual(plain(game.scores), [0, 8]); assert.equal(game.over.winner, 1); });
test('a quick game waits until both have had the same number of turns', () => { let game = E.play(start({ length: 'quick', racks: ['CATSERIN', 'EEEEEEEE'], scores: [249, 0] }), across('CAT', 6, 5), tree).game; assert.equal(game.over, null); game = E.pass(game).game; assert.equal(game.over.why, 'quick'); });
test('with nothing to play, the computer swaps, or passes when the bag is empty', () => { const none = { board: E.EMPTY, bonus: plainBoard, rack: 'QVVZXJKC', level: 'hard', family: true }; assert.equal(E.think(tree, { ...none, bag: 40 }).type, 'swap'); assert.equal(E.think(tree, { ...none, bag: 0 }).type, 'pass'); });
test('a hint can always be played', () => { const random = chance(9); for (let n = 0; n < 10; n++) { const game = { ...E.newGame({ layout: 'pinwheel' }, random), turn: 0 }, h = E.hint(tree, { ...game, rack: game.racks[0] }); if (h) assert.equal(E.play(game, h.tiles, tree).result.total, h.total); } });

test('the meanings are in order, belong to words in the list, and never point nowhere', () => {
  const known = new Set(lines.map(l => l.slice(0, -1))), all = fs.readFileSync(path.join(ROOT, 'meanings.txt'), 'utf8').trim().split('\n'), names = new Map(all.map(l => [l.slice(0, l.indexOf(' ')), l.slice(l.indexOf(' ') + 1)]));
  assert.equal(names.size, all.length); for (const [word, says] of names) { assert.ok(known.has(word), word); if (says[0] === '=') assert.ok(names.has(says.slice(1)), `${word} points to ${says}`); else assert.match(says, /^[nvarx]\S/, word); }
});

test('new games have 37 vowels, and older games keep the 33 they started with', () => {
  const vowels = bag => [...'AEIOU'].reduce((sum, l) => sum + bag[l], 0), all = bag => Object.values(bag).reduce((a, b) => a + b, 0); assert.deepEqual([1, 2].map(n => [vowels(E.BAGS[n]), all(E.BAGS[n])]), [[33, 88], [37, 88]]); assert.equal(E.BAG, 2);
  const game = E.newGame({}); assert.equal(game.tiles, 2); const many = {}; for (const l of game.bag + game.racks.join('')) many[l] = (many[l] || 0) + 1; assert.deepEqual(many, { ...E.BAGS[2] });
  const seen = E.unseen({ ...game, tiles: 1, board: E.EMPTY, racks: ['ACE', ''] }); assert.deepEqual([seen.A, seen.C, seen.E, seen.U], [6, 2, 9, 3]);
});
