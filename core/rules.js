// The rules for joining the public list. Runs in the browser and in Node.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  if (node) { root.CardMint ||= require('./mint.js'); root.GENESIS ||= require('../data/genesis.js'); }
  const L = root.VoiceAgentCards, M = root.CardMint;
  // Full SHA-256 prints of the founders' public signing keys. Safe to publish. Only these can mint a Genesis card.
  // Until one is added here, no Genesis card can be minted, and neither can its siblings or children.
  const FOUNDERS = ['8d2470298766bed0c0c576559d2238f59e0ff71d74bedcd8ab84ab7c4e2d4a63'];

  // These names belong to the founders' keys, in any mix of capitals. Anyone can type a name; only the key proves it.
  const RESERVED = ['amitb'];

  // Everything a card must pass on its own, on any page and in any list.
  async function check(r, parent = null, founders = FOUNDERS) {
    const bad = await M.check(r, parent);
    if (!bad.length && RESERVED.includes(r.minter.toLowerCase()) && !founders.includes(await M.keyPrint(r.key))) bad.push(`The name ${r.minter} belongs to a founder, and this card was not signed with their key.`);
    return bad;
  }

  let genesis;
  const genesisPrints = () => (genesis ||= new Map(root.GENESIS.map((g) => [g.print, g])));
  const isGenesis = async (r) => genesisPrints().has(r.print);

  // Every card on the list needs its prompt, so close copies can be found.
  // Reasons a record cannot join a list. An empty answer means it can.
  // ponytail: compares with every card, fine for thousands; needs a similarity index for millions.
  async function joinProblems(r, list, founders = FOUNDERS) {
    const parent = r && r.parent ? list.find((x) => x.print === r.parent) : null;
    const bad = await check(r, parent, founders);
    if (bad.length) return bad;
    if (list.some((x) => x.print === r.print)) return ['This card is already minted.'];
    const gen = genesisPrints();
    if (gen.has(r.print)) {
      if (!founders.includes(await M.keyPrint(r.key))) return ['This is a Genesis card. Only the founders can mint it.'];
      const g = gen.get(r.print);
      if (['name', 'line', 'voiceType'].some((f) => r.card[f] !== g[f]) || r.parent) return ['It does not match the Genesis card.'];
      return [];
    }
    // A close copy must join the family it came from, not pose as something new.
    const minted = new Set(list.map((x) => x.print));
    const others = list.map((x) => ({ card: x.card, name: x.card.name, print: x.print, root: x.root })).concat([...gen].filter(([p]) => !minted.has(p)).map(([, g]) => ({ card: g, name: g.name })));
    const fromParent = parent ? L.kept(parent.card.prompt, r.card.prompt) : 0;
    for (const o of others) {
      const { kind } = L.relation(o.card, r.card);
      // Adding a few words to someone's prompt makes a child of it, never a new family.
      if (kind === 'child' && o.root !== r.root) {
        const still = L.kept(o.card.prompt, r.card.prompt);
        if (still >= 0.9 && still > fromParent) return [`It keeps ${Math.floor(still * 100)}% of ${o.name}. Start from that card instead.`];
      }
      if (kind === 'child') continue;
      if (kind === 'sibling' && r.kind === 'sibling' && o.root === r.root) continue;
      if (kind === 'sibling' && r.kind === 'child' && o.root === r.root) return [`It has the same prompt as ${o.name}. Mint it as a sibling of that card.`];
      return [`It is too close to ${o.name}. Start from that card instead.`];
    }
    return [];
  }

  // A card file. A card with no parent is just its record. A sibling or child brings every ancestor, oldest first,
  // so it can be checked and evolved anywhere, whatever list that copy keeps.
  const FAMILY = 'voice-agent-card-family/0.1', MOST = 100;
  function toFile(r, find) {
    const cards = [r];
    while (cards[0].parent) {
      const up = find(cards[0].parent);
      if (!up || cards.length >= MOST) throw new Error('Its family could not be put together.');
      cards.unshift(up);
    }
    return cards.length > 1 ? { spec: FAMILY, cards } : r;
  }
  // Opens a card file against the cards already known here. Nothing in it is trusted until it passes every check.
  // Returns the card, the cards that are new here in the order they can be added, and known cards that gained a time proof.
  // Throws in plain words.
  async function fromFile(data, list, founders = FOUNDERS) {
    const cards = data && data.spec === FAMILY ? data.cards : [data];
    if (!Array.isArray(cards) || !cards.length || cards.length > MOST || cards.some((r) => !r || !r.card)) throw new Error('That file is not a card.');
    for (const r of cards) { const [odd] = M.shape(r); if (odd) throw new Error(`Not valid. ${odd}`); }
    if (cards.some((r, i) => i && r.parent !== cards[i - 1].print)) throw new Error('Not valid. Its family is not in order.');
    const all = [...list], fresh = [], updated = [];
    for (const r of cards) {
      const known = all.find((x) => x.print === r.print), last = r === cards[cards.length - 1];
      // The very same card is fine. A changed copy with a borrowed signature is not, so compare everything that was signed.
      if (known && known.sig === r.sig && String(M.message(known)) === String(M.message(r))) {
        // Proofs are not signed, so someone passing a card on could have spoiled them. Keep every one that fits this card.
        const extra = [];
        for (const p of r.proofs) if (!(known.proofs || []).includes(p)) { const t = await M.stamps({ ...r, proofs: [p] }); if (t.waiting || t.blocks.length) extra.push(p); }
        if (extra.length) { const better = { ...known, proofs: [...extra, ...known.proofs || []].slice(0, 8) }; updated.push(better); all[all.indexOf(known)] = better; }
        continue;
      }
      const bad = known ? await check(r, all.find((x) => x.print === r.parent), founders) : await joinProblems(r, all, founders);
      if (bad.length) throw new Error(`Not valid. ${last ? '' : `Its ancestor ${L.label(r.card.name) || 'card'}: `}${bad.join(' ')}`);
      // Two people can mint the same card. An ancestor known here already does the same job.
      if (known && last) throw new Error(`The same card is already here, first minted by ${known.minter}. The earliest Bitcoin time decides who was first.`);
      if (!known) { all.push(r); fresh.push(r); }
    }
    return { card: all.find((x) => x.print === cards[cards.length - 1].print), fresh, updated };
  }

  const api = { FOUNDERS, check, isGenesis, joinProblems, toFile, fromFile };
  root.CardRules = api;
  if (node) module.exports = api;
})(globalThis);
