(() => {
  'use strict';
  const L = VoiceAgentCards, M = CardMint, B = CardBox, { el } = CardUi, $ = (id) => document.getElementById(id);

  // The view of a Genesis card, or an imagined relative of one.
  function preview(c, root = c) {
    const minted = c === root && MINTED.find((r) => r.print === c.print), child = c.dna !== root.dna;
    return CardUi.view({ c, dna: c.dna, root: root.dna, parentDna: child ? root.dna : null, kind: 'preview', genesis: c === root, generation: child ? 2 : 1, minter: minted ? minted.minter : undefined });
  }

  // The first card on this copy's list is the one people meet.
  async function hero() {
    const [first] = MINTED;
    const x = $('front').getContext('2d');
    if (first) paintCard(x, await B.view(first), 1);
    let r = null, why = 'Mint a card to see its back.';
    try { if (first && !(await B.verify(first)).length) r = await B.full(first); } catch (e) { why = e.message; }
    const view = r ? await B.view(r) : await preview(GENESIS.find((g) => first && g.print === first.print) || GENESIS[0]);
    paintCard(x, view, 1);
    $('turn').setAttribute('aria-label', `${view.c.name}. Flip the card`);
    let shown = true;
    new IntersectionObserver(([e]) => { shown = e.isIntersecting; }).observe($('turn'));
    CardUi.animate((t) => { if (shown && $('turn').getAttribute('aria-pressed') === 'false') paintCard(x, view, t); });
    if (!r) { $('turn').disabled = true; $('hint').textContent = why; return; }

    const parent = r.parent && B.find(r.parent);
    let back;
    const make = () => (back ||= M.keyId(r.key).then((key) => CardBack.fill($('back'), r, view, key, parent ? parent.dna : '')));
    $('turn').onclick = async () => {
      const on = $('turn').getAttribute('aria-pressed') === 'false';
      $('turn').setAttribute('aria-pressed', on);
      if (!on) { $('hint').textContent = 'Flip the card.'; return; }
      $('hint').textContent = 'Making the code...';
      let text = `The whole prompt is inside this code. `;
      try { if (!(await make())) text = 'This code opens the card. '; } catch { text = 'The code could not be made here. '; }
      if ($('turn').getAttribute('aria-pressed') === 'true') $('hint').replaceChildren(text, Object.assign(el('a', `Open ${view.c.name.split(',')[0]}`), { href: B.pageOf(r) }));
    };
    // Get the back ready while the visitor looks at the front.
    setTimeout(() => make().catch(() => {}), 1200);
  }

  async function family() {
    const root = GENESIS.find((g) => g.id === 'en-travel');
    const rows = [
      [root, 'The original', 'A prompt, a brain and a voice.'],
      [{ ...root, name: 'Robin, Evening Desk', line: 'Late change? Still here.', voice: 'A deeper voice', voiceType: 'deep' }, 'New voice: a sibling', 'Same prompt, so the same shape. The colour follows the voice.'],
      [{ ...root, name: 'Robin, Group Trips', line: 'Nine seats, one new plan.', dna: await L.sha('Robin, Group Trips') }, 'New prompt: a child', "Its own shape, with its parent's as a dashed shadow."],
    ];
    const views = await Promise.all(rows.map(([c]) => preview(c, root)));
    views[1].genesis = false;
    $('kin').append(...rows.map(([, title, text], i) => {
      const li = el('li'), p = el('p');
      p.append(el('b', title), text); li.append(CardUi.small(views[i], views[i].c.name), p);
      return li;
    }));
  }

  // One card from each industry, each in a different language, starting where the colours vary most.
  async function genesis() {
    const langs = [...new Set(GENESIS.map((g) => g.code))], areas = [...new Set(GENESIS.map((g) => g.id.slice(g.code.length + 1)))];
    const from = (n) => areas.map((a, i) => GENESIS.find((g) => g.id === `${langs[(i + n) % langs.length]}-${a}`)).filter(Boolean);
    const changes = (row) => row.slice(1).filter((g, i) => g.voiceType !== row[i].voiceType).length;
    const picks = langs.map((_, n) => from(n)).sort((a, b) => changes(b) - changes(a))[0];
    const views = await Promise.all(picks.map((g) => preview(g)));
    $('row').append(...picks.map((g, i) => {
      const li = el('li'), a = el('a'), minted = MINTED.find((r) => r.print === g.print);
      a.href = minted ? B.pageOf(minted) : `make.html?card=${g.id}`;
      a.append(CardUi.small(views[i], g.name), el('span', `${g.lang}, ${g.area.toLowerCase()}`)); li.append(a);
      return li;
    }));
  }
  hero(); family(); genesis();
})();
