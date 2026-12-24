// Packs the scan page and everything it needs into one HTML file that works with no website at all.
(() => {
  'use strict';
  const text = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.text(); };
  // Keeps a script from ending its own tag early.
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  async function base64(f) {
    const r = await fetch(f), b = new Uint8Array(await r.arrayBuffer());
    if (!r.ok) throw new Error(f);
    let s = '';
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(s);
  }
  // Puts text in without giving "$" a special meaning.
  const swap = (s, what, text) => { if (!s.match(what)) throw new Error(`The scan page changed: ${what}`); return s.replace(what, () => text); };
  async function build() {
    let page = await text('scan.html');
    const worker = await text('scan-worker.js'), files = [...worker.matchAll(/'([\w/-]+\.js)'/g)].map((m) => m[1]);
    const job = safe([...await Promise.all(files.map(text)), worker.replace(/^importScripts\(.*\n/m, '')].join('\n;\n'));
    // Links to the site go. The file has to stand alone.
    page = swap(page, /<nav[^]*?<\/nav>\n/, ''); page = swap(page, /<link rel="canonical"[^]*?<link rel="icon".*\n/, '');
    page = swap(page, /<p [^>]*data-site>.*<\/p>\n/, ''); page = page.replace(/ data-site>/g, ' hidden>');
    // The reader's code is inside it, and it may not contact anything at all.
    page = swap(page, /(Content-Security-Policy" content=")[^"]*/, `Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src blob: data:; media-src blob:; base-uri 'none'; form-action 'none'`);
    page = swap(page, /<link rel="stylesheet".*>/, `<style>${await text('style.css')}</style>`);
    const setup = `<script type="text/plain" id="job">${job}</script>
<script>globalThis.CARD_READER = true;
globalThis.CARD_WASM = Uint8Array.from(atob('${await base64('vendor/zxing.wasm')}'), (c) => c.charCodeAt(0)).buffer;
globalThis.CARD_WORKER = URL.createObjectURL(new Blob([document.getElementById('job').textContent], { type: 'text/javascript' }));</script>
`;
    const tags = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)], code = await Promise.all(tags.map((t) => text(t[1])));
    tags.forEach((t, i) => { page = swap(page, t[0], `${i ? '' : setup}<script>${safe(code[i])}</script>`); });
    return page;
  }
  globalThis.CardReader = { build };
})();
