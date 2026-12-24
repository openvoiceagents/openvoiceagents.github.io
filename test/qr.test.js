const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const L = require('../core/card.js');
require('../core/wording.js'); require('../core/squeeze.js');
const Q = require('../core/qr.js'), GENESIS = require('../data/genesis.js');
const hex = (s) => crypto.createHash('sha256').update(s).digest('hex');
const make = async (card, more = {}) => { const dna = await L.dnaPrint(card.prompt); return { card, dna, print: await L.cardPrint(card), kind: 'founder', generation: 1, root: dna, ...more }; };
const open = (codes) => { const c = Q.collector(); codes.forEach((t) => c.add(t)); return c.bytes() && Q.unpack(c.id, c.bytes()); };
const robin = GENESIS.find((g) => g.id === 'en-travel');
const base = { name: 'Test', line: 'A line', brain: 'b', voice: 'v', voiceType: 'soft', stt: '' };
// New wording in any alphabet, the same on every run.
const fresh = (letters, n) => { let out = ''; for (let i = 0; out.length < n; i++) for (const b of crypto.createHash('sha256').update('w' + i).digest()) out += b > 220 ? ' ' : letters[b % letters.length]; return out.slice(0, n - 1).replace(/ +/g, (m) => ' '.padEnd(m.length, 'a')).replace(/^ /, 'a') + '.'; };

test('QR version 1 is locked', async () => {
  assert.equal(hex(CARD_WORDING), 'ab7588e3abf5a7960ae99bdc8cca49d1ac2627e0335038dcc7341cb72dc6801e', 'The shared wording changed. Every QR code already made would stop opening.');
  assert.equal(hex(Q.pack(await make({ ...base, prompt: fresh('abcdefghij', 20000) })).join()), '48eb7973b4b58ccefa9001ac04a5ddb8a56925fb678f53b67daaa60aa72f5844', 'The QR format changed. Undo it, or add a version 2 beside it.');
});
test('Robin fits in one still code and comes back exactly', async () => {
  const r = await make(robin), codes = Q.pack(r);
  assert.equal(codes.length, 1);
  assert.equal((await open(codes)).card.prompt, robin.prompt);
});
test('every Genesis card fits in at most a 2 by 2 block, and comes back exactly', async () => {
  // Two from each language, a different pair of industries each time. The rest differ only in wording.
  const codes = [...new Set(GENESIS.map((g) => g.code))];
  for (const g of GENESIS.filter((g, i) => (Math.floor(i / 12) + codes.indexOf(g.code)) % 6 === 0)) {
    const made = Q.pack(await make(g));
    assert.ok(made.length <= 4, `${g.id} ${made.length}`);
    assert.equal((await open(made)).card.prompt, g.prompt, g.id);
  }
});
test('a full-length prompt fits a square block and opens in any order', async () => {
  for (const [letters, most] of [['abcdefghijklmnopqrstuvwxyz', 16], ['अआइईउऊकखगघचछजझ', 16]]) {
    const card = { ...base, prompt: fresh(letters, L.LIMITS.prompt) }, codes = Q.pack(await make(card));
    assert.ok(Number.isInteger(Math.sqrt(codes.length)) && codes.length > 1 && codes.length <= most, `${codes.length} codes`);
    assert.equal((await open([...codes].reverse())).card.prompt, card.prompt);
    assert.equal(open(codes.slice(1)), null);
  }
});
test('a child keeps its family details', async () => {
  const r = await make({ ...base, prompt: 'Hello there.' }, { kind: 'child', generation: 3, root: hex('root') });
  const got = await open(Q.pack(r, hex('parent')));
  assert.deepEqual([got.kind, got.generation, got.root, got.parentDna], ['child', 3, hex('root'), hex('parent')]);
});
test('refuses a code whose card does not match its fingerprint', async () => {
  const r = await make({ ...base, prompt: 'Hello there.' });
  await assert.rejects(open(Q.pack({ ...r, print: hex('other') })), /fingerprint/);
});
test('ignores codes that are not cards, and starts again for a different card', async () => {
  const c = Q.collector(), a = Q.pack(await make({ ...base, prompt: fresh('abcdefghij', 20000) })), b = Q.pack(await make(robin));
  for (const t of ['hello', 'https://example.com/', 'https://example.com/#hello', Q.NAME, Q.NAME + '000']) assert.equal(c.add(t), false);
  assert.equal(c.add(a[0]), true); assert.equal(c.add(a[0]), false);
  assert.equal(c.add(b[0]), true); assert.equal(c.have, 1); assert.equal(c.need, 1);
});

test('each copy puts its own address in front, and any copy can read it', async () => {
  const long = await make({ ...base, prompt: fresh('abcdefghij', 20000) }), r = await make(robin);
  const at = (href) => { globalThis.location = href && { protocol: new URL(href).protocol, href }; return [Q.pack(r), Q.pack(long)]; };
  try {
    for (const [href, start] of [['https://priya.example/cards/scan-worker.js', 'https://priya.example/cards/scan.html#'], ['http://localhost:8000/card.html', Q.NAME], ['file:///x/card.html', Q.NAME], [`https://a.example/${'x'.repeat(130)}/card.html`, 'https://a.example/x'], [`https://a.example/${'x'.repeat(300)}/card.html`, Q.NAME]]) {
      for (const codes of at(href)) {
        assert.ok(codes.every((c) => c.startsWith(start)), href);
        // Every code must fit in the biggest QR code: 23,648 bits.
        for (const c of codes) { const i = c.indexOf('#') + 1; assert.ok(20 + 8 * i + 17 + Math.ceil((c.length - i) * 5.5) <= 23648); }
      }
      assert.equal((await open(at(href)[1])).card.prompt, long.card.prompt);
    }
  } finally { delete globalThis.location; }
});
test('no website is written into the code format', () => {
  for (const f of ['core/qr.js', 'pages/back.js', 'pages/scan-page.js', 'pages/reader.js', 'pages/card-page.js']) assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8'), /github\.io/);
});
