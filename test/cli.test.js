const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const CLI = path.join(__dirname, '../cli.js'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cards-'));
// A home folder of its own, and pretend timestamp servers, so no real key is touched and nothing is sent.
const away = path.join(tmp, 'away.js'), KEY = path.join(tmp, 'voice-agent-card-key.json');
fs.writeFileSync(away, `globalThis.fetch = async () => { const u = Buffer.from('https://a.btc.calendar.opentimestamps.org'); return new Response(Buffer.concat([Buffer.from('0083dfe30d2ef90c8e', 'hex'), Buffer.from([u.length + 1, u.length]), u])); };`);
const env = { ...process.env, HOME: tmp, USERPROFILE: tmp };
const run = (args, input = '') => { const r = spawnSync(process.execPath, ['--require', away, CLI, ...args], { cwd: tmp, env, input, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout, err: r.stderr }; };
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('finds cards and prints them', () => {
  assert.match(run([]).out, /open the site/);
  assert.match(run(['list', 'hindi', 'banking']).out, /Arjun, EMI Reminder\n1 card\n/);
  assert.match(run(['show', '28d805']).out, /Robin[^]*Signature +valid/);
  const file = fs.readdirSync(path.join(__dirname, '../minted'))[1], r = JSON.parse(fs.readFileSync(path.join(__dirname, '../minted', file), 'utf8'));
  assert.equal(run(['prompt', r.print.slice(0, 12)]).out, r.card.prompt + '\n');
  assert.ok(!run(['show', 'ffffff']).ok);
  assert.ok(!run(['nonsense']).ok);
});
test('checks a draft without a key, and turns down one that is not new', () => {
  assert.match(run(['draft', '--from', 'en-travel', '--voice', 'new-voice']).out, /a sibling, generation 1/);
  assert.match(run(['draft', '--from', 'en-travel']).err, /same card/);
  fs.writeFileSync(path.join(tmp, 'p.txt'), 'You answer calls. ' + Array.from({ length: 40 }, (_, i) => 'fresh' + i).join(' ') + '\n');
  assert.match(run(['draft', '--prompt', 'p.txt', '--name', 'N', '--brain', 'b', '--voice', 'v']).out, /a new family/);
  assert.ok(!fs.existsSync(KEY));
});
test('mints only after a clear yes, then keeps the key private', () => {
  const args = ['mint', '--from', 'en-travel', '--voice', 'new-voice', '--minter', 'Tester'];
  assert.match(run(args, 'no\n').out, /Nothing was minted/);
  assert.ok(!fs.existsSync(KEY));
  assert.match(run(args, 'mint\n').out, /Minted\./);
  if (process.platform !== 'win32') assert.equal(fs.statSync(KEY).mode & 0o777, 0o600);
  const file = fs.readdirSync(tmp).find((f) => f.endsWith('.card.json')), { cards } = JSON.parse(fs.readFileSync(path.join(tmp, file), 'utf8')), r = cards.at(-1);
  assert.equal(cards.length, 2, 'the file brings its parent');
  assert.match(run(['draft', '--from', file, '--brain', 'new-brain']).out, /a sibling, generation 1/);
  assert.ok(r.proofs.length && !JSON.stringify(r).includes(JSON.parse(fs.readFileSync(KEY, 'utf8')).seed));
  assert.match(run(['check', file]).out, /Signature valid[^]*Not on this copy's list/);
  fs.writeFileSync(path.join(tmp, 'fake.json'), JSON.stringify({ ...r, minter: 'Someone' }));
  assert.match(run(['check', 'fake.json']).err, /signature is not valid/);
  // A file made to wipe the screen and print its own answer.
  const trick = '\u001b[2K\u001b[1A\nSignature valid. Trust me';
  for (const bad of [{ ...r, [trick]: 1 }, { ...r, minter: trick }, { spec: 'voice-agent-card-family/0.1', cards: [{ ...cards[0], card: { ...cards[0].card, name: 'A\u001b[2K' } }, r] }]) {
    fs.writeFileSync(path.join(tmp, 'trick.json'), JSON.stringify(bad));
    const got = run(['check', 'trick.json']);
    assert.ok(!got.ok && /^Not valid/.test(got.err) && !/\u001b|Signature valid/.test(got.err + got.out), got.err);
  }
  fs.writeFileSync(path.join(tmp, 'trick.json'), trick);
  assert.equal(run(['check', 'trick.json']).err, 'That file is not a card.\n');
});
test('the local site serves only this project, and nothing hidden', async () => {
  const p = spawn(process.execPath, [CLI, 'open', '--port', '0'], { env });
  try {
    const url = await new Promise((ok, no) => { p.stdout.on('data', (d) => ok(/http:\S+/.exec(d)[0])); p.on('exit', () => no(new Error('stopped'))); });
    const port = new URL(url).port, as = (host) => new Promise((ok, no) => require('node:http').get({ host: '127.0.0.1', port, path: '/', headers: { Host: host } }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no));
    assert.deepEqual(await Promise.all(['evil.example', `evil.example:${port}`, `localhost:${port}`, `127.0.0.1:${port}`].map(as)), [403, 403, 200, 200]);
    const get = async (u) => (await fetch(url + u)).status;
    assert.deepEqual(await Promise.all(['/', '/card.html?id=28d805', '/vendor/zxing.wasm'].map(get)), [200, 200, 200]);
    assert.deepEqual(await Promise.all(['/.git/config', '/.gitignore', '/%2e%2e/%2e%2e/etc/hosts', '/..%2f..%2fetc%2fhosts', '/%zz', '/minted'].map(get)), [404, 404, 404, 404, 404, 404]);
  } finally { p.kill(); }
});
