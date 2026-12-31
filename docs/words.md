# The word list and meanings

Two plain files. The app opens them once, and they work without a signal.

| File | Each line | Where it came from |
| --- | --- | --- |
| `words.txt` | A word and its level: `apple1` | [SCOWL](http://wordlist.aspell.net/) by Kevin Atkinson, American English, up to size 70, 2 to 13 letters |
| `meanings.txt` | A word, a letter for the kind of word, and what it means: `quiz nan examination…`. Or `=` and the word it comes from: `ran =run` | [WordNet 3.0](https://wordnet.princeton.edu/) by Princeton University, shortened, and our own words for small words such as "the" |

The full notices are in [licenses/scowl.txt](licenses/scowl.txt) and [licenses/wordnet.txt](licenses/wordnet.txt). Keep them here, and keep the thanks in `version.js`.

## Levels

| Mark | Which words | Used by |
| --- | --- | --- |
| `1` | Common words (SCOWL 10 and 20) | Easy, Medium, Hard |
| `2` | Less common words (SCOWL 35 and 40) | Medium, Hard, and hints first |
| `3` | Any other word | Hard. Easy and Medium use them only when they have nothing else |
| `g` | Words for grown-ups | Only when **Family-friendly words only** is off |

A player can always use any word that isn't marked `g`. Slurs are not in the file at all. Words people use for themselves, such as gay, queer and trans, are ordinary words here. The two-letter words were chosen by hand.

## Changing them

1. Keep both files in order, from a to z, with one line for each word and a line break at the end. The game reads `words.txt` in one pass and needs the order.
2. To take a word out, delete its line from **both** files, and any `=word` line that points to it.
3. Run `npm run checks`. The tests look up every word, and make sure no meaning points nowhere.
4. Raise the version, because people download these files.
