(() => {
  'use strict';
  const M = CardMint, B = CardBox, { el } = CardUi, $ = (id) => document.getElementById(id);
  const facts = (dl, rows) => dl.append(...rows.flatMap(([k, v]) => [el('dt', k), el('dd', v)]));
  const HELP = {
    __proto__: null,
    business_name: 'Business name', customer_name: "Customer's name", call_details: 'What this call is about',
    business_facts: 'Facts the agent may use: prices, hours, policies',
    calling_hours: 'When you may call people back', current_datetime: 'Date and time now (most frameworks fill this in)', prev_call_context: 'What happened on the last call, if any',
  };
  const lost = (text) => { $('none').replaceChildren(text, ' ', Object.assign(el('a', 'See all minted cards'), { href: 'list.html' })); $('none').hidden = false; };

  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); $('said').textContent = done; }
    catch { $('prompt').select(); $('said').textContent = 'Your browser blocked copying. Select the text and copy it yourself.'; }
  }

  function use(card) {
    facts($('stack'), [['Brain (LLM)', card.brain], ['Voice (TTS)', card.voice], ['Speech-to-text', card.stt || 'Any that suits the language']]);
    const names = [...new Set([...card.prompt.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))], values = Object.create(null);
    // A blank alone on its line holds a list or a few lines of facts, so give it more room.
    const longs = new Set([...card.prompt.matchAll(/^\{\{(\w+)\}\}$/gm)].map((m) => m[1]));
    // An empty blank stays as {{name}}, so it is easy to spot or fill in later.
    const fill = () => { $('prompt').value = card.prompt.replace(/\{\{(\w+)\}\}/g, (all, n) => (values[n] || '').trim() || all); };
    if (names.length) $('blanks').append(el('p', 'Fill in the blanks. What you type stays in your browser.', 'fine'));
    names.forEach((n) => {
      const long = longs.has(n), input = el(long ? 'textarea' : 'input'), label = el('label', HELP[n] || n.replace(/_/g, ' ').replace(/^./, (a) => a.toUpperCase()));
      input.id = `blank-${n}`; label.htmlFor = input.id; if (long) input.rows = 3;
      input.oninput = () => { values[n] = input.value; fill(); };
      $('blanks').append(label, input);
    });
    fill();
    $('copy').onclick = () => {
      const left = names.filter((n) => !(values[n] || '').trim()).length;
      copy($('prompt').value, left ? `Copied. ${left} ${left === 1 ? 'blank is' : 'blanks are'} still marked with {{ }}.` : 'Copied, with your blanks filled in.');
    };
  }

  // ponytail: draws the whole family at once; needs paging when a family passes a few hundred cards.
  function family(r, all) {
    const kin = all.filter((x) => x.root === r.root), under = new Map();
    kin.forEach((x) => under.set(x.parent, [...(under.get(x.parent) || []), x]));
    const branch = (x) => {
      const li = el('li'), here = x.print === r.print, name = here ? el('b', x.card.name) : Object.assign(el('a', x.card.name), { href: B.pageOf(x) });
      if (here) name.setAttribute('aria-current', 'page');
      const what = x.kind === 'sibling' ? `Sibling, ${x.card.brain} + ${x.card.voice}` : x.kind === 'child' ? `Child, generation ${x.generation}` : 'Started the family';
      li.append(name, el('span', `${what}. First minted by ${x.minter}`));
      const next = under.get(x.print) || [];
      if (next.length) { const ul = el('ul'); ul.append(...next.map(branch)); li.append(ul); }
      return li;
    };
    $('family').append(...(under.get(null) || []).map(branch));
    const n = kin.length - 1;
    $('family-note').textContent = n ? `${n} ${n === 1 ? 'other card shares' : 'other cards share'} this family.` : 'No one has evolved this card yet. Change its prompt for a child, or its brain or voice for a sibling.';
  }

  // The back carries the whole card, whatever its length.
  function back(r, view, key) {
    const parent = r.parent && B.find(r.parent);
    let ready = false;
    $('back').setAttribute('aria-label', `The back of ${r.card.name}: its fingerprint and QR code`);
    $('flip').onclick = async () => {
      const front = $('back').hidden;
      $('back').hidden = !front; $('card').hidden = front; $('flip').textContent = front ? 'Show the front' : 'Show the back';
      $('scan').hidden = $('save').hidden = !front || !ready; $('backnote').hidden = !front;
      if (!front || ready) return;
      $('backnote').textContent = 'Making the code...'; $('flip').disabled = true;
      try {
        const codes = await CardBack.fill($('back'), r, view, key, parent ? parent.dna : '');
        $('backnote').textContent = !codes ? 'This card is too long to fit, so the code links to its page.'
          : codes > 1 ? 'The whole card is in this block. For a long prompt like this, open the back full screen and take one sharp photo.' : 'The whole card is inside this code.';
        ready = true; $('scan').hidden = $('save').hidden = false;
      } catch (e) { $('backnote').textContent = `The code could not be made: ${e.message}.`; }
      $('flip').disabled = false;
    };
    $('scan').onclick = () => { $('big').prepend($('back')); $('big').showModal(); };
    $('shut').onclick = () => $('big').close();
    $('big').onclose = () => $('card').after($('back'));
    $('save').onclick = () => $('back').toBlob((b) => CardUi.save(B.fileName(r).replace('.card.json', '-back.png'), b));
  }

  async function start() {
    const own = document.documentElement.dataset.card, id = own || (new URLSearchParams(location.search).get('id') || '').toLowerCase(), all = B.known();
    // The earliest card wins, so a later lookalike can never take over a shared link.
    const found = /^[0-9a-f]{6,64}$/.test(id) ? all.find((x) => x.print.startsWith(id)) : null;
    if (!found) return lost('That card is not on the list.');
    const bad = await B.verify(found);
    if (bad.length) return lost(`This card is not valid. ${bad.join(' ')}`);
    const r = await B.full(found);
    const view = await B.view(r), listed = MINTED.includes(found), key = await M.keyId(r.key);
    if (!own) document.title = `${r.card.name} | Voice Agent Cards`;
    $('name').textContent = r.card.name; $('line').textContent = r.card.line;
    $('card').setAttribute('aria-label', `${r.card.name}, first minted by ${r.minter}`);
    $('proof').append(el('b', 'Signature valid. '), B.WHERE[B.source(r)]);
    if (TESTED[r.print]) { $('tested').textContent = `Tested on ${TESTED[r.print].join(', ')}.`; $('tested').hidden = false; }
    $('evolve').href = `make.html?from=${r.print.slice(0, 12)}`;
    $('link').onclick = () => copy(new URL(B.pageOf(r), document.baseURI).href, 'Link copied.');
    $('link').hidden = !listed;
    use(r.card); family(r, all); back(r, view, key);
    facts($('facts'), [['First minted by', r.minter], ['Signing key', await M.keyPrint(r.key)], ['Fingerprint', r.print], ['Signature', 'ML-DSA-65, post-quantum']]);
    let now = r;
    const share = () => B.share(now).catch((e) => { $('when').textContent = e.message; });
    $('record').onclick = share;
    $('send').onclick = share; $('send').hidden = listed;
    $('time').onclick = async () => {
      $('time').disabled = true; $('when').textContent = 'Checking...';
      const got = await B.bitcoin(now); now = got.record; $('when').textContent = got.text;
      if (!listed) B.update(now);
      $('time').disabled = false;
    };
    $('page').hidden = false;
    const x = $('card').getContext('2d');
    paintCard(x, view, 1);
    CardUi.animate((t) => paintCard(x, view, t));
  }
  start().catch((e) => lost(e.message));
})();
