// Minting: sign a card, stamp the time, and check both. Runs in the browser and in Node.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  if (node) { root.VoiceAgentCards ||= require('./card.js'); if (!root.mlDsa65) require('../vendor/noble.js'); }
  const L = root.VoiceAgentCards, DSA = root.mlDsa65;
  const SPEC = 'voice-agent-card/0.1';
  // Plain letters and numbers only, so nobody can copy a name with look-alike letters from another alphabet.
  const MINTER = /^[A-Za-z][A-Za-z0-9]{2,23}$/;
  const CARD = ['name', 'line', 'prompt', 'brain', 'voice', 'voiceType', 'stt'];
  const SIGNED = ['spec', 'design', 'card', 'print', 'dna', 'root', 'parent', 'kind', 'generation', 'minter', 'key'];

  // ---- bytes
  const utf8 = (s) => new TextEncoder().encode(s);
  const hex = (b) => [...b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
  const join = (...parts) => Uint8Array.from(parts.flatMap((p) => [...p]));
  const b64 = (b) => { let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const digest = async (name, b) => new Uint8Array(await root.crypto.subtle.digest(name, b));
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

  // ---- the signed record. Field order is fixed, so everyone signs and checks the same bytes.
  const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
  const message = (r) => utf8(SPEC + '\n' + JSON.stringify({ ...pick(r, SIGNED), card: pick(r.card, CARD) }));
  // The signature is inside the stamped value, so the time covers who signed as well as what.
  const stampedValue = (r) => digest('SHA-256', join(message(r), utf8('\n'), utf8(r.sig)));
  // The full print decides who someone is. The short ID is only for people to read: it could be matched by brute force.
  const keyPrint = async (key) => hex(await digest('SHA-256', unb64(key)));
  const keyId = async (key) => (await keyPrint(key)).slice(0, 12);
  const newSeed = () => b64(root.crypto.getRandomValues(new Uint8Array(32)));

  const clean = (c) => ({
    ...Object.fromEntries(['name', 'line', 'brain', 'voice', 'stt'].map((f) => [f, L.label(c[f])])),
    prompt: L.plain(c.prompt), voiceType: c.voiceType,
  });

  // Every reason a card cannot be minted, in words a person can act on.
  function cardProblems(c, minter) {
    const out = [], over = L.overLimit(c), found = L.findSecrets([c.prompt, c.name, c.line, minter].join('\n'));
    if (!L.words(c.prompt).length) out.push('Add a prompt.');
    if (!c.name) out.push('Give the card a name.');
    if (!c.brain || !c.voice) out.push('Choose a brain and a voice. A card is one prompt, one brain and one voice.');
    if (!Object.hasOwn(L.COLORS, c.voiceType)) out.push('Choose a voice type.');
    if (over.length) out.push(`Too long: ${over.join(', ')}.`);
    if (found.length) out.push(`Remove ${found.join(' and ')}. A minted card is public.`);
    if (!MINTER.test(L.label(minter))) out.push('The minter name needs 3 to 24 letters or numbers, starting with a letter. No spaces.');
    return out;
  }

  // Where the card sits in its family follows from the parent. Nobody gets to claim it.
  async function family(card, parent) {
    const dna = await L.dnaPrint(card.prompt);
    if (!parent) return { dna, root: dna, parent: null, kind: 'founder', generation: 1 };
    const { kind, changed } = L.relation(parent.card, card);
    if (kind !== 'child' && kind !== 'sibling') throw new Error(kind === 'same' ? 'This is the same card as its parent.' : `Only ${changed} of ${L.MIN_WORDS} changed words. A small edit is not a new card.`);
    return { dna, root: parent.root, parent: parent.print, kind, generation: parent.generation + (kind === 'child' ? 1 : 0) };
  }

  async function sign(input, { seed, minter, parent = null }) {
    const card = clean(input), problems = cardProblems(card, minter);
    if (problems.length) throw new Error(problems.join(' '));
    const { secretKey, publicKey } = DSA.keygen(unb64(seed));
    const r = { spec: SPEC, design: L.DESIGN, card, print: await L.cardPrint(card), ...(await family(card, parent)), minter: L.label(minter), key: b64(publicKey) };
    r.sig = b64(DSA.sign(message(r), secretKey));
    r.proofs = [];
    return r;
  }

  // A record is a stranger's file. Its shape and size are checked before anything else reads it,
  // so a huge or odd one is turned away at once. Never repeat its own text here: it may be written to fool the reader.
  const PRINT = /^[0-9a-f]{64}$/, SIG = 4412, KEY = 2604;
  const plainObject = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const text = (v, max) => typeof v === 'string' && v.length <= max;
  // One signature has one spelling, so nobody can pass on a second version of the same card.
  const code = (v, size) => { try { return text(v, size) && v.length === size && b64(unb64(v)) === v; } catch { return false; } };
  function shape(r) {
    if (!plainObject(r) || r.spec !== SPEC || !plainObject(r.card)) return ['This is not a Voice Agent Card record.'];
    if (Object.keys(r).some((k) => ![...SIGNED, 'sig', 'proofs'].includes(k)) || Object.keys(r.card).some((k) => !CARD.includes(k))) return ['It has extra fields that are not part of a card.'];
    if (CARD.some((f) => !text(r.card[f], L.LIMITS[f] || 24)) || !text(r.minter, 24) || !text(r.kind, 24)) return ['Its text is too long or not text.'];
    if (L.plain(r.card.prompt) !== r.card.prompt) return ['The prompt has hidden characters, so it is not in its standard form.'];
    if (![r.print, r.dna, r.root].every((p) => text(p, 64) && PRINT.test(p)) || !(r.parent === null || (text(r.parent, 64) && PRINT.test(r.parent))) || !Number.isInteger(r.generation)) return ['Its family details are wrong.'];
    if (!code(r.sig, SIG) || !code(r.key, KEY)) return ['The signature is not valid.'];
    if (!Array.isArray(r.proofs) || r.proofs.length > 8 || r.proofs.some((p) => !text(p, 20000))) return ['Its timestamps are not in the standard form.'];
    return [];
  }

  // Checks everything the record can prove by itself, plus its place under the parent.
  async function check(r, parent = null) {
    const bad = shape(r);
    if (bad.length) return bad;
    try {
      if (r.design !== L.DESIGN) bad.push('Its design version is unknown.');
      bad.push(...cardProblems(r.card, r.minter));
      if (JSON.stringify(pick(clean(r.card), CARD)) !== JSON.stringify(pick(r.card, CARD)) || L.label(r.minter) !== r.minter) bad.push('The card text is not in its standard form.');
      if (r.print !== await L.cardPrint(r.card)) bad.push('The fingerprint does not match the card.');
      if (r.parent && (!parent || parent.print !== r.parent)) bad.push('Its parent is not on the list.');
      else {
        const f = await family(r.card, r.parent ? parent : null);
        if (Object.keys(f).some((k) => f[k] !== r[k])) bad.push('Its family details are wrong.');
      }
      if (!DSA.verify(unb64(r.sig), message(r), unb64(r.key))) bad.push('The signature is not valid.');
    } catch (e) { bad.push(`It could not be checked: ${e.message}`); }
    return bad;
  }

  // ---- OpenTimestamps: the standard .ots format, https://opentimestamps.org
  const MAGIC = join([0], utf8('OpenTimestamps'), [0, 0], utf8('Proof'), unhex('00bf89e2e884e89294'));
  const PENDING = '83dfe30d2ef90c8e', BITCOIN = '0588960d73d71901';
  const CALENDARS = ['https://a.pool.opentimestamps.org', 'https://b.pool.opentimestamps.org', 'https://a.pool.eternitywall.com'];
  // A record is a stranger's file. Only ever call timestamp servers we know.
  const KNOWN = /^https:\/\/(\w+\.btc\.calendar\.opentimestamps\.org|\w+\.calendar\.eternitywall\.com)$/;
  const HASHES = { 0x02: (b) => digest('SHA-1', b), 0x03: (b) => root.ripemd160(b), 0x08: (b) => digest('SHA-256', b) };

  const varint = (n) => { const o = []; do { o.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
  const varbytes = (b) => join(varint(b.length), b);
  function reader(b) {
    let i = 0;
    const take = (n) => { if (i + n > b.length) throw new Error('cut short'); return b.slice(i, (i += n)); };
    const int = () => { let v = 0, m = 1, c; do { [c] = take(1); v += (c & 127) * m; m *= 128; if (m > 2 ** 49) throw new Error('number too big'); } while (c & 128); return v; };
    const blob = (max) => { const n = int(); if (n > max) throw new Error('field too big'); return take(n); };
    // A real proof has about 100 steps and one or two ends. Far bigger ones only waste time and send needless requests.
    let steps = 0, ends = 0;
    const step = (end) => { if (++steps > 1000 || (end && ++ends > 8)) throw new Error('too many steps'); };
    return { take, int, blob, step, done: () => i === b.length };
  }
  // A proof is a tree: each step changes the value, each leaf says who saw the result.
  async function readTree(r, value, depth = 0) {
    if (depth > 256) throw new Error('too deep');
    const items = [];
    for (let more = true; more;) {
      let [tag] = r.take(1);
      more = tag === 0xff;
      if (more) [tag] = r.take(1);
      r.step(tag === 0);
      if (tag === 0) {
        const kind = hex(r.take(8)), body = r.blob(8192), p = reader(body);
        items.push({ kind, body, value, ...(kind === PENDING ? { url: new TextDecoder().decode(p.blob(1000)) } : kind === BITCOIN ? { height: p.int() } : {}) });
      } else {
        const arg = tag === 0xf0 || tag === 0xf1 ? r.blob(4096) : null;
        if (!arg && !HASHES[tag]) throw new Error(`unknown step ${tag}`);
        const next = tag === 0xf0 ? join(value, arg) : tag === 0xf1 ? join(arg, value) : await HASHES[tag](value);
        if (next.length > 4096) throw new Error('value too big');
        items.push({ tag, arg, tree: await readTree(r, next, depth + 1) });
      }
    }
    return { value, items };
  }
  const writeTree = (t) => join(...t.items.map((it, i) => join(i < t.items.length - 1 ? [0xff] : [],
    it.kind ? join([0], unhex(it.kind), varbytes(it.body)) : join([it.tag], it.arg ? varbytes(it.arg) : [], writeTree(it.tree)))));
  const leaves = (t) => t.items.flatMap((it) => it.kind ? [{ it, t }] : leaves(it.tree));

  async function readOts(bytes) {
    const r = reader(bytes);
    if (!same(r.take(MAGIC.length), MAGIC) || r.int() !== 1 || r.take(1)[0] !== 8) throw new Error('not a SHA-256 .ots proof');
    const value = r.take(32), tree = await readTree(r, value);
    if (!r.done()) throw new Error('extra data');
    return { value, tree };
  }
  const writeOts = ({ value, tree }) => join(MAGIC, [1, 8], value, writeTree(tree));

  async function get(url, opts = {}) {
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Object.assign(new Error(`${new URL(url).host} answered ${res.status}`), { status: res.status });
    return res;
  }
  // Many cards can share one stamp, the way OpenTimestamps does it: hash them in pairs up to a single value.
  // Each card keeps its own steps to that value, so its proof stands alone.
  async function pairUp(values) {
    const steps = values.map(() => []);
    let level = values.map((value, i) => ({ value, cards: [i] }));
    while (level.length > 1) {
      const next = [];
      for (let i = 0; i < level.length; i += 2) {
        const [a, b] = [level[i], level[i + 1]];
        if (!b) { next.push(a); continue; }
        for (const c of a.cards) steps[c].push([0xf0, b.value], [0x08, null]);
        for (const c of b.cards) steps[c].push([0xf1, a.value], [0x08, null]);
        next.push({ value: await digest('SHA-256', join(a.value, b.value)), cards: [...a.cards, ...b.cards] });
      }
      level = next;
    }
    return { value: level[0].value, steps };
  }

  // Sends only a 32-byte hash. The timestamp servers never see the cards.
  const stamp = async (record) => (await stampAll([record]))[0];
  async function stampAll(records) {
    const values = await Promise.all(records.map(stampedValue)), { value, steps } = await pairUp(values);
    const got = await Promise.allSettled(CALENDARS.map(async (c) => {
      const res = await get(`${c}/digest`, { method: 'POST', body: value, headers: { Accept: 'application/vnd.opentimestamps.v1' } });
      const r = reader(new Uint8Array(await res.arrayBuffer())), tree = await readTree(r, value);
      if (!r.done()) throw new Error('extra data');
      return tree;
    }));
    const trees = got.filter((g) => g.status === 'fulfilled').map((g) => g.value);
    if (!trees.length) throw new Error('No timestamp server answered. Try again in a minute.');
    return records.map((record, i) => ({
      ...record,
      proofs: trees.map((tree) => b64(writeOts({ value: values[i], tree: steps[i].reduceRight((t, [tag, arg]) => ({ items: [{ tag, arg, tree: t }] }), tree) }))),
    }));
  }

  // Asks the timestamp servers whether Bitcoin has the stamp yet. It takes a few hours.
  const askServer = async (url) => new Uint8Array(await (await get(url)).arrayBuffer());
  async function upgrade(record, ask = askServer) {
    const proofs = await Promise.all(record.proofs.map(async (p) => {
      let o;
      try { o = await readOts(unb64(p)); } catch { return p; }
      for (const { it, t } of leaves(o.tree)) {
        if (it.kind !== PENDING || !KNOWN.test(it.url)) continue;
        try {
          const r = reader(await ask(`${it.url}/timestamp/${hex(it.value)}`));
          const more = await readTree(r, it.value);
          if (leaves(more).some((l) => l.it.kind === BITCOIN)) t.items.splice(t.items.indexOf(it), 1, ...more.items);
        } catch { /* not ready, or the server is away: keep the proof we have */ }
      }
      return b64(writeOts(o));
    }));
    return { ...record, proofs };
  }

  // If one explorer is away, the next is asked.
  const EXPLORERS = ['https://blockstream.info/api', 'https://btcscan.org/api', 'https://mempool.space/api'];
  async function explorerBlock(height) {
    let last;
    for (const base of EXPLORERS) {
      try {
        const hash = (await (await get(`${base}/block-height/${height}`)).text()).trim();
        if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('bad block');
        return await (await get(`${base}/block/${hash}`)).json();
      } catch (e) { last = e; }
    }
    throw last;
  }
  // Returns { state: 'proven', height, time } | { state: 'waiting' } | { state: 'bad', why }.
  // It trusts the block explorer for the block itself. For full proof, check the .ots with your own Bitcoin node.
  async function time(record, block = explorerBlock) {
    const got = await stamps(record);
    let { why } = got;
    // Oldest first, so the first one that fits is the answer. A made-up block number is always newer than the real ones.
    for (const { height, value } of got.blocks.slice(0, 16)) {
      try {
        const b = await block(height);
        if (b.merkle_root === hex(value.slice().reverse())) return { state: 'proven', height, time: b.timestamp };
        why = `Bitcoin block ${height} does not contain this timestamp.`;
      } catch (e) { why = `The timestamp could not be read: ${e.message}`; break; }
    }
    return got.waiting ? { state: 'waiting' } : { state: 'bad', why };
  }
  // What a record's proofs say, read without the internet. They are not signed, so this is a claim until time() checks it.
  async function stamps(record) {
    const value = await stampedValue(record), blocks = new Map();
    let waiting = false, why = 'It has no timestamp.';
    for (const p of record.proofs || []) {
      try {
        const o = await readOts(unb64(p));
        if (!same(o.value, value)) { why = 'The timestamp belongs to a different card.'; continue; }
        for (const { it } of leaves(o.tree)) {
          if (it.kind === PENDING && KNOWN.test(it.url)) waiting = true;
          else if (it.kind === BITCOIN && it.height > 0 && it.height < 1e7) blocks.set(`${it.height} ${hex(it.value)}`, { height: it.height, value: it.value });
          else why = 'It names a timestamp server that is not known.';
        }
      } catch (e) { why = `The timestamp could not be read: ${e.message}`; }
    }
    return { waiting, why, blocks: [...blocks.values()].sort((a, b) => a.height - b.height) };
  }

  const api = { SPEC, clean, cardProblems, newSeed, keyPrint, keyId, sign, shape, check, stamps, stamp, stampAll, askServer, upgrade, time, stampedValue, message, readOts, writeOts, leaves, KNOWN, explorerBlock, b64, unb64, hex };
  root.CardMint = api;
  if (node) module.exports = api;
})(globalThis);
