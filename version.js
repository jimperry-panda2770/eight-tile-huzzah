// The ONE file to change for every update: raise "version" and add a note at the TOP of the list.
// "main" is the one line people see when an update is ready. "items" is the full list, shown under What's new.
// Add the same version to the top of CHANGELOG.md. The checks fail if the two don't match.
// This file is also read by sw.js, so it must stay plain: no page code in here.
self.APP = {
  // Names the saved information on people's phones. Once the app is published, NEVER change it, or they lose sight of their game.
  id: 'eight-tile-huzzah',
  name: 'Eight Tile',
  version: '1.4.0',
  // The template version this app was last matched with. The update-from-template skill changes it.
  template: '1.5.1',
  url: 'https://jimperry-panda2770.github.io/eight-tile-huzzah/',

  // The address of the App Feedback script. It adds feedback and votes, and gives back only the ideas chosen for the voting list.
  inbox: 'https://script.google.com/macros/s/AKfycbxWFeZYZ_jLXmRfDBljal0DpfrA0Yle0DkfC4VlBH9cVe7kCep90bylw1IdiAhgvQhCvg/exec',
  // The address of this game's own room script, for playing another person. See docs/rooms.md. With '' the game has no rooms.
  rooms: 'https://script.google.com/macros/s/AKfycbykxWShymKcwExbszun9coVFSpRojCwiLbRj6fLxElkPelUQDD5goyCwh8CMYWwxyAnHg/exec',
  // During a game, short messages sit above the tiles and the buttons under them.
  above: '.rack',
  // Every outside address this app may contact. It must match connect-src in index.html exactly.
  hosts: ['https://script.google.com', 'https://script.googleusercontent.com'],

  more: 'https://jimperry-panda2770.github.io/app-list/',
  share: true,
  invite: 'Play Eight Tile, a word game with eight tiles and a different board every time.',
  thanks: 'Words are from SCOWL by Kevin Atkinson. Most meanings are from WordNet 3.0, copyright 2006 by Princeton University. QR codes are drawn with QR Code Generator by Kazuhiko Arase, under the MIT License. The read aloud icon is by Microsoft, from Fluent System Icons, under the MIT License.',

  // Settings for the shared kit. Every one is explained in docs/kit.md. Functions, such as context(), go in app.js instead.
  looks: { harbor: 'Harbor', meadow: 'Meadow', sunset: 'Sunset', fantastic: 'Fantastic' },
  fixed: 'Bonus squares keep their colors in every theme: green for letters, purple for words.',
  contextLabel: 'Include what I was playing',
  icons: {
    shuffle: 'M4 7h3.500c5 0 4.500 10 9.500 10h3M4 17h3.500c1.700 0 2.800-1.200 3.500-2.700M13.500 9.700C14.300 8.200 15.300 7 17 7h3M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500',
    undo: 'M9 5L4.500 9.500L9 14M4.500 9.500H14a5 5 0 0 1 0 10h-3',
    swap: 'M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3',
    bulb: 'M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.500 10.900c.6.500.9 1.100.9 1.800v1.300h5.200v-1.300c0-.7.300-1.300.9-1.800A6 6 0 0 0 12 3.500z',
    book: 'M12 6.500C10 5 7.500 4.500 4 4.500v13.500c3.500 0 6 .5 8 2c2-1.500 4.500-2 8-2V4.500c-3.500 0-6 .5-8 2zM12 6.500V20',
    left: 'M14.500 5.500L8 12l6.500 6.500',
    cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4v1.500A3 3 0 0 0 7 10.500M17 6h3v1.500a3 3 0 0 1-3 3M12 15v3.500M8.500 20.500h7',
    bag: 'M8.500 8.500C5 11 4 14 4 16.500C4 19.500 6 20.500 12 20.500s8-1 8-4c0-2.500-1-5.500-4.500-8M8 5.500l1 3h6l1-3c-1.300.7-2.600.7-4 0c-1.400.7-2.700.7-4 0z',
    home: 'M4 11.500L12 4.500l8 7M6 10v10h12V10M10 20v-5.500h4V20',
    people: 'M9 11a3.500 3.500 0 1 0 0-7a3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.700-6.500 6.500-6.500s6.500 2.500 6.500 6.500M15.500 4.300a3.500 3.500 0 0 1 0 6.400M18 14.200c2.200.900 3.500 3 3.500 5.800',
    flip: 'M4.500 8H18m0 0l-3.500-3.500M18 8l-3.500 3.500M19.500 16H6m0 0l3.500-3.500M6 16l3.500 3.500'
  },

  // Shows the tester checklist from checks.js. Use false when Jim says the app is ready.
  testing: true,

  notes: [
    { version: '1.4.0', date: 'January 1, 2027', main: 'An easier walkthrough, with buttons that stay in one place.', items: [
      'Show me around has Back and Next in the same place on every step. You can see it all on one page too.',
      'Feedback and read aloud are at the top of the walkthrough.',
      'During a game, short messages show just above your tiles. They don’t cover your tiles, the buttons or the scores.'
    ] },
    { version: '1.3.0', date: 'December 31, 2026', main: 'Look back at the games you’ve finished.', items: [
      'Tap Your results, then Past games. See who you played, both scores, who won and the finished board.',
      'Tap a word on an old board to see what it means.',
      'Finished games are kept for 3 days, up to 50. Then they clear by themselves. Your results stay.',
      'Tap the star at the top of a game to make it a favorite. Favorites stay until you delete them.'
    ] },
    { version: '1.2.0', date: 'December 31, 2026', main: 'A new name, Eight Tile, and your current games on the first screen.', items: [
      'The game is now called Eight Tile. Your games and results are all still here.',
      'Current games on the first screen shows whose turn it is.',
      'The room code is at the top of the game.',
      'Try words on the board while you wait for the other player.',
      'End a game early from the menu. It isn’t counted.',
      'New games have more vowels. Games you’ve started keep their tiles.',
      'The bag shows how many of each letter are left out of the total, such as 2/4.',
      'When you run out of hints, you can change to no limit.',
      'More words count, such as queer, trans, nonbinary and pansy.',
      'Tap a short message to close it, or have it read aloud.'
    ] },
    { version: '1.1.0', date: 'December 31, 2026', main: 'Play another person with a room code.', items: [
      'Tap Play someone, start a room, and send the code to another phone. A camera can read the square code too.',
      'Take turns right away, or over several days. A room stays open until 14 days after the last move.',
      'Neither phone can see the other player’s tiles.',
      'You can have six rooms at once, and still play the computer.',
      'Your results count games against people too.',
      'A feedback picture shows some buttons and backgrounds more accurately.'
    ] },
    { version: '1.0.1', date: 'December 31, 2026', main: 'The board is now always light and easy to see.', items: [
      'The board stays light, even when your phone is dark. System, Light and Dark still change the menus and everything else.',
      'Settings now has a button for Colors and text size.',
      'Help and the walkthrough explain why a tile sits just above your finger while you drag it.'
    ] },
    { version: '1.0.0', date: 'December 31, 2026', main: 'The first version.', items: [
      'Play a word game against the computer, with eight tiles and 50 extra points for using them all.',
      'Six board layouts. Scatter is different every time.',
      'Choose how many bonus squares there are, and whether they help letters or words more.',
      'Three computer players: Easy, Medium and Hard. Play a full game, or a quick one to 250.',
      'Hints, a turn timer, tile swaps, and your score before you play.',
      'Tap any word on the board to see what it means and hear it read aloud.',
      'A family-friendly word list, which is on until you turn it off.',
      'Works without a signal, and keeps your game and your results.'
    ] }
  ]
};
