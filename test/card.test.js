const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../core/card.js');
const base = { prompt: 'You are Uncle. Give brutal advice. Never lie.', brain: 'Brain A', voice: 'Gravel' };
const extra = ' ' + Array.from({ length: 20 }, (_, i) => 'new' + i).join(' ') + '.';

test('same prompt and stack is the same card, whatever the spacing', async () => {
  const again = { prompt: '  You are Uncle.\n Give brutal advice. Never lie. ', brain: 'brain a', voice: 'gravel ' };
  assert.equal(await L.cardPrint(base), await L.cardPrint(again));
  assert.equal(L.relation(base, again).kind, 'same');
});
test('a new brain or voice makes a sibling with the same DNA', async () => {
  for (const c of [{ ...base, brain: 'Brain B' }, { ...base, voice: 'Velvet' }]) {
    assert.equal(L.relation(base, c).kind, 'sibling');
    assert.equal(await L.dnaPrint(base.prompt), await L.dnaPrint(c.prompt));
    assert.notEqual(await L.cardPrint(base), await L.cardPrint(c));
  }
});
test('20 changed words make a child, 19 do not', () => {
  assert.equal(L.relation(base, { ...base, prompt: base.prompt + extra }).kind, 'child');
  assert.equal(L.relation(base, { ...base, prompt: base.prompt + extra.replace('new0 ', '') }).kind, 'version');
});
test('removing 20 words also counts', () => {
  assert.equal(L.relation({ ...base, prompt: base.prompt + extra }, base).kind, 'child');
});
test('punctuation, case and order do not count as changes', () => {
  assert.equal(L.changedWords('Give brutal advice. Never lie!', 'never LIE, give advice brutal'), 0);
});
test('Hindi words are counted whole', () => {
  assert.deepEqual(L.words('नमस्ते दुनिया।'), ['नमस्ते', 'दुनिया']);
});
test('family halo is inherited; own shape is not', async () => {
  const [root, kid, other, brainPrint] = await Promise.all(['a', 'b', 'c', 'x'].map(L.sha));
  const g = L.look({ rootDna: root, dna: root, brainPrint });
  const c = L.look({ rootDna: root, dna: kid, parentDna: root, brainPrint });
  const o = L.look({ rootDna: other, dna: other, brainPrint });
  assert.deepEqual(g.halo, c.halo);
  assert.deepEqual(g.shape, c.shadow);
  assert.deepEqual(c.shape.slice(0, 3), g.shape);
  assert.notDeepEqual(c.shape, g.shape);
  assert.notDeepEqual(g.halo, o.halo);
});
test('secrets are spotted', () => {
  assert.deepEqual(L.findSecrets('use sk-abcdefghijklmnop1234'), ['an API key']);
  assert.deepEqual(L.findSecrets('mail a@b.com or 98765 43210'), ['an email address', 'a phone number']);
  assert.deepEqual(L.findSecrets(base.prompt), []);
});
test('limits are exact and cover every field', () => {
  for (const [f, max] of Object.entries(L.LIMITS)) {
    assert.deepEqual(L.overLimit({ [f]: 'a'.repeat(max) }), []);
    assert.deepEqual(L.overLimit({ [f]: 'a'.repeat(max + 1) }), [f]);
  }
});
test('labels lose hidden characters and stacked accents, but keep Hindi and emoji', () => {
  assert.equal(L.label('Un\u202Ecle\u200B'), 'Un cle');
  assert.ok(L.label('Z' + '\u0335'.repeat(40)).length <= 5);
  for (const s of ['क्‍ष दिल्ली अंकल', '👨‍👩‍👧']) assert.equal(L.label(s), s);
});
test('the prompt limit is the 24th Fibonacci number', () => {
  let [a, b] = [0, 1];
  for (let i = 0; i < 24; i++) [a, b] = [b, a + b];
  assert.equal(L.LIMITS.prompt, a);
});
test('full-length prompts stay fast, even as one unbroken word', () => {
  const n = L.LIMITS.prompt;
  for (const prompt of ['a'.repeat(n), 'word '.repeat(n / 5), 'क'.repeat(n), '1'.repeat(n), 'a.'.repeat(n / 2)]) {
    const t = performance.now();
    L.findSecrets(prompt); L.relation({ prompt, brain: '', voice: '' }, { prompt: prompt + ' b', brain: '', voice: '' });
    assert.ok(performance.now() - t < 500, `${prompt.slice(0, 5)} took ${performance.now() - t} ms`);
  }
});
