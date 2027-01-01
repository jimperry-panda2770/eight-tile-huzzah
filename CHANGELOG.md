# Changelog

What changed in each version, for developers. People using the app see the notes in `version.js` instead.
The newest version is first, and must match `version` in `version.js`. The checks fail if it doesn't.

Use these headings when they apply: Added, Changed, Fixed, Removed, Security, **Saved data** (any change to what is stored, and how it is upgraded).

## [1.4.0] - 2027-01-01

### Added
- `npm run check:standards` and `npm run check:setup`, with the rule file, skills and guides from template 1.5.1.

### Changed
- Shared kit 2.3.1. The walkthrough uses `Kit.walk()`.
- Short messages sit above the rack during a game, with `APP.above`. The game's own rule for `#ktoast` is gone.

### Saved data
- No change.

## [1.3.0] - 2026-12-31

### Added
- Past games, from Your results. `Model.recent` keeps finished games for 3 days, and never more than 50. Favorites stay until they are deleted one by one, also up to 50. Older ones are cleared when the first screen or the list opens.

### Security
- The other player's name in a past game is only on this device, and is covered in feedback pictures.

### Saved data
- Shape 4 adds `past`. Finished room games that are still in the list become the first ones. A copy of the original is kept. An earlier version can't open shape 4, and leaves it alone.

## [1.2.0] - 2026-12-31

### Added
- `endgame` in the menu, `current` on the first screen, and the room code in the header.
- Tiles can be laid during the other player's turn in a room. They stay on this phone, and are never sent or saved.
- 12 words, with meanings. Clearer meanings for words such as gay and lesbian.

### Changed
- The name is Eight Tile. `id`, the storage names, the repository and the address are the same.
- New games use bag 2, with 37 vowels instead of 33. `Engine.BAGS` keeps bag 1 for games already started. Room script version 2 deals bag 2, and also works with version 1.1.0 of the app.
- A room that the other player ended is cleared from both phones when it's closed.
- Shared kit 2.2.3 and template 1.3.3.

### Fixed
- Everyday words that the filter for slurs had taken out, such as pansy and paddy.

### Saved data
- Shape 3 adds `tiles` to each game, the number of its bag. Games from shape 2 get `tiles: 1`. A copy of the original is kept. An earlier version can't open shape 3, and leaves it alone.

## [1.1.0] - 2026-12-31

### Added
- Two-player rooms. `rooms.js` talks to the room script, `server/rooms.js` is the script, and `scripts/build-rooms.js` joins it with the game rules. See `docs/rooms.md`.
- `APP.rooms`, the script's address. With `''` there are no rooms.
- `#CODE` on the end of the address opens the join screen with the code filled in. It is taken out of the address at once.

### Changed
- `Engine.play` leaves out the word check when it has no word list, for the script. `Engine.unseen` works from what one player can see.
- Shared kit 2.2.2 and template 1.3.2.

### Security
- The script never sends a phone the other player's tiles, the bag, or the other phone's number. Names and codes are covered in feedback pictures, and are never in the feedback details.

### Saved data
- Shape 2 adds `name`, `player`, `rooms` and `stats.people`. Shape 1 is upgraded when the app opens, and a copy of the original is kept. An earlier version can't open shape 2, and leaves it alone.

## [1.0.1] - 2026-12-31

### Changed
- The board, its small pictures and the arrow pictures always use the light colors, with `color-scheme: light`. System, Light and Dark change everything around them.
- Settings links to Colors and text size.
- Help and the walkthrough explain why a dragged tile sits above the finger.

## [1.0.0] - 2026-12-31

### Added
- The first version, made from PWA-Template 1.3.1 with shared kit 2.2.1.
- `engine.js`: the rules, scoring, move finder and computer player, with no screens in it. `boards.js`: the layouts.
- `words.txt` and `meanings.txt`. See `docs/words.md`.

### Security
- Feedback and votes go to the App Feedback script. No other outside address is used.

### Saved data
- Shape 1: `{ schema, game, settings, stats }`. A game with tiles that don't add up to the 88 it started with is refused as damaged, and left as it was.
