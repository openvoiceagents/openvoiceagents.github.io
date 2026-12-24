const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const L = require('../core/card.js');
globalThis.VoiceAgentCards = L;
require('../pages/paint.js');
require('../pages/back.js');

// Records every drawing step, with a stand-in for text width so all machines agree.
function drawing(view, t) {
  const log = [], n = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : v);
  const x = new Proxy({ font: '' }, {
    get: (o, k) => (k === 'measureText' ? (s) => ({ width: [...s].length * 0.55 * +/(\d+)px/.exec(o.font)[1] })
      : k in o ? o[k] : (...a) => { log.push([k, ...a.flat().map(n)]); }),
    set: (o, k, v) => { o[k] = v; log.push([k, n(v)]); return true; },
  });
  paintCard(x, view, t);
  return log;
}
const hex = (s) => crypto.createHash('sha256').update(s).digest('hex');
const c = { name: 'Test, Helper', line: 'A line long enough to need two rows on the card.', brain: 'b', voice: 'v' };
const views = Object.keys(L.COLORS).flatMap((voiceType, i) => [0, 1].map((child) => ({
  c: child ? c : { ...c, line: 'مرحبا' }, kind: child ? 'child' : 'founder', genesis: !child, generation: 1 + child, family: 'ABCDEF',
  minter: child ? 'Tester' : undefined, tag: child ? undefined : 'English / Travel', level: child * 3,
  look: L.look({ rootDna: hex('root' + i), dna: hex((child ? 'own' : 'root') + i), parentDna: child ? hex('root' + i) : null, brainPrint: hex('brain' + i), voiceType }),
})));

test('design version 1 is locked', () => {
  assert.equal(L.DESIGN, 1);
  const print = hex(JSON.stringify(views.map((v) => drawing(v, 1.5))));
  assert.equal(print, '866935bdeb993f2b749411e61ff87159ca82bbe787bde1ba1be58cfe3038e4a8', 'The drawing changed. Minted cards must keep their look: undo it, or add a new design version.');
});

test('the back of design version 1 is locked', () => {
  const back = (v) => { const log = []; const x = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { log.push([k, ...a.flat().map((n) => (typeof n === 'number' ? Math.round(n * 1000) / 1000 + 0 : n))]); }), set: (o, k, n) => { o[k] = n; log.push([k, n]); return true; } }); CardBack.paintBack(x, v, hex('print'), [['First minted by', 'Tester'], ['Signing key', 'abc']], null); return log; };
  assert.equal(hex(JSON.stringify(views.map(back))), '8b1f7e53e8a10001f2e98d002f1bc3b69bce2016df53f124fcf70afb91eb713c', 'The back changed. Undo it, or add a new design version.');
});
