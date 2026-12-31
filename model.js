'use strict';
/* What this app saves: the game being played, how the player likes to play, and their results.
   Raise "schema" every time the saved shape changes, and add a step to "migrations". Never edit an old step. */
self.Model = (() => {
  const SCHEMA = 4, PAST = 50, DAYS = 3;
  const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const count = x => Number.isInteger(x) && x >= 0 && x < 1e7;
  const need = (good, why) => { if (!good) throw new Error(why); };
  const CHOICES = { level: ['easy', 'medium', 'hard'], length: ['full', 'quick'], layout: ['random', ...Engine.LAYOUTS], frequency: ['light', 'standard', 'loaded'], mix: ['balanced', 'letters', 'words'], hints: [0, 3, 6, 99], timer: [0, 60, 120, 180, 300] };
  const settings = () => ({ level: 'easy', length: 'full', layout: 'random', frequency: 'standard', mix: 'balanced', hints: 3, timer: 0, family: true, sound: true });
  const stats = () => ({ played: 0, won: 0, streak: 0, longest: 0, best: 0, word: null, eights: 0, levels: { easy: [0, 0], medium: [0, 0], hard: [0, 0] }, people: [0, 0] });

  function tidySettings(value) {
    need(isObject(value), 'The settings are missing.');
    const out = {};
    for (const [name, choices] of Object.entries(CHOICES)) { need(choices.includes(value[name]), `The setting ${name} is unusable.`); out[name] = value[name]; }
    for (const name of ['family', 'sound']) { need(typeof value[name] === 'boolean', `The setting ${name} is unusable.`); out[name] = value[name]; }
    return out;
  }
  function tidyStats(value) {
    need(isObject(value) && isObject(value.levels), 'The results are missing.');
    const out = {};
    for (const name of ['played', 'won', 'streak', 'longest', 'best', 'eights']) { need(count(value[name]), `The result ${name} is unusable.`); out[name] = value[name]; }
    need(value.word === null || (Array.isArray(value.word) && /^[A-Z]{2,13}$/.test(value.word[0]) && count(value.word[1])), 'The best word is unusable.');
    out.word = value.word && [value.word[0], value.word[1]]; out.levels = {};
    for (const level of CHOICES.level) { const pair = value.levels[level]; need(Array.isArray(pair) && pair.length === 2 && pair.every(count), 'The results for a level are unusable.'); out.levels[level] = [...pair]; }
    need(Array.isArray(value.people) && value.people.length === 2 && value.people.every(count), 'The results against people are unusable.'); out.people = [...value.people];
    return out;
  }
  function tidyLog(entry) {
    need(isObject(entry) && [0, 1].includes(entry.who), 'A turn is unusable.');
    if (entry.type === 'pass') return { who: entry.who, type: 'pass' };
    if (entry.type === 'swap') { need(count(entry.many), 'A swap is unusable.'); return { who: entry.who, type: 'swap', many: entry.many }; }
    need(entry.type === 'play' && count(entry.total) && Array.isArray(entry.words) && Array.isArray(entry.cells), 'A turn is unusable.');
    need(entry.words.every(w => Array.isArray(w) && /^[A-Z]{2,13}$/.test(w[0]) && count(w[1])) && entry.cells.every(c => count(c) && c < Engine.CELLS), 'A turn has unusable words.');
    return { who: entry.who, type: 'play', words: entry.words.map(w => [w[0], w[1]]), total: entry.total, cells: [...entry.cells], all: entry.all === true };
  }
  function tidyGame(value, hidden = false) {
    if (value === null) return null;
    need(isObject(value), 'The game is unusable.');
    for (const name of ['level', 'length', 'frequency', 'mix']) need(CHOICES[name].includes(value[name]), `The game’s ${name} is unusable.`);
    need(Object.hasOwn(Engine.BAGS, value.tiles), 'The game’s tiles are unusable.');
    need(Engine.LAYOUTS.includes(value.layout), 'The game’s layout is unusable.');
    need(new RegExp(`^[abcd.*]{${Engine.CELLS}}$`).test(value.bonus) && new RegExp(`^[A-Za-z.]{${Engine.CELLS}}$`).test(value.board), 'The board is unusable.');
    need(/^[A-Z?]*$/.test(value.bag) && Array.isArray(value.racks) && value.racks.length === 2 && value.racks.every(r => /^[A-Z?]{0,8}$/.test(r)), 'The tiles are unusable.');
    // Every one of the 88 tiles has to be somewhere, once. In a room, this phone only knows how many the bag and the other rack hold.
    if (hidden) need(/^\?*$/.test(value.bag + value.racks[1]) && (value.board.replace(/\./g, '') + value.bag + value.racks.join('')).length === 88, 'The tiles don’t add up.');
    const now = {}; for (const l of value.board.replace(/\./g, '').replace(/[a-z]/g, '?') + value.bag + value.racks.join('')) now[l] = (now[l] || 0) + 1;
    need(hidden || Object.entries(Engine.BAGS[value.tiles]).every(([l, many]) => now[l] === many), 'The tiles don’t add up.');
    need(Array.isArray(value.scores) && value.scores.length === 2 && value.scores.every(count), 'The scores are unusable.');
    need([0, 1].includes(value.turn) && count(value.quiet) && count(value.hints) && Array.isArray(value.log), 'The turn is unusable.');
    const over = value.over; need(over === null || (isObject(over) && ['out', 'quick', 'quiet'].includes(over.why) && [null, 0, 1].includes(over.winner) && [null, 0, 1].includes(over.out) && Array.isArray(over.left) && over.left.length === 2 && over.left.every(count)), 'The ending is unusable.');
    return {
      tiles: value.tiles, level: value.level, length: value.length, layout: value.layout, frequency: value.frequency, mix: value.mix, family: value.family !== false, bonus: value.bonus, board: value.board, bag: value.bag,
      racks: [...value.racks], scores: [...value.scores], turn: value.turn, quiet: value.quiet, hints: value.hints, log: value.log.map(tidyLog),
      over: over && { why: over.why, winner: over.winner, out: over.out, left: [...over.left] }
    };
  }

  function tidyRoom(value) {
    need(isObject(value) && Rooms.CODE.test(value.code) && count(value.round) && count(value.rev), 'A room is unusable.'); need(value.name === Rooms.tidyName(value.name) && value.other === Rooms.tidyName(value.other), 'A name in a room is unusable.');
    const game = tidyGame(value.game, true); need(game, 'A room has no game.');
    return { code: value.code, round: value.round, rev: value.rev, joined: value.joined === true, name: value.name, other: value.other, gone: value.gone === true, counted: value.counted === true, at: Number.isFinite(value.at) ? value.at : 0, game };
  }

  // A finished game. "fav" is true for a favorite. "person" is true when it was played in a room, and "other" is the name they typed.
  function tidyPast(value) {
    need(isObject(value) && Number.isSafeInteger(value.at) && value.at >= 0 && typeof value.person === 'boolean' && value.other === Rooms.tidyName(value.other), 'A past game is unusable.');
    const game = tidyGame(value.game, value.person); need(game?.over, 'A past game isn’t finished.'); return { at: value.at, person: value.person, other: value.other, fav: value.fav === true, game };
  }

  return {
    id: APP.id, schema: SCHEMA, CHOICES, PAST, DAYS,
    fresh: () => ({ schema: SCHEMA, game: null, settings: settings(), stats: stats(), name: '', player: '', rooms: [], past: [] }),
    schemaOf: value => value?.schema,
    migrations: {
      // 1.1.0 added playing people: a name, a random number that only the rooms see, and the rooms themselves.
      2: old => ({ ...old, schema: 2, stats: { ...old.stats, people: [0, 0] }, name: '', player: '', rooms: [] }),
      // 1.2.0 has more vowels. A game that was already started keeps the tiles it has.
      3: old => ({ ...old, schema: 3, game: old.game && { ...old.game, tiles: 1 }, rooms: old.rooms.map(r => ({ ...r, game: { ...r.game, tiles: 1 } })) }),
      // 1.3.0 keeps finished games for a few days. Room games that are finished and still in the list are the first ones.
      4: old => ({ ...old, schema: 4, past: old.rooms.filter(r => r.game.over).map(r => ({ at: r.at, person: true, other: r.other, fav: false, game: r.game })) })
    },
    /* Checks everything, and builds a new clean object with only the parts we know. It throws when something is wrong. */
    tidy(value) {
      need(isObject(value) && value.schema === SCHEMA, 'This was not saved by this game.');
      need(value.name === Rooms.tidyName(value.name) && typeof value.player === 'string' && /^[a-z0-9-]{0,64}$/i.test(value.player), 'The name is unusable.'); need(Array.isArray(value.rooms) && value.rooms.length <= Rooms.MOST, 'The rooms are unusable.'); need(Array.isArray(value.past) && value.past.length <= PAST * 2, 'The past games are unusable.');
      return { schema: SCHEMA, game: tidyGame(value.game), settings: tidySettings(value.settings), stats: tidyStats(value.stats), name: value.name, player: value.player, rooms: value.rooms.map(tidyRoom), past: value.past.map(tidyPast) };
    },
    // Adds a finished game to the results. The player is always 0.
    // The finished games to keep, newest first: every favorite, and up to 50 others from the last 3 days.
    recent(past, now = Date.now()) { const all = [...past].sort((a, b) => b.at - a.at), rest = new Set(all.filter(p => !p.fav && now - p.at < DAYS * 86400000).slice(0, PAST)); return all.filter(p => p.fav || rest.has(p)); },
    record(old, game, person = false) {
      const won = game.over.winner === 0, mine = game.log.filter(e => e.who === 0 && e.type === 'play'), top = mine.flatMap(e => e.words).reduce((best, w) => (!best || w[1] > best[1] ? w : best), old.word);
      const streak = won ? old.streak + 1 : 0, levels = structuredClone(old.levels), people = [...old.people], side = person ? people : levels[game.level]; side[0]++; if (won) side[1]++;
      return { played: old.played + 1, won: old.won + (won ? 1 : 0), streak, longest: Math.max(old.longest, streak), best: Math.max(old.best, game.scores[0]), word: top && [...top], eights: old.eights + mine.filter(e => e.all).length, levels, people };
    }
  };
})();
