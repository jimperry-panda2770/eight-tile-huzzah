'use strict';
// Makes the whole room script from engine.js and server/rooms.js, ready to paste into Google Apps Script.
//   node scripts/build-rooms.js           prints it
//   node scripts/build-rooms.js out.gs    writes it to a file outside the project
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8').replace(/\r\n/g, '\n');
const build = () => `/**\n * Made by scripts/build-rooms.js in the eight-tile-huzzah repository. Change it there, not here.\n * @OnlyCurrentDoc\n */\nvar self = this;\n${read('engine.js').replace("'use strict';\n", '')}\nvar Engine = self.Engine;\n${read('server/rooms.js')}`;
module.exports = { build };
if (require.main === module) { const code = build(); if (process.argv[2]) { fs.writeFileSync(process.argv[2], code); console.log(`${code.length} letters, ${createHash('sha256').update(code).digest('hex')}`); } else process.stdout.write(code); }
