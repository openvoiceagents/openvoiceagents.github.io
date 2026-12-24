// What the pages use to load and check cards, run here with stand-ins for the browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
require('../core/card.js'); const M = require('../core/mint.js');
require('../core/rules.js'); require('../data/minted-signatures.js');
globalThis.MINTED = require('../data/minted.js');
globalThis.matchMedia = () => ({ matches: true });
const kept = {};
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, configurable: true });
require('../pages/ui.js'); require('../pages/box.js');
let change = (r) => r, away = false, asked = 0;
globalThis.fetch = async (file) => {
  asked++;
  if (away) throw new Error('no network');
  return { ok: true, json: async () => change(JSON.parse(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))) };
};

test('a listed card loads once, passes, and gets the Genesis ring', async () => {
  const r = MINTED[1];
  assert.deepEqual(await CardBox.verify(r), []);
  assert.deepEqual(await CardBox.verify(r), []);
  assert.equal(asked, 1);
  const view = await CardBox.view(r);
  assert.ok(view.genesis && view.minter === 'amitB' && view.look.shape.length);
});
test('a record that cannot be loaded is not called invalid', async () => {
  away = true;
  await assert.rejects(CardBox.verify(MINTED[2]), /not checked/);
  away = false;
  assert.deepEqual(await CardBox.verify(MINTED[2]), [], 'it can be tried again');
});
test('a changed or swapped record is caught', async () => {
  change = (r) => ({ ...r, card: { ...r.card, prompt: r.card.prompt + ' more' } });
  assert.match((await CardBox.verify(MINTED[3])).join(), /fingerprint does not match/);
  change = (r) => ({ ...r, minter: 'Someone' });
  assert.match((await CardBox.verify(MINTED[4])).join(), /signature is not valid/);
  const other = JSON.parse(fs.readFileSync(path.join(__dirname, '../minted', MINTED[6].file), 'utf8'));
  change = () => other;
  assert.match((await CardBox.verify(MINTED[5])).join(), /not the one on the list/);
  change = (r) => r;
});
test('a scanned prompt is checked against the saved signature, with nothing fetched', async () => {
  const r = MINTED[7], { card } = JSON.parse(fs.readFileSync(path.join(__dirname, '../minted', r.file), 'utf8')), before = asked;
  assert.deepEqual(await CardBox.verify(CardBox.rebuild(r, card.prompt)), []);
  assert.ok((await CardBox.verify(CardBox.rebuild(r, card.prompt + ' more'))).length);
  assert.equal(asked, before);
});
test('a card minted here is kept, checked through its parent, and shown without the ring', async () => {
  const parent = await CardBox.full(MINTED[8]), prompt = parent.card.prompt + ' ' + Array.from({ length: 25 }, (_, i) => 'fresh' + i).join(' ');
  const kid = await M.sign({ ...parent.card, prompt }, { seed: M.newSeed(), minter: 'Tester', parent });
  CardBox.keep(kid); CardBox.keep(kid);
  assert.equal(CardBox.mine().length, 1);
  assert.deepEqual(await CardBox.verify(CardBox.find(kid.print)), []);
  const view = await CardBox.view(kid);
  assert.ok(!view.genesis && view.generation === 2 && view.look.shadow);
  assert.equal((await CardBox.withPrompts()).filter((r) => r.card.prompt).length, MINTED.length + 1);
});
test('a card opened from a file can be used here, survives a full browser, and can be removed', async () => {
  const more = (w) => ' ' + Array.from({ length: 60 }, (_, i) => w + i).join(' '), sign = (card, parent) => M.sign(card, { seed: M.newSeed(), minter: 'Friend', parent });
  const root = await sign({ ...MINTED[1].card, prompt: 'A friend made this.' + more('a') }), kid = await sign({ ...root.card, prompt: root.card.prompt + more('b') }, root);
  const file = CardRules.toFile(kid, () => root);
  assert.equal((await CardBox.open(file)).print, kid.print);
  assert.equal((await CardBox.open(file)).print, kid.print);
  assert.equal(CardBox.opened().length, 2);
  assert.deepEqual(await CardBox.verify(CardBox.find(kid.print)), []);
  assert.deepEqual([CardBox.source(kid), CardBox.source(MINTED[1]), CardBox.source(CardBox.mine()[0])], ['opened', 'list', 'mine']);
  assert.ok(!(await CardBox.view(CardBox.find(kid.print))).genesis);
  assert.equal(CardBox.close(kid).size, 1);
  await CardBox.open(file);
  assert.equal(CardBox.close(root).size, 2, 'the cards made from it go too');
  assert.equal(CardBox.opened().length, 0);
  kept['voice-agent-card-opened'] = '[null,5,{"card":{}},{"spec":"voice-agent-card/0.1","card":{"name":["x"]}}]';
  assert.equal(CardBox.opened().length, 0, 'spoiled storage cannot break the pages');
  kept['voice-agent-card-opened'] = '{"a":1}';
  assert.equal(CardBox.known().length, MINTED.length + 1);
  const real = localStorage.setItem;
  try { localStorage.setItem = () => { throw new Error('quota'); }; await assert.rejects(CardBox.open(file), /no room left/); } finally { localStorage.setItem = real; }
});
