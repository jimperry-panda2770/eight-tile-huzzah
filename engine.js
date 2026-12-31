'use strict';
/* The rules of the game, with no screens in here: tiles, bonus squares, scoring, finding moves, and the computer player.
   The page and the tests use this one file. boards.js has to load first.

   A board is a string of 169 letters, read left to right. "." is empty, "A" is a tile, and "a" is a blank tile used as an A.
   A rack and the bag are strings too, with "?" for a blank tile. */
self.Engine = (() => {
  const SIZE = 13, CELLS = SIZE * SIZE, CENTER = (CELLS - 1) / 2, RACK = 8, ALL_EIGHT = 50, QUICK = 250;
  // letter: [points, how many]. 88 tiles, 37 of them vowels, tuned for racks of 8 on this board.
  const TILES = {
    A: [1, 8], B: [4, 2], C: [3, 2], D: [2, 3], E: [1, 11], F: [4, 2], G: [3, 2], H: [3, 2], I: [1, 7], J: [9, 1], K: [5, 1], L: [2, 3], M: [3, 2],
    N: [1, 5], O: [1, 7], P: [4, 2], Q: [10, 1], R: [1, 5], S: [1, 4], T: [1, 5], U: [2, 4], V: [6, 1], W: [4, 2], X: [8, 1], Y: [4, 2], Z: [9, 1], '?': [0, 2]
  };
  /* How many of each letter a game has. A game keeps the bag it started with, as "tiles": 1 is before 1.2.0, and 2 is now.
     To change the mix again, add bag 3. Never change an old one, or games people have started stop adding up. */
  const BAG = 2, now = Object.fromEntries(Object.entries(TILES).map(([l, [, many]]) => [l, many])), BAGS = { 1: { ...now, A: 7, C: 3, D: 4, E: 10, H: 3, L: 4, O: 6, U: 3 }, 2: now };
  const EMPTY = '.'.repeat(CELLS), A = 97;
  const points = letter => TILES[letter]?.[0] ?? 0; // a small letter is a blank tile, worth nothing
  const LETTER = { a: 2, b: 3 }, WORD = { c: 2, d: 3 };

  /* ---------- Chance ---------- */
  const below = (n, random) => Math.floor(random() * n);
  function shuffle(list, random = Math.random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = below(i + 1, random); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  const newBag = random => shuffle(Object.entries(TILES).flatMap(([letter, [, many]]) => Array(many).fill(letter)), random).join('');

  /* ---------- Bonus squares ---------- */
  const LAYOUTS = ['starburst', 'diamond', 'pinwheel', 'rings', 'crossroads', 'scatter'];
  const MANY = { light: 24, standard: 40, loaded: 68 };
  const SHARE = { balanced: { d: 0.12, c: 0.24, b: 0.24, a: 0.4 }, letters: { d: 0.08, c: 0.14, b: 0.34, a: 0.44 }, words: { d: 0.2, c: 0.34, b: 0.18, a: 0.28 } };

  // Four squares that match when the board is turned.
  function turned(cell) {
    const out = []; let r = Math.floor(cell / SIZE), c = cell % SIZE;
    for (let i = 0; i < 4; i++) { out.push(r * SIZE + c); [r, c] = [c, SIZE - 1 - r]; }
    return out;
  }
  const farOut = cell => Math.hypot(Math.floor(cell / SIZE) - 6, cell % SIZE - 6);
  function scatter(frequency, mix, random) {
    const board = [...EMPTY]; board[CENTER] = '*';
    const sets = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) sets.push(turned(r * SIZE + c));
    const chosen = shuffle(sets, random).slice(0, MANY[frequency] / 4).sort((x, y) => farOut(y[0]) - farOut(x[0]));
    const share = SHARE[mix], used = { a: 0, b: 0, c: 0, d: 0 };
    for (const cells of chosen) {
      const left = kind => (share[kind] * chosen.length - used[kind]) / share[kind];
      const kind = ['d', 'c', 'b', 'a'].filter(k => k !== 'd' || farOut(cells[0]) >= 4.9).reduce((best, k) => (left(k) > left(best) ? k : best));
      used[kind]++; for (const cell of cells) board[cell] = kind;
    }
    return board.join('');
  }
  const bonusFor = (layout, frequency, mix, random = Math.random) => (layout === 'scatter' ? scatter(frequency, mix, random) : self.BOARDS[layout][frequency][mix]);

  /* ---------- The word list ---------- */
  /* Each line is a word and its level: 1 is common, 2 is less common, 3 is any other word, and g is for grown-ups only.
     The words become a tree of letters, so finding a move never needs to look at words that can't fit. */
  function readWords(text) {
    const most = text.length; // there are never more branches than letters
    let child = new Int32Array(most), next = new Int32Array(most), letter = new Uint8Array(most), level = new Uint8Array(most), count = 1;
    const path = [0], last = [0]; let before = '', words = 0;
    for (let at = 0; at < text.length;) {
      let end = text.indexOf('\n', at); if (end < 0) end = text.length;
      const word = text.slice(at, end - 1), mark = text[end - 1]; at = end + 1;
      if (!word) continue;
      let same = 0; while (same < word.length && same < before.length && word[same] === before[same]) same++;
      for (let i = same; i < word.length; i++) {
        const node = count++, parent = path[i]; letter[node] = word.charCodeAt(i) - A;
        if (i === same && last[i + 1] && child[parent]) next[last[i + 1]] = node; else child[parent] = node;
        path[i + 1] = node; last[i + 1] = node; last[i + 2] = 0;
      }
      level[path[word.length]] = mark === 'g' ? 4 : Number(mark); before = word; words++;
    }
    child = child.slice(0, count); next = next.slice(0, count); letter = letter.slice(0, count); level = level.slice(0, count);
    return { child, next, letter, level, words };
  }
  function step(tree, node, code) { for (let at = tree.child[node]; at; at = tree.next[at]) if (tree.letter[at] === code) return at; return 0; }
  function levelOf(tree, word) {
    let node = 0; const low = word.toLowerCase();
    for (let i = 0; i < low.length; i++) if (!(node = step(tree, node, low.charCodeAt(i) - A))) return 0;
    return tree.level[node];
  }
  const fits = (level, { most = 3, family = true } = {}) => level > 0 && (level === 4 ? !family && most === 3 : level <= most);
  const isWord = (tree, word, options) => fits(levelOf(tree, word), options);

  /* ---------- Playing tiles ---------- */
  const put = (board, tiles) => { const cells = [...board]; for (const [cell, letter] of tiles) cells[cell] = letter; return cells.join(''); };
  const spot = cell => [Math.floor(cell / SIZE), cell % SIZE];

  // The word that runs through a square, as the squares it covers.
  function run(board, cell, across) {
    const [r, c] = spot(cell), gap = across ? 1 : SIZE; let from = across ? c : r, to = from, first = cell;
    while (from > 0 && board[first - gap] !== '.') { first -= gap; from--; }
    let end = cell; while (to < SIZE - 1 && board[end + gap] !== '.') { end += gap; to++; }
    return Array.from({ length: to - from + 1 }, (_, i) => first + i * gap);
  }

  /* Checks where tiles were put, and adds up the points. tiles: [[square, letter], …]
     It gives back { problem } or { total, words: [{ word, score, cells }], all }. It doesn't look words up. */
  function score(board, bonus, tiles) {
    if (!tiles.length) return { problem: 'none' };
    const after = put(board, tiles), cells = tiles.map(t => t[0]).sort((x, y) => x - y), fresh = new Set(cells);
    if (fresh.size !== tiles.length || cells.some(cell => board[cell] !== '.')) return { problem: 'taken' };
    const across = cells.every(cell => spot(cell)[0] === spot(cells[0])[0]), down = cells.every(cell => spot(cell)[1] === spot(cells[0])[1]);
    if (!across && !down) return { problem: 'line' };
    const main = tiles.length === 1 ? run(after, cells[0], true).length > 1 : across;
    const line = run(after, cells[0], main);
    if (!cells.every(cell => line.includes(cell))) return { problem: 'gap' };
    if (board === EMPTY) {
      if (!fresh.has(CENTER)) return { problem: 'star' };
      if (tiles.length < 2) return { problem: 'short' };
    }
    const lines = line.length > 1 ? [line] : [];
    for (const cell of cells) { const cross = run(after, cell, !main); if (cross.length > 1) lines.push(cross); }
    if (board !== EMPTY && !lines.some(l => l.some(cell => !fresh.has(cell)))) return { problem: 'apart' };
    const words = lines.map(l => {
      let sum = 0, times = 1;
      for (const cell of l) { const kind = fresh.has(cell) ? bonus[cell] : '.'; sum += points(after[cell]) * (LETTER[kind] || 1); times *= WORD[kind] || 1; }
      return { word: l.map(cell => after[cell]).join('').toUpperCase(), score: sum * times, cells: l };
    });
    const all = tiles.length === RACK;
    return { total: words.reduce((sum, w) => sum + w.score, 0) + (all ? ALL_EIGHT : 0), words, all };
  }

  /* ---------- Finding moves ---------- */
  /* Calls found(tiles, points) for every move the rack can make. Each row is tried from each starting square,
     then the board is turned on its side to do the same for words going down. */
  function eachMove(tree, board, bonus, rack, options, found) {
    const have = new Int8Array(27); for (const letter of rack) have[letter === '?' ? 26 : letter.charCodeAt(0) - 65]++;
    const opening = board === EMPTY, held = rack.length;
    for (const side of [0, 1]) {
      const at = side ? (r, c) => c * SIZE + r : (r, c) => r * SIZE + c;
      for (let r = 0; r < SIZE; r++) {
        const cells = Array.from({ length: SIZE }, (_, c) => at(r, c)), here = cells.map(cell => board[cell]);
        // For each empty square: which letters fit the word that crosses it, and what that word is worth.
        const cross = cells.map((cell, c) => {
          if (here[c] !== '.') return null;
          const line = run(board, cell, !!side); if (line.length < 2) return null;
          const place = line.indexOf(cell), ends = line.map(x => (x === cell ? '' : board[x])); let mask = 0;
          let node = 0; for (let i = 0; i < place && (i === 0 || node); i++) node = step(tree, node, ends[i].toLowerCase().charCodeAt(0) - A);
          if (place && !node) return { mask, sum: 0 };
          for (let kid = tree.child[node]; kid; kid = tree.next[kid]) {
            let on = kid; for (let i = place + 1; i < line.length && on; i++) on = step(tree, on, ends[i].toLowerCase().charCodeAt(0) - A);
            if (on && fits(tree.level[on], options)) mask |= 1 << tree.letter[kid];
          }
          return { mask, sum: ends.reduce((sum, l) => sum + (l ? points(l) : 0), 0) };
        });
        const touches = cells.map((cell, c) => (opening ? cell === CENTER : here[c] !== '.' || !!cross[c] || (c > 0 && here[c - 1] !== '.') || (c < SIZE - 1 && here[c + 1] !== '.')));
        if (!touches.includes(true)) continue;
        const tiles = [];
        const walk = (c, node, sum, times, extra, joined) => {
          if (c === SIZE || here[c] === '.') {
            if (tiles.length && joined && node && fits(tree.level[node], options)) found(tiles, sum * times + extra + (tiles.length === RACK ? ALL_EIGHT : 0));
            if (c === SIZE || tiles.length === held) return;
          }
          if (here[c] !== '.') {
            const on = step(tree, node, here[c].toLowerCase().charCodeAt(0) - A); if (on) walk(c + 1, on, sum + points(here[c]), times, extra, true);
            return;
          }
          if (!joined && !touches[c]) { let need = 1; while (c + need < SIZE && !touches[c + need]) need++; if (c + need >= SIZE || need + (here[c + need] === '.' ? 1 : 0) > held - tiles.length) return; }
          const kind = bonus[cells[c]], x = LETTER[kind] || 1, w = WORD[kind] || 1, over = cross[c];
          for (let kid = tree.child[node]; kid; kid = tree.next[kid]) {
            const code = tree.letter[kid]; if (over && !(over.mask & (1 << code))) continue;
            for (const blank of [false, true]) {
              const slot = blank ? 26 : code; if (!have[slot]) continue;
              const worth = blank ? 0 : TILES[String.fromCharCode(65 + code)][0] * x;
              have[slot]--; tiles.push([cells[c], String.fromCharCode((blank ? 97 : 65) + code)]);
              walk(c + 1, kid, sum + worth, times * w, extra + (over ? (over.sum + worth) * w : 0), joined || touches[c]);
              tiles.pop(); have[slot]++;
            }
          }
        };
        // One tile that makes a word only the other way is found when the board is on its other side.
        for (let c = 0; c < SIZE; c++) if (c === 0 || here[c - 1] === '.') walk(c, 0, 0, 1, 0, false);
      }
    }
  }

  /* ---------- The computer player ---------- */
  // How good the tiles left on a rack are for the next turn. Only Hard thinks ahead like this.
  function keep(rack, tiles) {
    const left = [...rack]; for (const [, letter] of tiles) left.splice(left.indexOf(letter < 'a' ? letter : '?'), 1);
    let worth = 0; const seen = new Set();
    for (const l of left) { worth += l === '?' ? 18 : l === 'S' ? 5 : 'JQVW'.includes(l) ? -3 : 0; if (l !== '?' && seen.has(l)) worth -= 2; seen.add(l); }
    const vowels = left.filter(l => 'AEIOU'.includes(l)).length; worth -= Math.abs(vowels - left.length * 0.42) * 1.5;
    return worth;
  }
  const PLAYERS = {
    easy: { most: 1, longest: 6, low: 0.5, high: 0.88 },
    medium: { most: 2, longest: 9, low: 0.9, high: 0.99 },
    hard: { most: 3, longest: SIZE, low: 1, high: 1 }
  };
  // Gives back { type: 'play', tiles }, { type: 'swap', tiles: 'ABC' } or { type: 'pass' }.
  function think(tree, { board, bonus, rack, bag, level, family }, random = Math.random) {
    const player = PLAYERS[level], hard = level === 'hard', LIMIT = 20000;
    let best = null, top = -Infinity;
    // With no easy word to play, Easy and Medium look a little further instead of giving up.
    for (let most = player.most; most <= 3 && !best; most++) {
      let seen = 0; const list = [];
      eachMove(tree, board, bonus, rack, { most, family }, (tiles, total) => {
        if (hard) {
          if (total + 26 <= top) return; // no rack left over is worth this much more
          const value = total + (bag ? keep(rack, tiles) : tiles.length === rack.length ? 12 : 0);
          if (value > top) { top = value; best = tiles.map(t => [...t]); }
          return;
        }
        if (tiles.length > player.longest) return;
        seen++; const move = { tiles: tiles.map(t => [...t]), total };
        if (list.length < LIMIT) list.push(move); else { const i = below(seen, random); if (i < LIMIT) list[i] = move; }
      });
      if (list.length) {
        list.sort((x, y) => x.total - y.total);
        const place = player.low + random() * (player.high - player.low); best = list[Math.round(place * (list.length - 1))].tiles;
      }
    }
    if (best) return { type: 'play', tiles: best };
    if (!bag) return { type: 'pass' };
    return { type: 'swap', tiles: shuffle(rack, random).slice(0, Math.min(bag, Math.ceil(rack.length * 0.6))).join('') };
  }
  // The best move that uses words most people know.
  function hint(tree, { board, bonus, rack, family }) {
    for (const most of [2, 3]) {
      let best = null, top = -1; eachMove(tree, board, bonus, rack, { most, family }, (tiles, total) => { if (total > top) { top = total; best = tiles.map(t => [...t]); } });
      if (best) return { tiles: best, total: top };
    }
    return null;
  }

  /* ---------- A game ---------- */
  function newGame({ level = 'easy', length = 'full', layout = 'scatter', frequency = 'standard', mix = 'balanced', family = true, bonus, first }, random = Math.random) {
    let bag = newBag(random); const racks = [bag.slice(0, RACK), bag.slice(RACK, RACK * 2)]; bag = bag.slice(RACK * 2);
    return {
      tiles: BAG, level, length, layout, frequency, mix, family, bonus: bonus || bonusFor(layout, frequency, mix, random), board: EMPTY, bag,
      racks, scores: [0, 0], turn: first ?? below(2, random), first: 0, quiet: 0, log: [], hints: 0, over: null
    };
  }
  const take = (rack, letters) => { const left = [...rack]; for (const l of letters) { const at = left.indexOf(l); if (at < 0) return null; left.splice(at, 1); } return left.join(''); };

  // Each turn gives back a new game. The one passed in never changes.
  // The room script has no word list, so it leaves out "tree". The phone has already looked the words up.
  function play(game, tiles, tree) {
    const who = game.turn, result = score(game.board, game.bonus, tiles); if (result.problem) return result;
    const wrong = result.words.filter(w => tree && !isWord(tree, w.word, { family: game.family })).map(w => w.word); if (wrong.length) return { problem: 'words', wrong };
    const left = take(game.racks[who], tiles.map(([, l]) => (l < 'a' ? l : '?'))); if (left === null) return { problem: 'rack' };
    const need = RACK - left.length, racks = [...game.racks], scores = [...game.scores];
    racks[who] = left + game.bag.slice(0, need); scores[who] += result.total;
    const entry = { who, type: 'play', words: result.words.map(w => [w.word, w.score]), total: result.total, cells: tiles.map(t => t[0]), all: result.all };
    return { game: finish({ ...game, board: put(game.board, tiles), bag: game.bag.slice(need), racks, scores, quiet: 0, log: [...game.log, entry] }), result };
  }
  function swap(game, letters, random = Math.random) {
    const who = game.turn; if (letters.length > game.bag.length) return { problem: 'bag' };
    const left = take(game.racks[who], letters); if (left === null || !letters) return { problem: 'rack' };
    const racks = [...game.racks]; racks[who] = left + game.bag.slice(0, letters.length);
    return { game: finish({ ...game, racks, bag: shuffle(game.bag.slice(letters.length) + letters, random).join(''), quiet: game.quiet + 1, log: [...game.log, { who, type: 'swap', many: letters.length }] }) };
  }
  const pass = game => ({ game: finish({ ...game, quiet: game.quiet + 1, log: [...game.log, { who: game.turn, type: 'pass' }] }) });

  /* The game ends when someone uses their last tile and the bag is empty, or after four turns in a row with no points.
     A quick game ends once someone has 250 and both have had the same number of turns. */
  function finish(game) {
    const who = game.turn, out = !game.bag && !game.racks[who], turns = [0, 1].map(p => game.log.filter(e => e.who === p).length);
    const quick = game.length === 'quick' && Math.max(...game.scores) >= QUICK && turns[0] === turns[1];
    if (!out && game.quiet < 4 && !quick) return { ...game, turn: 1 - who };
    const scores = [...game.scores], left = game.racks.map(rack => [...rack].reduce((sum, l) => sum + points(l), 0));
    if (out) scores[who] += left[1 - who];
    if (!quick || out) for (const p of [0, 1]) scores[p] = Math.max(0, scores[p] - left[p]);
    return { ...game, scores, over: { why: out ? 'out' : quick ? 'quick' : 'quiet', left: quick && !out ? [0, 0] : left, out: out ? who : null, winner: scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1 } };
  }
  // The tiles a player can't see: all 88, without the ones on the board and on their own rack.
  const unseen = game => { const all = { ...BAGS[game.tiles] }; for (const l of game.board.replace(/\./g, '') + game.racks[0]) all[l > 'Z' ? '?' : l]--; return all; };

  return { SIZE, CELLS, CENTER, RACK, ALL_EIGHT, QUICK, TILES, BAG, BAGS, EMPTY, LAYOUTS, points, shuffle, bonusFor, readWords, levelOf, isWord, put, run, score, eachMove, think, hint, newGame, play, swap, pass, unseen };
})();
