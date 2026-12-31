'use strict';
// A pretend Google: just enough of Apps Script to run the real room script in the tests.
const vm = require('node:vm'), { build } = require('../../scripts/build-rooms.js');
function google({ now = () => Date.now() } = {}) {
  const rows = [], cache = new Map(), props = new Map(), errors = []; let locked = false;
  const range = (r, c, h = 1, w = 1) => { const self = { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? '')), getValue: () => rows[r - 1]?.[c - 1] ?? '', setValues(v) { v.forEach((line, i) => line.forEach((x, j) => { if (String(x).length > 50000) throw new Error('A cell holds 50,000 letters'); (rows[r - 1 + i] ??= [])[c - 1 + j] = x; })); return self; }, setFontWeight: () => self, setNumberFormat: () => self }; return self; };
  const tab = { getLastRow: () => rows.length, getMaxRows: () => 1000, getRange: range, deleteRow: n => { rows.splice(n - 1, 1); }, setFrozenRows() {} }; let made = false;
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now()])); } static now() { return now(); } }
  const world = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => (made ? tab : null), insertSheet: () => { made = true; return tab; } }) }, console: { error: e => errors.push(e) }, Date: Clock,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) }, CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => { if (v.length > 100000) throw new Error('Too big for the cache'); cache.set(k, v); }, remove: k => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) }, LockService: { getScriptLock: () => ({ tryLock: () => !locked && (locked = true), releaseLock: () => { locked = false; } }) }
  };
  const box = vm.createContext(world); vm.runInContext(build(), box); vm.runInContext('setup()', box);
  return { rows, cache, errors, post: message => JSON.parse(vm.runInContext('doPost', box)({ postData: { contents: typeof message === 'string' ? message : JSON.stringify(message) } }).text), get: () => JSON.parse(vm.runInContext('doGet', box)().text) };
}
module.exports = { google };
