(function (root) {
  'use strict';
  const L = root.VoiceAgentCards;
  const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif';

  function fit(x, text, size, weight, max) {
    do { x.font = `${weight} ${size}px ${FONT}`; } while (x.measureText(text).width > max && --size > 16);
  }
  // Breaks into lines, splitting any single word that is wider than the card.
  const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  function wrap(x, text, max) {
    const out = [''];
    for (const w of text.split(' ')) {
      const last = out[out.length - 1], next = last ? `${last} ${w}` : w;
      if (x.measureText(next).width <= max) { out[out.length - 1] = next; continue; }
      if (last) out.push('');
      for (const { segment } of letters.segment(w)) {
        if (out[out.length - 1] && x.measureText(out[out.length - 1] + segment).width > max) out.push('');
        out[out.length - 1] += segment;
      }
    }
    return out;
  }
  function fitLines(x, text, size, max, rows) {
    let out;
    do { x.font = `400 ${size}px ${FONT}`; out = wrap(x, text, max); } while (out.length > rows && --size > 14);
    return out.slice(0, rows);
  }

  // Part of design version 1. See DESIGN in card.js before changing anything here.
  root.paintCard = function (x, view, t) {
    const { c, genesis, generation, family, look, kind } = view, W = 720, H = 1080;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#0E1124'; x.beginPath(); x.roundRect(0, 0, W, H, 44); x.fill();
    x.strokeStyle = genesis ? '#FAC775' : '#3A3F6B'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(1.5, 1.5, W - 3, H - 3, 42.5); x.stroke();
    if (kind === 'empty') {
      x.textAlign = 'center'; x.fillStyle = '#A9ABC4'; fit(x, 'Waiting for a prompt', 34, 500, 600);
      x.fillText('Waiting for a prompt', W / 2, H / 2); return;
    }
    x.textBaseline = 'alphabetic'; x.fillStyle = '#A9ABC4'; x.font = `500 25px ${FONT}`;
    x.textAlign = 'left'; x.fillText(`Family ${family}`, 48, 68);
    x.textAlign = 'right'; x.fillText(genesis ? 'Genesis' : `Generation ${generation}`, W - 48, 68);
    x.save(); x.translate(W / 2, 402); x.scale(1.6, 1.6); L.drawCore(x, look, t, { genesis, level: view.level || 0 }); x.restore();
    x.textAlign = 'left'; x.fillStyle = '#EEEDFE';
    const name = L.label(c.name) || 'Unnamed';
    fit(x, name, 74, 700, W - 96); x.fillText(name, 48, 808);
    x.fillStyle = look.colors[1];
    x.direction = /[\u0590-\u08FF]/.test(c.line) ? 'rtl' : 'ltr';
    fitLines(x, L.label(c.line), 34, W - 96, 2).forEach((l, i) => x.fillText(l, 48, 862 + i * 42));
    x.direction = 'ltr';
    x.fillStyle = '#A9ABC4';
    const brain = L.label(c.brain), voice = L.label(c.voice);
    const rows = view.tag && !brain === !voice ? [view.tag, brain ? `${brain} + ${voice}` : 'Choose a brain and voice'] : [`Brain: ${brain || 'not chosen'}`, `Voice: ${voice || 'not chosen'}`];
    rows.forEach((text, i) => { fit(x, text, 25, 500, W - 96); x.fillText(text, 48, 950 + i * 36); });
    const foot = view.minter ? `First minted by ${view.minter}` : 'Preview, not minted';
    fit(x, foot, 25, view.minter ? 600 : 400, W - 96); x.fillText(foot, 48, 1022);
  };
})(globalThis);
