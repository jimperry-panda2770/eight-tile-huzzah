'use strict';
/* The screens of Eight Tile. The rules are in engine.js, and what is saved is in model.js. */
{
  const { $, esc, ACTIONS, open, allSafe, close, ask, row, toast, say, icon, store, talkBtn, seg, tick } = Kit; // the shared kit. See docs/kit.md
  const data = Data.create(Model, { appVersion: APP.version });
  const main = $('#app'), voting = !!APP.inbox && typeof Vote === 'object';
  let loaded = data.load(), state = loaded.state;

  const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }, LENGTH = { full: 'Full game', quick: 'Quick, to 250' };
  const LAYOUT = { starburst: 'Starburst', diamond: 'Diamond', pinwheel: 'Pinwheel', rings: 'Rings', crossroads: 'Crossroads', scatter: 'Scatter' };
  const FREQUENCY = { light: 'Light', standard: 'Standard', loaded: 'Loaded' }, MIX = { balanced: 'Balanced', letters: 'More letters', words: 'More words' };
  const HINTS = { 0: 'None', 3: '3', 6: '6', 99: 'No limit' }, TIMER = { 0: 'Off', 60: '1 min', 120: '2 min', 180: '3 min', 300: '5 min' };
  const KIND = { a: ['2L', 'double letter'], b: ['3L', 'triple letter'], c: ['2W', 'double word'], d: ['3W', 'triple word'], '*': ['★', 'star'] };

  let tree = null, meanings = null; // the word list and what words mean, once they are read
  let page = 'home', placed = [], picked = -1, cursor = null, tip = null, thinking = 0, clock = 0, focus = Engine.CENTER, lastLayout = '';
  let room = null, sending = null; // the room on the screen, and whether a turn is on its way
  const game = () => (room ? room.game : state.game), mine = () => !!game() && !game().over && game().turn === 0 && !thinking && !sending && !room?.gone;
  // Tiles can be tried on the board while the other player takes a turn. Only this phone knows, and nothing is sent.
  const trying = () => !!room?.game && !room.game.over && room.game.turn === 1 && !sending && !room.gone, laying = () => mine() || trying();
  const shy = name => `<span data-private>${esc(name)}</span>`, them = (start = true) => (room ? shy(room.other || (start ? 'The other player' : 'the other player')) : start ? 'The computer' : 'the computer'); // a name is never in a picture

  function save() {
    if (data.save(state)) return true;
    if (data.locked === 'newer') toast('This app was updated in another window. Reload this one, so nothing is lost.');
    else toast('This device wouldn’t save your game. Check that private browsing is off.');
    return false;
  }

  /* ---------- The word list and meanings ---------- */
  async function text(name) { const answer = await fetch(name); if (!answer.ok) throw new Error(name); return answer.text(); }
  async function getWords() { if (!tree) tree = Engine.readWords(await text('words.txt')); return tree; }
  async function getMeanings() { if (!meanings) meanings = `\n${await text('meanings.txt')}`; return meanings; }
  const PART = { n: 'noun', v: 'verb', a: 'describing word', r: 'describing word', x: '' };
  function meaningOf(word) { // each line is the word, then a letter for the kind of word and what it means, or "=" and the word it comes from
    const find = w => { const at = meanings.indexOf(`\n${w} `); return at < 0 ? '' : meanings.slice(at + w.length + 2, meanings.indexOf('\n', at + 1)); };
    let line = find(word.toLowerCase()), from = ''; for (let i = 0; i < 3 && line[0] === '='; i++) { from = line.slice(1); line = find(from); }
    return line ? { from, part: PART[line[0]], text: line.slice(1, 2).toUpperCase() + line.slice(2) } : null;
  }
  function meaningHtml(word) {
    const m = meaningOf(word), W = word.toUpperCase();
    return `<div class="meaning"><div class="top"><h3>${esc(W)}</h3><button class="round needs-voice" type="button" data-do="sayword" data-word="${esc(W)}" aria-label="Read ${esc(W)} aloud">${icon('aloud')}</button></div>${m ? `${m.from || m.part ? `<p class="soft small">${[m.part, m.from && `from “${esc(m.from)}”`].filter(Boolean).join(', ')}</p>` : ''}<p>${esc(m.text)}</p>` : '<p>It’s in the word list, but there’s no meaning for it here.</p>'}</div>`;
  }
  ACTIONS.sayword = button => { const w = button.dataset.word.toLowerCase(), m = meaningOf(w); Kit.speak(`${w}. ${m ? m.text : ''}`); };
  async function showMeanings(title, words, extra = '') {
    try { await getMeanings(); } catch { toast('The meanings couldn’t be opened. Try again with a signal.'); return; }
    open(title, words.map(meaningHtml).join('') + extra); allSafe();
  }

  /* ---------- Sounds ---------- */
  let audio = null;
  function tone(notes) { // [[pitch, seconds], …]
    if (!state?.settings.sound) return;
    try {
      audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume();
      let at = audio.currentTime;
      for (const [pitch, long] of notes) {
        const wave = audio.createOscillator(), loud = audio.createGain(); wave.type = 'triangle'; wave.frequency.value = pitch;
        loud.gain.setValueAtTime(0.14, at); loud.gain.exponentialRampToValueAtTime(0.001, at + long); wave.connect(loud).connect(audio.destination); wave.start(at); wave.stop(at + long); at += long * 0.75;
      }
    } catch { /* no sound on this device */ }
  }
  const CLICK = [[520, 0.06]], GOOD = [[523, 0.12], [659, 0.16]], NO = [[196, 0.2]], THEIRS = [[392, 0.12], [330, 0.14]], FANFARE = [[523, 0.14], [659, 0.14], [784, 0.14], [1047, 0.4]];

  /* ---------- Pieces of the screen ---------- */
  const tileHtml = (letter, extra = '', tag = 'span', more = '') => { const blank = letter === '?' || letter > 'Z'; return `<${tag} class="tile${blank ? ' blank' : ''}${extra}"${more}><b>${letter === '?' ? '' : letter.toUpperCase()}</b>${letter === '?' ? '' : ` <small aria-hidden="true">${Engine.points(letter)}</small>`}</${tag}>`; };
  const letterName = l => (l === '?' ? 'Blank tile' : `${l.toUpperCase()}, ${Engine.points(l)} ${Engine.points(l) === 1 ? 'point' : 'points'}`);
  const minis = new Map();
  function mini(layout, frequency, mix) { // a small picture of a layout
    const key = layout + frequency + mix; if (!minis.has(key)) minis.set(key, Engine.bonusFor(layout, frequency, mix));
    const paths = { a: '', b: '', c: '', d: '', s: '' };
    [...minis.get(key)].forEach((kind, i) => { const k = kind === '*' ? 's' : kind; if (k in paths) paths[k] += `M${i % 13 + 0.06} ${Math.floor(i / 13) + 0.06}h.88v.88h-.88z`; });
    return `<svg class="mini" viewBox="0 0 13 13" aria-hidden="true">${Object.entries(paths).map(([k, d]) => `<path class="k-${k}" d="${d}"/>`).join('')}</svg>`;
  }
  const header = () => `<header class="top" data-safe>${page === 'game' ? `<button type="button" data-do="home" aria-label="First screen">${icon('home')}</button>` : ''}${page === 'game' && room ? `<b><button class="code" type="button" data-do="room"><small>Room</small> <span data-private>${esc(room.code)}</span></button></b>` : `<b>${esc(APP.name)}</b>`}${talkBtn()}<button type="button" data-do="help" aria-label="Help">${icon('help')}</button><button type="button" data-do="menu" aria-label="Menu">${icon('more')}</button></header>`;

  /* ---------- The first screen ---------- */
  // A row of choices. The kit's own rows put three choices on two lines.
  const segs = (name, label, choices, now) => `<fieldset class="pick"><legend>${label}</legend><div class="segs">${Object.entries(choices).map(([key, words]) => `<label><input type="radio" name="${name}" value="${key}" ${key === now ? 'checked' : ''}><span>${words}</span></label>`).join('')}</div></fieldset>`;
  function drawHome() {
    clearOld();
    clearDrag(); page = 'home'; document.body.classList.remove('playing'); stopClock(); clearTimeout(thinking); thinking = 0; placed = []; if (room?.gone && !room.game.over) tidyAway(room); room = null; sending = null; // the computer's turn starts over when the game is opened again
    const s = state.settings, g = state.game, live = g && !g.over;
    main.innerHTML = `${header()}<main id="main" class="home" data-safe>
      <div class="hero"><div class="word" aria-hidden="true">${['EIGHT', 'TILE'].map(w => `<span>${[...w].map(l => tileHtml(l)).join('')}</span>`).join('')}</div><h1 tabindex="-1">Eight tiles, a new board every time</h1></div>
      ${live || state.rooms.length ? `<div class="going">${live ? `<button class="btn main" type="button" data-do="resume" aria-label="Keep playing, ${g.scores[0]} to ${g.scores[1]}">${icon('walk')}<span>Keep playing <small>${g.scores[0]} to ${g.scores[1]}</small></span></button>` : ''}${state.rooms.length ? '<button class="btn main" type="button" data-do="current"></button>' : ''}</div>` : ''}
      ${segs('level', 'Computer player', LEVEL, s.level)}${segs('length', 'Length', LENGTH, s.length)}
      <div class="pick"><span class="lab" id="boardlab">Board</span><button class="boardrow" type="button" data-do="boards" aria-describedby="boardlab"></button></div>
      ${APP.rooms ? `<div class="duo"><button class="btn${live || state.rooms.length ? '' : ' main'}" type="button" data-do="newgame">New game</button><button class="btn" type="button" data-do="people">${icon('people')}<span>Play someone</span></button></div>` : `<button class="btn${live || state.rooms.length ? '' : ' main'}" type="button" data-do="newgame">New game</button>`}
      <div class="duo"><button class="btn" type="button" data-do="results">${icon('cup')}<span>Your results</span></button><button class="btn" type="button" data-do="settings">${icon('gear')}<span>Settings</span></button></div></main>`;
    drawBoardRow(); drawPeople(); soon(200);
    $('.home').addEventListener('change', event => { const { name, value } = event.target; if (name === 'level' || name === 'length') { s[name] = value; save(); } });
  }
  function drawBoardRow() {
    const s = state.settings, any = s.layout === 'random';
    $('.boardrow').innerHTML = `${any ? '<i class="any" aria-hidden="true">?</i>' : mini(s.layout, s.frequency, s.mix)}<span><b>${any ? 'Surprise me' : LAYOUT[s.layout]}</b><small>${FREQUENCY[s.frequency]} bonus squares, ${MIX[s.mix].toLowerCase()}</small></span><em>Change</em>`;
  }
  ACTIONS.boards = () => {
    const s = state.settings;
    const pictures = () => `<label class="wide"><input type="radio" name="layout" value="random" ${s.layout === 'random' ? 'checked' : ''}><span>Surprise me</span></label>${Object.entries(LAYOUT).map(([key, name]) => `<label><input type="radio" name="layout" value="${key}" ${key === s.layout ? 'checked' : ''}>${mini(key, s.frequency, s.mix)}<span>${name}</span></label>`).join('')}`;
    open('Board', `${segs('frequency', 'How many bonus squares', FREQUENCY, s.frequency)}${segs('mix', 'What they help', MIX, s.mix)}<fieldset class="looks6"><legend class="sr">Layout</legend>${pictures()}</fieldset><p class="soft small">Green squares multiply a letter. Purple squares multiply the whole word. Darker is triple. Scatter is new every game.</p>`, 'Done');
    allSafe();
    $('.body', Kit.sheet).addEventListener('change', event => {
      const { name, value } = event.target; if (!(name in Model.CHOICES)) return; s[name] = value; save();
      if (name !== 'layout') { minis.clear(); $('.looks6', Kit.sheet).innerHTML = `<legend class="sr">Layout</legend>${pictures()}`; }
      if ($('.boardrow')) drawBoardRow();
    });
  };
  ACTIONS.settings = () => {
    const s = state.settings;
    open('Settings', `${seg('hints', HINTS, String(s.hints), 'Hints in each game')}${segs('timer', 'Time for each turn', TIMER, String(s.timer))}${tick('family', s.family, 'Family-friendly words only')}<p class="soft small">This starts with your next game.</p>${tick('sound', s.sound, 'Sounds')}${row('look', 'Colors and text size', 'look')}`, 'Done'); allSafe();
    $('.body', Kit.sheet).addEventListener('change', event => {
      const { name, value, checked, type } = event.target; if (!(name in s)) return; s[name] = type === 'checkbox' ? checked : Number(value); save();
      if (name === 'timer' && page === 'game') { stopClock(); drawGame(); startClock(); } else if (page === 'game') drawTools(); if (name === 'sound') tone(CLICK);
    });
  };

  /* ---------- Starting ---------- */
  ACTIONS.home = () => { drawHome(); $('h1').focus(); };
  ACTIONS.resume = () => { room = null; openGame(); };
  ACTIONS.newgame = () => { const g = state.game; if (g && !g.over && g.log.length) ask('Start a new game?', `Your game is at ${g.scores[0]} to ${g.scores[1]}. It won’t be kept, or counted in your results.`, 'New game', () => begin()); else begin(); };
  ACTIONS.again = () => { if (room) { againRoom(); return; } close(); begin(); };
  ACTIONS.endgame = () => {
    const g = game(); if (page !== 'game' || !g || g.over) return; if (room) { ACTIONS.leaveroom(); return; }
    ask('End this game?', `It’s at ${g.scores[0]} to ${g.scores[1]}. It won’t count as a loss, and it won’t be kept.`, 'End it', () => { state.game = null; save(); drawHome(); toast('The game has ended. It isn’t counted.'); $('h1').focus(); });
  };
  ACTIONS.sameboard = () => { close(); begin(game()); };
  function begin(same) {
    room = null; const s = state.settings; let layout = same ? same.layout : s.layout;
    if (layout === 'random') layout = Engine.shuffle(Engine.LAYOUTS.filter(l => l !== lastLayout))[0]; lastLayout = layout;
    state.game = Engine.newGame({ ...s, layout, ...(same ? { frequency: same.frequency, mix: same.mix, bonus: same.bonus } : {}) });
    save(); openGame();
  }
  async function openGame() {
    clearTimeout(thinking); thinking = 0; placed = []; picked = -1; cursor = null; tip = null; page = 'game';
    try { await getWords(); } catch { toast('The word list couldn’t be opened. Try again with a signal.'); drawHome(); return; }
    if (page !== 'game') return;
    document.body.classList.add('playing'); drawGame(); Back.need?.(2); $('.board').focus?.();
    if (room) { soon(50); return; } if (game().over) return; if (game().turn) computer(); else startClock();
  }

  /* ---------- The game screen ---------- */
  function drawGame() {
    clearDrag();
    main.innerHTML = `${header()}<main id="main" class="game" data-safe><h1 class="sr" tabindex="-1">Game</h1><div class="arena"><div class="board" role="group" aria-label="Board"></div></div><div class="scores"></div><div class="status" role="status" aria-live="polite"></div><div class="rack" role="group" aria-label="Your tiles"></div><div class="tools" role="group" aria-label="Actions"></div></main>`;
    // On a phone the scores come first. The order in the page stays the same, so wide screens can put the board beside them.
    if (!wide.matches) $('.game').insertBefore($('.scores'), $('.arena'));
    const board = $('.board'); board.innerHTML = Array.from({ length: Engine.CELLS }, (_, i) => `<button class="cell" type="button" data-cell="${i}" tabindex="-1"></button>`).join('');
    size(); drawAll();
  }
  const wide = matchMedia('(min-aspect-ratio: 1/1) and (min-width: 40rem)');
  wide.addEventListener('change', () => { if (page === 'game') { drawGame(); } });
  function size() { const head = $('header.top'); if (head) document.documentElement.style.setProperty('--top', `${head.offsetHeight + ($('#update').offsetHeight || 0)}px`); }
  addEventListener('resize', size); APP.resized = size; new ResizeObserver(size).observe($('#update')); // an update message takes some of the room
  const drawAll = () => { if (page !== 'game') return; drawScores(); drawBoard(); drawRack(); drawTools(); drawStatus(); };

  function drawScores() {
    const g = game(), s = state.settings;
    $('.scores').innerHTML = `<div class="who${!g.over && !g.turn ? ' now' : ''}"><span>You</span><b>${g.scores[0]}</b></div><div class="who${!g.over && g.turn ? ' now' : ''}"><span>${!room ? 'Computer' : room.other ? them() : 'Waiting'}</span><b>${g.scores[1]}</b></div>${s.timer && !g.over && !room ? '<div class="clock" role="timer" aria-label="Time left"></div>' : ''}<button class="bag" type="button" data-do="tilesleft" aria-label="${g.bag.length} tiles in the bag">${icon('bag')}${g.bag.length}</button>`;
    showClock();
  }
  function drawBoard() {
    const g = game(), after = new Map(placed.map(p => [p.cell, p.letter])), theirs = g.log.at(-1)?.type === 'play' ? new Set(g.log.at(-1).cells) : new Set();
    document.querySelectorAll('.cell').forEach((cell, i) => {
      const letter = g.board[i], mineNow = after.get(i), kind = g.bonus[i], where = `Row ${Math.floor(i / 13) + 1}, column ${i % 13 + 1}`; let look = 'cell', inside = '', name = '';
      if (mineNow) { inside = tileHtml(mineNow, ' fresh'); name = `${letterName(mineNow)}, not played yet`; } else if (letter !== '.') { inside = tileHtml(letter, theirs.has(i) ? ' last' : ''); name = letterName(letter); } else {
        look += kind === '*' ? ' s' : kind === '.' ? '' : ` ${kind}`; inside = kind === '*' ? '<span aria-hidden="true">★</span>' : KIND[kind]?.[0] || ''; name = kind === '*' ? 'Star' : KIND[kind] ? KIND[kind].join(', ') : 'Empty';
        if (tip?.some(t => t[0] === i)) { look += ' tip'; name += ', hint'; }
        if (cursor?.cell === i) { look += ' at'; inside = `<span aria-hidden="true">${cursor.across ? '→' : '↓'}</span>`; name = `Spelling ${cursor.across ? 'across' : 'down'} from here`; }
      }
      if (cell.className !== look) cell.className = look; if (cell.dataset.in !== inside) { cell.innerHTML = inside; cell.dataset.in = inside; }
      cell.setAttribute('aria-label', `${name}. ${where}`); cell.tabIndex = i === focus ? 0 : -1;
    });
  }
  function drawRack() {
    const g = game(), used = new Set(placed.map(p => p.slot)); let need = tip ? tip.map(t => (t[1] > 'Z' ? '?' : t[1])) : [];
    $('.rack').innerHTML = [...g.racks[0]].map((l, i) => {
      if (used.has(i)) return `<span class="slot" data-slot="${i}"></span>`;
      const hinted = need.includes(l); if (hinted) { need = [...need]; need.splice(need.indexOf(l), 1); }
      return tileHtml(l, `${i === picked ? ' sel' : ''}${hinted ? ' tip' : ''}`, 'button', ` type="button" data-slot="${i}" aria-pressed="${i === picked}" aria-label="${letterName(l)}"`);
    }).join('');
  }
  const hintsLeft = () => Math.max(0, state.settings.hints - game().hints);
  function drawTools() {
    const g = game(), box = $('.tools'); box.classList.toggle('end', !!g.over);
    if (g.over || room?.gone) { box.classList.add('end'); box.innerHTML = `<button type="button" data-do="${g.over ? 'ending' : 'room'}">${g.over ? 'How it ended' : 'This room'}</button><button class="go" type="button" data-do="${room?.gone ? 'people' : 'again'}">${room?.gone ? 'Play someone' : 'Play again'}</button>`; return; }
    const now = check(), hints = state.settings.hints;
    box.innerHTML = `<button type="button" data-do="shuffle">${icon('shuffle')}Shuffle</button><button type="button" data-do="undo">${icon('undo')}Undo</button><button type="button" data-do="swap">${icon('swap')}Swap</button><button type="button" data-do="hint">${icon('bulb')}Hint${hints === 99 ? '' : ` ${hintsLeft()}`}</button><button class="go${trying() ? ' wait' : ''}" type="button" data-do="play">Play${now?.good ? ` ${now.total}` : ''}</button>`;
  }
  // What the tiles on the board would score right now.
  function check() {
    if (!placed.length || !tree) return null;
    const g = game(), result = Engine.score(g.board, g.bonus, placed.map(p => [p.cell, p.letter])); if (result.problem) return result;
    const wrong = result.words.filter(w => !Engine.isWord(tree, w.word, { family: g.family })).map(w => w.word);
    return { ...result, wrong, good: !wrong.length };
  }
  const list = words => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
  function lastTurn() {
    const e = game().log.at(-1); if (!e) return ''; const name = e.who ? them() : 'You';
    return e.type === 'play' ? `${name} played <b>${esc(e.words[0][0])}</b> for ${e.total}.` : e.type === 'swap' ? `${name} swapped ${e.many} ${e.many === 1 ? 'tile' : 'tiles'}.` : `${name} passed.`;
  }
  function drawStatus() {
    const g = game(), now = check(); let words;
    if (g.over) words = `<b>${g.over.winner === 0 ? 'Huzzah! You won' : g.over.winner === 1 ? `${them()} won` : 'It’s a tie'}, ${g.scores[0]} to ${g.scores[1]}.</b>`;
    else if (room?.gone) words = `<span>${them()} ended this game. It isn’t counted.</span>`;
    else if (sending) words = 'Sending your turn…';
    else if (thinking) words = 'The computer is thinking…';
    else if (now?.good) words = `<span><b>${esc(list(now.words.map(w => w.word)))}</b> scores <b>${now.total}</b>${now.all ? ', with 50 for all eight' : ''}${trying() ? `. Waiting for ${them(false)}.` : ''}</span>`;
    else if (now?.wrong) words = `<span class="bad">${esc(list(now.wrong))} ${now.wrong.length > 1 ? 'aren’t' : 'isn’t'} in the word list</span>`;
    else if (tip) words = '<span>Hint: use the marked tiles on the marked squares. Tap Hint again to place them.</span>';
    else if (cursor && !placed.length) words = cursor.across ? '<span>Tap your tiles to spell <b>across</b>.<br>Tap the arrow to go down.</span>' : '<span>Tap your tiles to spell <b>down</b>.<br>Tap the arrow to put it away.</span>';
    else if (room && !room.joined && g.turn) words = `<span>${lastTurn()} Waiting for someone to join with <b data-private>${esc(room.code)}</b>.</span>`;
    else if (!g.log.length) words = g.turn ? `<span>${them()} goes first. You’ll see it here.</span>` : '<span>Your turn. Make a word through the star.</span>';
    else words = `<span>${lastTurn()} ${g.turn ? `${room ? `Waiting for ${them(false)}.` : ''}` : 'Your turn.'}</span>`;
    if (room && lost > 1 && !g.over) words = `<span>${words.replace(/^<span>|<\/span>$/g, '')} <span class="bad">No signal.</span></span>`;
    const box = $('.status'); if (box.innerHTML !== words) box.innerHTML = words;
  }
  const changed = () => { drawBoard(); drawRack(); drawTools(); drawStatus(); };

  /* ---------- Putting tiles down ---------- */
  const free = cell => game().board[cell] === '.' && !placed.some(p => p.cell === cell);
  function putDown(slot, cell, then) {
    const letter = game().racks[0][slot]; if (!letter || !free(cell) || placed.some(p => p.slot === slot)) return;
    const drop = l => { placed.push({ slot, cell, letter: l }); picked = -1; focus = cell; tone(CLICK); if (cursor) moveOn(); then?.(); changed(); };
    if (letter !== '?') { drop(letter); return; }
    open('Which letter?', `<div class="letters">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => `<button class="tile blank" type="button" data-letter="${l}">${l}</button>`).join('')}</div><p class="soft small">A blank tile can be any letter. It scores 0.</p>`, 'Cancel'); allSafe();
    $('.letters', Kit.sheet).addEventListener('click', event => { const l = event.target.closest('[data-letter]')?.dataset.letter; if (l) { close(); if (free(cell) && laying()) drop(l.toLowerCase()); } });
  }
  function moveOn() { // the arrow goes to the next empty square
    const gap = cursor.across ? 1 : 13; let at = cursor.cell;
    do { const edge = cursor.across ? at % 13 === 12 : at >= 156; if (edge) { cursor = null; return; } at += gap; } while (!free(at));
    cursor = { ...cursor, cell: at };
  }
  function takeBack(cell) { const at = placed.findIndex(p => p.cell === cell); if (at < 0) return; placed.splice(at, 1); tone(CLICK); changed(); }

  const wordsAt = (board, cell) => [true, false].map(a => Engine.run(board, cell, a)).filter(r => r.length > 1).map(r => r.map(c => board[c]).join('').toUpperCase());
  function tapCell(cell) {
    const g = game(); focus = cell;
    if (g.board[cell] !== '.') { const words = wordsAt(g.board, cell); if (words.length) showMeanings(words.length > 1 ? 'These words' : 'This word', words); return; }
    if (!laying()) return;
    if (!free(cell)) { takeBack(cell); return; }
    if (picked >= 0) { cursor = null; putDown(picked, cell); return; }
    // The first tap shows the arrow, the next turns it down, and one more puts it away. Partway through a word, a tap just puts it away.
    cursor = cursor?.cell !== cell ? { cell, across: true } : cursor.across && !placed.length ? { cell, across: false } : null; changed();
  }
  function tapRack(slot) {
    if (!laying()) { if (!game().over && !room?.gone) toast('Wait for your turn. You can shuffle your tiles.'); return; }
    if (cursor) { putDown(slot, cursor.cell); return; }
    picked = picked === slot ? -1 : slot; changed(); $(`.rack [data-slot="${slot}"]`)?.focus();
  }

  /* Dragging. A tile is held a little above the finger, so it can be seen.
     The tile being dragged stays in the page, only fainter, until the drag ends. If it were redrawn, phones would stop
     reporting the finger, and the floating copy would be left behind. */
  let drag = null, justDragged = false;
  function clearDrag() { // safe to call at any time
    const d = drag; drag = null; document.querySelectorAll('.ghost').forEach(g => g.remove()); $('.cell.over')?.classList.remove('over');
    if (d?.source) d.source.style.opacity = ''; return d;
  }
  // A new touch ends any drag the phone never finished.
  addEventListener('pointerdown', event => {
    if (drag) { clearDrag(); changed(); return; }
    if (page !== 'game' || !laying() || event.button) return; const from = event.target.closest?.('.rack button'), cell = event.target.closest?.('.cell'), p = cell && placed.find(x => x.cell === Number(cell.dataset.cell));
    if (!from && !p) return;
    drag = { slot: from ? Number(from.dataset.slot) : p.slot, p, source: from || $('.tile', cell), x: event.clientX, y: event.clientY, id: event.pointerId, lift: event.pointerType === 'mouse' ? 0 : 34, ghost: null, over: -1 };
  }, true);
  function cellAt(x, y) { const box = $('.board').getBoundingClientRect(), c = Math.floor((x - box.left) / box.width * 13), r = Math.floor((y - box.top) / box.height * 13); return c >= 0 && c < 13 && r >= 0 && r < 13 ? r * 13 + c : -1; }
  addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.pointerType === 'mouse' && !event.buttons) { clearDrag(); return; }
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
      const letter = drag.p ? drag.p.letter : game().racks[0][drag.slot], across = $('.board').offsetWidth / 13 * 1.35;
      picked = -1; cursor = null; $('.rack .sel')?.classList.remove('sel'); drawBoard();
      const box = document.createElement('div'); box.innerHTML = tileHtml(letter, ' ghost'); drag.ghost = box.firstChild; drag.half = across / 2;
      Object.assign(drag.ghost.style, { width: `${across}px`, height: `${across}px`, fontSize: `${across * 0.62}px` }); document.body.append(drag.ghost); drag.source.style.opacity = '.25';
      try { main.setPointerCapture(drag.id); } catch { /* the finger was already lifted */ }
    }
    const x = event.clientX, y = event.clientY - drag.lift; drag.ghost.style.transform = `translate(${x - drag.half}px, ${y - drag.half}px)`;
    const over = cellAt(x, y), good = over >= 0 && (free(over) || over === drag.p?.cell) ? over : -1;
    if (good !== drag.over) { $('.cell.over')?.classList.remove('over'); if (good >= 0) $(`[data-cell="${good}"]`).classList.add('over'); drag.over = good; }
  });
  addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return; const d = clearDrag(); if (!d.ghost) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 60); if (!laying()) { changed(); return; }
    if (d.over >= 0) { if (d.p) { d.p.cell = d.over; focus = d.over; tone(CLICK); } else putDown(d.slot, d.over); changed(); return; }
    if (d.p) { if (cellAt(event.clientX, event.clientY - d.lift) < 0) placed.splice(placed.indexOf(d.p), 1); changed(); return; } // off the board goes back to the rack
    const on = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.rack [data-slot]');
    if (on && Number(on.dataset.slot) !== d.slot) reorder(d.slot, Number(on.dataset.slot)); changed();
  });
  // The phone stopped the drag, or the app was left. The tile goes back to where it was.
  const stopDrag = () => { if (drag) { clearDrag(); if (page === 'game') changed(); } };
  addEventListener('pointercancel', event => { if (event.pointerId === drag?.id) stopDrag(); });
  main.addEventListener('lostpointercapture', event => { if (event.target === main && event.pointerId === drag?.id) stopDrag(); });
  addEventListener('blur', stopDrag); document.addEventListener('visibilitychange', stopDrag);
  function setRack(order) { // order: the old places, in their new order
    const g = game(), rack = g.racks[0]; g.racks[0] = order.map(i => rack[i]).join(''); for (const p of placed) p.slot = order.indexOf(p.slot); picked = -1; save();
  }
  function reorder(from, to) { const order = [...game().racks[0]].map((_, i) => i); order.splice(from, 1); order.splice(to, 0, from); setRack(order); }

  main.addEventListener('click', event => {
    if (page !== 'game' || justDragged) return;
    const cell = event.target.closest('.cell'), tile = event.target.closest('.rack button');
    if (cell) tapCell(Number(cell.dataset.cell)); else if (tile) tapRack(Number(tile.dataset.slot));
  });
  // A keyboard: arrows move, letters are typed along the arrow, Backspace takes one back, and Enter plays.
  addEventListener('keydown', event => {
    if (page !== 'game' || document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -13, ArrowDown: 13 }[event.key], onCell = document.activeElement?.closest?.('.cell');
    if (step && onCell) {
      event.preventDefault(); const to = focus + step; if (to < 0 || to >= Engine.CELLS || (Math.abs(step) === 1 && Math.floor(to / 13) !== Math.floor(focus / 13))) return;
      focus = to; if (cursor && free(to)) cursor = { ...cursor, cell: to }; drawBoard(); $(`[data-cell="${to}"]`).focus(); return;
    }
    if (!laying()) return;
    if (/^[a-z]$/i.test(event.key) && cursor) {
      const l = event.key.toUpperCase(), used = new Set(placed.map(p => p.slot)), rack = [...game().racks[0]], slot = rack.findIndex((x, i) => x === l && !used.has(i)), blank = rack.findIndex((x, i) => x === '?' && !used.has(i));
      if (slot >= 0) putDown(slot, cursor.cell); else if (blank >= 0) { const at = cursor.cell; placed.push({ slot: blank, cell: at, letter: l.toLowerCase() }); moveOn(); changed(); } else say(`You don’t have ${l}.`);
    } else if (event.key === 'Backspace' && placed.length) { event.preventDefault(); ACTIONS.undo(); } else if (event.key === 'Enter' && placed.length && !document.activeElement?.closest?.('button:not(.cell)')) { event.preventDefault(); ACTIONS.play(); }
  });

  /* ---------- The buttons ---------- */
  ACTIONS.shuffle = () => { const used = new Set(placed.map(p => p.slot)), all = [...game().racks[0]].map((_, i) => i); setRack([...Engine.shuffle(all.filter(i => !used.has(i))), ...all.filter(i => used.has(i))]); tone(CLICK); changed(); };
  ACTIONS.undo = () => { const last = placed.pop(); if (!last) { if (tip || cursor || picked >= 0) { tip = null; cursor = null; picked = -1; changed(); } else toast('There’s nothing to undo.'); return; } if (cursor) cursor = { ...cursor, cell: last.cell }; tone(CLICK); changed(); };
  const WHY = {
    none: 'Put some tiles on the board first.', line: 'Your tiles need to be in one line, across or down.', gap: 'There’s a gap between your tiles.', star: 'The first word has to cover the star.',
    short: 'The first word needs at least two tiles.', apart: 'Your word has to touch one that’s already on the board.', bag: 'There aren’t that many tiles left in the bag.'
  };
  ACTIONS.play = () => {
    if (!mine()) { toast(trying() && placed.length ? 'It’s not your turn yet. Your tiles stay here until it is.' : 'Wait for your turn.'); return; }
    const done = Engine.play(game(), placed.map(p => [p.cell, p.letter]), tree);
    if (done.problem) { tone(NO); toast(done.wrong ? `${list(done.wrong)} ${done.wrong.length > 1 ? 'aren’t' : 'isn’t'} in the word list. Try something else.` : WHY[done.problem] || 'That can’t be played.'); return; }
    if (room) { sendTurn({ act: 'play', tiles: placed.map(p => [p.cell, p.letter]) }, () => { if (done.result.all) huzzah(); else tone(GOOD); }); return; }
    placed = []; after(done.game); if (done.result.all) huzzah(); else tone(GOOD);
  };
  // After either player's turn.
  function after(next) {
    state.game = next; picked = -1; cursor = null; tip = null; stopClock();
    if (next.over) { state.stats = Model.record(state.stats, next); keepPast({ at: Date.now(), person: false, other: '', fav: false, game: next }); save(); drawAll(); tone(next.over.winner === 0 ? FANFARE : THEIRS); setTimeout(() => { if (page === 'game' && game() === next && !document.querySelector('dialog[open]')) ACTIONS.ending(); }, 1400); return; }
    save(); if (next.turn) computer(); else { drawAll(); startClock(); }
  }
  function computer() {
    const g = game(), started = Date.now();
    thinking = setTimeout(() => { // a moment first, so the screen can show it is thinking
      const move = Engine.think(tree, { board: g.board, bonus: g.bonus, rack: g.racks[1], bag: g.bag.length, level: g.level, family: g.family });
      thinking = setTimeout(() => {
        thinking = 0; if (game() !== g) return;
        const done = move.type === 'play' ? Engine.play(g, move.tiles, tree) : move.type === 'swap' ? Engine.swap(g, move.tiles) : Engine.pass(g);
        after(done.game || Engine.pass(g).game); if (page !== 'game') return; if (!game().over) tone(THEIRS); if (done.result?.all) toast('The computer used all eight tiles, for 50 extra.');
      }, Math.max(0, 1100 - (Date.now() - started)));
    }, 60);
    if (page === 'game') drawAll();
  }
  function huzzah() {
    tone(FANFARE); const box = document.createElement('div'); box.className = 'huzzah'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = `<span>${[...'HUZZAH'].map(l => tileHtml(l)).join('')}</span><b>All eight! +50</b>`;
    $('.board').append(box); say('Huzzah! All eight tiles, 50 extra points.'); setTimeout(() => box.remove(), 2400);
  }
  ACTIONS.swap = () => {
    if (!mine()) { toast('Wait for your turn.'); return; } const g = game(); placed = []; cursor = null; picked = -1; changed();
    open('Swap tiles', `<p>${g.bag.length ? 'Tap the tiles you don’t want. Swapping uses your turn.' : 'The bag is empty, so there’s nothing to swap for. You can pass.'}</p>${g.bag.length ? `<div class="swaps">${[...g.racks[0]].map((l, i) => tileHtml(l, '', 'button', ` type="button" aria-pressed="false" data-i="${i}" aria-label="${letterName(l)}"`)).join('')}</div><button class="btn main" type="button" data-do="doswap">Swap these tiles</button>` : ''}<button class="btn" type="button" data-do="dopass">Pass without swapping</button>`, 'Go back'); allSafe();
    $('.swaps', Kit.sheet)?.addEventListener('click', event => { const b = event.target.closest('button'); if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); });
  };
  ACTIONS.doswap = () => {
    const g = game(), letters = [...document.querySelectorAll('#ksheet .swaps [aria-pressed=true]')].map(b => g.racks[0][Number(b.dataset.i)]).join('');
    if (!letters) { toast('Tap at least one tile first.'); return; } if (letters.length > g.bag.length) { toast(`The bag has only ${g.bag.length} left. Choose fewer.`); return; } if (!mine()) return;
    close(); if (room) sendTurn({ act: 'swap', letters }); else after(Engine.swap(g, letters).game);
  };
  ACTIONS.dopass = () => { close(); if (!mine()) return; if (room) sendTurn({ act: 'pass' }); else after(Engine.pass(game()).game); };
  ACTIONS.hint = () => {
    if (!mine()) { toast('Wait for your turn.'); return; } const g = game();
    if (tip) { placed = []; cursor = null; const used = new Set(); for (const [cell, letter] of tip) { const slot = [...g.racks[0]].findIndex((l, i) => !used.has(i) && l === (letter > 'Z' ? '?' : letter)); used.add(slot); placed.push({ slot, cell, letter }); } tip = null; tone(CLICK); changed(); return; }
    if (!hintsLeft()) {
      const n = state.settings.hints; ask(n ? 'No hints left' : 'Hints are off', `${n ? `You’ve used all ${n} hints for this game.` : 'Your settings have no hints.'} Would you like as many as you want? You can change it back in <b>Settings</b>.`, 'No limit', () => { state.settings.hints = 99; save(); if (page === 'game') { changed(); if (mine()) ACTIONS.hint(); } }); return;
    }
    placed = []; const best = Engine.hint(tree, { board: g.board, bonus: g.bonus, rack: g.racks[0], family: g.family });
    if (!best) { changed(); toast('There’s no word to play. Try swapping some tiles.'); return; }
    tip = best.tiles; g.hints++; cursor = null; picked = -1; save(); changed();
  };

  /* ---------- The turn timer ---------- */
  let left = 0;
  function showClock() { const box = $('.clock'); if (!box) return; const now = game().turn ? state.settings.timer : left; box.textContent = `${Math.floor(now / 60)}:${String(now % 60).padStart(2, '0')}`; box.classList.toggle('low', !game().turn && now <= 10); }
  function stopClock() { clearInterval(clock); clock = 0; }
  function startClock() {
    stopClock(); left = state.settings.timer; if (!left || room || !mine()) return; showClock();
    clock = setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open]')) return; // it waits while something is open
      left--; showClock(); if (left === 10) say('10 seconds left.');
      if (left <= 0) { stopClock(); placed = []; toast('Time’s up. Your turn was passed.'); after(Engine.pass(game()).game); }
    }, 1000);
  }

  /* ---------- Playing a person ---------- */
  let checking = 0, asking = false, lost = 0, still = 0; // the next look for news, and how many got no answer or found nothing new
  const myself = () => { if (!state.player) { state.player = crypto.randomUUID(); save(); } return state.player; };
  const keepRoom = next => { const at = state.rooms.findIndex(r => r.code === next.code); if (at < 0) state.rooms.unshift(next); else state.rooms[at] = next; if (room?.code === next.code) room = next; };
  const dropRoom = code => { state.rooms = state.rooms.filter(r => r.code !== code); save(); };
  const waitingOn = r => (r.gone && !r.game.over ? 'They ended the game' : r.game.over ? (r.game.over.winner === 0 ? 'You won' : r.game.over.winner === 1 ? 'They won' : 'A tie') : !r.joined && r.game.turn ? 'Waiting for them to join' : r.game.turn ? 'Their turn' : 'Your turn');
  const yours = () => state.rooms.filter(r => !r.game.over && !r.gone && !r.game.turn).length;
  const playable = () => state.rooms.filter(r => !r.game.over && !r.gone).length;
  function drawPeople() { const b = $('.home [data-do=current]'), n = playable(); if (b) b.innerHTML = `${icon('people')}<span>Current games <small>${yours() ? (n > 1 ? `Your turn in ${yours()} of ${n}` : 'Your turn') : n ? (n > 1 ? `${n}, waiting for them` : 'Waiting for them') : 'See how it ended'}</small></span>`; }
  function tidyAway(r) { Rooms.send({ act: 'leave', id: state.player, code: r.code }); dropRoom(r.code); } // the other player ended it, and it isn't kept

  // Takes in the script's answer. It gives back what is new.
  function takeIn(answer) {
    const old = state.rooms.find(r => r.code === answer.code), next = Rooms.read(answer, old); try { Model.tidy({ ...state, rooms: [next] }); } catch { return null; } // never keep an answer that makes no sense
    const turns = next.game.log.length, news = { joined: !!old && !old.joined && next.joined, played: !!old && old.round === next.round && turns > old.game.log.length && next.game.log.at(-1).who === 1 ? next.game.log.at(-1) : null, round: !!old && old.round !== next.round, over: !!next.game.over && !next.counted, gone: !!old && !old.gone && next.gone };
    if (news.over) { next.counted = true; state.stats = Model.record(state.stats, next.game, true); keepPast({ at: next.at, person: true, other: next.other, fav: false, game: next.game }); }
    keepRoom(next); save(); return news;
  }
  function show(news) { // after something changed in the room on the screen
    if (!news || page !== 'game' || !room) return;
    const early = placed.length > 0, taken = early && placed.some(p => room.game.board[p.cell] !== '.');
    if (news.round || news.over || news.gone || taken) { placed = []; picked = -1; cursor = null; tip = null; } else if (cursor && !free(cursor.cell)) cursor = null;
    drawAll(); if (news.joined) toast(`${room.other} joined.`); if (news.round) toast('A new game has started.');
    if (news.played) { tone(THEIRS); const e = news.played, did = e.type === 'play' ? `played ${e.words[0][0]} for ${e.total}` : e.type === 'swap' ? 'swapped tiles' : 'passed'; if (taken) toast(`${room.other} ${did} on squares you were using. Your tiles are back on your rack.`); else if (e.all) toast(`${room.other} used all eight tiles, for 50 extra.`); else if (early && !news.over) toast(`${room.other} ${did}. Your turn.`); }
    if (news.over) { const g = game(); tone(g.over.winner === 0 ? FANFARE : THEIRS); setTimeout(() => { if (page === 'game' && game() === g && !document.querySelector('dialog[open]')) ACTIONS.ending(); }, 1400); }
  }
  async function sendTurn(message, then) {
    const r = room, g = r.game; sending = r; stopClock(); drawAll();
    const answer = await Rooms.send({ id: myself(), code: r.code, round: r.round, turn: g.log.length, ...message }); if (sending === r) sending = null; if (room !== r) { if (answer?.game) takeIn(answer); drawPeople(); return; }
    if (answer?.game) { placed = []; picked = -1; cursor = null; tip = null; const news = takeIn(answer); if (answer.ok) { lost = 0; still = 0; then?.(); } else toast('The game had moved on. Here’s how it is now.'); show(news || {}); drawAll(); soon(); return; }
    drawAll(); tone(NO); if (answer?.error === 'noroom') ended(r); else toast(answer ? 'That turn couldn’t be played. Try something else.' : 'That didn’t send. Your tiles are still here. Check your signal and try again.');
  }
  function ended(r) { dropRoom(r.code); if (room === r) { drawHome(); toast('That room has ended.'); } else drawPeople(); }

  // Looks for news: every few seconds during someone's turn, and less often when nothing is happening.
  function soon(ms) { clearTimeout(checking); if (!APP.rooms || !state?.rooms.length) return; checking = setTimeout(news, ms ?? (lost ? Math.min(30000, 4000 * lost) : page !== 'game' ? 60000 : still < 45 ? 4000 : still < 120 ? 10000 : 30000)); }
  async function news() {
    if (asking || document.hidden || (page === 'game' && !room)) return; if (drag) { soon(1000); return; }
    if (navigator.onLine === false) { if (room && lost < 2) { lost = 2; drawStatus(); } return; } // coming back online asks at once
    asking = true; let again;
    try {
      const list = room ? [room] : page === 'home' ? state.rooms.filter(r => !r.gone && !(r.game.over && Date.now() - r.at > 3600000)) : [];
      for (const r of list) {
        const answer = await Rooms.send({ act: 'state', id: myself(), code: r.code, rev: r.rev }); if (!state.rooms.includes(r) || sending) continue; if (drag) { again = 1000; break; } // a redraw now would drop the tile being dragged
         const was = lost;
        if (!answer) { lost++; if (room === r && lost === 2) drawStatus(); break; } lost = 0; if (was > 1 && room === r) drawStatus();
        if (answer.error === 'noroom') { ended(r); continue; } if (answer.same || !answer.ok) { still++; continue; } still = 0; const found = takeIn(answer); if (room) show(found); else drawPeople();
      }
      again ??= mine() && room?.joined ? 20000 : undefined; // on your own turn, the only news is that they left
    } finally { asking = false; } soon(again);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { still = 0; soon(50); } }); addEventListener('online', () => { lost = 0; if (page === 'game' && room) drawStatus(); soon(50); });

  // A name first. Only the person you play sees it.
  function nameSheet(then) {
    open('What’s your name?', `<form id="named"><label class="field">First name or nickname<input id="myname" type="text" maxlength="20" autocomplete="off" autocapitalize="words" value="${esc(state.name)}"></label><p class="err" role="alert"></p><button class="btn main" type="submit">Save</button></form><p class="soft small">The person you play sees this name. A nickname is fine.</p>`, 'Cancel'); $('#myname').focus();
    $('#named').addEventListener('submit', event => { event.preventDefault(); const name = Rooms.tidyName($('#myname').value); if (!name) { $('#named .err').textContent = 'Type a name first.'; return; } state.name = name; save(); close(); then?.(); });
  }
  const named = then => (state.name ? then() : nameSheet(then));
  const roomLine = r => { const go = !r.gone && !r.game.over && !r.game.turn; return `<li><button class="btn line${go ? ' go' : ''}" type="button" data-do="openroom" data-code="${esc(r.code)}"><span><b>${r.other ? esc(r.other) : 'Nobody yet'}</b><small>Room ${esc(r.code)}</small></span><em><b>${waitingOn(r)}</b><small>${r.game.scores[0]} to ${r.game.scores[1]}</small></em></button></li>`; };
  ACTIONS.current = () => peopleSheet('Current games'); ACTIONS.people = () => peopleSheet('Play someone');
  function peopleSheet(title) {
    const s = state.settings, first = r => (r.gone || r.game.over ? 2 : r.game.turn), list = [...state.rooms].sort((a, b) => first(a) - first(b)).map(roomLine).join('');
    open(title, `${list ? `${title === 'Current games' ? '' : '<h3>Current games</h3>'}<ul class="people">${list}</ul><h3>Another game</h3>` : '<p>Play a person on another phone. You can be in the same room, or far apart. Take turns right away, or over several days.</p>'}<button class="btn${list ? '' : ' main'}" type="button" data-do="startroom">Start a new room</button><p class="soft small">Uses the length and board from the first screen: ${LENGTH[s.length]}, ${s.layout === 'random' ? 'Surprise me' : LAYOUT[s.layout]}.</p><button class="btn" type="button" data-do="joinroom">Join with a code</button>${state.name ? `<p class="soft small">Playing as <b>${esc(state.name)}</b>.</p>${row('talk', 'Change your name', 'rename')}` : ''}`);
  }
  ACTIONS.rename = () => nameSheet(() => { ACTIONS.people(); toast('Your new name shows in your next room.'); });
  ACTIONS.openroom = button => { const r = state.rooms.find(x => x.code === button.dataset.code); if (!r) return; close(); room = r; openGame(); };
  const roomFull = () => { if (state.rooms.length < Rooms.MOST) return false; toast(`You can have ${Rooms.MOST} rooms at once. Leave one first.`); return true; };
  function boardFor() { const s = state.settings; let layout = s.layout; if (layout === 'random') layout = Engine.shuffle(Engine.LAYOUTS.filter(l => l !== lastLayout))[0]; lastLayout = layout; return { layout, bonus: Engine.bonusFor(layout, s.frequency, s.mix) }; }
  ACTIONS.startroom = () => { if (roomFull()) return; named(async () => {
    const s = state.settings, { layout, bonus } = boardFor(); Working.show('Making your room…'); const answer = await Rooms.send({ act: 'create', id: myself(), name: state.name, bonus, options: { length: s.length, layout, frequency: s.frequency, mix: s.mix, family: s.family } });
    if (!answer?.ok) { Working.fail(Rooms.sorry(answer)); return; } takeIn(answer); room = state.rooms.find(r => r.code === answer.code); if (!room) { Working.fail(Rooms.sorry(null)); return; } close(); await openGame(); Working.done('Your room is ready.'); ACTIONS.room();
  }); };
  ACTIONS.joinroom = () => { if (!roomFull()) named(() => joinSheet()); };
  function joinSheet(code = '') {
    open('Join with a code', `<form id="joining"><label class="field">Room code<input id="roomcode" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Like PANDA42" value="${esc(code)}"></label><p class="err" role="alert"></p><button class="btn main" type="submit">Join</button></form><p class="soft small">The person who started the room has the code. Playing as <b>${esc(state.name)}</b>.</p>`, 'Cancel'); if (!code) $('#roomcode').focus();
    $('#joining').addEventListener('submit', async event => {
      event.preventDefault(); const c = Rooms.tidyCode($('#roomcode').value), bad = words => { $('#joining .err').textContent = words; }; if (!Rooms.CODE.test(c)) { bad('A code is a word and two numbers, like PANDA42.'); return; }
      Working.show('Looking for the room…'); const found = await Rooms.send({ act: 'look', id: myself(), code: c }); Working.off(); if (!found?.ok) { if ($('#joining')) bad(Rooms.sorry(found)); return; }
      if (found.family === false && state.settings.family && !found.mine) ask('Grown-up words are allowed', `The person who started this room turned off <b>Family-friendly words only</b>. Do you still want to join?`, 'Join', () => joinRoom(c)); else joinRoom(c);
    });
  }
  async function joinRoom(code) {
    Working.show('Joining…'); const answer = await Rooms.send({ act: 'join', id: myself(), code, name: state.name }); if (!answer?.ok) { Working.fail(Rooms.sorry(answer)); return; }
    takeIn(answer); room = state.rooms.find(r => r.code === answer.code); if (!room) { Working.fail(Rooms.sorry(null)); return; } close(); await openGame(); Working.done('You’re in the room.');
  }
  async function againRoom() {
    const r = room, { layout } = boardFor(); if (!r) return; close(); Working.show('Starting the next game…'); const answer = await Rooms.send({ act: 'again', id: myself(), code: r.code, round: r.round, layout, bonus: Engine.bonusFor(layout, r.game.frequency, r.game.mix) });
    if (!answer?.ok) { Working.fail(answer?.error === 'move' ? 'The other player has left the room.' : Rooms.sorry(answer)); soon(50); return; } const news = takeIn(answer); if (room?.code === r.code) { show({ ...news, round: false }); placed = []; drawAll(); } Working.done('The next game is ready.'); soon();
  }
  function roomQr(code) { const q = self.qrcode(0, 'M'); q.addData(Rooms.link(code)); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`; return `<svg class="roomqr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code to join this room"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
  ACTIONS.room = () => {
    if (!room) return; const r = room, g = r.game, rest = `${LENGTH[g.length]}. ${LAYOUT[g.layout]}, ${FREQUENCY[g.frequency].toLowerCase()} bonus squares.`;
    open(`Room ${r.code}`, r.joined ? `<p>You’re playing <b>${esc(r.other)}</b>. ${rest}</p><p class="soft small">The room stays open until 14 days after the last move. You don’t both have to be here. Open the game to see if it’s your turn.</p><button class="btn bad" type="button" data-do="leaveroom">${g.over || r.gone ? 'Leave the room' : 'End this game'}</button>`
      : `<p>Send this code to the person you want to play, or have them point their camera here.</p>${roomQr(r.code)}<button class="btn main" type="button" data-do="invite">Send the link</button><p class="soft small">${g.turn ? 'They go first, once they join.' : 'You go first. You can play your word before they join.'} ${rest}</p><button class="btn bad" type="button" data-do="leaveroom">Close the room</button>`, r.joined ? 'Back to the game' : 'See the board');
  };
  ACTIONS.invite = () => { if (room) Kit.shareText(`Play Eight Tile with me. The room code is ${room.code}.`, Rooms.link(room.code)); };
  ACTIONS.leaveroom = () => { const r = room; if (!r) return; const live = r.joined && !r.game.over && !r.gone; ask(live ? 'End this game?' : r.joined ? 'Leave the room?' : 'Close the room?', live ? 'It ends for both of you. It won’t count as a loss, and it won’t be kept.' : 'It goes off your list.', live ? 'End it' : r.joined ? 'Leave' : 'Close it', async () => {
    Working.show('Leaving…'); const answer = await Rooms.send({ act: 'leave', id: myself(), code: r.code }); if (!answer?.ok) { Working.fail(Rooms.sorry(answer)); return; } dropRoom(r.code); drawHome(); Working.done(live ? 'The game has ended. It isn’t counted.' : 'You left the room.'); $('h1').focus();
  }); };
  // A room link opens the game with the code filled in. The code comes out of the address before Back copies it.
  let invited = '';
  function takeLink() { const c = location.hash.slice(1).toUpperCase(); if (!Rooms.CODE.test(c) || !APP.rooms) return; history.replaceState(history.state, '', location.pathname + location.search); invited = c; }
  function fromLink() {
    takeLink(); const c = invited; invited = ''; if (!c || !state) return false; const r = state.rooms.find(x => x.code === c); close(); if (r) { room = r; openGame(); return true; } if (roomFull()) return true;
    named(() => joinSheet(c)); return true;
  }
  addEventListener('hashchange', fromLink);

  /* ---------- Sheets about the game ---------- */
  ACTIONS.ending = () => {
    const g = game(), o = g?.over; if (!o) return; const top = g.log.filter(e => !e.who && e.type === 'play').flatMap(e => e.words).reduce((b, w) => (!b || w[1] > b[1] ? w : b), null);
    const why = { out: `${o.out === 0 ? 'You' : them()} used the last tile, and got the points left on the other rack.`, quick: 'Someone reached 250.', quiet: 'Nobody scored for four turns, so points for tiles left over were taken away.' }[o.why];
    open(o.winner === 0 ? 'Huzzah! You won!' : o.winner === 1 ? (room ? `${room.other} won` : 'The computer won') : 'It’s a tie', `<div class="final"><div><b>${g.scores[0]}</b>You</div><div><b>${g.scores[1]}</b>${room ? them() : `${LEVEL[g.level]} computer`}</div></div><p>${why}</p>${top ? `<p>Your best word was <b>${esc(top[0])}</b>, for ${top[1]}.</p>` : ''}${room?.gone ? `<p>${them()} has left the room.</p>` : `<button class="btn main" type="button" data-do="again">Play again${room ? ` with ${them(false)}` : ''}</button>`}${room ? '' : '<button class="btn" type="button" data-do="sameboard">Same board again</button>'}<button class="btn" type="button" data-do="words">Words from this game</button>`, 'See the board'); if (!room) allSafe();
  };
  const turnsHtml = (g, person) => `<ul class="turns">${g.log.map(e => `<li><small>${e.who ? (person ? 'Them' : 'Computer') : 'You'}</small><span>${e.type === 'play' ? e.words.map(w => `<button type="button" data-do="meaning" data-word="${esc(w[0])}">${esc(w[0])}</button>`).join('') : e.type === 'swap' ? `Swapped ${e.many}` : 'Passed'}</span><b>${e.type === 'play' ? `+${e.total}` : ''}</b></li>`).join('')}</ul>`;
  ACTIONS.words = () => {
    looking = null; const g = game(), turns = g ? g.log : [];
    open('Words', `<form id="lookup"><label class="sr" for="lookword">Look up a word</label><input id="lookword" type="text" maxlength="13" placeholder="Look up a word" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"><button class="btn main" type="submit">Look up</button></form><div id="found" aria-live="polite" data-private></div>
      ${turns.length ? `<h3>This game</h3>${turnsHtml(g, room)}<p class="soft small">Tap a word to see what it means.</p>` : ''}`); allSafe();
    $('#lookup').addEventListener('submit', async event => {
      event.preventDefault(); const word = $('#lookword').value.trim().toLowerCase(), box = $('#found'); if (!word) { box.textContent = 'Type a word first.'; return; }
      try { await getWords(); await getMeanings(); } catch { box.textContent = 'The word list couldn’t be opened. Try again with a signal.'; return; }
      const family = g && !g.over ? g.family : state.settings.family;
      if (/^[a-z]+$/.test(word) && Engine.isWord(tree, word, { family })) box.innerHTML = meaningHtml(word); else box.textContent = `“${word}” isn’t in the word list.`;
    });
  };
  ACTIONS.meaning = button => showMeanings('This word', [button.dataset.word], looking ? backToPast() : row('book', 'Back to the words', 'words'));
  ACTIONS.tilesleft = () => {
    const g = game(), all = Engine.unseen(g), many = Engine.BAGS[g.tiles];
    open('Tiles you can’t see', `<p>${g.bag.length} in the bag, and ${g.racks[1].length} on ${room ? 'the other rack' : 'the computer’s rack'}. <b>2/4</b> means you can’t see 2 of the 4 in the game.</p><ul class="left">${Object.keys(Engine.TILES).map(l => `<li class="${all[l] ? '' : 'none'}">${tileHtml(l)}<span><span class="sr">${l === '?' ? 'blank' : l}: </span>${all[l]}<span class="sr"> of </span><i aria-hidden="true">/</i>${many[l]}</span></li>`).join('')}</ul>`); allSafe();
  };
  ACTIONS.results = () => {
    const s = state.stats, box = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    open('Your results', `${s.played ? `<dl class="nums">${box('Games', s.played)}${box('Won', `${s.won} (${Math.round(s.won / s.played * 100)}%)`)}${box('Wins in a row', s.streak)}${box('Most in a row', s.longest)}${box('Best game', s.best)}${box('All eight tiles', s.eights)}${Object.entries(s.levels).filter(([, [n]]) => n).map(([l, [n, w]]) => box(LEVEL[l], `${w} of ${n}`)).join('')}${s.people[0] ? box('People', `${s.people[1]} of ${s.people[0]}`) : ''}</dl>${s.word ? `<p>Best word: <b>${esc(s.word[0])}</b>, for ${s.word[1]}.</p>` : ''}` : '<p>Finish a game, and your results show here.</p>'}<button class="btn" type="button" data-do="past">Past games${state.past.length ? ` (${state.past.length})` : ''}</button>`); allSafe();
  };

  /* ---------- Past games: finished ones, for a few days ---------- */
  let looking = null; // the past game that is open
  function keepPast(entry) { state.past = Model.recent([entry, ...state.past]); }
  function clearOld() { if (!state) return; const keep = Model.recent(state.past); if (keep.length !== state.past.length) { state.past = keep; save(); } }
  const backToPast = () => `<button class="line" type="button" data-do="pastgame" data-at="${looking.at}">${icon('left')}Back to the game</button>`;
  const day = at => { const d = new Date(at), today = new Date(), ago = Math.round((new Date(today).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000); return `${ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-US', { timeStyle: 'short' })}`; };
  const rival = p => (p.person ? shy(p.other || 'Someone') : `${LEVEL[p.game.level]} computer`), ended3 = p => ({ 0: 'You won', 1: p.person ? 'They won' : 'Computer won' })[p.game.over.winner] || 'A tie', KEPT = `Finished games are kept for ${Model.DAYS} days, up to ${Model.PAST}. Then they clear by themselves. Your favorites and results stay.`;
  ACTIONS.past = () => pastSheet();
  function pastSheet(note = '') {
    clearOld(); looking = null; const others = state.past.filter(p => !p.fav).length; const list = state.past.map(p => `<li><button class="btn line" type="button" data-do="pastgame" data-at="${p.at}"><span><b>${p.fav ? `${icon('star')}<span class="sr">Favorite. </span>` : ''}${rival(p)}</b><small>${day(p.at)}</small></span><em><b>${ended3(p)}</b><small>${p.game.scores[0]} to ${p.game.scores[1]}</small></em></button></li>`).join('');
    open('Past games', `${note ? `<p role="status"><b>${note}</b></p>` : ''}${list ? `<ul class="people">${list}</ul>` : '<p>No finished games from the last few days. When you finish one, you can look back at it here.</p>'}<p class="soft small">${KEPT}</p>${others ? `<button class="btn bad" type="button" data-do="pastclear">${others < state.past.length ? 'Delete all but favorites' : 'Delete all of these'}</button>` : ''}${row('cup', 'Back to your results', 'results')}`); allSafe();
  }
  ACTIONS.pastgame = button => {
    const p = state.past.find(x => x.at === Number(button.dataset.at)); if (!p) { ACTIONS.past(); return; } looking = p; const g = p.game;
    const squares = [...g.board].map((l, i) => (l === '.' ? `<i class="${{ a: 'a', b: 'b', c: 'c', d: 'd', '*': 's' }[g.bonus[i]] || ''}"></i>` : `<b class="${l > 'Z' ? 'blank' : ''}" data-cell="${i}">${l.toUpperCase()}</b>`)).join('');
    open(ended3(p), `<div class="final"><div><b>${g.scores[0]}</b>You</div><div><b>${g.scores[1]}</b>${rival(p)}</div></div><p class="soft small when">${day(p.at)}. ${LENGTH[g.length]}, ${LAYOUT[g.layout]}.</p><p class="soft small when favnote" role="status"></p><div class="oldboard" role="img" aria-label="The finished board. The words are listed below.">${squares}</div><p class="soft small">Tap a word to see what it means.</p><h3>Every turn</h3>${turnsHtml(g, p.person)}${row('left', 'Back to past games', 'past')}`); allSafe();
    $('.bar h2', Kit.sheet).insertAdjacentHTML('afterend', `<button class="round fav" type="button" data-do="pastfav" aria-label="Favorite"></button><button class="round" type="button" data-do="pastdelete" aria-label="Delete this game">${icon('bin')}</button>`); drawFav();
    $('.oldboard', Kit.sheet).addEventListener('click', event => { const cell = Number(event.target.dataset.cell); if (!event.target.dataset.cell) return; const words = wordsAt(g.board, cell); if (words.length) showMeanings(words.length > 1 ? 'These words' : 'This word', words, backToPast()); });
  };
  function drawFav(words) {
    const b = $('.fav', Kit.sheet), old = Date.now() - looking.at >= Model.DAYS * 86400000; b.innerHTML = icon('star'); b.setAttribute('aria-pressed', String(looking.fav));
    $('.favnote', Kit.sheet).textContent = words || (looking.fav ? 'A favorite. It stays until you delete it or tap the star.' : old ? 'Not a favorite now. It’s older than 3 days, so it clears when you leave this game.' : '');
  }
  ACTIONS.pastfav = () => { // a favorite stays past the 3 days, and through "Delete all"
    const p = looking; if (!p) return; if (!p.fav && state.past.filter(x => x.fav).length >= Model.PAST) { drawFav(`You have ${Model.PAST} favorites, which is the most. Take the star off one first.`); return; }
    p.fav = !p.fav; if (save()) drawFav(p.fav || Date.now() - p.at >= Model.DAYS * 86400000 ? '' : 'Not a favorite now.'); else { p.fav = !p.fav; drawFav('This device wouldn’t save that.'); }
  };
  ACTIONS.pastdelete = () => { const p = looking; if (!p) return; ask('Delete this game?', `${p.fav ? 'It’s one of your favorites. ' : ''}It goes from this list. Your results stay the same.`, 'Delete', () => { state.past = state.past.filter(x => x !== p); pastSheet(save() ? 'The game was deleted.' : 'This device wouldn’t save that.'); }, { danger: true }); };
  ACTIONS.pastclear = () => ask('Delete all past games?', 'They go from this list. Your favorites and results stay.', 'Delete all', () => { state.past = state.past.filter(x => x.fav); pastSheet(save() ? 'Deleted. Your favorites and results stay.' : 'This device wouldn’t save that.'); }, { danger: true });

  /* ---------- When saved information can't be used ---------- */
  // The original is still on the device, and saving is off, so nothing here can harm it.
  function drawTrouble() {
    const newer = loaded.status === 'newer', blocked = loaded.status === 'unavailable';
    const [title, words] = newer ? ['This game needs an update', 'Your game was saved by a newer version. It’s safe, and this version won’t change it.']
      : blocked ? ['This browser won’t let the game save', 'Private browsing or a browser setting is blocking it. Turn that off, then open the game again.']
        : ['Your saved game needs attention', 'The app couldn’t read what’s saved here. It hasn’t been changed or deleted.'];
    main.innerHTML = `${header()}<main id="main" class="trouble" data-safe><h1 tabindex="-1">${title}</h1><p>${words}</p>
      ${newer ? '<button class="btn main" type="button" data-do="check">Check for an update</button>' : ''}
      ${blocked ? '' : '<button class="btn" type="button" data-do="saveraw">Save a copy of what’s here</button>'}
      ${newer || blocked ? '' : '<button class="btn main" type="button" data-do="backups">Bring back a backup</button><button class="btn" type="button" data-do="setaside">Start fresh</button>'}</main>`;
  }
  const draw = () => { if (!state) drawTrouble(); else drawHome(); };
  ACTIONS.saveraw = () => { Kit.saveFile(data.raw() ?? '', fileName('saved-as-is'), 'text/plain'); toast('Saved. Keep that file in case it’s needed.'); };
  ACTIONS.setaside = () => ask('Start fresh?', 'What’s saved now is kept on this device as an earlier copy.', 'Start fresh', () => put(Model.fresh(), 'set-aside', 'You’re ready to play.'));

  /* ---------- Backup ---------- */
  const when = at => new Date(at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }), games = n => `${n} finished ${n === 1 ? 'game' : 'games'}`;
  const fileName = word => { const d = new Date(); return `${APP.id}-${word}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; };
  function put(next, why, done) {
    try { clearTimeout(thinking); thinking = 0; state = data.replace(next, why); loaded = { status: 'ok', state }; close(); draw(); $('h1').focus(); toast(done); } catch (error) { close(); Working.fail(error.message); }
  }
  ACTIONS.backups = () => {
    const kept = data.copies(), REASON = { upgrade: 'before an update', restore: 'before a backup was brought back', 'set-aside': 'when you started fresh' };
    open('Backup', `<p>Your game, results and settings are only on this device. Save a backup file before you change phones.</p>
      ${state ? '<button class="btn main" type="button" data-do="backup">Save a backup file</button>' : ''}
      <label class="btn filel">Bring back a backup file<input id="pick" type="file" accept=".json,application/json"></label>
      ${kept.length ? `<h3>Earlier copies on this device</h3><ul class="copies" data-private>${kept.map(c => `<li><span>${esc(when(c.at))}, ${REASON[c.why] || 'saved copy'}</span><button class="btn" type="button" data-do="bringback" data-key="${esc(c.key)}">Bring back<span class="sr"> the copy from ${esc(when(c.at))}</span></button></li>`).join('')}</ul>` : ''}
      <button class="btn bad" type="button" data-do="erase">Erase everything</button>`); allSafe();
    $('#pick').addEventListener('change', async event => {
      const file = event.target.files[0]; if (!file) return;
      try {
        if (file.size > 40 * 1024 * 1024) throw new Data.DataError('large', 'That file is too large to be a backup from this game.');
        const found = data.readBackup(await file.text()), made = Date.parse(found.made);
        ask('Bring back this backup?', `It has ${games(found.state.stats.played)}${made ? `, saved ${when(made)}` : ''}. It replaces what’s here now. A copy of that is kept first.`, 'Bring it back', () => put(found.state, 'restore', 'Your backup is back.'));
      } catch (error) { event.target.value = ''; Working.fail(error instanceof Data.DataError ? error.message : 'That file couldn’t be opened.'); }
    });
  };
  ACTIONS.backup = () => { Kit.saveFile(data.backup(state), fileName('backup')); close(); toast('Backup file made. Check your downloads.'); };
  ACTIONS.bringback = button => {
    try { const found = data.readCopy(button.dataset.key); ask('Bring back this copy?', `It has ${games(found.stats.played)}. A copy of what’s here now is kept first.`, 'Bring it back', () => put(found, 'restore', 'Your earlier copy is back.')); } catch (error) { Working.fail(error.message); }
  };
  ACTIONS.erase = () => ask('Erase everything?', 'Your games, past games, rooms, results, settings and earlier copies on this device will be gone. This can’t be undone unless you saved a backup file.', 'Erase everything', () => { for (const r of state?.rooms || []) Rooms.send({ act: 'leave', id: state.player, code: r.code }); clearTimeout(thinking); thinking = 0; state = data.eraseEverything(); loaded = { status: 'new', state }; draw(); toast('Everything was erased.'); }, { danger: true });

  /* ---------- Menu ---------- */
  ACTIONS.menu = () => { open('Menu', `<div class="menu">${self.Beta?.menu() ?? ''}${page === 'game' && game() && !game().over && !room?.gone ? row('stop', 'End this game', 'endgame') : ''}${state ? row('book', 'Words and meanings', 'words') + row('gear', 'Settings', 'settings') : ''}${row('look', 'Colors and text size', 'look')}${row('save', 'Backup', 'backups')}${row('talk', 'Feedback', 'feedback')}${voting ? Vote.mark(row('talk', 'Vote on ideas', 'vote')) : ''}${row('share', 'Share', 'share')}${row('phone', 'Put it on your phone', 'install')}${row('news', 'What’s new', 'news')}${row('apps', 'More of our apps', 'apps')}${row('lock', 'Privacy', 'privacy')}${row('info', 'About this app', 'credits')}</div>`); allSafe(); };
  ACTIONS.privacy = () => { open('Privacy', `<p>Your games against the computer, past games, results and settings stay on this device. There is no account, no advertising and no tracking.</p>${APP.rooms ? '<p>If you play someone in a room, the name you typed, the board and both players’ tiles go to the game’s private storage, so the phones can share the game. The person you play sees your name. A random number shows which phone is yours. A room is cleared once both players leave, or after 14 days without a move. A finished game, with their name, stays on your device for 3 days, or longer if you make it a favorite.</p>' : ''}<p>${APP.inbox ? `If you send feedback, it includes your stars, your comment, the app’s version and, if you leave the box checked, what you were playing. A picture of the screen goes only if you tick its box. A random number shows which messages came from the same device. No name or email is sent.${voting ? ` ${Vote.privacy}` : ''}` : 'Nothing you do is sent anywhere.'}</p><p>Like any website, the company that hosts the app’s files can see that a device asked for them.</p><p>Clearing the browser’s data erases your game and results, so save a backup file if you want to keep them.</p>${row('save', 'Backup', 'backups')}`); allSafe(); };

  /* ---------- Help and the first-use walkthrough ---------- */
  const demo = squares => `<span class="demo" aria-hidden="true">${[...squares].map(x => (x === ' ' ? '<i></i>' : /[A-Z]/.test(x) ? tileHtml(x) : `<i class="on">${x}</i>`)).join('')}</span>`;
  const ARROW = `<span class="how">${demo('→   ')}<span>Tap the square where your word starts. The arrow points across.</span></span><span class="how">${demo('↓   ')}<span>To spell down instead, tap the arrow.</span></span><span class="how">${demo('CAT→')}<span>Tap your tiles in order. Each one drops in, and the arrow moves along.</span></span>`;
  const HELP = [
    ['How to play', ['Take turns making words with the computer. The first word goes through the star. After that, each word has to touch one that’s already there.', 'Put your tiles in one line, across or down. Every new word they make has to be in the word list. You get new tiles after each turn, so you have eight until the bag is empty.']],
    ['Put tiles on the board', ['Drag a tile to a square. Or tap a tile, then tap a square.', 'With a finger, the tile you’re dragging sits a little above it on purpose, so you can see the letter. It lands on the square with the outline.', 'Tap a tile you just put down to take it back. <b>Undo</b> takes back the last one.']],
    ['Spell a whole word with the arrow', [ARROW, 'The arrow skips over tiles that are already on the board. To put it away, tap it again.']],
    ['Scoring', ['Add up the numbers on the tiles. Your score shows before you play.', '<b>2L</b> and <b>3L</b> count one letter two or three times. <b>2W</b> and <b>3W</b> do the same for the whole word. Each works once, for the first word that covers it.', 'Use all eight tiles in one turn for 50 extra points.']],
    ['Tiles that are left', ['Tap the bag at the top. Each letter shows how many you can’t see, out of how many the game has. So <b>2/4</b> means 2 of the 4 are in the bag or on the other rack.']],
    ['Blank tiles', ['There are two. A blank can be any letter, and scores 0. The app asks which letter when you put it down.']],
    ['If a word isn’t in the list', ['You lose nothing. Take your tiles back and try something else. The list has about 106,000 American English words. Names, abbreviations and hurtful words are left out.', 'Family-friendly words only is on until you turn it off in <b>Settings</b>.']],
    ['Swap or pass', ['Tap <b>Swap</b> and choose the tiles you don’t want. It uses your turn. You can pass from there, too.']],
    ['Hints', ['The first tap marks the tiles and squares to use. Tap <b>Hint</b> again to put them down for you. Each hint counts once. Choose how many you get in <b>Settings</b>. When you run out, tap <b>Hint</b> to change to <b>No limit</b>.']],
    ['How a game ends', ['<b>Full game</b>: when the bag is empty and someone uses their last tile. They also get the points left on the other rack, and the other player loses those.', '<b>Quick</b>: when someone has 250 and you’ve both had the same number of turns.', 'Any game also ends after four turns in a row with no points.']],
    ['End a game early', ['Tap <b>Menu</b>, then <b>End this game</b>. It isn’t a loss, it isn’t counted, and it isn’t kept. In a room it ends for both of you, and the other player is told.']],
    ['Look back at past games', ['Tap <b>Your results</b>, then <b>Past games</b>. Tap a game to see the finished board, both scores and every turn. Tap a word to see what it means.', 'With a game open, tap the star at the top to make it a favorite. A favorite stays until you delete it or tap the star again, and <b>Delete all</b> leaves it alone. The trash can deletes that game.', `${KEPT} Games you end early aren’t kept.`]],
    ['Boards and bonus squares', ['On the first screen, tap the board to choose a layout, how many bonus squares there are, and whether they help letters or words more. <b>Surprise me</b> picks a layout for you.', 'After a game, <b>Same board again</b> keeps the same squares.']],
    ['The computer player', ['<b>Easy</b> uses common words and modest scores. <b>Medium</b> knows more words. <b>Hard</b> looks for the best play it can find. It never sees your tiles.']],
    ...(APP.rooms ? [['Play someone on another phone', ['Tap <b>Play someone</b>, then <b>Start a new room</b>. Send the code or the link, or let them point their camera at the square code. They tap <b>Play someone</b>, then <b>Join with a code</b>.', 'Your word is sent when you tap <b>Play</b>. Neither phone can see the other player’s tiles.', 'You both need a signal when you take a turn, but not at the same time. A room stays open until 14 days after the last move, and you can have 6 at once.', 'The room code is at the top of the game. Tap it for the link and the square code.', '<b>Current games</b> on the first screen lists your rooms and whose turn it is. There are no alerts, so open the game to check. The turn timer is off in rooms, and each of you has your own hints.']]] : []),
    ...(APP.rooms ? [['Try words while you wait', ['In a room, you can put tiles on the board during the other player’s turn. They can’t see them. If they use one of your squares, your tiles go back to your rack.']]] : []),
    ['What words mean', ['Tap a word on the board. Or tap <b>Menu</b>, then <b>Words and meanings</b>, to look one up. Some unusual words have no meaning here.']],
    ['Turn timer', ['Choose a time in <b>Settings</b>. When it runs out, your turn is passed. It waits while a menu is open.']],
    ['Your game is kept', ['Leave any time. <b>Keep playing</b> brings your game back. It’s only on this device, so use <b>Menu</b>, then <b>Backup</b>, before you change phones.']],
    ['Use it without a signal', ['After you’ve opened the app once with a signal, it works without one.']],
    ['With a keyboard', ['Choose a square with the arrow keys and Enter, then type. Backspace takes back a letter, and Enter plays.']],
    ['Updates', ['A message shows when an update is ready. Nothing changes while the app is open unless you tap <b>Update now</b>.']],
    ['The Back button', ['Your phone’s Back button closes what’s open, then goes to the first screen. From there, press it twice to leave.']],
    ...(APP.inbox ? [['Feedback', ['Tap the speech bubble on any screen. It opens on top, so you don’t lose your place.']]] : []),
    ...(voting ? [Vote.topic('Open <b>Menu</b>, then <b>Vote on ideas</b>.')] : []),
    ['Colors, text size and read aloud', ['Tap <b>Settings</b> or <b>Menu</b>, then <b>Colors and text size</b>. For light and dark, <b>System</b> follows your phone. The board itself always stays light.', 'The letter A with sound waves reads to you. It only shows if your device has its own voice.']],
    ...(self.Beta?.on() ? [['Testing', ['This app is still being tested. Tap <b>Menu</b>, then <b>Tester checklist</b>, to see what to try.']]] : [])
  ];
  ACTIONS.help = () => { Kit.help(HELP, row('walk', 'Show me around', 'walk')); allSafe(); };
  const STEPS = [
    ['Welcome', 'Make words with eight tiles, and score more than the computer. The board is different every time.'],
    ['Put down a word', 'Drag tiles onto the board, or tap a tile and then a square. A dragged tile sits just above your finger, so you can see it. The first word goes through the star.'],
    ['Spell a whole word', `The quickest way is to use the arrow.</p><p>${ARROW}`],
    ['Use the bonus squares', 'Green squares multiply a letter, and purple squares multiply the whole word. Your score shows before you play.'],
    ['All eight', 'Use all eight tiles in one turn for 50 extra points. Huzzah!'],
    ...(APP.rooms ? [['Play someone else', 'Tap Play someone to start a room, and send the code to another phone. Current games shows whose turn it is. You can try words while you wait.']] : []),
    ['Need a hand?', 'Hint shows you a word. Tap any word on the board to see what it means. The question mark opens Help.']
  ];
  function walk(n) {
    const last = n === STEPS.length - 1;
    open(STEPS[n][0], `<p class="soft small">Step ${n + 1} of ${STEPS.length}</p><p>${STEPS[n][1]}</p>${last ? '' : `<button class="btn main" type="button" data-do="walkto" data-n="${n + 1}">Next</button>`}${n ? `<button class="btn" type="button" data-do="walkto" data-n="${n - 1}">Back</button>` : ''}`, last ? 'Start' : 'Skip');
    allSafe(); Kit.whenClosed(() => { store.set('walked', true); if (invited) setTimeout(fromLink, 60); }); // someone sent a room link
  }
  ACTIONS.walk = () => walk(0); ACTIONS.walkto = button => walk(Number(button.dataset.n));

  /* ---------- Start ---------- */
  // Words about the app, never the person, that can go with feedback.
  APP.context = () => {
    if (!state) return 'Screen: Saved game needs attention'; const g = game(), s = state.settings;
    if (page !== 'game' || !g) return `Screen: First screen. Computer: ${LEVEL[s.level]}. Board: ${s.layout === 'random' ? 'Surprise me' : LAYOUT[s.layout]}`;
    return `Screen: Game. ${room ? 'Playing a person' : `Computer: ${LEVEL[g.level]}`}. ${LENGTH[g.length]}. Board: ${LAYOUT[g.layout]}, ${FREQUENCY[g.frequency]}, ${MIX[g.mix]}. Turn ${g.log.length + 1}. Score ${g.scores.join(' to ')}. Bag ${g.bag.length}`;
  };
  // Another window changed the game. Show the newest one, so an old copy is never saved over it.
  addEventListener('storage', event => { if (event.key !== data.KEY && event.key !== null) return; clearTimeout(thinking); thinking = 0; placed = []; room = null; sending = null; loaded = data.load(); state = loaded.state; draw(); });

  takeLink();
  draw();
  if (typeof Back === 'object') Back.start({ back: () => { if (page !== 'game') return false; ACTIONS.home(); return true; }, depth: () => (page === 'game' ? 2 : 1) });
  Kit.startUpdates();
  if (state && !store.get('walked')) walk(0); else fromLink();
  if (state) getWords().catch(() => {}); // ready before the first game
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the game when space runs low
}
