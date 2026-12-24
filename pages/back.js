// The back of a card: its proof, and a QR code that carries the card itself.
(() => {
  'use strict';
  const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
  // Quiet zone included. Soft colours are easier on the eyes and still have the contrast a camera needs.
  const INK = '#252A4F', PAPER = '#D6CDBD', QUIET = 4;

  // Draws one code, or a square of codes, as one block.
  function drawCodes(codes) {
    const side = Math.sqrt(codes.length), px = 6, c = document.createElement('canvas'), x = c.getContext('2d');
    codes.forEach((text, k) => {
      const at = text.indexOf('#') + 1, q = qrcode(0, 'L');
      if (at && /^[0-9A-Z$*./-]+$/.test(text.slice(at))) { q.addData(text.slice(0, at), 'Byte'); q.addData(text.slice(at), 'Alphanumeric'); } else q.addData(text, 'Byte');
      q.make();
      const n = q.getModuleCount(), left = QUIET + (k % side) * (n + QUIET), top = QUIET + Math.floor(k / side) * (n + QUIET);
      if (!k) { c.width = c.height = (side * (n + QUIET) + QUIET) * px; x.fillStyle = PAPER; x.fillRect(0, 0, c.width, c.height); x.fillStyle = INK; }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((left + j) * px, (top + i) * px, px, px);
    });
    return c;
  }

  // The frame round the code is the whole fingerprint: 256 marks, long for 1 and short for 0, 64 on each side.
  // Locked with design version 1, like the front.
  function paintBack(x, view, print, facts, code) {
    const W = 720, H = 1080, S = 620, X = (W - S) / 2, Y = 120, { colors } = view.look;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#0E1124'; x.beginPath(); x.roundRect(0, 0, W, H, 44); x.fill();
    x.strokeStyle = view.genesis ? '#FAC775' : '#3A3F6B'; x.lineWidth = 3; x.beginPath(); x.roundRect(1.5, 1.5, W - 3, H - 3, 42.5); x.stroke();
    x.textBaseline = 'alphabetic'; x.fillStyle = '#A9ABC4'; x.font = `500 25px ${FONT}`;
    x.textAlign = 'left'; x.fillText(`Family ${view.family}`, 48, 62);
    x.textAlign = 'right'; x.fillText(view.genesis ? 'Genesis' : `Generation ${view.generation}`, W - 48, 62);
    const bits = [...print].flatMap((h) => [8, 4, 2, 1].map((b) => (parseInt(h, 16) & b ? 1 : 0)));
    bits.forEach((on, i) => {
      const side = i >> 6, p = X + ((i % 64) + 0.5) * (S / 64), out = on ? 22 : 8, gap = 6;
      const q = X + S - (p - X), from = [[p, Y - gap], [X + S + gap, Y + p - X], [q, Y + S + gap], [X - gap, Y + q - X]][side], d = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
      x.strokeStyle = on ? colors[side % colors.length] : '#3A3F6B'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(from[0], from[1]); x.lineTo(from[0] + d[0] * out, from[1] + d[1] * out); x.stroke();
    });
    x.fillStyle = PAPER; x.beginPath(); x.roundRect(X, Y, S, S, 10); x.fill();
    if (code) { x.imageSmoothingQuality = 'high'; x.drawImage(code, X, Y, S, S); }
    x.textAlign = 'left'; x.fillStyle = '#EEEDFE'; x.font = `500 24px ${MONO}`;
    [0, 32].forEach((at, i) => x.fillText(print.slice(at, at + 32).match(/.{8}/g).join(' '), 48, 822 + i * 34, W - 96));
    facts.forEach(([k, v], i) => {
      x.font = `500 25px ${FONT}`;
      x.textAlign = 'left'; x.fillStyle = '#A9ABC4'; x.fillText(k, 48, 916 + i * 36);
      x.textAlign = 'right'; x.fillStyle = '#EEEDFE'; x.fillText(v, W - 48, 916 + i * 36, 400);
    });
  }

  // One worker, started only when it is needed.
  let worker, n = 0;
  const jobs = new Map();
  function ask(job, ...args) {
    if (!worker) {
      worker = new Worker(globalThis.CARD_WORKER || 'scan-worker.js');
      worker.onmessage = ({ data }) => { const j = jobs.get(data.n); jobs.delete(data.n); data.bad ? j.no(new Error(data.bad)) : j.yes(data.ok); };
      worker.onerror = () => { jobs.forEach((j) => j.no(new Error('The code tool could not start. Reload and try again'))); jobs.clear(); worker = null; };
    }
    return new Promise((yes, no) => { jobs.set(++n, { yes, no }); worker.postMessage({ n, job, args }); });
  }
  // The card, squeezed into codes. Every listed card was squeezed when the list was built, because a browser needs a second or two for it.
  const asked = new Map();
  async function made(r) {
    const res = await fetch(`codes/${VoiceAgentCards.page(r)}.txt`);
    if (!res.ok) throw new Error('no code');
    return CardQr.cut(r.print, Uint8Array.from(atob((await res.text()).trim()), (c) => c.charCodeAt(0)));
  }
  function codes(r, parentDna = '') {
    const here = () => ask('pack', { card: r.card, print: r.print, kind: r.kind, generation: r.generation, root: r.root }, parentDna);
    if (!asked.has(r.print)) {
      const job = CardBox.source(r) === 'list' ? made(r).catch(here) : here();
      job.catch(() => asked.delete(r.print)); asked.set(r.print, job);
    }
    return asked.get(r.print);
  }
  // Draws a minted card's back at three times the size, so its codes stay sharp. Returns how many codes it needed, or 0 if it only links.
  async function fill(canvas, r, view, key, parentDna = '') {
    // The proofs are not checked here, so say what they claim and no more. "Check Bitcoin time" does the real check.
    const { blocks, waiting } = await CardMint.stamps(r);
    const time = blocks.length ? `Stamp names block ${blocks[0].height.toLocaleString('en')}` : waiting ? 'Waiting for Bitcoin' : 'Not stamped';
    const rows = [['First minted by', r.minter], ['Signing key', key], ['Signature', 'ML-DSA-65'], ['Bitcoin', time]];
    canvas.width = 2160; canvas.height = 3240;
    const x = canvas.getContext('2d'); x.scale(3, 3);
    paintBack(x, view, r.print, rows, null);
    const all = await codes(r, parentDna);
    paintBack(x, view, r.print, rows, drawCodes(all || [new URL(CardBox.pageOf(r), document.baseURI).href]));
    return all ? all.length : 0;
  }
  globalThis.CardBack = { drawCodes, paintBack, ask, codes, fill };
})();
