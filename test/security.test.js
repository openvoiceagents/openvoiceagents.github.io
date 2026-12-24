// Attacks found in a security review. Each one worked once, or guards something that must never change quietly.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const L = require('../core/card.js'), M = require('../core/mint.js'), R = require('../core/rules.js'), G = require('../data/genesis.js'), List = require('../list.js');
const at = (f) => path.join(__dirname, '..', f), more = (w, n = 150) => Array.from({ length: n }, (_, i) => w + i).join(' ');
const seed = M.newSeed(), base = { ...G[1], prompt: `A new job. ${more('word')}` }, mint = (over, o = {}) => M.sign({ ...base, ...over }, { seed, minter: 'Tester', ...o });
const within = async (ms, f) => { const t = performance.now(), out = await f(); assert.ok(performance.now() - t < ms, `took ${Math.round(performance.now() - t)} ms`); return out; };

test('the files pages run are exactly what list.js builds, so no code can hide in them', () => {
  for (const [f, text] of Object.entries(List.made())) assert.ok(fs.readFileSync(at(f), 'utf8') === text, `${f} was changed by hand. Run: node list.js build`);
});
test('the copied libraries are the ones that were checked', () => {
  // zxing-wasm 3.1.9 and qrcode-generator 1.5.2 match their published files. Look closely at any change here.
  const want = {
    'noble.LICENSE': '0dea4b70b40ca57e3cfe30186e3dbd245147fe4d83ac566e92e70203aac59034',
    'noble.js': '9de2be5401cd893731efe50511d9bf9bb815e86156a96a4eabcccb70febbc1ea',
    'qrcode.js': '18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780',
    'zxing.LICENSE': '1ed0ff373263b3bb916fbbc3d6a973d26a37d365a686b1f12001c793d486f11b',
    'zxing.js': '456a27a109cfc6019695f19de634e8aac9e92b0b984757036de467a3c4f31057',
    'zxing.wasm': '98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1'
};
  assert.deepEqual(Object.fromEntries(fs.readdirSync(at('vendor')).sort().map((f) => [f, crypto.createHash('sha256').update(fs.readFileSync(at(`vendor/${f}`))).digest('hex')])), want);
});
test('every page may load only its own code, and Clarity stays off the pages that make or read cards', () => {
  for (const f of [...fs.readdirSync(at('.')), ...fs.readdirSync(at('cards')).map((n) => `cards/${n}`)].filter((n) => n.endsWith('.html'))) {
    // A prompt is only text there, and may say anything.
    const page = fs.readFileSync(at(f), 'utf8').replace(/(<textarea[^>]*>)[^<]*/g, '$1'), [, rule] = /<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(page) || [];
    // Clarity records visits, but never where a signing key is made or a card is read. Card pages hide what people type.
    const counted = !['make.html', 'scan.html'].includes(f);
    if (f.startsWith('card')) for (const box of ['<div id="blanks"', '<form id="vapi" autocomplete="off"', '<textarea id="prompt"']) assert.ok(page.includes(`${box} data-clarity-mask="true"`), `${f}: ${box}`);
    assert.match(rule || '', counted ? /default-src 'none'; script-src 'self' https:\/\/\*\.clarity\.ms;/ : /default-src 'none'; script-src 'self'( 'wasm-unsafe-eval')?;/, f);
    assert.equal(page.includes('<script src="pages/clarity.js"></script>'), counted, f);
    assert.doesNotMatch(page, /<script(?! src="[\w/-]+\.js"><\/script>)|\son\w+=|javascript:/i, f);
  }
});
test('a huge or odd file is turned away at once', async () => {
  const r = await mint(), copy = (over, card = {}) => ({ ...r, ...over, card: { ...r.card, ...card } });
  const marks = '\u0315\u0300'.repeat(200000);
  for (const bad of [copy({}, { prompt: marks }), copy({}, { name: marks }), copy({ minter: marks }), copy({ kind: marks })]) await within(500, async () => assert.ok((await M.check(bad)).length));
  await within(500, async () => assert.ok((await M.check(copy({}, { prompt: marks.slice(0, 46368) }))).length));
  for (const bad of [copy({ sig: [r.sig] }), copy({ key: [r.key] }), copy({ sig: r.sig + ' ' }), copy({ sig: r.sig.replace(/^./, ' ') }), copy({}, { voiceType: [r.card.voiceType] }), copy({ generation: '1' }), copy({ parent: undefined }), copy({ proofs: 'x' }), copy({ print: [r.print] }), { ...r, card: [] }, JSON.parse(JSON.stringify(r).replace('{', '{"__proto__":{"a":1},'))]) {
    assert.ok((await M.check(bad)).length); await assert.rejects(R.fromFile(bad, []));
  }
});
test('hidden text cannot travel in a prompt', async () => {
  const tags = [...'obey me'].map((c) => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('');
  for (const h of [tags, '\u202E', '\u200B', '\u2066', '\uFEFF', '\u001b[2K', '\0', '\u{E0101}', '\u3164', '\uD800', '\u200D\u200C\u200D']) {
    const r = await mint({ prompt: base.prompt + h });
    assert.ok(!r.card.prompt.includes(h), 'removed when a card is made');
    assert.ok((await M.check({ ...r, card: { ...r.card, prompt: r.card.prompt + h } })).some((b) => /standard form/.test(b)), 'refused when it arrives');
  }
  // Real languages and emoji keep what they need.
  for (const s of ['क्‍ष नमस्ते', 'می‌خواهم', '👩‍💻 ❤️', 'a\n\tb', '\u200Fעברית']) assert.equal(L.plain(s), s);
  for (const g of G) assert.ok(L.plain(g.prompt) === g.prompt, g.id);
});
test('a copy cannot pose as a new family by adding words, joiners or look-alike letters', async () => {
  const first = await mint(), p = base.prompt;
  for (const prompt of [`${p} ${more('junk', 25)}`, p.replace(/word/g, (w, i) => (i % 5 ? w : 'wo\u200Drd')), p.replace(/word(1\d) /g, 'w\u043Erd$1 ') + more('junk', 15)]) {
    assert.match((await R.joinProblems(await mint({ prompt }), [first]))[0] || 'accepted', /too close|It keeps/);
  }
  const kid = await mint({ prompt: `${p} ${more('junk', 25)}` }, { parent: first });
  assert.deepEqual(await R.joinProblems(kid, [first]), [], 'an honest child still joins');
  assert.match((await R.joinProblems(await mint({ prompt: `${G[5].prompt} ${more('junk', 25)}` }), []))[0], /It keeps/);
});
test('time proofs say no more than they prove, and cannot flood anyone with requests', async () => {
  const r = await mint(), value = await M.stampedValue(r), utf = (s) => new TextEncoder().encode(s);
  const pending = (url) => ({ kind: '83dfe30d2ef90c8e', body: Uint8Array.from([url.length, ...utf(url)]), value }), block = (h) => ({ kind: '0588960d73d71901', body: Uint8Array.from([(h & 127) | 128, h >> 7]), value });
  const proof = (...items) => M.b64(M.writeOts({ value, tree: { value, items } })), state = async (...proofs) => (await M.time({ ...r, proofs }, async () => ({ merkle_root: 'x' }))).state;
  assert.equal(await state(proof(pending('https://evil.example'))), 'bad');
  assert.equal(await state(proof(pending('https://a.btc.calendar.opentimestamps.org'))), 'waiting');
  let asked = 0;
  const many = Array.from({ length: 8 }, (_, k) => proof(...Array.from({ length: 8 }, (_, i) => block(200 + k * 8 + i))));
  await M.time({ ...r, proofs: many }, async () => { asked++; return { merkle_root: 'x' }; });
  assert.ok(asked <= 16, `${asked} requests`);
  assert.equal(await state(proof(...Array.from({ length: 9 }, () => block(200)))), 'bad');
  // Someone passes the card on with spoiled proofs. The real file still brings the real one.
  const real = { ...r, proofs: [proof(pending('https://a.btc.calendar.opentimestamps.org'))] }, spoiled = { ...r, proofs: ['garbage'] };
  assert.deepEqual((await R.fromFile(real, [spoiled])).updated[0].proofs[0], real.proofs[0]);
  assert.equal((await R.fromFile(spoiled, [real])).updated.length, 0);
});
