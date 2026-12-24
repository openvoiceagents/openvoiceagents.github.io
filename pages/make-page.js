(() => {
  'use strict';
  const L = VoiceAgentCards, $ = (id) => document.getElementById(id);
  const canvas = $('card'), x = canvas.getContext('2d');
  const FIELDS = ['prompt', 'name', 'line', 'brain', 'voice', 'voiceType', 'stt'];

  let lineage = { root: null, parent: null, generation: 1 };
  let view = null, run = 0;

  const read = () => ({
    ...Object.fromEntries(FIELDS.map((f) => [f, $(f).value])), prompt: L.plain($('prompt').value),
  });
  function fill(c) {
    FIELDS.forEach((f) => { $(f).value = c[f] || ''; });
  }

  // Short fields stop at the limit. A long prompt is never cut silently; it shows an error instead.
  Object.entries(L.LIMITS).forEach(([f, max]) => { if (f !== 'prompt') $(f).maxLength = max; });
  function count(c) {
    for (const [f, max] of Object.entries(L.LIMITS)) {
      const n = c[f].length, el = $(`${f}-count`);
      el.textContent = `${n.toLocaleString()}/${max.toLocaleString()}`;
      el.className = 'count' + (n > max ? ' over' : n === max ? ' full' : '');
    }
  }

  const MESSAGES = {
    empty: () => ['', 'Paste a prompt to make your card.'],
    genesis: () => ['Genesis.', 'One of the first 144. Change its brain or voice for a sibling, or its prompt for a child.'],
    founder: () => ['New family.', 'This card starts its own family.'],
    same: (p) => ['Ready to evolve.', `Change the brain or voice for a sibling, or the prompt for a child of ${p.name || 'this card'}.`],
    version: (p, n) => ['Small edit.', `${n} of ${L.MIN_WORDS} changed words. For now this is still ${p.name || 'the same card'}.`],
    sibling: (p) => ['Sibling.', `Same DNA as ${p.name || 'its parent'}, expressed by a different stack.`],
    child: (p, n) => ['Child.', `${n} changed words. A new generation of ${p.name || 'its parent'}'s family.`],
  };

  async function update() {
    const id = ++run, c = read();
    const empty = !L.words(c.prompt).length;
    const [dna, print] = await Promise.all([L.dnaPrint(c.prompt), L.cardPrint(c)]);
    if (id !== run) return;
    // A prompt that is already Genesis DNA joins that family instead of starting a new one.
    const match = GENESIS.find((g) => g.dna === dna);
    if (!lineage.parent && match) lineage = { root: dna, parent: { ...match, prompt: c.prompt }, generation: 1 };
    const { parent } = lineage;
    const rel = parent && !empty ? L.relation(parent, c) : null;
    const child = rel && rel.kind === 'child';
    const parentDna = parent ? await L.dnaPrint(parent.prompt) : null;
    const rootDna = lineage.root || dna;
    // Small edits keep the parent's DNA until they are big enough to be a child.
    const shownDna = rel && !child ? parentDna : dna;

    const genesis = GENESIS.some((g) => g.print === print);
    const record = CardBox.known().find((r) => r.print === print && r.card.name === L.label(c.name));
    const kind = empty ? 'empty' : genesis ? 'genesis' : rel ? rel.kind : 'founder';
    const next = await CardUi.view({ c, dna: shownDna, root: rootDna, parentDna: child ? parentDna : null, kind, genesis, minter: record && record.minter,
      tag: match ? `${match.lang} / ${match.area}` : '', generation: lineage.generation + (child ? 1 : 0) });
    if (id !== run) return;
    view = next;
    const [head, body] = MESSAGES[kind](parent || {}, rel ? rel.changed : 0);
    const b = document.createElement('b'); b.textContent = head;
    $('relation').replaceChildren(b, ` ${body}`);
    $('print').textContent = empty ? 'none yet' : print;
    const found = L.findSecrets(c.prompt), over = L.overLimit(c);
    const notes = [];
    if (over.includes('prompt')) notes.push(`This prompt is ${(c.prompt.length - L.LIMITS.prompt).toLocaleString()} characters too long. Shorten it to make a card.`);
    if (found.length) notes.push(`This looks like it contains ${found.join(' and ')}. Remove it before you share this prompt.`);
    $('warn').hidden = !notes.length;
    $('warn').textContent = notes.join(' ');
    count(c);
    $('save').disabled = $('evolve').disabled = empty || over.length > 0;
    $('mint').disabled = empty || !!record;
    $('mint').textContent = record ? 'Minted' : 'Mint this card';
    canvas.setAttribute('aria-label', empty ? 'Empty card' : `${c.name || 'Unnamed'}, ${head} generation ${view.generation}`);
    if (CardUi.calm) paint(1);
  }

  const paint = (t) => { if (view) paintCard(x, view, t); };

  const blank = () => { lineage = { root: null, parent: null, generation: 1 }; fill({ voiceType: 'neutral' }); return update(); };
  // Loads a minted card into the form: to evolve it, or as a Genesis card to start from.
  let asking = 0;
  async function open(r, evolve) {
    const id = ++asking;
    try {
      const full = await CardBox.full(r);
      if (id !== asking) return;
      lineage = evolve ? { root: full.root, parent: full.card, generation: full.generation } : { root: null, parent: null, generation: 1 };
      fill(full.card); await update();
    } catch (e) { if (id !== asking) return; await blank(); $('warn').textContent = e.message; $('warn').hidden = false; }
  }
  const minted = (g) => MINTED.find((r) => r.print === g.print);
  ['hi-healthcare', 'en-home-services', 'es-healthcare'].forEach((id) => {
    const g = GENESIS.find((c) => c.id === id), b = CardUi.el('button', g.name);
    if (!minted(g)) return;
    b.type = 'button'; b.onclick = () => open(minted(g));
    document.querySelector('.starters').append(b);
  });
  $('form').addEventListener('input', () => { asking++; update(); });
  $('form').addEventListener('submit', (e) => e.preventDefault());

  $('evolve').onclick = async () => {
    const c = read(), rel = lineage.parent && L.relation(lineage.parent, c);
    // A small edit is not a card yet, so it cannot become a parent.
    if (!rel || rel.kind === 'child' || rel.kind === 'sibling') {
      lineage = {
        root: lineage.root || (await L.dnaPrint(c.prompt)), parent: c,
        generation: lineage.generation + (rel && rel.kind === 'child' ? 1 : 0),
      };
    }
    await update();
    $('prompt').focus();
  };
  $('fresh').onclick = () => { asking++; blank(); $('prompt').focus(); };
  $('save').onclick = () => canvas.toBlob((blob) => {
    CardUi.save((L.tidy(read().name).replace(/[^\p{L}\p{M}\p{N}]+/gu, '-') || 'voice-agent-card') + '.png', blob);
  });

  globalThis.CardMaker = { read, update, get kind() { return view && view.kind; }, get parent() { return lineage.parent; } };

  const asked = new URLSearchParams(location.search), from = (asked.get('from') || '').toLowerCase();
  const parent = /^[0-9a-f]{6,64}$/.test(from) && CardBox.known().find((r) => r.print.startsWith(from));
  const start = parent || minted(GENESIS.find((c) => c.id === asked.get('card')) || GENESIS[0]);
  if (start) open(start, !!parent); else blank();
  CardUi.settle();
  CardUi.animate(paint);
})();
