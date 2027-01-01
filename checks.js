'use strict';
// What testers should try in each version. Only used while "testing" is true in version.js.
// Every version in version.js needs a list here. Each line: a short id that never changes, what to do, and what should happen.
// Words in <b> are names on the screen, exactly as shown. This file is public: never put names or private details in it.
APP.tests = {
  '1.4.0': [
    ['walk', 'Tap the question mark, then <b>Show me around</b>. Tap <b>Next</b> all the way through.', '<b>Back</b>, the count and <b>Next</b> stay in the same place on every step. The title and the buttons at the top share one line.'],
    ['walk-page', 'In <b>Show me around</b>, tap the list button at the top.', 'All seven steps show on one page. Tap the button again to go back to one at a time.'],
    ['walk-feedback', 'On any step of <b>Show me around</b>, tap the speech bubble. Then close it.', 'Feedback opens, and you come back to the same step.'],
    ['walk-aloud', 'On any step, tap the letter A with sound waves.', 'The step is read aloud.'],
    ['messages', 'In a room, tap <b>Play</b> when it isn’t your turn.', 'The message shows just above your tiles. You can still see your tiles, the buttons and the scores.'],
    ['back-note', 'On the first screen, use your phone’s Back button once.', '“Press back again to leave” shows near the bottom, and the game stays open.'],
    ['same', 'Look for your games, rooms, results and favorites.', 'Everything is just as you left it.']
  ],
  '1.3.0': [
    ['past-computer', 'Finish a <b>Quick</b> game against the computer. Tap the house, then <b>Your results</b>, then <b>Past games</b>.', 'The game is at the top, with the computer’s level, the day and time, both scores and who won.'],
    ['past-person', 'Finish a <b>Quick</b> game in a room. Look at <b>Past games</b> on both phones.', 'Each phone shows the other player’s name. The scores match, and it’s listed once.'],
    ['past-board', 'Tap a past game. Then tap a word on the board, and tap <b>Back to the game</b>.', 'The board is just as it ended. The meaning shows, and you come back to the same game.'],
    ['past-favorite', 'Tap a past game, then the star at the top. Go back to the list, and tap <b>Delete all but favorites</b>, then <b>Delete all</b>.', 'The star fills in, and shows in the list. Your favorite stays, and the other games go.'],
    ['past-delete', 'Tap a past game, then the trash can at the top, then <b>Delete</b>.', 'Only that game goes. The numbers in <b>Your results</b> stay the same.'],
    ['past-ended', 'Start a game, take a turn, then end it with <b>Menu</b>, <b>End this game</b>. Look at <b>Past games</b>.', 'The game you ended isn’t there.'],
    ['past-days', 'Look at <b>Past games</b> again after 3 days.', 'Games older than 3 days are gone, except favorites. <b>Your results</b> still counts them.'],
    ['past-kept', 'If you had a game, a room or results before this version, look for them.', 'Everything is just as you left it.']
  ],
  '1.2.0': [
    ['name', 'Look at the first screen, and at the icon if you installed the game.', 'The big letters spell EIGHT TILE. The icon may take a day or two to say <b>Eight Tile</b>.'],
    ['kept', 'Open a game or <b>Your results</b> from before this version.', 'Everything is just as you left it.'],
    ['current', 'Start or join a room, then tap the house to go to the first screen.', '<b>Current games</b> shows, and says whose turn it is. Tap it to see each room code, who you’re playing and the score.'],
    ['code', 'Open a game in a room.', 'The room code is at the top. Tapping it shows the link and square code, or who you’re playing.'],
    ['early', 'In a room, put tiles on the board while the other player takes their turn. Try it again with tiles where they’re about to play.', 'Your word shows its score, and stays until your turn. If they use one of your squares, your tiles go back to your rack and a message says so.'],
    ['end-computer', 'Play a turn against the computer. Tap <b>Menu</b>, then <b>End this game</b>, then <b>End it</b>.', 'You’re back at the first screen, and <b>Your results</b> hasn’t changed.'],
    ['end-room', 'In a room, tap <b>Menu</b>, then <b>End this game</b>, then <b>End it</b>.', 'The other phone says you ended the game. It isn’t counted on either phone.'],
    ['vowels', 'Start a new game and play a few turns.', 'You’re stuck without vowels less often.'],
    ['bag', 'Tap the bag at the top.', 'Letters show a count such as 2/4.'],
    ['hints', 'In <b>Settings</b>, choose <b>3</b> hints. Use all three in a game, then tap <b>Hint</b> again.', 'It offers <b>No limit</b>, and gives you another hint when you choose it.'],
    ['words', 'Tap <b>Menu</b>, then <b>Words and meanings</b>. Look up queer, pansy and nonbinary.', 'Each one is in the list, with a meaning.'],
    ['message', 'In a room, tap <b>Play</b> when it isn’t your turn. Tap the message that shows.', 'It closes, and nothing behind it is pressed. The letter A with sound waves reads it to you.']
  ],
  '1.1.0': [
    ['room-start', 'On the first screen, tap <b>Play someone</b>, then <b>Start a new room</b>. Type a nickname if it asks.', 'A board opens, and a code such as PANDA42 shows with a square code and <b>Send the link</b>.'],
    ['room-join', 'On a second phone, tap <b>Play someone</b>, then <b>Join with a code</b>, and type the code.', 'Both phones show the same board, with each other’s names at the top.'],
    ['room-camera', 'Start another room, and point the second phone’s camera at the square code.', 'The game opens there with the code filled in.'],
    ['room-turns', 'Take a few turns on both phones.', 'Each word shows on the other phone within a few seconds, and it says whose turn it is.'],
    ['room-away', 'Play a word, then close the game on both phones. Open it again later.', '<b>Current games</b> says <b>Your turn</b> on the phone whose turn it is. The game is just as you left it.'],
    ['room-signal', 'When it’s your turn in a room, turn on airplane mode, put down a word and tap <b>Play</b>. Then turn it off and tap <b>Play</b> again.', 'First it says the turn didn’t send, and your tiles stay where they are. Then it sends once.'],
    ['room-again', 'Finish a <b>Quick</b> game in a room, then tap <b>Play again</b>.', 'Both phones get a new board. The player who went second goes first.'],
    ['room-leave', 'In a room, tap the room code at the top, then <b>End this game</b>, then <b>End it</b>.', 'The other phone says you ended the game.'],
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
