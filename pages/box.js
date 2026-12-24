// What this browser keeps: your signing key and the cards you minted here. Nothing is sent anywhere.
(() => {
  'use strict';
  const L = VoiceAgentCards, M = CardMint, R = CardRules, KEY = 'voice-agent-card-key', MINE = 'voice-agent-card-mints', OPENED = 'voice-agent-card-opened';
  const read = (k, none) => { try { return JSON.parse(localStorage.getItem(k)) || none; } catch { return none; } };
  // Cards are read many times while a page draws, so parse them again only when they changed.
  const parsed = new Map();
  function cards(k) {
    const text = localStorage.getItem(k), had = parsed.get(k);
    if (had && had.text === text) return had.list;
    const all = read(k, []), list = Array.isArray(all) ? all.filter((r) => !M.shape(r).length) : [];
    parsed.set(k, { text, list });
    return list;
  }
  // A card's own check never changes, so do it once per page. The whole record is the key: change anything and it is checked again.
  const checked = new Map();
  async function checkOnce(x, parent) {
    const id = await L.sha(JSON.stringify([x, parent]));
    if (!checked.has(id)) checked.set(id, await R.check(x, parent));
    return checked.get(id);
  }
  const write = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); }
    catch { throw new Error('This browser has no room left for cards. Download the ones you need, then remove some.'); }
  };
  const mine = () => cards(MINE), opened = () => cards(OPENED), whole = new Map();
  // Browsers do not let a page opened straight from a folder read other files.
  const LOST = globalThis.location && location.protocol === 'file:' ? 'Cards load only from a web address. In this folder, run: node cli.js open'
    : 'The card could not be loaded, so it was not checked. Try again.';
  async function fetchRecord(r) {
    let f;
    try {
      const res = await fetch(`minted/${r.file}`);
      if (!res.ok) throw 0;
      f = await res.json();
    } catch { throw Object.assign(new Error(LOST), { away: true }); }
    if (f.print !== r.print || await L.sha(f.sig) !== r.seal || Object.keys(r.card).some((k) => f.card[k] !== r.card[k])) throw new Error('Its record is not the one on the list.');
    return f;
  }
  globalThis.CardBox = {
    key: () => read(KEY, null),
    setKey: (k) => write(KEY, k),
    forgetKey: () => localStorage.removeItem(KEY),
    mine,
    keep: (r) => write(MINE, [...mine().filter((x) => x.print !== r.print), r]),
    opened,
    // Opens a card file from anyone, with its family. It needs no list and nobody's permission.
    async open(data) {
      const { card, fresh, updated } = await R.fromFile(data, await CardBox.withPrompts());
      if (fresh.length) write(OPENED, [...opened(), ...fresh]);
      updated.forEach(CardBox.update);
      return card;
    },
    // Forgets an opened card and every opened card made from it, unless a card minted here still needs one of them.
    // Returns the fingerprints that went.
    close(r) {
      const gone = new Set([r.print]);
      for (let n = 0; n !== gone.size;) { n = gone.size; opened().forEach((x) => gone.has(x.parent) && gone.add(x.print)); }
      if (mine().some((x) => gone.has(x.parent))) throw new Error('A card you minted was made from this one, so it has to stay.');
      write(OPENED, opened().filter((x) => !gone.has(x.print)));
      return gone;
    },
    // Updates a card kept in this browser, such as when its Bitcoin proof arrives.
    update(r) { for (const [k, all] of [[MINE, mine()], [OPENED, opened()]]) if (all.some((x) => x.print === r.print)) write(k, all.map((x) => (x.print === r.print ? r : x))); },
    // Where a card comes from: the public list, this browser, or a file.
    source: (r) => (MINTED.some((x) => x.print === r.print) ? 'list' : mine().some((x) => x.print === r.print) ? 'mine' : 'opened'),
    WHERE: { list: 'On the public list.', mine: 'Minted in this browser. Send its file to let others open and evolve it.', opened: 'Opened from a file. Not on this copy\'s list.' },
    // The public list first, then cards opened from files, then cards minted here.
    known() {
      const on = new Set();
      return [...MINTED, ...opened(), ...mine()].filter((r) => !on.has(r.print) && on.add(r.print));
    },
    // The list carries no prompts or signatures. This fetches a card's whole signed record and makes sure it is the listed one.
    async full(r) {
      if (r.sig) return r;
      if (!whole.has(r.print)) whole.set(r.print, fetchRecord(r).catch((e) => { whole.delete(r.print); throw e; }));
      return whole.get(r.print);
    },
    // The same record without fetching anything, from a prompt already in hand, such as a scanned one. Needs minted-signatures.js.
    rebuild({ file, seal, ...r }, prompt) {
      const at = globalThis.MINTED_SIGNATURES && MINTED_SIGNATURES.sigs[r.print];
      return at ? { ...r, card: { ...r.card, prompt }, key: MINTED_SIGNATURES.keys[at[0]], sig: at[1], proofs: [] } : null;
    },
    // Every known card with its prompt, for comparing a new card with all of them.
    withPrompts: () => Promise.all(CardBox.known().map(CardBox.full)),
    async listed(r) { const m = MINTED.find((x) => x.print === r.print); return !!m && (m === r || m.seal === await L.sha(r.sig || '')); },
    find: (print) => CardBox.known().find((r) => r.print === print) || null,
    // Every card on the list has a page of its own. Any other card opens in the shared one.
    pageOf: (r) => (CardBox.source(r) === 'list' ? `cards/${L.page(r)}.html` : `card.html?id=${r.print.slice(0, 12)}`),
    // A card is only as good as its ancestors, so check every one back to the start of the family.
    // Returns what is wrong. Throws if a record could not be loaded: that card is not checked, which is not the same as not valid.
    async verify(r) {
      const seen = new Set();
      try {
        for (let x = await CardBox.full(r), first = true; x; first = false) {
          if (seen.has(x.print)) return ['Its family runs in a circle.'];
          seen.add(x.print);
          const up = x.parent && CardBox.find(x.parent), parent = up ? await CardBox.full(up) : null, bad = await checkOnce(x, parent);
          if (bad.length) return first ? bad : [`Its ancestor ${(x.card && x.card.name) || 'card'} is not valid.`];
          x = parent;
        }
      } catch (e) { if (e.away) throw e; return [e.message]; }
      return [];
    },
    // The Genesis ring needs a place on the public list, not just a matching prompt.
    async view(r) {
      return CardUi.view({ c: r.card, dna: r.dna, root: r.root, parentDna: r.kind === 'child' ? CardBox.find(r.parent).dna : null, kind: r.kind,
        genesis: await CardBox.listed(r) && await R.isGenesis(r), minter: r.minter, generation: r.generation });
    },
    async bitcoin(r) {
      try {
        const record = await M.upgrade(r), t = await M.time(record);
        return { record, text: t.state === 'proven' ? `Existed by ${new Date(t.time * 1000).toLocaleString()}, Bitcoin block ${t.height.toLocaleString()}.`
          : t.state === 'waiting' ? 'Stamped. Waiting for Bitcoin to confirm it, usually a few hours.' : t.why };
      } catch { return { record: r, text: 'The check could not finish. Try again in a minute.' }; }
    },
    async parseKey(text) {
      const k = JSON.parse(text);
      if (!k || M.unb64(String(k.seed)).length !== 32) throw new Error('not a key');
      return { type: 'voice-agent-card-key', seed: k.seed, minter: String(k.minter || '') };
    },
    // Saves a card file with its whole family inside.
    async share(r) {
      const cards = new Map([[r.print, r]]);
      for (let x = r; x.parent;) {
        const up = CardBox.find(x.parent);
        if (!up || cards.has(up.print)) break;
        cards.set(up.print, x = await CardBox.full(up));
      }
      CardBox.download(CardBox.fileName(r), R.toFile(r, (print) => cards.get(print)));
    },
    download: (name, data) => CardUi.save(name, new Blob([JSON.stringify(data, null, 1) + '\n'], { type: 'application/json' })),
    fileName: (r) => `${r.card.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'card'}.card.json`,
  };
})();
