// Hands a card to Dograh. Dograh takes no calls from other websites, so the agent travels in the address after "#", which
// browsers never send to a server. A bookmark, clicked on the Dograh page, then puts it in Dograh's own upload box.
(() => {
  'use strict';
  const HOME = 'https://app.dograh.com/workflow';

  // This runs on Dograh's page, on its own, so it can use nothing from outside itself.
  async function bookmark() {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ID = 'voice-agent-card-dograh';
    document.getElementById(ID)?.remove();
    const host = Object.assign(document.createElement('div'), { id: ID }), root = host.attachShadow({ mode: 'open' }), box = document.createElement('div');
    host.style.cssText = 'position:fixed;top:18px;right:18px;z-index:2147483647';
    box.style.cssText = 'width:320px;box-sizing:border-box;padding:20px;border-radius:16px;background:#12152A;color:#EEEDFE;border:1px solid #FAC775;font:15px/1.5 system-ui,sans-serif;box-shadow:0 16px 48px rgba(0,0,0,.4)';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-live', 'polite'); root.append(box); document.body.append(host);
    // Shows a title, a line and some buttons. Resolves with the button that was pressed.
    const say = (title, text, ...buttons) => new Promise((done) => {
      const h = document.createElement('b'), p = document.createElement('p'), row = document.createElement('div');
      h.textContent = title; h.style.fontSize = '18px'; p.textContent = text; p.style.margin = '6px 0 0'; row.style.cssText = 'display:flex;gap:8px;margin-top:14px';
      buttons.forEach((name, i) => {
        const b = document.createElement('button');
        b.textContent = name; b.onclick = () => done(name);
        b.style.cssText = `flex:1;padding:10px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;border:1px solid #FAC775;${i ? 'background:none;color:#EEEDFE' : 'background:#FAC775;color:#2A1B02'}`;
        row.append(b);
      });
      box.replaceChildren(h, p, row);
    });
    const end = async (title, text) => { await say(title, text, 'OK'); host.remove(); };
    try {
      const packed = new URLSearchParams(location.hash.slice(1)).get('vap-import');
      let text = '', agent = null;
      if (packed) {
        const bytes = Uint8Array.from(atob(packed.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
        text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      } else text = await navigator.clipboard.readText().catch(() => '');
      try { agent = JSON.parse(text); } catch { /* not an agent */ }
      if (!agent || !agent.workflow_definition) return end('No agent to add yet', 'On a voice agent card, press Send to Dograh. Then click this bookmark on the page that opens.');
      const name = String(agent.name || 'Voice agent').slice(0, 80);
      if (await say('Add this agent?', `${name} will join your Dograh agents.`, 'Add', 'Cancel') !== 'Add') return host.remove();
      say('Adding...', 'This takes a few seconds.');
      const find = () => document.querySelector('input[type=file][accept=".json"]');
      if (!find()) {
        const open = [...document.querySelectorAll('button')].find((b) => /upload agent definition/i.test(b.textContent));
        if (!open) return end('Open your agents first', 'Go to the Dograh page with Upload Agent Definition. Then click this bookmark again.');
        open.click();
        for (let i = 0; i < 30 && !find(); i++) await wait(100);
      }
      const input = find(), from = location.pathname, files = new DataTransfer();
      if (!input) return end('Dograh looks different today', 'Use Upload Agent Definition yourself, with the file from the card page.');
      files.items.add(new File([text], 'agent.json', { type: 'application/json' }));
      input.files = files.files; input.dispatchEvent(new Event('change', { bubbles: true }));
      history.replaceState(null, '', location.pathname + location.search);
      for (let i = 0; i < 80 && location.pathname === from; i++) await wait(100);
      if (location.pathname === from) return end('Nearly there', 'If the agent does not open, look for it in your agents list.');
      await end(`${name} is ready`, 'Start a Web Call here and say hello.');
    } catch (e) { await end('That did not work', String((e && e.message) || e)); }
  }

  async function pack(text) {
    const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Change VERSION when the bookmark's code changes, so people are asked to add the new one.
  globalThis.CardDograh = { HOME, VERSION: '1', bookmark: `javascript:${encodeURIComponent(`(${bookmark})()`)}`, address: async (agent) => `${HOME}#vap-import=${await pack(JSON.stringify(agent))}` };
})();
