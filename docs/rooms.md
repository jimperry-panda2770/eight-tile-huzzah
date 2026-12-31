# Playing another person

Two phones share a game through a small Google Apps Script. The script keeps the board, the bag and both racks in its own private Sheet, **Eight Tile Huzzah Rooms**. It is separate from every other app, including the Bingo rooms and App Feedback.

| File | What it does |
| --- | --- |
| `server/rooms.js` | The script. Deals tiles, checks turns, keeps score and clears old rooms |
| `scripts/build-rooms.js` | Joins the script with `boards.js` and `engine.js`, so both sides use the same rules |
| `rooms.js` | In the app: sends messages, and turns answers into games |
| `app.js` | In the app: the screens, under "Playing a person" |
| `tests/unit/rooms.test.js` | The script, in a pretend Google |
| `tests/browser/rooms.spec.js` | Two simulated phones playing through the real script |

## What is kept, and who sees it
- A room holds two nicknames, a random number for each phone, the game and the time of the last move. No email, account or address.
- A phone is sent its own tiles, and only *how many* are in the bag and on the other rack.
- Nobody can list rooms. A code is needed, and guessing is limited.
- A room is cleared when both players leave, or 14 days after the last move. That happens when someone starts a new room.
- The word check is on the phone, because the list is too large for the script. A changed copy of the app could send a word that isn't in the list. It can't use tiles it doesn't have, or see the other rack.

## Changing the script
1. Change `server/rooms.js` or `engine.js`, then run `npm run checks`.
2. Run `node scripts/build-rooms.js rooms-built.gs`. Don't commit that file.
3. With Jim's yes, paste it over `Code.gs` in the Apps Script project and save.
4. Update the script **before** the app when the app needs the change. Version 1.1.0 of the app works with version 2 of the script.
5. **Deploy**, then **Manage deployments**, then edit, then **New version**. Keep the same deployment, so the address stays the same.

Older copies of the app stay on phones for a while. The script has to keep understanding their messages.

## The address
It is `rooms` in `version.js`. It isn't a password: anyone can read it here, and the script treats every message as untrusted. With `''` the game has no rooms.

## When something goes wrong
- **A turn doesn't send.** The tiles stay on the board to try again. Every message says how many turns the phone has seen, so one sent twice counts once.
- **The script is down.** Games against the computer still work. Rooms stay on the phone, and catch up later.
