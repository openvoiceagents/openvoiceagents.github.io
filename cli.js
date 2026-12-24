#!/usr/bin/env node
// Voice Agent Cards from the command line. Run it with no arguments to see what it can do.
const fs = require('node:fs'), http = require('node:http'), os = require('node:os'), path = require('node:path');
const { parseArgs } = require('node:util');
const L = require('./core/card.js'), M = require('./core/mint.js'), R = require('./core/rules.js'), List = require('./list.js');
const G = require('./data/genesis.js');

const HELP = `Voice Agent Cards

  open [--port 8144]         open the site on this computer
  list [words]               find cards, such as: list hindi banking
  show <card>                a card's brain, voice, family and proof
  prompt <card>              print only the prompt, ready to save to a file
  check <card file>          check a card someone sent you
  draft <options>            check a card you are writing. Sends and saves nothing
  mint <options>             sign your card, stamp it in Bitcoin and save its file

  <card> is the first 6 or more characters of its fingerprint, or a Genesis id such as en-travel.

Options for draft and mint:
  --from <card>              the card you are evolving, or a card file someone sent you.
                             Leave it out to start a new family
  --prompt <file>            a text file with the prompt
  --name, --line, --brain, --voice, --stt
  --type <voice type>        ${Object.keys(L.COLORS).join(', ')}
  --minter <your name>       for mint only: 3 to 24 letters or numbers, starting with a letter
`;
// Your own key, kept in your home folder. The founder key is a different file and is never used here.
const KEY = path.join(os.homedir(), 'voice-agent-card-key.json');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', wasm: 'application/wasm', md: 'text/plain', txt: 'text/plain' };
// Cards and files come from strangers. Never let one move the cursor, clear the screen or hide text in the terminal.
const print = (t) => console.log(L.plain(t));
const genesisId = (r) => (G.find((g) => g.print === r.print) || {}).id || '';

function find(list, id = '') {
  const g = G.find((x) => x.id === id), hits = list.filter((r) => (g ? r.print === g.print : /^[0-9a-f]{6,64}$/i.test(id) && r.print.startsWith(id.toLowerCase())));
  if (hits.length !== 1) throw new Error(hits.length ? `${id} matches ${hits.length} cards. Use more characters.` : `No card matches "${id}". Try: list`);
  return hits[0];
}

function open(port) {
  const server = http.createServer((req, res) => {
    // Another website could point its own name at this computer to read these files. Answer only to our own names.
    if (![`localhost:${server.address().port}`, `127.0.0.1:${server.address().port}`].includes(req.headers.host)) { res.writeHead(403); return res.end('Not allowed'); }
    let file;
    try { file = path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '') || 'index.html'; } catch { file = '.'; }
    const full = path.join(__dirname, file);
    // Only this project's own files, and never hidden ones.
    const ours = full.startsWith(__dirname + path.sep) && !file.split(/[/\\]/).some((p) => p.startsWith('.'));
    if (!ours || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404); return res.end('Not found'); }
    const type = TYPES[path.extname(full).slice(1)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': /^text|json|svg/.test(type) ? `${type}; charset=utf-8` : type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' });
    fs.createReadStream(full).pipe(res);
  });
  server.on('error', (e) => fail(e.code === 'EADDRINUSE' ? new Error(`Port ${port} is in use. Try: open --port ${port + 1}`) : e));
  // Only this computer can reach it.
  server.listen(port, '127.0.0.1', () => print(`Open http://localhost:${server.address().port}\nPress Ctrl+C to stop.`));
}

const readCard = (file, list) => R.fromFile(List.readFile(file), list);

// The card to evolve: one on the list, or a file. A file's family joins the list for this run only.
async function parentOf(from, list) {
  if (!from || !fs.existsSync(from)) return from ? find(list, from) : null;
  const { card, fresh } = await readCard(from, list);
  list.push(...fresh);
  return card;
}

async function make(o, list, seed, minter) {
  const parent = await parentOf(o.from, list), base = parent ? parent.card : { voiceType: 'neutral' };
  const card = { ...base, ...Object.fromEntries(['name', 'line', 'brain', 'voice', 'stt'].filter((f) => o[f] !== undefined).map((f) => [f, o[f]])) };
  if (o.type) card.voiceType = o.type;
  // One line break at the end of a file is the editor's, not the prompt's.
  if (o.prompt) card.prompt = fs.readFileSync(o.prompt, 'utf8').replace(/\r?\n$/, '');
  const r = await M.sign(card, { seed, minter, parent }), bad = await R.joinProblems(r, list);
  if (bad.length) throw new Error(bad.join(' '));
  return r;
}
const kind = (r) => (r.kind === 'founder' ? 'a new family' : `a ${r.kind}, generation ${r.generation}`);

async function mint(o, list) {
  if (!o.minter) throw new Error('Add --minter YourName. It is public and permanent.');
  const had = fs.existsSync(KEY), key = had ? JSON.parse(fs.readFileSync(KEY, 'utf8')) : { type: 'voice-agent-card-key', seed: M.newSeed(), minter: L.label(o.minter) };
  const r = await make(o, list, key.seed, o.minter), out = path.resolve(`${r.print.slice(0, 12)}.card.json`);
  if (fs.existsSync(out)) throw new Error(`${out} already exists.`);
  print(`${r.card.name}\n${r.card.brain} + ${r.card.voice}\nThis is ${kind(r)}.\nFirst minted by ${r.minter}\n`);
  print('A minted card is public and cannot be changed. Type mint to go ahead:');
  const answer = await new Promise((ok) => { process.stdin.once('data', (d) => ok(String(d).trim())); process.stdin.once('end', () => ok('')); });
  process.stdin.pause();
  if (answer.toLowerCase() !== 'mint') return print('Nothing was minted.');
  const done = await M.stamp(r); // First, so a failure here leaves nothing behind.
  if (!had) {
    fs.writeFileSync(KEY, JSON.stringify(key, null, 1) + '\n', { mode: 0o600, flag: 'wx' });
    print(`Your signing key: ${KEY}\nKeep it private and back it up. Nobody can replace it.`);
  }
  const file = R.toFile(done, (print) => list.find((x) => x.print === print));
  fs.writeFileSync(out, JSON.stringify(file, null, 1) + '\n', { flag: 'wx' });
  print(`Minted. Its card file: ${out}\nSend it to anyone: they can check it and evolve it. No list needed.\nTo add it to this copy's list too: node list.js add "${out}"`);
}

async function main(argv) {
  const text = { type: 'string' };
  const options = Object.fromEntries(['port', 'from', 'prompt', 'name', 'line', 'brain', 'voice', 'stt', 'type', 'minter'].map((k) => [k, text]));
  const { values: o, positionals: [cmd, ...rest] } = parseArgs({ args: argv, allowPositionals: true, options: { ...options, help: { type: 'boolean', short: 'h' } } });
  if (!cmd || o.help || cmd === 'help') return print(HELP);
  if (cmd === 'open') {
    const port = Number(o.port ?? 8144);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('A port is a number up to 65535.');
    return open(port);
  }
  const list = List.load();
  if (cmd === 'list') {
    const want = rest.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
    const hits = list.filter((r) => {
      const g = G.find((x) => x.print === r.print) || {};
      const all = [r.card.name, r.card.brain, r.card.voice, r.minter, g.id, g.lang, g.area].join(' ').toLowerCase();
      return want.every((w) => all.includes(w));
    });
    for (const r of hits) print(`${r.print.slice(0, 12)}  ${genesisId(r).padEnd(18)}  ${r.card.name}`);
    return print(`${hits.length} ${hits.length === 1 ? 'card' : 'cards'}`);
  }
  if (cmd === 'prompt') return print(find(list, rest[0]).card.prompt);
  if (cmd === 'show') {
    const r = find(list, rest[0]), bad = await R.check(r, list.find((x) => x.print === r.parent));
    const rows = [
      ['Name', r.card.name], ['Line', r.card.line], ['Brain', r.card.brain], ['Voice', r.card.voice],
      ['Prompt', `${r.card.prompt.length.toLocaleString('en')} characters`],
      ['Family', `${r.root.slice(0, 6).toUpperCase()}, generation ${r.generation}`],
      ['First minted by', r.minter], ['Signing key', await M.keyPrint(r.key)], ['Fingerprint', r.print],
      ['Signature', bad.length ? `NOT VALID: ${bad.join(' ')}` : 'valid'],
    ];
    return print(rows.map(([k, v]) => `${k.padEnd(16)}${v}`).join('\n'));
  }
  if (cmd === 'check' && rest[0]) {
    const { card: r, fresh } = await readCard(rest[0], list), family = fresh.length > 1 ? ` It brings ${fresh.length - 1} of its ancestors.` : '';
    const where = fresh.length ? `Not on this copy's list.${family}` : "On this copy's list.";
    return print(`Signature valid. ${r.card.name}, first minted by ${r.minter}, key ${await M.keyPrint(r.key)}.\n${where}`);
  }
  if (cmd === 'draft') { const r = await make(o, list, M.newSeed(), 'Draft'); return print(`Ready to mint: ${r.card.name}, ${kind(r)}. Nothing was sent or saved.`); }
  if (cmd === 'mint') return mint(o, list);
  throw new Error('That command is not known or needs more. Run it with no arguments to see them all.');
}
const fail = (e) => { console.error(L.plain(e.message)); process.exitCode = 1; };
main(process.argv.slice(2)).catch(fail);
