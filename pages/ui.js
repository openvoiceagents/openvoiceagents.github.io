// Small helpers every page shares.
(() => {
  'use strict';
  const L = VoiceAgentCards, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  // Everything the painter needs for one card.
  async function view({ c, dna, root = dna, parentDna = null, ...rest }) {
    const look = L.look({ rootDna: root, dna, parentDna, brainPrint: await L.sha(L.label(c.brain).toLowerCase()), voiceType: c.voiceType });
    return { generation: 1, genesis: false, ...rest, c, look, family: root.slice(0, 6).toUpperCase() };
  }

  // Draws again and again, slowly. People who ask for less movement get a still picture.
  function animate(draw) {
    if (calm) return;
    const loop = (ms) => { draw(ms / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // A small card. Those passed to move() come alive while they are on screen.
  function small(v, label) {
    const canvas = el('canvas'), x = canvas.getContext('2d');
    canvas.width = 480; canvas.height = 720; x.scale(2 / 3, 2 / 3);
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label);
    paintCard(x, v, 1);
    return canvas;
  }
  const moving = new Map();
  let seen;
  function move(canvas, v, lag = 0) {
    if (!seen) {
      seen = new IntersectionObserver((es) => es.forEach((e) => { if (moving.has(e.target)) moving.get(e.target).on = e.isIntersecting; }));
      animate((t) => moving.forEach((m, c) => { if (m.on) paintCard(c.getContext('2d'), m.v, t + m.lag); }));
    }
    moving.set(canvas, { v, lag, on: false }); seen.observe(canvas);
  }
  function stopMoving() { if (seen) seen.disconnect(); moving.clear(); }

  // The card stays beside the text while the page scrolls. In a window too short for it, it first moves up with the page until
  // its end shows, so nothing in it is out of reach.
  function settle() {
    const stage = document.querySelector('.stage');
    const fit = () => { stage.style.top = `${Math.min(24, innerHeight - stage.offsetHeight - 16)}px`; };
    new ResizeObserver(fit).observe(stage); addEventListener('resize', fit);
  }

  function save(name, blob) {
    const a = el('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  globalThis.CardUi = { calm, el, view, animate, settle, small, move, stopMoving, save };
})();
