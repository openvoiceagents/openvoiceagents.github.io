(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const MIN_WORDS = 20;
  // Part of the standard: a card over any limit is not valid.
  // 46368 is the 24th Fibonacci number: each one is born from the two before it.
  const LIMITS = { name: 24, line: 60, brain: 32, voice: 32, stt: 32, prompt: 46368 };
  const COLORS = {
    deep: ['#EF9F27', '#FAC775'], soft: ['#1D9E75', '#9FE1CB'],
    bright: ['#D4537E', '#F4C0D1'], neutral: ['#378ADD', '#B5D4F4'],
    // A gender-neutral voice: the only core that is not one colour. Outer lines to inner.
    blend: ['#F2B84B', '#F6F1FF', '#9B6BE8'],
  };
  const SPEEDS = [0.45, 0.7, 1, 1.35];

  const tidy = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  // Labels are drawn on the card, so drop invisible characters and stacked accents.
  // The two joiners stay: Hindi and emoji need them.
  const label = (s) => tidy(String(s || '').replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/gu, ' ')).replace(/(\p{M}{4})\p{M}+/gu, '$1');
  // A prompt keeps only what a person can see. Text nobody can see could carry orders for an agent, or make a copy look new.
  // Line breaks and tabs stay. So do joiners, direction marks and emoji styles, which real languages need, but never in long runs.
  const HIDDEN = /(?![\n\t\u200C-\u200F])[\p{Cc}\p{Cf}\p{Cs}\u115F\u1160\u3164\uFFA0\u{E0000}-\u{E0FFF}]/gu;
  const plain = (s) => String(s || '').replace(/\r\n?/g, '\n').replace(HIDDEN, '').replace(/([\u200C-\u200F\uFE00-\uFE0F]{2})[\u200C-\u200F\uFE00-\uFE0F]+/g, '$1').replace(/(\p{M}{8})\p{M}+/gu, '$1');
  const overLimit = (c) => Object.keys(LIMITS).filter((f) => String(c[f] || '').length > LIMITS[f]);
  const words = (s) => tidy(s).replace(/[\u200C-\u200F\uFE00-\uFE0F]/g, '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const dnaText = (s) => words(s).join(' ');

  async function sha(text) {
    const buf = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // DNA is hashed from the exact tidy text, so the fingerprint proves the real prompt.
  // These two tags carry the project's first name. They are part of every fingerprint, so they never change.
  const dnaPrint = (prompt) => sha('living-dna/0.1\n' + tidy(prompt));
  const stackKey = (c) => [c.brain, c.voice].map((v) => label(v).toLowerCase());
  const cardPrint = async (c) =>
    sha(JSON.stringify(['living-card/0.1', await dnaPrint(c.prompt), ...stackKey(c)]));

  // How often each word appears. Remembered, because one card is compared with every other.
  const counted = new Map();
  function count(s) {
    let n = counted.get(s);
    if (!n) {
      n = new Map();
      for (const w of words(s)) n.set(w, (n.get(w) || 0) + 1);
      if (counted.size > 1000) counted.clear();
      counted.set(s, n);
    }
    return n;
  }
  // Words added or removed, ignoring case, punctuation and order.
  function changedWords(a, b) {
    const x = count(a), y = count(b);
    let gone = 0, added = 0;
    for (const [w, n] of x) gone += Math.max(0, n - (y.get(w) || 0));
    for (const [w, n] of y) added += Math.max(0, n - (x.get(w) || 0));
    return Math.max(gone, added);
  }

  // How much of an earlier prompt is still inside a new one, from 0 to 1. Short prompts are mostly common words, so they do not count.
  function kept(earlier, now) {
    const x = count(earlier), y = count(now);
    let all = 0, still = 0;
    for (const [w, n] of x) { all += n; still += Math.min(n, y.get(w) || 0); }
    return all < 100 ? 0 : still / all;
  }

  function relation(parent, card) {
    const changed = changedWords(parent.prompt, card.prompt);
    if (changed >= MIN_WORDS) return { kind: 'child', changed };
    if (dnaText(parent.prompt) !== dnaText(card.prompt)) return { kind: 'version', changed };
    const same = JSON.stringify(stackKey(parent)) === JSON.stringify(stackKey(card));
    return { kind: same ? 'same' : 'sibling', changed };
  }

  function findSecrets(text) {
    const checks = [
      ['an API key', /\b(sk|pk|rk|gsk|xai)[-_][A-Za-z0-9_-]{16,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\bgh[pousr]_\w{30,}/],
      ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      ['an email address', /[\w.+-]{1,64}@[\w-]{1,63}\.[a-z]{2,}/i],
      ['a phone number', /(?:\+\d{1,3}[ -]?)?\b\d{5}[ -]?\d{5}\b/],
    ];
    return checks.filter(([, re]) => re.test(text)).map(([label]) => label);
  }

  const bytes = (hex) => hex.match(/../g).map((h) => parseInt(h, 16));
  const wave = (b, i, amp) => [2 + (b[i] % 8), amp, (b[i + 1] / 256) * TAU];

  // Everything needed to redraw a card, from fingerprints alone.
  // Every minted card signs the design version it was drawn with. Version 1 must never change:
  // to change look, lineColor, drawCore, COLORS, SPEEDS or paintCard, add a version 2 beside it.
  const DESIGN = 1;

  function look({ rootDna, dna, parentDna, brainPrint, voiceType }) {
    const r = bytes(rootDna);
    const base = [[3 + (r[8] % 5), 0.24, (r[9] / 256) * TAU], wave(r, 10, 0.1), wave(r, 12, 0.08)];
    const own = (print) => {
      if (print === rootDna) return [];
      const b = bytes(print);
      return [wave(b, 16, 0.11), wave(b, 18, 0.07)];
    };
    return {
      halo: Array.from({ length: 32 }, (_, i) => (r[i >> 2] >> ((i % 4) * 2)) & 3),
      shape: base.concat(own(dna)),
      shadow: parentDna ? base.concat(own(parentDna)) : null,
      colors: COLORS[voiceType] || COLORS.neutral,
      speed: SPEEDS[bytes(brainPrint)[0] % 4],
    };
  }

  // Two colours alternate between thin and bold lines. Three blend from the outside in.
  function lineColor(colors, j) {
    if (colors.length === 2) return colors[j % 4 ? 0 : 1];
    const p = (j / 13) * 2, i = Math.min(1, Math.floor(p)), a = bytes(colors[i].slice(1)), b = bytes(colors[i + 1].slice(1));
    return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * (p - i))).join(',')})`;
  }

  function outline(x, waves, R, rot) {
    x.beginPath();
    for (let i = 0; i <= 300; i++) {
      const h = (i / 300) * TAU;
      let r = R;
      for (const [k, amp, ph] of waves) r += R * amp * Math.cos(k * h + ph);
      x.lineTo(r * Math.cos(h + rot), r * Math.sin(h + rot));
    }
    x.closePath();
  }

  // Draws in a 400-unit box centred on the origin.
  function drawCore(x, l, t, { genesis = false, level = 0 } = {}) {
    const rot = 0.12 * Math.sin(t * 0.5 * l.speed);
    const R = 82 * (1 + 0.035 * Math.sin(t * 1.6 * l.speed));
    if (l.shadow) {
      outline(x, l.shadow, R * 1.1, rot);
      x.setLineDash([5, 7]); x.strokeStyle = '#AFA9EC'; x.lineWidth = 1.6; x.stroke(); x.setLineDash([]);
    }
    for (let j = 0; j < 14; j++) {
      outline(x, l.shape, R * (1 - j * 0.068), rot + j * 0.03);
      x.strokeStyle = lineColor(l.colors, j); x.lineWidth = j % 4 ? 1.2 : 2.2; x.stroke();
    }
    l.halo.forEach((h, i) => {
      const a = (i / 32) * TAU - TAU / 4, end = 158 + h * 6, lit = i < level;
      x.beginPath();
      x.moveTo(152 * Math.cos(a), 152 * Math.sin(a)); x.lineTo(end * Math.cos(a), end * Math.sin(a));
      x.strokeStyle = lit ? '#FAC775' : '#7F77DD'; x.lineWidth = lit ? 6 : 3.4; x.stroke();
    });
    if (genesis) {
      x.beginPath(); x.arc(0, 0, 187, 0, TAU); x.strokeStyle = '#FAC775'; x.lineWidth = 1.8; x.stroke();
      x.beginPath(); x.arc(187 * Math.cos(t * 0.5), 187 * Math.sin(t * 0.5), 7.5, 0, TAU);
      x.fillStyle = '#FAC775'; x.fill();
    }
  }

  // The name of a card's own page: its name in plain letters, then the start of its fingerprint, which keeps it unique.
  const page = (r) => [r.card.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''), r.print.slice(0, 12)].filter(Boolean).join('-');

  const api = { page, MIN_WORDS, LIMITS, DESIGN, label, plain, kept, overLimit, COLORS, tidy, words, sha, dnaPrint, cardPrint, changedWords, relation, findSecrets, look, drawCore };
  root.VoiceAgentCards = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
