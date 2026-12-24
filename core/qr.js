// Turns a card into QR codes and back. Version 1 is locked: codes already printed must always open.
((root) => {
  'use strict';
  // No address is part of the format, so no card depends on one website. A copy that is online puts its own scan page
  // in front of the card, for normal phone cameras. Any other copy writes this name instead. Readers accept both.
  const NAME = 'VOICE-AGENT-CARD#';
  const front = () => (root.location && root.location.protocol === 'https:' ? new URL('scan.html', root.document ? root.document.baseURI : root.location.href).href + '#' : NAME);
  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*-./', VERSION = 1, HEAD = 13;
  // How much of a card the biggest QR code can carry after an address of this length.
  const most = (start) => Math.min(2770, Math.floor((23611 - 8 * start.length) / 8.25) - HEAD - 5);
  const FIELDS = ['name', 'line', 'brain', 'voice', 'voiceType', 'stt'], HEX = /^[0-9a-f]{64}$/;
  let ready;
  // Learns the shared wording once. Takes a second or two, so run it in a worker.
  const base = () => (ready ||= new Squeeze.CM().train(CARD_WORDING));

  // Three letters carry two bytes, using only characters that QR codes store tightly and links allow.
  function toText(b) {
    let out = '';
    for (let i = 0; i < b.length; i += 2) {
      const two = i + 1 < b.length;
      let n = two ? b[i] * 256 + b[i + 1] : b[i];
      for (let j = 0; j < (two ? 3 : 2); j++) { out += ABC[n % 41]; n = Math.floor(n / 41); }
    }
    return out;
  }
  function toBytes(t) {
    const out = [];
    for (let i = 0; i < t.length; i += 3) {
      const k = Math.min(3, t.length - i);
      let n = 0;
      for (let j = k - 1; j >= 0; j--) { const v = ABC.indexOf(t[i + j]); if (v < 0) return null; n = n * 41 + v; }
      if (k === 1 || n > (k === 3 ? 65535 : 255)) return null;
      k === 3 ? out.push(n >> 8, n & 255) : out.push(n);
    }
    return Uint8Array.from(out);
  }

  // One code when the card fits. Otherwise a square of codes: 2 by 2, then 3 by 3, and so on. Fewer, fuller codes photograph best.
  function cut(print, b) {
    let start = front(), side = 1;
    if (start.length > 200) start = NAME;
    while (b.length > most(start) * side * side) side++;
    const k = side * side, size = Math.ceil(b.length / k);
    if (b.length > 65535) return null;
    return Array.from({ length: k }, (_, i) => {
      const f = new Uint8Array(HEAD + size);
      f.set([VERSION, ...print.slice(0, 16).match(/../g).map((h) => parseInt(h, 16)), k, i, b.length >> 8, b.length & 255]);
      f.set(b.slice(i * size, (i + 1) * size), HEAD);
      return start + toText(f);
    });
  }

  function collector() {
    let id = null, k = 0, len = 0, size = 0, parts = [];
    return {
      get have() { return parts.filter(Boolean).length; }, get need() { return k; }, get id() { return id; },
      // Takes a code from any copy of this project, not only ours. Returns true when it brought something new.
      add(text) {
        const m = /^(?:https?:\/\/[^#]+|VOICE-AGENT-CARD)#(.+)$/.exec(text), f = m && toBytes(m[1]);
        if (!f || f.length <= HEAD || f[0] !== VERSION || f[10] >= f[9]) return false;
        const from = [...f.slice(1, 9)].map((x) => x.toString(16).padStart(2, '0')).join(''), total = f[11] * 256 + f[12];
        if (total > (f.length - HEAD) * f[9]) return false;
        if (id !== from || k !== f[9] || len !== total || size !== f.length - HEAD) { id = from; k = f[9]; len = total; size = f.length - HEAD; parts = Array(k).fill(null); }
        if (parts[f[10]]) return false;
        parts[f[10]] = f.slice(HEAD);
        return true;
      },
      bytes() {
        if (!k || parts.some((p) => !p)) return null;
        const out = new Uint8Array(k * size);
        parts.forEach((p, i) => out.set(p, i * size));
        return out.slice(0, len);
      },
    };
  }

  // Family details travel along so the card can be redrawn, but only the public list can prove them.
  function squeeze(r, parentDna) {
    const data = [...FIELDS.map((f) => r.card[f] || ''), ...(r.kind === 'founder' ? [] : [r.kind, r.generation, r.root, parentDna || ''])];
    // The prompt goes in as plain text on its own, which squeezes better than inside JSON.
    return Squeeze.enc(base().clone(), JSON.stringify(data) + '\n' + r.card.prompt);
  }
  const pack = (r, parentDna) => cut(r.print, squeeze(r, parentDna));
  // Throws unless the card inside matches the fingerprint printed on every piece.
  async function unpack(id, bytes) {
    const L = globalThis.VoiceAgentCards, text = Squeeze.dec(base().clone(), bytes), at = text.indexOf('\n'), d = JSON.parse(text.slice(0, at));
    if (!Array.isArray(d) || (d.length !== 6 && d.length !== 10) || d.slice(0, 6).some((v) => typeof v !== 'string')) throw new Error('not a card');
    const card = { ...Object.fromEntries(FIELDS.map((f, i) => [f, d[i]])), prompt: text.slice(at + 1) }, [kind = 'founder', generation = 1, root, parentDna] = d.slice(6);
    if (L.overLimit(card).length) throw new Error('over the limit');
    const dna = await L.dnaPrint(card.prompt), print = await L.cardPrint(card);
    if (!print.startsWith(id)) throw new Error('fingerprint does not match');
    if (d.length === 10 && !(['sibling', 'child'].includes(kind) && Number.isInteger(generation) && generation > 0 && HEX.test(root) && (kind === 'sibling' ? parentDna === '' || HEX.test(parentDna) : HEX.test(parentDna)))) throw new Error('not a card');
    return { card, print, dna, kind, generation, root: root || dna, parentDna: kind === 'child' ? parentDna : null };
  }

  globalThis.CardQr = { NAME, cut, collector, squeeze, pack, unpack, warm: base };
  if (typeof module !== 'undefined') module.exports = globalThis.CardQr;
})(globalThis);
