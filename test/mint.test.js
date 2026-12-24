const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const M = require('../core/mint.js');
const words = (n, w) => Array.from({ length: n }, (_, i) => w + i).join(' ');
const card = (over = {}) => ({ name: 'Test, Helper', line: 'Hi.', prompt: `You help people. ${words(30, 'a')}`, brain: 'b1', voice: 'v1', voiceType: 'soft', stt: '', ...over });
const seed = M.b64(new Uint8Array(32).fill(7)), who = { seed, minter: 'Tester' };
const copy = (r) => JSON.parse(JSON.stringify(r));

test('a signed card checks out, and Node\'s own ML-DSA agrees', async () => {
  const r = await M.sign(card(), who);
  assert.deepEqual(await M.check(copy(r)), []);
  const head = crypto.generateKeyPairSync('ml-dsa-65').publicKey.export({ type: 'spki', format: 'der' }).subarray(0, 22);
  const key = crypto.createPublicKey({ key: Buffer.concat([head, M.unb64(r.key)]), type: 'spki', format: 'der' });
  assert.equal(crypto.verify(null, M.message(r), key, M.unb64(r.sig)), true);
});
test('changing anything signed breaks it', async () => {
  const r = await M.sign(card(), who);
  const edits = [(x) => { x.card.name = 'Other'; }, (x) => { x.card.line = 'No.'; }, (x) => { x.card.prompt += ' more'; }, (x) => { x.card.fw = ['Dograh']; }, (x) => { x.minter = 'Thief'; }, (x) => { x.generation = 0; }, (x) => { x.design = 2; }, (x) => { delete x.design; }, (x) => { x.root = '0'.repeat(64); }, (x) => { x.sig = x.sig.replace(/^.{8}/, 'AAAAAAAA'); }, (x) => { x.note = 'hi'; }, (x) => { x.card.level = 9; }];
  for (const e of edits) { const x = copy(r); e(x); assert.notDeepEqual(await M.check(x), [], e.toString()); }
  for (const junk of [null, {}, { spec: M.SPEC }, { spec: M.SPEC, card: {} }]) assert.notDeepEqual(await M.check(junk), []);
});
test('family comes from the parent, never from a claim', async () => {
  const p = await M.sign(card(), who);
  const sib = await M.sign(card({ voice: 'v2' }), { ...who, parent: p });
  const kid = await M.sign(card({ prompt: card().prompt + ' ' + words(20, 'new') }), { ...who, parent: sib });
  assert.deepEqual([sib.kind, sib.generation, sib.root, kid.kind, kid.generation, kid.root, kid.parent], ['sibling', 1, p.dna, 'child', 2, p.dna, sib.print]);
  assert.deepEqual(await M.check(kid, sib), []);
  assert.notDeepEqual(await M.check(kid), []);
  assert.notDeepEqual(await M.check(kid, p), []);
  await assert.rejects(M.sign(card({ prompt: card().prompt + ' tiny edit' }), { ...who, parent: p }), /small edit/);
  await assert.rejects(M.sign(card(), { ...who, parent: p }), /same card/);
});
test('cards minted together share one stamp, and each proof stands alone', async (t) => {
  const real = globalThis.fetch, sent = [];
  t.after(() => { globalThis.fetch = real; });
  // A pretend timestamp server: it answers "waiting" for whatever single value it is sent.
  const url = new TextEncoder().encode('https://test.btc.calendar.opentimestamps.org'), body = [url.length, ...url];
  globalThis.fetch = async (_url, o) => { sent.push(M.hex(o.body)); return new Response(Uint8Array.from([0, ...Buffer.from('83dfe30d2ef90c8e', 'hex'), body.length, ...body])); };
  for (const n of [1, 2, 5]) {
    sent.length = 0;
    const signed = await Promise.all(Array.from({ length: n }, (_, i) => M.sign(card({ voice: `v${i}` }), who))), out = await M.stampAll(signed);
    assert.equal(new Set(sent).size, 1);
    for (const r of out) {
      assert.deepEqual(await M.time(r), { state: 'waiting' });
      const o = await M.readOts(M.unb64(r.proofs[0])), [leaf] = M.leaves(o.tree);
      assert.equal(M.hex(leaf.it.value), sent[0]);
      assert.deepEqual(await M.check(r), []);
    }
    if (n > 1) assert.equal((await M.time({ ...out[0], proofs: out[1].proofs })).state, 'bad');
  }
});
test('incomplete cards and secrets cannot be minted', async () => {
  for (const o of [{ prompt: '' }, { name: '' }, { brain: '' }, { voice: ' ' }, { voiceType: 'constructor' }, { prompt: 'x'.repeat(46369) }, { prompt: 'key sk-abcdefghijklmnopqrstuv' }, { prompt: 'mail me@example.com' }])
    await assert.rejects(M.sign(card(o), who), JSON.stringify(o).slice(0, 60));
  await assert.rejects(M.sign(card(), { seed, minter: '' }));
});
// The official example from the OpenTimestamps project: SHA-256 of "Hello World!\n", in block 358391.
const HELLO = 'AE9wZW5UaW1lc3RhbXBzAABQcm9vZgC/ieLohOiSlAEIA7ogTlDRJuRnTABeBNguhMITZngK8fQ71Uo3gWtqs0AD8cgBAQAAAAHkgvnTLsw7ple2nYmAEIV7VEV6kEl5gv9W+XxOxY5vmAEAAABrSDBFAiEAslOt0dHPkIRDOKR1oE/xP8nnvSQrB3Yt6gf1YIst42cCIACyaMqcM0KzdpzdBiiRMXzc74eqwxC2hV6dk4mOu+jsASECDY5NEH0rM5sAUO/dS0oJJFqgVgSPElOWN06moqsHCcb/////AmUz5gUAAAAAGXapFAvwV9QPu6Z0SGJRX1tVojEN5XcviKyghgEAAAAAABl2qRTwBoisAAAAAAgI8SCph/cWxTORPDFMeONdNYhMrJQ/pCysSdKyxp9AA/hfiAgI8SDexVs0h+Hj9yKkm1WneDIVhieF9KOss5KEYBn3HcZKnQgI8SCyyhj0heCAR44CXas9RktBbA4ey2Ypya786MghTQQkMggI8CARsOkGYRlv9LCBPD7aFBurXpFgSDe996DJ3zfbDjoRmAgI8CDDS8GkoQk//RSMAWseZkdCkU6Tnvq+TT01ZRWRSybZ4ggI8CDD5ufDjGn2ryTCvjTrrEglft5h7AohuVNeREMne+MGRggI8SAHmL+GBuAAJOXV1UvwyWD2Kd+52taRV0VbbyZSwOjegQgI8CA/mtptYLqiRABrsKrVFEitL6+51LZIegmZz/JrkfD1NggI8SDHAwGelZqN0/rvdIm7MoukhVdHWOcJHwFGTrZYcsl1yAgI8CDL/v/1E/+EuRXj/tb515lnZjD4Nk6ipsdVf62UpbXXiAgI8SAL4jcJhZkTur1EYLvd+O0hPnyHc6Sx+s4w+Kz98JO3BQgIAAWIlg1z1xkBA/fvFQ==';
test('reads, rewrites and proves the official OpenTimestamps example', async () => {
  const bytes = M.unb64(HELLO), o = await M.readOts(bytes);
  assert.equal(M.hex(o.value), crypto.createHash('sha256').update('Hello World!\n').digest('hex'));
  assert.deepEqual(M.writeOts(o), bytes);
  const [{ it }] = M.leaves(o.tree);
  assert.equal(it.height, 358391);
  assert.equal(M.hex(it.value.slice().reverse()), '8a1b66ecb7cbd07d8139a7e7d7f2c41aab1f5009b8364aaf61d03ad245e47e00');
});
test('a timestamp for one card does not work on another, and broken proofs are refused', async () => {
  const r = await M.sign(card(), who);
  assert.equal((await M.time(r)).state, 'bad');
  assert.match((await M.time({ ...r, proofs: [HELLO] })).why, /different card/);
  const cut = M.b64(M.unb64(HELLO).slice(0, 200));
  assert.equal((await M.time({ ...r, proofs: [cut] })).state, 'bad');
});
test('the block must really contain the stamp', async () => {
  const r = await M.sign(card(), who), value = await M.stampedValue(r);
  const leaf = { kind: '0588960d73d71901', body: Uint8Array.from([5]), value };
  const proofs = [M.b64(M.writeOts({ value, tree: { value, items: [leaf] } }))];
  const root = M.hex(value.slice().reverse());
  assert.deepEqual(await M.time({ ...r, proofs }, async () => ({ merkle_root: root, timestamp: 9 })), { state: 'proven', height: 5, time: 9 });
  assert.equal((await M.time({ ...r, proofs }, async () => ({ merkle_root: 'ff', timestamp: 9 }))).state, 'bad');
});
test('only real timestamp servers are ever called', () => {
  for (const u of ['https://alice.btc.calendar.opentimestamps.org', 'https://bob.btc.calendar.opentimestamps.org', 'https://finney.calendar.eternitywall.com']) assert.match(u, M.KNOWN);
  for (const u of ['http://alice.btc.calendar.opentimestamps.org', 'https://evil.com/finney.calendar.eternitywall.com', 'https://finney.calendar.eternitywall.com.evil.com', 'https://localhost']) assert.doesNotMatch(u, M.KNOWN);
});
