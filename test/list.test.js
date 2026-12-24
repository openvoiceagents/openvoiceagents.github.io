const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const M = require('../core/mint.js'), R = require('../core/rules.js'), G = require('../data/genesis.js');
const DIR = path.join(__dirname, '../minted'), MINTED = require('../data/minted.js'), S = require('../data/minted-signatures.js');

test('the small list matches minted/ exactly, and carries no prompts or signatures', () => {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(MINTED.map((r) => r.file), files);
  for (const { file, seal, ...light } of MINTED) {
    const full = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')), [k, sig] = S.sigs[light.print];
    assert.equal(seal, crypto.createHash('sha256').update(full.sig).digest('hex'));
    assert.deepEqual({ ...light, card: { ...light.card, prompt: full.card.prompt }, sig, key: S.keys[k], proofs: full.proofs }, full);
    assert.ok(!('prompt' in light.card) && !light.sig && !light.key && !light.proofs);
  }
});
test('the list tools add, join, check and note cards, and turn down bad ones', async () => {
  // Two lists of their own in a temporary folder, and a pretend timestamp server. Nothing is sent.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'list-')), at = (f) => path.join(tmp, f), away = at('away.js');
  const url = Buffer.from('https://a.btc.calendar.opentimestamps.org'), reply = Buffer.concat([Buffer.from('0083dfe30d2ef90c8e', 'hex'), Buffer.from([url.length + 1, url.length]), url]);
  fs.writeFileSync(away, "globalThis.fetch = async () => { throw new Error('away'); };");
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(reply);
    const seed = M.newSeed(), more = (w) => ' ' + Array.from({ length: 40 }, (_, i) => w + i).join(' ');
    const root = await M.stamp(await M.sign({ ...G[1], prompt: 'A new job.' + more('root') }, { seed, minter: 'Tester' }));
    const kid = await M.stamp(await M.sign({ ...root.card, prompt: root.card.prompt + more('kid') }, { seed, minter: 'Tester', parent: root }));
    fs.writeFileSync(at('root.json'), JSON.stringify(root)); fs.writeFileSync(at('kid.json'), JSON.stringify(kid));
    fs.writeFileSync(at('fake.json'), JSON.stringify({ ...root, minter: 'Someone' }));
    fs.writeFileSync(at('unstamped.json'), JSON.stringify({ ...root, proofs: [] }));
    const run = (home, ...args) => { const r = spawnSync(process.execPath, ['--require', away, path.join(__dirname, '../list.js'), ...args], { cwd: tmp, env: { ...process.env, CARD_LIST: at(home) }, encoding: 'utf8' }); return `${r.status} ${r.stdout}${r.stderr}`; };
    assert.match(run('one', 'add', 'kid.json'), /^1 .*parent is not on the list/);
    assert.match(run('one', 'add', 'fake.json'), /^1 .*signature is not valid/);
    assert.match(run('one', 'add', 'unstamped.json'), /^1 .*no timestamp/);
    assert.match(run('one', 'add', 'root.json'), /^0 Added/);
    assert.match(run('one', 'add', 'root.json'), /^1 .*already minted/);
    assert.match(run('one', 'add', 'kid.json'), /^0 Added/);
    assert.match(run('two', 'join', 'one'), /^0 Added[^]*Added/);
    assert.match(run('two', 'check'), /^0 [^]*2 cards, 0 failed/);
    fs.writeFileSync(at('family.json'), JSON.stringify(R.toFile(kid, () => root)));
    assert.match(run('three', 'add', 'family.json'), /^0 Added[^]*Added/);
    assert.match(run('three', 'add', 'family.json'), /^1 .*already minted/);
    assert.match(run('two', 'tested', root.print.slice(0, 8), 'livekit'), /tested on LiveKit/);
    assert.match(fs.readFileSync(at('two/data/minted.js'), 'utf8'), /TESTED = {"[0-9a-f]{64}":\["LiveKit"\]}/);
  } finally { globalThis.fetch = real; fs.rmSync(tmp, { recursive: true, force: true }); }
});
