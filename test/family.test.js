const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../core/mint.js'), R = require('../core/rules.js'), G = require('../data/genesis.js');
const seed = (n) => M.b64(new Uint8Array(32).fill(n)), more = (w, n = 30) => ' ' + Array.from({ length: n }, (_, i) => w + i).join(' ');
const mint = (card, by, minter, parent) => M.sign(card, { seed: seed(by), minter, parent });

test('a card file carries its family, so any copy can check it and build on it', async () => {
  const root = await mint({ ...G[1], prompt: 'A new job.' + more('root', 60) }, 1, 'Asha');
  const kid = await mint({ ...root.card, prompt: root.card.prompt + more('kid') }, 2, 'Bilal', root);
  const twin = await mint({ ...kid.card, voice: 'another-voice' }, 3, 'Chen', kid);
  const all = [root, kid, twin], find = (print) => all.find((x) => x.print === print), copy = (x) => JSON.parse(JSON.stringify(x));
  assert.equal(R.toFile(root, find), root, 'no family, so just the card');
  const file = copy(R.toFile(twin, find));
  assert.deepEqual(file.cards.map((r) => r.minter), ['Asha', 'Bilal', 'Chen']);
  // A copy that has never seen any of them.
  const got = await R.fromFile(file, []);
  assert.deepEqual([got.card.print, got.fresh.length], [twin.print, 3]);
  const next = await mint({ ...got.card.card, prompt: got.card.card.prompt + more('next') }, 4, 'Dina', got.card);
  assert.deepEqual(await R.joinProblems(next, got.fresh), []);
  assert.equal(next.generation, 3);
  // A copy that already has some, or all.
  assert.equal((await R.fromFile(file, [root])).fresh.length, 2);
  assert.equal((await R.fromFile(file, all)).fresh.length, 0);
  // A child alone still needs its parent.
  await assert.rejects(R.fromFile(copy(kid), []), /parent is not on the list/);
  assert.equal((await R.fromFile(copy(kid), [root])).fresh.length, 1);
  assert.throws(() => R.toFile(twin, () => null), /family could not/);
});
test('a card file with anything wrong in it is refused whole', async () => {
  const root = await mint({ ...G[1], prompt: 'A new job.' + more('root', 60) }, 1, 'Asha');
  const kid = await mint({ ...root.card, prompt: root.card.prompt + more('kid') }, 2, 'Bilal', root);
  const file = (...cards) => JSON.parse(JSON.stringify({ spec: 'voice-agent-card-family/0.1', cards }));
  await assert.rejects(R.fromFile(file({ ...root, minter: 'Someone' }, kid), []), /ancestor.*signature is not valid/);
  await assert.rejects(R.fromFile(file(root, { ...kid, generation: 9 }), []), /family details are wrong/);
  await assert.rejects(R.fromFile(file(kid, root), []), /not in order/);
  await assert.rejects(R.fromFile({ ...root, minter: 'Someone' }, [root]), /signature is not valid/, 'even when the real one is known here');
  await assert.rejects(R.fromFile(file({ ...root, card: { ...root.card, name: 'Fake' } }, kid), [root, kid]), /signature is not valid/);
  const other = await mint(root.card, 5, 'Eve');
  await assert.rejects(R.fromFile(other, [root]), /already here, first minted by Asha/);
  assert.equal((await R.fromFile(file(other, kid), [root])).fresh.length, 1, 'the ancestor known here does the job');
  await assert.rejects(R.fromFile(await mint(root.card, 5, 'amitB'), []), /belongs to a founder/);
  await assert.rejects(R.fromFile(await mint(G[3], 5, 'Eve'), []), /Only the founders/);
  for (const junk of [null, 5, 'x', [], {}, file(), { spec: 'voice-agent-card-family/0.1', cards: 'x' }, file(null), file(...Array(501).fill(root))]) await assert.rejects(R.fromFile(junk, []), /not a card/);
});
test('a second Bitcoin explorer answers when the first is away', async () => {
  const real = globalThis.fetch, asked = [];
  try {
    globalThis.fetch = async (u) => {
      asked.push(new URL(u).host);
      if (asked.length === 1) throw new Error('away');
      return new Response(u.includes('block-height') ? 'a'.repeat(64) : '{"timestamp":7}');
    };
    assert.deepEqual(await M.explorerBlock(5), { timestamp: 7 });
    assert.notEqual(asked[0], asked[1]);
    globalThis.fetch = async () => { throw new Error('away'); };
    await assert.rejects(M.explorerBlock(5), /away/);
  } finally { globalThis.fetch = real; }
});
