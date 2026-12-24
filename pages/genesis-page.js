(() => {
  'use strict';
  const list = document.querySelector('.cards'), rows = document.querySelectorAll('.langs');
  const slug = (c) => c.id.slice(c.code.length + 1);
  // Two ways in: by the work that needs doing, or by the language it is done in.
  const groups = [[...new Map(GENESIS.map((c) => [slug(c), c.area]))], [...new Map(GENESIS.map((c) => [c.code, c.lang]))]];
  let run = 0;

  async function show(code) {
    const id = ++run, cards = GENESIS.filter((c) => c.code === code || slug(c) === code);
    const views = await Promise.all(cards.map((c) => {
      const minted = MINTED.find((r) => r.print === c.print);
      return CardUi.view({ c, dna: c.dna, kind: 'genesis', genesis: true, tag: `${c.lang} / ${c.area}`, minted, minter: minted && minted.minter });
    }));
    if (id !== run) return;
    CardUi.stopMoving();
    const items = views.map((view, i) => {
      const { c, minted } = view, li = CardUi.el('li'), a = CardUi.el('a'), canvas = CardUi.small(view, `${c.name}, ${view.tag}`);
      a.href = minted ? `cards/${VoiceAgentCards.page(minted)}.html` : `make.html?card=${c.id}`;
      const opening = CardUi.el('p', c.ask);
      opening.lang = c.code; opening.dir = 'auto';
      a.append(canvas, CardUi.el('p', c.goal.replace(/^You (.)/, (_, x) => x.toUpperCase())), opening); li.append(a);
      CardUi.move(canvas, view, i);
      return li;
    });
    list.replaceChildren(...items);
    rows.forEach((row) => [...row.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.code === code)));
    history.replaceState(null, '', `#${code}`);
  }
  groups.forEach((group, i) => group.forEach(([code, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.code = code; b.textContent = label; b.onclick = () => show(code);
    rows[i].append(b);
  }));
  const fromLink = () => {
    const asked = location.hash.slice(1), code = groups.flat().some(([c]) => c === asked) ? asked : groups[0][0][0];
    show(code);
    // On a phone the rows scroll sideways, so bring the chosen button into view.
    const b = document.querySelector(`[data-code="${code}"]`);
    b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.offsetLeft;
  };
  addEventListener('hashchange', fromLink);
  fromLink();
})();
