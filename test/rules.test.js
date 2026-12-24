const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../core/mint.js'), R = require('../core/rules.js'), G = require('../data/genesis.js');
const founder = M.b64(new Uint8Array(32).fill(1)), stranger = M.b64(new Uint8Array(32).fill(2));
const mint = (c, seed, parent) => M.sign(c, { seed, minter: 'Tester', parent });
const more = (n) => ' ' + Array.from({ length: n }, (_, i) => 'fresh' + i).join(' ');

test('only a founder key can mint a Genesis card', async () => {
  const id = await M.keyPrint((await mint(G[0], founder)).key);
  assert.deepEqual(await R.joinProblems(await mint(G[0], founder), [], [id]), []);
  assert.match((await R.joinProblems(await mint(G[0], stranger), [], [id]))[0], /Only the founders/);
  assert.match((await R.joinProblems(await mint(G[0], founder), [], [id.slice(0, 12)]))[0], /Only the founders/, 'a short ID must never be enough');
  for (const f of R.FOUNDERS) assert.match(f, /^[0-9a-f]{64}$/);
  assert.match((await R.joinProblems(await mint({ ...G[0], line: 'Mine' }, founder), [], [id]))[0], /does not match/);
});
test('a list takes each card once, and family only through its parent', async () => {
  const g = await mint(G[0], founder);
  const sib = await mint({ ...G[0], voice: 'another-voice' }, stranger, g);
  const kid = await mint({ ...G[0], prompt: G[0].prompt + more(20) }, stranger, g);
  assert.deepEqual(await R.joinProblems(sib, [g]), []);
  assert.deepEqual(await R.joinProblems(kid, [g, sib]), []);
  assert.match((await R.joinProblems(sib, [g, sib]))[0], /already minted/);
  assert.match((await R.joinProblems(kid, []))[0], /parent is not on the list/);
});
test('a close copy cannot pose as a new family', async () => {
  const copy = await mint({ ...G[5], voice: 'x', prompt: G[5].prompt + ' tiny change' }, stranger);
  assert.match((await R.joinProblems(copy, []))[0], /too close/);
  const own = await mint({ ...G[5], prompt: 'Something new.' + more(40) }, stranger);
  assert.deepEqual(await R.joinProblems(own, []), []);
  assert.match((await R.joinProblems(await mint({ ...own.card, voice: 'y' }, founder), [own]))[0], /too close/);
});
test('minter names are plain, and a founder name needs the founder key', async () => {
  for (const ok of ['Asha', 'a12', 'A'.repeat(24)]) assert.deepEqual(M.cardProblems(M.clean(G[0]), ok), [], ok);
  for (const no of ['', 'ab', '123', '1abc', 'a b c', 'a_bc', 'a-bc', 'A'.repeat(25), '\u0430mitB', 'Jos\u00e9']) assert.match(M.cardProblems(M.clean(G[0]), no).join(), /minter name/, no);
  const own = (minter, seed) => M.sign({ ...G[5], prompt: 'Something new.' + more(40) }, { seed, minter });
  const id = await M.keyPrint((await own('Asha', founder)).key);
  for (const name of ['amitB', 'AMITB', 'amitb']) {
    assert.match((await R.joinProblems(await own(name, stranger), [], [id]))[0], /belongs to a founder/, name);
    assert.match((await R.check(await own(name, stranger)))[0], /belongs to a founder/, name);
    assert.deepEqual(await R.joinProblems(await own(name, founder), [], [id]), [], name);
  }
});
