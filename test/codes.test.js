const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const List = require('../list.js'), dir = path.join(__dirname, '../codes');

test('every ready-made QR code is the one its card makes, and there are no others', () => {
  const list = List.load();
  assert.deepEqual(fs.readdirSync(dir).sort(), list.map((r) => path.basename(List.codeFile(r))).sort());
  for (const r of list) assert.ok(fs.readFileSync(path.join(__dirname, '..', List.codeFile(r)), 'utf8') === List.code(r, list), `${r.card.name}: delete its file in codes/ and run node list.js build`);
});
