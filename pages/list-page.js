(() => {
  'use strict';
  const M = CardMint, B = CardBox, { el } = CardUi, $ = (id) => document.getElementById(id);
  const button = (text, go) => { const b = el('button', text); b.type = 'button'; b.onclick = go; return b; };
  // A listed card is fetched and checked when it comes into view, one after another.
  let queue = Promise.resolve();
  const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); queue = queue.then(e.target.check); } }), { rootMargin: '200px' });

  async function show(r, first) {
    const where = B.source(r), li = el('li'), status = el('p', '', 'checks'), later = where === 'list' && !r.sig;
    li.dataset.print = r.print;
    const bad = later ? [] : await B.verify(r);
    if (!bad.length) {
      const view = await B.view(r), canvas = CardUi.small(view, `${r.card.name}, first minted by ${r.minter}`), a = el('a');
      CardUi.move(canvas, view);
      a.href = B.pageOf(r); a.append(canvas); li.append(a);
    }
    const tell = async (bad, full) => status.replaceChildren(el('b', bad.length ? 'Not valid. ' : 'Signature valid. '), bad.length ? bad.join(' ')
      : `Key ${await M.keyId(full.key)}. ${B.WHERE[where]}`);
    if (later) {
      status.textContent = 'Checking the signature...';
      li.check = async () => {
        try { const b = await B.verify(r); await tell(b, b.length ? null : await B.full(r)); }
        catch (e) { status.replaceChildren(el('b', 'Not checked. '), e.message); }
      };
    } else await tell(bad, r);
    li.append(status);
    if (!bad.length && TESTED[r.print]) li.append(el('p', `Tested on ${TESTED[r.print].join(', ')}.`, 'checks'));
    if (!bad.length) {
      const time = el('p', '', 'checks'), acts = el('div', '', 'actions');
      time.setAttribute('role', 'status');
      acts.append(button('Check Bitcoin time', async ({ target }) => {
        target.disabled = true; time.textContent = 'Checking...';
        try {
          const full = await B.full(r), got = await B.bitcoin(full);
          if (where !== 'list') B.update(got.record);
          Object.assign(full, got.record); time.textContent = got.text;
        } catch (e) { time.textContent = e.message; }
        target.disabled = false;
      }), button('Download card file', async () => {
        try { await B.share(await B.full(r)); } catch (e) { time.textContent = e.message; }
      }));
      if (where === 'opened') acts.append(button('Remove', () => {
        try { const gone = B.close(r); document.querySelectorAll('.cards > li').forEach((x) => gone.has(x.dataset.print) && x.remove()); } catch (e) { time.textContent = e.message; }
      }));
      li.append(time, acts);
    }
    first ? document.querySelector('.cards').prepend(li) : document.querySelector('.cards').append(li);
    if (later) near.observe(li);
    $('none').hidden = true;
  }

  $('pick').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const [f] = e.target.files; e.target.value = ''; $('said').hidden = true;
    if (!f) return;
    try {
      if (f.size > 2e7) throw new Error('That file is too big to be a card.');
      let data;
      try { data = JSON.parse(await f.text()); } catch { throw new Error('That file is not a card.'); }
      const r = await B.open(data), old = document.querySelector(`[data-print="${r.print}"]`);
      if (old) old.remove();
      await show(r, true);
      scrollTo({ top: 0 });
    } catch (e) { $('said').textContent = e.message; $('said').hidden = false; }
  };
  $('none').hidden = B.known().length > 0;
  // ponytail: shows every card at once; add pages when the list passes a few hundred.
  (async () => { for (const r of B.known()) await show(r); })().catch((e) => { $('said').textContent = e.message; $('said').hidden = false; });
})();
