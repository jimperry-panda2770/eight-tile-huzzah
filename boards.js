'use strict';
/* The bonus squares for each board layout, 13 across and 13 down, read left to right.
   a is 2L, b is 3L, c is 2W, d is 3W and * is the star in the middle. Scatter isn't here, because the game makes a new one each time.
   Each layout is the same from every side, so nobody has the better end of the board. */
self.BOARDS = {
  starburst: {
    light: {
      balanced: '......c.......d.........d...b...a...b...................a.c.a.................c.a.c.*.c.a.c.................a.c.a...................b...a...b...d.........d.......c......',
      letters: '......c.......d.........d...b...a...b...................a.b.a.................c.a.b.*.b.a.c.................a.b.a...................b...a...b...d.........d.......c......',
      words: '......c.......d.........d...b...a...b...................c.a.c.................c.a.a.*.a.a.c.................c.a.c...................b...a...b...d.........d.......c......'
    },
    standard: {
      balanced: 'd.....b.....d.c.........c...a...c...a.....a..b..a.......a.a.a.........c.c.....b.cba.*.abc.b.....c.c.........a.a.a.......a..b..a.....a...c...a...c.........c.d.....b.....d',
      letters: 'd.....b.....d.c.........c...a...b...a.....a..a..a.......b.a.b.........c.c.....b.baa.*.aab.b.....c.c.........b.a.b.......a..a..a.....a...b...a...c.........c.d.....b.....d',
      words: 'd.....b.....d.c.........c...a...a...a.....c..b..c.......c.a.c.........c.c.....b.aba.*.aba.b.....c.c.........c.a.c.......c..b..c.....a...a...a...c.........c.d.....b.....d'
    },
    loaded: {
      balanced: 'd.....b.....d.c...aca...c...a...a...a.....b.cbc.b.......a.a.a.....a.c.bab.c.a.bcabaa*aabacb.a.c.bab.c.a.....a.a.a.......b.cbc.b.....a...a...a...c...aca...c.d.....b.....d',
      letters: 'd.....b.....d.c...aba...c...a...a...a.....b.cbc.b.......a.a.a.....a.c.bab.c.a.bbabaa*aababb.a.c.bab.c.a.....a.a.a.......b.cbc.b.....a...a...a...c...aba...c.d.....b.....d',
      words: 'd.....b.....d.c...cac...c...a...a...a.....b.cac.b.......b.a.b.....c.c.cbc.c.c.baaaab*baaaab.c.c.cbc.c.c.....b.a.b.......b.cac.b.....a...a...a...c...cac...c.d.....b.....d'
    }
  },
  diamond: {
    light: {
      balanced: '......d...........c.c.........b...b.......a.....a.....b.......b...c.........c.d.....*.....d.c.........c...b.......b.....a.....a.......b...b.........c.c...........d......',
      letters: '......d...........c.c.........b...b.......a.....a.....b.......b...c.........c.d.....*.....d.c.........c...b.......b.....a.....a.......b...b.........c.c...........d......',
      words: '......d...........c.c.........b...b.......a.....a.....b.......b...c.........c.d.....*.....d.c.........c...b.......b.....a.....a.......b...b.........c.c...........d......'
    },
    standard: {
      balanced: '......c........d..b.b..d...d..a...a..d....c.....c.....a..a.a..a...b..a...a..b.c.....*.....c.b..a...a..b...a..a.a..a.....c.....c....d..a...a..d...d..b.b..d........c......',
      letters: '......c........d..b.b..d...d..a...a..d....a.....a.....a..b.b..a...b..b...b..b.c.....*.....c.b..b...b..b...a..b.b..a.....a.....a....d..a...a..d...d..b.b..d........c......',
      words: '......c........d..b.b..d...d..a...a..d....c.....c.....a..c.c..a...b..c...c..b.c.....*.....c.b..c...c..b...a..c.c..a.....c.....c....d..a...a..d...d..b.b..d........c......'
    },
    loaded: {
      balanced: '...c..a..c....db..a.a..bd..b..a.b.a..b.c..c.aca.c..c..a..b.b..a...a.ab...ba.a.a.bc..*..cb.a.a.ab...ba.a...a..b.b..a..c..c.aca.c..c.b..a.b.a..b..db..a.a..bd....c..a..c...',
      letters: '...c..a..c....db..a.a..bd..b..b.a.b..b.c..a.aba.a..c..b..c.c..b...a.ac...ca.a.a.ab..*..ba.a.a.ac...ca.a...b..c.c..b..c..a.aba.a..c.b..b.a.b..b..db..a.a..bd....c..a..c...',
      words: '...c..a..c....db..a.a..bd..b..c.b.c..b.c..a.cac.a..c..c..b.b..c...a.cb...bc.a.a.ba..*..ab.a.a.cb...bc.a...c..b.b..c..c..a.cac.a..c.b..c.b.c..b..db..a.a..bd....c..a..c...'
    }
  },
  pinwheel: {
    light: {
      balanced: '.....d........................c.........................b..ab.c......aaca....d.....c*c.....d....acaa......c.ba..b.........................c........................d.....',
      letters: '.....d........................c.........................b..ab.c......aaba....d.....b*b.....d....abaa......c.ba..b.........................c........................d.....',
      words: '.....d........................c.........................b..ab.c......acac....d.....a*a.....d....caca......c.ba..b.........................c........................d.....'
    },
    standard: {
      balanced: '.....dc..........ba...........a............c............b..abcab.....aaca...adc....c*c....cda...acaa.....bacba..b............c............a...........ab..........cd.....',
      letters: '.....dc..........ba...........a............b............a..babab.....baca...adc....c*c....cda...acab.....babab..a............b............a...........ab..........cd.....',
      words: '.....dc..........ba...........c............a............b..cbacb.....caca...adc....c*c....cda...acac.....bcabc..b............a............c...........ab..........cd.....'
    },
    loaded: {
      balanced: '.....dc..........ba..........ac...........bac.baba.....aaabcaacb....bcacaac.adc...bc*cb...cda.caacacb....bcaacbaaa.....abab.cab...........ca..........ab..........cd.....',
      letters: '.....dc..........ba..........ab...........abc.baaa.....aaaababbb....bbcbcac.adc...ab*ba...cda.cacbcbb....bbbabaaaa.....aaab.cba...........ba..........ab..........cd.....',
      words: '.....dc..........ba..........ca...........bcc.aabc.....abccabcab....aabcbcc.adc...cc*cc...cda.ccbcbaa....bacbaccba.....cbaa.ccb...........ac..........ab..........cd.....'
    }
  },
  rings: {
    light: {
      balanced: '....d...d.....................c...c.......b.....b...d.c...a...c.d.................a.*.a.................d.c...a...c.d...b.....b.......c...c.....................d...d....',
      letters: '....d...d.....................c...c.......b.....b...d.c...a...c.d.................a.*.a.................d.c...a...c.d...b.....b.......c...c.....................d...d....',
      words: '....d...d.....................c...c.......b.....b...d.c...a...c.d.................a.*.a.................d.c...a...c.d...b.....b.......c...c.....................d...d....'
    },
    standard: {
      balanced: '....c...c.....d.........d.....b.a.b.......a.....a...c.b..aca..b.c....a...a......a.c.*.c.a......a...a....c.b..aca..b.c...a.....a.......b.a.b.....d.........d.....c...c....',
      letters: '....c...c.....d.........d.....b.a.b.......a.....a...c.b..aba..b.c....a...a......a.b.*.b.a......a...a....c.b..aba..b.c...a.....a.......b.a.b.....d.........d.....c...c....',
      words: '....c...c.....d.........d.....b.a.b.......a.....a...c.b..cac..b.c....c...c......a.a.*.a.a......c...c....c.b..cac..b.c...a.....a.......b.a.b.....d.........d.....c...c....'
    },
    loaded: {
      balanced: '...ca.a.ac....db.......bd..b..a.b.a..b.c..c.....c..ca.a.acbca.a.a....ca.ac....a.b.b.*.b.b.a....ca.ac....a.a.acbca.a.ac..c.....c..c.b..a.b.a..b..db.......bd....ca.a.ac...',
      letters: '...ca.a.ac....db.......bd..b..b.a.b..b.c..a.....a..ca.b.ababa.b.a....bc.cb....a.a.a.*.a.a.a....bc.cb....a.b.ababa.b.ac..a.....a..c.b..b.a.b..b..db.......bd....ca.a.ac...',
      words: '...ca.d.ac....db.......bd..b..c.a.c..b.c..a.....a..ca.c.bcacb.c.a....cb.bc....d.a.a.*.a.a.d....cb.bc....a.c.bcacb.c.ac..a.....a..c.b..c.a.c..b..db.......bd....ca.d.ac...'
    }
  },
  crossroads: {
    light: {
      balanced: '................d.....d.................d.c.bab.c.d.................b.....b......a..*..a......b.....b.................d.c.bab.c.d.................d.....d................',
      letters: '................d.....d.................d.c.bab.c.d.................b.....b......a..*..a......b.....b.................d.c.bab.c.d.................d.....d................',
      words: '................d.....d.................d.c.bab.c.d.................b.....b......a..*..a......b.....b.................d.c.bab.c.d.................d.....d................'
    },
    standard: {
      balanced: '................d.....d......c.....c....dcbabababcd....a.....a......b.....b......a..*..a......b.....b......a.....a....dcbabababcd....c.....c......d.....d................',
      letters: '................d.....d......c.....c....dcbabababcd....a.....a......b.....b......a..*..a......b.....b......a.....a....dcbabababcd....c.....c......d.....d................',
      words: '................d.....d......c.....c....dcbabcbabcd....a.....a......b.....b......c..*..c......b.....b......a.....a....dcbabcbabcd....c.....c......d.....d................'
    },
    loaded: {
      balanced: '...dc...cd......b.....b.....aa.....aa..dbaacbabcaabdc..ca.a.ac..c...b.....b......aa.*.aa......b.....b...c..ca.a.ac..cdbaacbabcaabd..aa.....aa.....b.....b......dc...cd...',
      letters: '...dc...cd......b.....b.....aa.....aa..dbabababababdc..aa.c.aa..c...b.....b......ac.*.ca......b.....b...c..aa.c.aa..cdbabababababd..aa.....aa.....b.....b......dc...cd...',
      words: '...dc...cd......b.....b.....aa.....aa..dbaccabaccabdc..cc.b.cc..c...a.....a......bb.*.bb......a.....a...c..cc.b.cc..cdbaccabaccabd..aa.....aa.....b.....b......dc...cd...'
    }
  }
};
