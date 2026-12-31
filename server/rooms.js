/* The room script for Eight Tile. It runs in Google Apps Script, bound to its own private Sheet, never on anyone's phone.
   It holds the bag and both racks, so neither phone is ever sent the other player's letters.
   "node scripts/build-rooms.js" puts engine.js in front of this file and makes the whole script. See docs/rooms.md.
   @OnlyCurrentDoc */
/* global Engine, SpreadsheetApp, ContentService, CacheService, LockService, PropertiesService, Utilities */
/* exported doGet, doPost, setup */
var VERSION = 2, HEAD = ['Code', 'Last move', 'Room'], DAY = 86400000;
var MAX = { body: 4000, rooms: 400, perDay: 150, wrong: 300, days: 14 };
var WORDS = 'ACORN APPLE BADGER BAKER BEACH BERRY BIRCH BREEZE BRIDGE BUNNY CABIN CAMEL CANDLE CANOE CASTLE CEDAR CHERRY CLOUD CLOVER COMET COOKIE CORAL CRAYON DAISY DOLPHIN DUCK EAGLE FALCON FERN FIDDLE FOREST FOX GARDEN GINGER GLOBE GOOSE GRAPE HARBOR HAZEL HONEY IGLOO ISLAND JELLY KAYAK KITE KOALA LADDER LEMON LILY LLAMA MAPLE MARBLE MEADOW MELON MITTEN MOON MUFFIN NUTMEG OAK OCEAN OLIVE ORANGE OTTER PANDA PARROT PEACH PEAR PEPPER PIANO PICKLE PILLOW PLUM POND PUFFIN PUPPY QUILT RABBIT RAVEN RIVER ROBIN ROCKET SADDLE SAIL SEAL SHELL SPARROW SPOON SQUASH STAR STONE SUNNY SWAN TEAPOT TIGER TOAST TRAIN TULIP TURTLE VIOLIN WAFFLE WAGON WALNUT WHALE WILLOW WINDOW YARN ZEBRA'.split(' ');

/* Run once by hand after pasting the script. It makes the tab, and never clears anything. */
function setup() {
  var book = SpreadsheetApp.getActiveSpreadsheet(), tab = book.getSheetByName('Rooms') || book.insertSheet('Rooms');
  tab.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold'); tab.setFrozenRows(1); tab.getRange(2, 1, tab.getMaxRows() - 1, 3).setNumberFormat('@');
  return 'Ready';
}
function doGet() { return out({ ok: true, name: 'Eight Tile Rooms', version: VERSION }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function no(error) { return { ok: false, error: error }; }

function doPost(e) {
  try {
    var text = e && e.postData && e.postData.contents || ''; if (!text || text.length > MAX.body) return out(no('size'));
    var m = JSON.parse(text), acts = { create: create, look: look, join: join, state: state, play: play, swap: swap, pass: pass, again: again, leave: leave };
    if (!m || typeof m.act !== 'string' || !Object.prototype.hasOwnProperty.call(acts, m.act)) return out(no('act'));
    if (!/^[a-z0-9-]{16,64}$/i.test(m.id || '')) return out(no('id'));
    if (m.act !== 'create') { m.code = String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-Z]{3,8}\d\d$/.test(m.code)) return out(no('noroom')); }
    if (m.act === 'state' || m.act === 'look') return out(acts[m.act](m)); // looking never waits in line
    var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return out(no('busy'));
    try { return out(acts[m.act](m)); } finally { lock.releaseLock(); }
  } catch (err) { console.error(err); return out(no('failed')); }
}

/* ---------- Keeping rooms: one row each, with a quick copy in the cache ---------- */
function tab() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Rooms'); }
function rowOf(code) { var t = tab(), n = t.getLastRow() - 1; if (n < 1) return 0; var codes = t.getRange(2, 1, n, 1).getValues(); for (var i = 0; i < n; i++) if (codes[i][0] === code) return i + 2; return 0; }
function find(code) {
  var kept = CacheService.getScriptCache().get(code), row, text = kept;
  if (!text) { row = rowOf(code); text = row ? tab().getRange(row, 3).getValue() : ''; if (text) CacheService.getScriptCache().put(code, text, 21600); }
  var room = text ? JSON.parse(text) : null; if (room && Date.now() - room.at > MAX.days * DAY) room = null; // too old, and cleared by sweep()
  if (!room) guessed(); return room;
}
function keep(room, moved) {
  room.rev++; if (moved) room.at = Date.now(); var text = JSON.stringify(room), row = rowOf(room.code) || tab().getLastRow() + 1;
  tab().getRange(row, 1, 1, 3).setValues([[room.code, new Date(room.at).toISOString(), text]]); CacheService.getScriptCache().put(room.code, text, 21600);
}
function drop(code) { var row = rowOf(code); if (row) tab().deleteRow(row); CacheService.getScriptCache().remove(code); }
function sweep() { // rooms with no move for 14 days
  var t = tab(), n = t.getLastRow() - 1; if (n < 1) return 0; var rows = t.getRange(2, 1, n, 2).getValues(), old = Date.now() - MAX.days * DAY;
  for (var i = n - 1; i >= 0; i--) if (!(Date.parse(rows[i][1]) > old)) { CacheService.getScriptCache().remove(String(rows[i][0])); t.deleteRow(i + 2); n--; }
  return n;
}
// Trying codes at random stops working after a while, for everyone who isn't in a room yet.
function guessed() { var c = CacheService.getScriptCache(), n = Number(c.get('wrong') || 0) + 1; c.put('wrong', String(n), 600); }
function guessing() { return Number(CacheService.getScriptCache().get('wrong') || 0) > MAX.wrong; }

/* ---------- Checking what phones send ---------- */
function tidyName(x) { return String(x || '').replace(/[^A-Za-z\u00C0-\u024F0-9 .'’-]/g, '').replace(/\s+/g, ' ').replace(/^[-'’. ]+/, '').trim().slice(0, 20); }
function pick(x, list) { return list.indexOf(x) >= 0 ? x : null; }
function tidyBonus(x) { return typeof x === 'string' && /^[abcd.*]{169}$/.test(x) && x.split('*').length === 2 && x[Engine.CENTER] === '*' && x.replace(/\./g, '').length <= 80 ? x : null; }
function who(room, id) { return room.people[0].id === id ? 0 : room.people[1] && room.people[1].id === id ? 1 : -1; }

/* What one player may see. They are always player 0 on their own phone. The other rack and the bag are only counted. */
function view(room, me) {
  var g = room.game, you = 1 - me, swapTo = function (n) { return n === null ? null : n === me ? 0 : 1; };
  return {
    ok: true, code: room.code, rev: room.rev, round: room.round, joined: !!room.people[1], name: room.people[me].name, other: room.people[you] ? room.people[you].name : '', gone: room.gone === undefined ? null : swapTo(room.gone),
    game: {
      tiles: g.tiles || 1, level: 'easy', length: g.length, // rooms from before 1.2.0 have the first bag
      layout: g.layout, frequency: g.frequency, mix: g.mix, family: g.family, bonus: g.bonus, board: g.board, bag: g.bag.length, rack: g.racks[me], theirs: g.racks[you].length,
      scores: [g.scores[me], g.scores[you]], turn: swapTo(g.turn), quiet: g.quiet, log: g.log.map(function (e) { return Object.assign({}, e, { who: swapTo(e.who) }); }),
      over: g.over && { why: g.over.why, winner: swapTo(g.over.winner), out: swapTo(g.over.out), left: [g.over.left[me], g.over.left[you]] }
    }
  };
}

/* ---------- What phones can ask for ---------- */
function create(m) {
  var name = tidyName(m.name), o = m.options || {}, bonus = tidyBonus(m.bonus), length = pick(o.length, ['full', 'quick']), layout = pick(o.layout, Engine.LAYOUTS), frequency = pick(o.frequency, ['light', 'standard', 'loaded']), mix = pick(o.mix, ['balanced', 'letters', 'words']);
  if (!name || !bonus || !length || !layout || !frequency || !mix) return no('data');
  var props = PropertiesService.getScriptProperties(), today = new Date().toISOString().slice(0, 10), made = JSON.parse(props.getProperty('made') || '{}'), count = sweep();
  if (made.day !== today) made = { day: today, n: 0 }; if (count >= MAX.rooms || made.n >= MAX.perDay) return no('toomany'); made.n++; props.setProperty('made', JSON.stringify(made));
  var code = ''; for (var i = 0; i < 60 && !code; i++) { var c = WORDS[Math.floor(Math.random() * WORDS.length)] + (10 + Math.floor(Math.random() * 90)); if (!rowOf(c)) code = c; } if (!code) return no('toomany');
  var options = { length: length, layout: layout, frequency: frequency, mix: mix, family: o.family !== false, bonus: bonus };
  var room = { code: code, rev: 0, round: 1, at: Date.now(), people: [{ id: m.id, name: name }], game: deal(options) }; keep(room, true); return view(room, 0);
}
function deal(options, first) { var g = Engine.newGame(Object.assign({}, options, first === undefined ? {} : { first: first })); g.family = options.family; return g; }
function look(m) { // who is asking, before joining
  if (guessing()) return no('busy'); var room = find(m.code); if (!room) return no('noroom'); var me = who(room, m.id); if (me < 0 && (room.people[1] || room.gone !== undefined)) return no('full');
  return { ok: true, code: room.code, name: room.people[0].name, mine: me >= 0, length: room.game.length, layout: room.game.layout, family: room.game.family };
}
function join(m) {
  if (guessing()) return no('busy'); var room = find(m.code); if (!room) return no('noroom'); var me = who(room, m.id); if (me >= 0) return view(room, me);
  if (room.people[1] || room.gone !== undefined) return no('full'); var name = tidyName(m.name); if (!name) return no('data');
  if (name.toLowerCase() === room.people[0].name.toLowerCase()) name = name.slice(0, 18) + ' 2';
  room.people[1] = { id: m.id, name: name }; keep(room, true); return view(room, 1);
}
function state(m) { var room = find(m.code); if (!room) return no('noroom'); var me = who(room, m.id); if (me < 0) return no('noroom'); return room.rev === m.rev ? { ok: true, code: room.code, same: true } : view(room, me); }

/* A turn. "turn" is how many turns the phone has seen, so one sent twice after a bad signal only counts once. */
function turn(m, act) {
  var room = find(m.code); if (!room) return no('noroom'); var me = who(room, m.id), g = room.game; if (me < 0) return no('noroom');
  if (m.round !== room.round) return view(room, me); if (m.turn < g.log.length && g.log[m.turn] && g.log[m.turn].who === me) return view(room, me); // already counted
  if (g.over || g.turn !== me || m.turn !== g.log.length) return Object.assign(view(room, me), { ok: false, error: 'turn' });
  var done = act(g); if (!done.game) return no(done.problem === 'words' ? 'failed' : 'move'); room.game = done.game; keep(room, true); return view(room, me);
}
function play(m) {
  var good = Array.isArray(m.tiles) && m.tiles.length > 0 && m.tiles.length <= 8 && m.tiles.every(function (t) { return Array.isArray(t) && t.length === 2 && Number.isInteger(t[0]) && t[0] >= 0 && t[0] < 169 && /^[A-Za-z]$/.test(t[1]); });
  return good ? turn(m, function (g) { return Engine.play(g, m.tiles, null); }) : no('data');
}
function swap(m) { return /^[A-Z?]{1,8}$/.test(m.letters || '') ? turn(m, function (g) { return Engine.swap(g, m.letters); }) : no('data'); }
function pass(m) { return turn(m, function (g) { return Engine.pass(g); }); }
function again(m) { // another game with the same player. Whoever went second goes first
  var room = find(m.code); if (!room) return no('noroom'); var me = who(room, m.id); if (me < 0) return no('noroom'); if (m.round !== room.round) return view(room, me); // the other player already started it
  if (!room.game.over || room.gone !== undefined) return no('move'); var bonus = tidyBonus(m.bonus), layout = pick(m.layout, Engine.LAYOUTS); if (!bonus || !layout) return no('data');
  var g = room.game, first = g.log.length ? 1 - g.log[0].who : 0; room.game = deal({ length: g.length, layout: layout, frequency: g.frequency, mix: g.mix, family: g.family, bonus: bonus }, first); room.round++; keep(room, true); return view(room, me);
}
function leave(m) { // the last one out clears the room
  var room = find(m.code); if (!room) return { ok: true, left: true }; var me = who(room, m.id); if (me < 0) return { ok: true, left: true };
  if (!room.people[1] || room.gone === 1 - me) { drop(room.code); return { ok: true, left: true }; }
  room.gone = me; keep(room, false); return { ok: true, left: true };
}
