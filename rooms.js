'use strict';
/* Playing another person. This file talks to the room script and turns its answers into games. The screens are in app.js.
   The script keeps the bag and both racks, and only ever sends this phone its own tiles. See docs/rooms.md. */
self.Rooms = (() => {
  const CODE = /^[A-Z]{3,8}\d\d$/, MOST = 6;
  const tidyCode = text => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const tidyName = text => String(text || '').replace(/[^A-Za-z\u00C0-\u024F0-9 .'’-]/g, '').replace(/\s+/g, ' ').replace(/^[-'’. ]+/, '').trim().slice(0, 20);
  const link = code => `${APP.url}#${code}`;

  // Asks the script for something. null means there was no answer.
  async function send(message) {
    try {
      const answer = await fetch(APP.rooms, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(message), signal: AbortSignal.timeout(25000) });
      const found = await answer.json(); return found && typeof found === 'object' ? found : null;
    } catch { return null; }
  }
  const SORRY = { noroom: 'There’s no room with that code. Check it, or ask for a new one.', full: 'Two people are already playing in that room.', toomany: 'Too many rooms were made today. Try again tomorrow, or play the computer.', busy: 'The rooms are busy. Wait a minute, then try again.', none: 'That didn’t go through. Check your signal and try again.' };
  const sorry = answer => SORRY[answer?.error] || SORRY.none;

  // Keeps tiles in the order this player put them in, with new ones at the end.
  function inOrder(now, before) {
    const left = [...now], kept = []; for (const l of before || '') { const at = left.indexOf(l); if (at >= 0) { kept.push(l); left.splice(at, 1); } } return [...kept, ...left].join('');
  }
  // Makes the room this phone keeps, from the script's answer and what was here before.
  function read(view, old) {
    const g = view.game, same = old && old.code === view.code && old.round === view.round;
    return {
      code: view.code, round: view.round, rev: view.rev, joined: view.joined === true, name: tidyName(view.name), other: tidyName(view.other), gone: view.gone === 1, counted: same ? old.counted : false, at: Date.now(),
      game: {
        tiles: g.tiles === undefined ? 1 : g.tiles, level: 'easy', length: g.length, layout: g.layout, frequency: g.frequency, mix: g.mix, family: g.family, bonus: g.bonus, board: g.board, bag: '?'.repeat(g.bag), racks: [inOrder(g.rack, same ? old.game.racks[0] : ''), '?'.repeat(g.theirs)],
        scores: g.scores, turn: g.turn, quiet: g.quiet, hints: same ? old.game.hints : 0, log: g.log, over: g.over
      }
    };
  }
  return { CODE, MOST, tidyCode, tidyName, link, send, sorry, read };
})();
