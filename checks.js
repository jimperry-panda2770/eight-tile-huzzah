'use strict';
// What testers should try in each version. Only used while "testing" is true in version.js.
// Every version in version.js needs a list here. Each line: a short id that never changes, what to do, and what should happen.
// Words in <b> are names on the screen, exactly as shown. This file is public: never put names or private details in it.
APP.tests = {
  '1.1.0': [
    ['room-start', 'On the first screen, tap <b>Play someone</b>, then <b>Start a new room</b>. Type a nickname if it asks.', 'A board opens, and a code such as PANDA42 shows with a square code and <b>Send the link</b>.'],
    ['room-join', 'On a second phone, tap <b>Play someone</b>, then <b>Join with a code</b>, and type the code.', 'Both phones show the same board, with each other’s names at the top.'],
    ['room-camera', 'Start another room, and point the second phone’s camera at the square code.', 'The game opens there with the code filled in.'],
    ['room-turns', 'Take a few turns on both phones.', 'Each word shows on the other phone within a few seconds, and it says whose turn it is.'],
    ['room-away', 'Play a word, then close the game on both phones. Open it again later.', '<b>Play someone</b> says <b>Your turn</b> on the phone whose turn it is. The game is just as you left it.'],
    ['room-signal', 'When it’s your turn in a room, turn on airplane mode, put down a word and tap <b>Play</b>. Then turn it off and tap <b>Play</b> again.', 'First it says the turn didn’t send, and your tiles stay where they are. Then it sends once.'],
    ['room-again', 'Finish a <b>Quick</b> game in a room, then tap <b>Play again</b>.', 'Both phones get a new board. The player who went second goes first.'],
    ['room-leave', 'In a room, tap the button with two people, then <b>Leave the room</b>.', 'The other phone says you left.'],
    ['room-computer', 'With a room open, play the computer from the first screen.', 'Both games are kept, and neither changes the other.'],
    ['room-update', 'If you had a game or results before this version, look for them.', '<b>Keep playing</b> and <b>Your results</b> are just as they were.']
  ],
  '1.0.1': [
    ['light-board', 'Open a game with your phone in dark mode. Or choose <b>Dark</b> in <b>Colors and text size</b>.', 'The board is light. The menus and the space around it are dark.'],
    ['settings-look', 'On the first screen, tap <b>Settings</b>, then <b>Colors and text size</b>.', 'The themes, light and dark, and text sizes open.'],
    ['finger', 'Drag a tile with your finger.', 'The tile sits just above your finger, and lands on the outlined square. <b>Help</b> explains it.']
  ],
  '1.0.0': [
    ['start', 'Choose <b>Easy</b> and tap <b>New game</b>.', 'A board opens with eight tiles under it. It says whose turn it is.'],
    ['tap', 'Tap a tile, then tap a square. Do it again to make a word through the star.', 'Each tile goes where you tapped. The word and its points show above your tiles.'],
    ['drag', 'Drag a tile from your rack to the board. Drag it to another square, then back to the rack.', 'It follows your finger, and lands where the outline shows. No tile is left floating on the screen.'],
    ['type', 'With no tile chosen, tap an empty square. Tap the arrow to turn it. Then tap a few tiles.', 'A line under the board says what to do next, and your tiles fill in the way the arrow points.'],
    ['wrong', 'Put down tiles that don’t make a word and tap <b>Play</b>.', 'It says the word isn’t in the list. You lose nothing.'],
    ['play', 'Play a real word.', 'The points are added, you get new tiles, and the computer takes its turn. Its new tiles have an orange outline.'],
    ['meaning', 'Tap a word that has been played.', 'It shows what the word means.'],
    ['blank', 'When you get a blank tile, put it on the board.', 'It asks which letter you want. The tile is paler, and is worth 0.'],
    ['tools', 'Try <b>Shuffle</b>, <b>Undo</b>, <b>Swap</b> and <b>Hint</b>.', 'Each does what it says. Swap uses your turn. The number on Hint goes down.'],
    ['boards', 'On the first screen, tap the board choice and try each layout, with <b>Light</b> and <b>Loaded</b>.', 'The small pictures change, and your next game uses the one you chose.'],
    ['quick', 'Play a <b>Quick</b> game to the end.', 'It ends when someone has 250 and you’ve both had the same number of turns.'],
    ['keep', 'Partway through a game, close the app completely and open it again.', '<b>Keep playing</b> brings your game back just as it was.'],
    ['results', 'Finish a game, then tap <b>Your results</b> on the first screen.', 'The game is counted.'],
    ['back-button', 'During a game, press your phone’s Back button.', 'It goes to the first screen, and your game is kept.'],
    ['offline', 'Turn on airplane mode and open the app from its icon.', 'It opens, and you can play.'],
    ['look', 'Tap <b>Menu</b>, then <b>Colors and text size</b>. Try each theme, <b>Dark</b>, <b>High contrast</b> and <b>Largest</b>.', 'Everything is easy to read and nothing is cut off.']
  ]
};
