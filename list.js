// The public list: one signed file per card in minted/, in the order they joined.
// node list.js add <card file>    check a card and add it, with any ancestors this list does not have
// node list.js join <folder>     bring in the cards from someone else's copy
// node list.js check               check every card again, from scratch
// node list.js upgrade             fetch Bitcoin proofs that are ready
// node list.js build               rebuild the files the pages load, and a page for every card
// node list.js tested <fingerprint> <framework>   note that a card was tested, any time after minting
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const L = require('./core/card.js'), M = require('./core/mint.js'), R = require('./core/rules.js'), { site, bundles } = require('./site.js');
const HOME = process.env.CARD_LIST || __dirname, DIR = path.join(HOME, 'minted');
// Cards and files come from strangers. Never let one move the cursor or clear the screen.
const print = (t) => console.log(L.plain(t));
// A broken file is never quoted back: the error would repeat its text.
function readFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  try { return JSON.parse(text); } catch { throw new Error('That file is not a card.'); }
}
const files = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort() : []);
const load = () => files().map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
const save = (f, r) => fs.writeFileSync(path.join(DIR, f), JSON.stringify(r, null, 1) + '\n');
// Test notes live beside the cards, not in them, so adding one never touches a signature.
const FRAMEWORKS = ['Dograh', 'LiveKit', 'Pipecat'], NOTES = path.join(HOME, 'tested.json');
const notes = () => (fs.existsSync(NOTES) ? JSON.parse(fs.readFileSync(NOTES, 'utf8')) : {});
// Pages load data/minted.js: every card without its prompt, signature and stamps, so it stays small. The rest is in minted/, one file per card.
// data/minted-signatures.js lets the scan page check signatures with no internet.
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c'), note = '// Built by list.js from minted/*.json. Do not edit.\n';
// Returns every built file as text. A test compares them with what is saved, so nobody can slip code into them.
function made() {
  const keys = [], sigs = {};
  const light = files().map((file) => {
    const { sig, key, proofs, card: { prompt, ...card }, ...r } = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    if (!keys.includes(key)) keys.push(key);
    sigs[r.print] = [keys.indexOf(key), sig];
    return { ...r, card, file, seal: crypto.createHash('sha256').update(sig).digest('hex') };
  });
  const minted = `${note}globalThis.MINTED = ${js(light)};\nglobalThis.TESTED = ${js(notes())};\nif (typeof module !== 'undefined') module.exports = globalThis.MINTED;\n`;
  return {
    'data/minted.js': minted, ...bundles(minted),
    'data/minted-signatures.js': `${note}globalThis.MINTED_SIGNATURES = ${js({ keys, sigs })};\nif (typeof module !== 'undefined') module.exports = globalThis.MINTED_SIGNATURES;\n`,
    ...site(load().map((r, i) => ({ ...r, file: light[i].file })), HOME),
  };
}
// Each card squeezed for its QR code, so no browser has to do it. A card never changes, so only new cards need one. test/codes.test.js makes them all again.
function code(r, list) {
  require('./core/wording.js'); globalThis.Squeeze ||= require('./core/squeeze.js');
  const parent = r.kind === 'child' || r.kind === 'sibling' ? list.find((x) => x.print === r.parent) : null;
  return `${Buffer.from(require('./core/qr.js').squeeze(r, parent ? parent.dna : '')).toString('base64')}\n`;
}
const codeFile = (r) => `codes/${L.page(r)}.txt`;
function buildCodes() {
  const list = load();
  fs.mkdirSync(path.join(HOME, 'codes'), { recursive: true });
  for (const r of list) if (!fs.existsSync(path.join(HOME, codeFile(r)))) fs.writeFileSync(path.join(HOME, codeFile(r)), code(r, list));
}
function build() {
  buildCodes();
  for (const [f, text] of Object.entries(made())) { fs.mkdirSync(path.dirname(path.join(HOME, f)), { recursive: true }); fs.writeFileSync(path.join(HOME, f), text); }
}
// Cards minted together share a stamp, so ask each server and block explorer only once per run.
const once = (f) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };
const ask = once(M.askServer), block = once(M.explorerBlock), when = (r) => M.time(r, block);
const said = (t) => (t.state === 'proven' ? `Bitcoin block ${t.height}, ${new Date(t.time * 1000).toISOString()}` : t.state === 'waiting' ? 'waiting for Bitcoin' : `NO TIME PROOF: ${t.why}`);

async function add(r) {
  const list = load(), bad = await R.joinProblems(r, list), t = bad.length ? null : await when(r);
  if (t && t.state === 'bad') bad.push(t.why);
  if (bad.length) throw new Error(`Not added. ${bad.join(' ')}`);
  fs.mkdirSync(DIR, { recursive: true });
  save(`${String(list.length + 1).padStart(6, '0')}-${r.print.slice(0, 12)}.json`, r);
  return `Added ${r.card.name}: ${said(t)}`;
}

async function main([cmd, file, framework]) {
  if (cmd === 'add' && file) {
    // A card file can bring its family. Ancestors not on this list yet join first.
    const { fresh, updated } = await R.fromFile(readFile(file), load());
    // The file may bring a finished Bitcoin proof for a card that is here without one.
    for (const r of updated) {
      const f = files().find((n) => n.endsWith(`-${r.print.slice(0, 12)}.json`)), t = await when(r);
      if (!f || t.state !== 'proven' || (await when(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))).state === 'proven') continue;
      save(f, r); build(); print(`Better time proof for ${r.card.name}: ${said(t)}`);
      if (!fresh.length) return;
    }
    if (!fresh.length) throw new Error('Not added. This card is already minted and on this list.');
    try { for (const r of fresh) print(await add(r)); } finally { build(); }
  } else if (cmd === 'join' && file) {
    // Brings in cards from someone else's copy. Every card passes the same checks as one added by hand.
    const theirs = path.join(file, 'minted');
    if (!fs.existsSync(theirs)) throw new Error(`No minted folder in ${file}.`);
    for (const f of fs.readdirSync(theirs).filter((n) => n.endsWith('.json')).sort()) {
      try {
        const r = readFile(path.join(theirs, f)), mine = load().find((x) => x.print === r.print);
        if (!mine) print(await add(r));
        else if (mine.sig !== r.sig && !(await R.check(r, load().find((x) => x.print === r.parent))).length) {
          const [a, b] = [await when(mine), await when(r)];
          print(`Kept yours: ${mine.card.name}. Their copy was minted by ${r.minter}: ${said(b)}. Yours: ${said(a)}.`);
        }
      } catch (e) { print(`${JSON.stringify(f)}: ${e.message}`); }
    }
    build();
  } else if (cmd === 'check') {
    const seen = []; let failed = 0;
    for (const r of load()) {
      const bad = await R.joinProblems(r, seen), t = await when(r);
      if (bad.length || t.state === 'bad') failed++;
      print(`${bad.length ? 'FAILED' : 'ok'}  ${L.label(String(r.card && r.card.name).slice(0, 99))}  ${bad.join(' ') || said(t)}`);
      seen.push(r);
    }
    print(`${seen.length} cards, ${failed} failed`);
    if (failed) process.exitCode = 1;
  } else if (cmd === 'upgrade') {
    for (const f of files()) {
      const r = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), n = await M.upgrade(r, ask);
      if (JSON.stringify(n) !== JSON.stringify(r)) save(f, n);
      print(`${r.card.name}: ${said(await when(n))}`);
    }
    build();
  } else if (cmd === 'build') { build(); print(`${files().length} cards`);
  } else if (cmd === 'tested' && file) {
    const hits = load().filter((r) => file.length >= 6 && r.print.startsWith(file.toLowerCase()));
    const name = FRAMEWORKS.find((f) => f.toLowerCase() === String(framework).toLowerCase());
    if (hits.length !== 1) throw new Error(`${hits.length} minted cards match that fingerprint. Use at least its first 6 characters.`);
    if (!name) throw new Error(`Choose a framework: ${FRAMEWORKS.join(', ')}.`);
    const all = notes(), [r] = hits;
    all[r.print] = FRAMEWORKS.filter((f) => f === name || (all[r.print] || []).includes(f));
    fs.writeFileSync(NOTES, JSON.stringify(all, null, 1) + '\n');
    build(); print(`${r.card.name}: tested on ${all[r.print].join(', ')}`);
  } else throw new Error('Use: node list.js add <card file> | join <folder> | check | upgrade | build | tested <fingerprint> <framework>');
}
module.exports = { load, add, build, made, code, codeFile, readFile };
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(L.plain(e.message)); process.exitCode = 1; });
