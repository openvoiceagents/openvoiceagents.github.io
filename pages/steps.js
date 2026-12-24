// The three steps on a card's page: fill in its details, try it as a chat, then talk to it.
(() => {
  'use strict';
  const L = VoiceAgentCards, T = CardTry, { el } = CardUi, $ = (id) => document.getElementById(id);
  const HELP = {
    __proto__: null,
    business_name: 'Business name', customer_name: "Customer's name", call_details: 'What this call is about',
    business_facts: 'Facts the agent may use: prices, hours, policies',
    calling_hours: 'When you may call people back', current_datetime: 'Date and time now (most frameworks fill this in)', prev_call_context: 'What happened on the last call, if any',
  };
  // Where a chat opens with a prompt in it, then the longest link and the longest text it takes. ChatGPT refuses about 62,000 characters of link and
  // cookies together. Claude cuts the text at about 14,000 without saying so, and a card's call details are at its end.
  const CHATS = [['chatgpt', 'ChatGPT', 'https://chatgpt.com/?q=', 48000, Infinity], ['claude', 'Claude', 'https://claude.ai/new?q=', 48000, 13500]];
  const PASTE = /Mac/.test(navigator.userAgent) ? '⌘ V' : 'Ctrl V';
  const now = () => new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { $('prompt').closest('details').open = true; $('prompt').select(); return false; }
  }

  // The key is used for this one request and kept nowhere. It goes from this browser to Vapi and to nobody else.
  async function create(key, body) {
    let r;
    try { r = await fetch('https://api.vapi.ai/assistant', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' }); }
    catch { throw new Error('Could not reach Vapi. Check your internet and try again.'); }
    const got = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error('Vapi did not accept that key. Copy the private key, not the public one.');
    if (!r.ok || !/^[\w-]+$/.test(got.id || '')) throw new Error(`Vapi said: ${String([].concat(got.message || r.status).join('. ')).slice(0, 200)}`);
    return got.id;
  }

  function dograh(card, values, zone, ready, left) {
    const D = CardDograh, agent = () => { ready(); return T.dograh(card, values, zone); }, said = (text) => { $('dograh-said').textContent = text; };
    $('dograh-swap').textContent = `The agent arrives ready to call: rules, opening, conversation and goodbye, with the caller free to interrupt. Dograh runs it on the LLM and voice set in your account, so choose ones that suit the card's language. The card names ${card.brain} and ${card.voice}.`;
    $('keys').textContent = /Mac/.test(navigator.userAgent) ? '⌘ Shift B' : 'Ctrl Shift B';
    $('mark').href = D.bookmark;
    // Remembers, in this browser only, that the bookmark was added. If the browser refuses, the guide just shows again.
    const KEY = 'voice-agent-cards.dograh', guide = (done) => { $('mark-new').hidden = done; $('mark-done').hidden = !done; };
    const keep = (done) => { try { if (done) localStorage.setItem(KEY, D.VERSION); else localStorage.removeItem(KEY); } catch { /* not kept */ } guide(done); };
    let had = null; try { had = localStorage.getItem(KEY); } catch { /* not kept */ }
    guide(had === D.VERSION); $('mark-again').onclick = () => keep(false);
    $('mark').onclick = (e) => { e.preventDefault(); const c = $('mark').classList; c.remove('nudge'); void $('mark').offsetWidth; c.add('nudge'); said('Drag it up to your bookmarks bar instead of clicking it.'); };
    $('mark').onanimationend = () => $('mark').classList.remove('nudge');
    $('mark').ondragstart = () => $('mark-new').classList.add('dragging');
    $('mark').ondragend = (e) => {
      $('mark-new').classList.remove('dragging');
      // Let go on the page, or cancelled, so nothing was added.
      if (e.dataTransfer.dropEffect === 'none') return said('Drop it on your bookmarks bar, at the top of the browser.');
      keep(true); said('Added. Now press Send to Dograh.');
    };
    $('send-dograh').onclick = async () => {
      // Opened inside the click, so the browser allows it, and sent on once the agent is packed.
      const tab = window.open('about:blank', '_blank'), made = agent();
      // Also copied, because signing in to Dograh can lose the address.
      navigator.clipboard?.writeText(JSON.stringify(made)).catch(() => {});
      const to = await D.address(made);
      if (!tab) return said('Your browser blocked the new tab. Allow it, or download the file.');
      tab.opener = null; tab.location.href = to;
      said(`Dograh is open in a new tab. Click Add to Dograh in your bookmarks bar there.${left()}`);
    };
    $('file-dograh').onclick = () => {
      CardUi.save(`${L.page({ card, print: '' }).replace(/-+$/, '')}-dograh.json`, new Blob([JSON.stringify(agent(), null, 2)], { type: 'application/json' }));
      said(`Downloaded. In Dograh, choose Upload Agent Definition and pick this file.${left()}`);
    };
  }

  function start(r) {
    const { card } = r, genesis = GENESIS.find((g) => g.print === r.print), { say, ...example } = (genesis && EXAMPLES[genesis.id]) || {};
    const names = T.blanks(card.prompt), inputs = new Map(), values = Object.create(null);
    const show = () => { $('prompt').value = T.fill(card.prompt, values); };

    // A blank alone on its line holds a list or a few lines of facts, so give it more room.
    const longs = new Set([...card.prompt.matchAll(/^\{\{(\w+)\}\}$/gm)].map((m) => m[1]));
    names.forEach((n) => {
      const long = longs.has(n), input = el(long ? 'textarea' : 'input'), label = el('label', HELP[n] || n.replace(/_/g, ' ').replace(/^./, (a) => a.toUpperCase()));
      input.id = `blank-${n}`; label.htmlFor = input.id; if (long) input.rows = 3;
      input.oninput = () => { if (input.value.trim()) values[n] = input.value; else delete values[n]; show(); };
      inputs.set(n, input); $('blanks').append(label, input);
    });
    function useExample() {
      for (const [n, text] of Object.entries({ ...example, current_datetime: now() })) if (inputs.has(n)) { values[n] = text; inputs.get(n).value = text; }
      $('say').textContent = say; $('role').hidden = false; $('example-said').textContent = 'Filled in with a made-up business.'; show();
    }
    // Someone who skips step 1 still gets an agent that works.
    const ready = () => { if (say && !Object.keys(values).length) useExample(); };
    const left = () => { const n = names.filter((x) => !Object.hasOwn(values, x)).length; return n ? ` ${n} ${n === 1 ? 'detail is' : 'details are'} still empty, marked {{ }}.` : ''; };
    $('details').hidden = !names.length; $('example').hidden = !say; $('own').open = !say;
    $('example').onclick = useExample;
    show();

    $('copy').onclick = async () => { $('said').textContent = await copy($('prompt').value) ? `Copied.${left()}` : 'Your browser blocked copying. Select the text and copy it yourself.'; };
    // One click opens the chat with the prompt in its box. It is copied as well, for a prompt too long for a link.
    for (const [id, name, url, link, most] of CHATS) {
      $(id).onclick = async () => {
        ready();
        const gaps = left() ? ' It will make up the details you left empty.' : '';
        const text = T.chat($('prompt').value), to = url + encodeURIComponent(text), fits = to.length <= link && text.length <= most;
        // Copied first, because the new tab takes the focus and a browser only lets the page in front copy.
        const ok = await copy(text), tab = window.open(fits ? to : url.split('?')[0], '_blank');
        if (tab) tab.opener = null;
        if (!tab) $('chat-said').textContent = `Your browser blocked the new tab. ${ok ? `The prompt is copied, so open ${name} yourself and paste it.` : 'Allow it and try again.'}`;
        else if (fits) $('chat-said').textContent = `${name} is open in a new tab with the prompt in it. If it has not started, press send.${gaps}`;
        else $('chat-said').textContent = ok ? `${name} is open in a new tab and the prompt is copied. Paste it there with ${PASTE} and send.${gaps}` : 'Your browser blocked copying. Copy the prompt below yourself.';
      };
    }

    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const pick = (where) => ['vapi', 'dograh'].forEach((x) => { $(x).hidden = x !== where; $(`on-${x}`).setAttribute('aria-pressed', x === where); });
    $('on-vapi').onclick = () => pick('vapi'); $('on-dograh').onclick = () => pick('dograh');
    dograh(card, values, zone, ready, left);

    // Vapi's own voice speaks English, so other languages use Dograh, where people choose the voice.
    if (!genesis || genesis.code !== 'en') { $('on-vapi').hidden = true; pick('dograh'); return; }
    $('swap').textContent = `The agent keeps this card's whole prompt${T.sameLlm(card) ? ' and its LLM' : `, but runs on ${T.VAPI_LLM} instead of ${card.brain}`}. It speaks with one of Vapi's own voices, not ${card.voice}. You can change both in Vapi.`;
    $('vapi').onsubmit = async (e) => {
      e.preventDefault();
      const key = $('key').value.trim(), go = $('go');
      if (!key) { $('talk-said').textContent = 'Paste your Vapi private key first.'; return; }
      ready(); go.disabled = true; $('talk-said').textContent = 'Making your agent...';
      try {
        const id = await create(key, T.vapi(card, values, zone));
        $('key').value = '';
        const open = Object.assign(el('a', 'Open it in Vapi', 'button main'), { href: `https://dashboard.vapi.ai/assistants/${id}`, target: '_blank', rel: 'noopener' });
        $('talk-said').replaceChildren('Your agent is ready. Open it, press Talk and allow the microphone. ', open);
      } catch (x) { $('talk-said').textContent = x.message; }
      go.disabled = false;
    };
  }
  globalThis.CardSteps = { start };
})();
