# Eight Tile

It was called Eight Tile Huzzah until 1.2.0. The repository, web address and `id` keep that name, so nobody loses a game.

A word game for phones and computers. Make crossing words with eight tiles, on a different board every time, and score more than the computer. Made for families, and works without a signal.

**Play it:** <https://jimperry-panda2770.github.io/eight-tile-huzzah/>

## What's in it

- A 13 by 13 board with six layouts of bonus squares, in three amounts, for letters or words
- Three computer players, full games, and quick games to 250
- 50 extra points for using all eight tiles
- Hints, swaps, a turn timer, and the score before you play
- About 106,000 American English words, family-friendly unless you turn that off, and what most of them mean

Playing another person with a room code is planned for version 1.1.0.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22 or newer and Git.

```bash
npm ci            # installs the testing tools, once
npm start         # shows the app at http://localhost:8080/eight-tile-huzzah/
npm run checks    # quick checks
npx playwright install chromium                  # downloads the test browser, once
npm test          # everything, in several minutes
```

## Files

```text
index.html  app.js  styles.css               the screens
engine.js  boards.js                         the rules, scoring, computer player and layouts
words.txt  meanings.txt                      the word list and what words mean
model.js                                     what is saved, and how it is checked
version.js  CHANGELOG.md                     the version, and what changed
data.js  sw.js                               safe saving, offline use and updates
kit.js and the other kit files               shared by all our apps: never edited here
checks.js                                    the tester checklist
scripts/  tests/                             checks and tests, never downloaded by people
docs/  CLAUDE.md  .claude/  .github/         instructions, Claude's skills, GitHub setup
```

## Guides

| I want to | Read |
| --- | --- |
| Change the words or meanings | [The word list](docs/words.md) |
| Change how two people play each other | [Rooms](docs/rooms.md) |
| See what every app needs, and what this one is missing | [Standards](docs/standards.md) |
| Understand how the app works | [Architecture](docs/architecture.md) |
| Make a change, or settle a conflict | [Branches and conflicts](docs/branches-and-conflicts.md) |
| Test | [Testing](docs/testing.md) |
| Keep people's information safe | [Security and data](docs/security-and-data.md) |
| Put it online, or fix a bad release | [Deployment](docs/deployment.md), [Recovery](docs/recovery.md) |
| Look up the shared kit | [The shared kit](docs/kit.md) |

## Supported browsers

**Chromium only:** Chrome and Edge on Android phones and computers. Firefox, Safari, iPhones and iPads may work, but aren't tested.

## Privacy

The game, results and settings stay on the device. There is no account, advertising or tracking. Feedback and votes are sent only when someone sends them.

## Credits

Made by Jim Perry and Claude, an AI made by Anthropic. Words are from SCOWL, copyright 2000-2016 by Kevin Atkinson. Most meanings are from WordNet 3.0, copyright 2006 by Princeton University. QR codes are drawn with QR Code Generator by Kazuhiko Arase, under the MIT License. The read aloud icon is by Microsoft, from Fluent System Icons, under the MIT License.

No license has been chosen for this repository. Others can read it, but haven't been given permission to reuse it.
