const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const L = require('../core/card.js');
const G = require('../data/genesis.js');
// Robin was minted first, before the current prompt layout. Minted is minted.
const first = require('../minted/000001-28d80566e746.json'), rest = G.filter((c) => c.id !== 'en-travel');
const uniq = (f) => new Set(G.map(f)).size;

test('144 cards: 12 industries by 12 languages, every job different', () => {
  assert.equal(G.length, 144);
  assert.equal(uniq((c) => c.lang), 12);
  assert.equal(uniq((c) => c.area), 12);
  assert.equal(uniq((c) => c.job), 144);
  assert.equal(uniq((c) => c.id), 144);
});
test('every name, line, opening and DNA is its own', async () => {
  for (const f of ['name', 'line', 'ask', 'goal']) assert.equal(uniq((c) => c[f]), 144, f);
  assert.equal(new Set(await Promise.all(G.map((c) => L.dnaPrint(c.prompt)))).size, 144);
});
test('every card obeys the limits and holds no secrets', () => {
  for (const c of G) {
    assert.deepEqual(L.overLimit(c), [], c.id);
    assert.deepEqual(L.findSecrets(c.prompt), [], c.id);
    assert.equal(L.label(c.name), c.name, c.id);
    assert.equal(L.label(c.line), c.line, c.id);
    assert.ok(L.COLORS[c.voiceType], c.id);
  }
});
test('no Genesis card is a small edit or sibling of another', () => {
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++)
    assert.equal(L.relation(G[i], G[j]).kind, 'child', `${G[i].id} ${G[j].id}`);
});
test('native text is in the right script', () => {
  const S = { hi: /\p{Script=Devanagari}/u, ko: /\p{Script=Hangul}/u, zh: /\p{Script=Han}/u, ar: /\p{Script=Arabic}/u, ru: /\p{Script=Cyrillic}/u, ja: /\p{Script=Hiragana}|\p{Script=Katakana}/u };
  for (const c of G) if (S[c.code]) { assert.match(c.line, S[c.code], c.id); assert.match(c.ask, S[c.code], c.id); }
});
test('every prompt is a full one, with the same working parts', () => {
  for (const c of rest) {
    assert.ok(c.prompt.length >= 14000 && c.prompt.length <= 22000, `${c.id} ${c.prompt.length}`);
    for (const part of ['# ROLE', '# HARD RULES', '# HOW YOU SPEAK', '# IF YOU MISHEAR', '# READING THE DATA', '# TOOLS', '# THE CALL', '# SITUATIONS', '# EARLY EXITS', '# BEFORE EVERY REPLY', '# VARIABLES'])
      assert.equal(c.prompt.split(`\n${part}`).length, part === '# ROLE' && c.prompt.startsWith(part) ? 1 : 2, `${c.id} ${part}`);
    assert.ok(c.prompt.includes('`end_call_tool`'), c.id);
  }
});
test('the opening shown in the gallery is the one in the prompt', () => {
  for (const c of rest) assert.ok(c.prompt.includes(c.ask.replace(/[.。]$/, '')), c.id);
});
test('the prompt can be cached: real variables only at the end, what changes per call last', () => {
  for (const c of rest) {
    const [top, data, extra] = c.prompt.split('\n# VARIABLES\n');
    assert.equal(extra, undefined, c.id);
    assert.ok(!top.includes('{{'), c.id);
    const [fixed, call, more] = data.split('\n### This call\n');
    assert.equal(more, undefined, c.id);
    assert.ok(fixed.includes('{{calling_hours}}'), c.id);
    for (const v of ['current_datetime', 'prev_call_context']) assert.ok(call.includes(`{{${v}}}`), `${c.id} ${v}`);
    // Every variable is listed once, and every {name} used above has its value below.
    const all = [...data.matchAll(/{{(\w+)}}/g)].map((m) => m[1]);
    assert.equal(new Set(all).size, all.length, c.id);
    for (const [, v] of top.matchAll(/{([a-z_]+)}/g)) assert.ok(v === 'braces' || all.includes(v), `${c.id} ${v}`);
  }
});
test('French, German and Spanish agents say they are AI in their first words', () => {
  // The EU AI Act, Article 50, asks for this from the start of the call since 2 August 2026.
  const SAYS = { fr: /agent IA/, de: /KI-Agent/, es: /agente de IA/ };
  for (const c of rest) if (SAYS[c.code]) {
    const call = c.prompt.slice(c.prompt.indexOf('\n# THE CALL'));
    assert.match(/^> (.*)$/m.exec(call)[1], SAYS[c.code], c.id);
  }
});
test('the readable copies in genesis/prompts match what was minted', () => {
  for (const c of rest) assert.equal(fs.readFileSync(path.join(__dirname, `../genesis/prompts/${c.id}.md`), 'utf8').trim(), c.prompt, c.id);
});
test('the ready-made fingerprints are right', async () => {
  for (const c of G) assert.deepEqual([c.dna, c.print], [await L.dnaPrint(c.prompt), await L.cardPrint(c)], c.id);
});
test('Robin is exactly the card that was minted', async () => {
  const robin = G.find((c) => c.id === 'en-travel');
  assert.equal(rest.length, 143);
  assert.equal(await L.cardPrint(robin), first.print);
  for (const f of Object.keys(first.card)) assert.equal(robin[f], first.card[f], f);
});
test('every name says who and what, and the prompt uses it', () => {
  for (const c of G) {
    assert.match(c.name, /^[\p{L}\p{M}'-]+, [A-Z][\p{L} -]+$/u, c.id);
    assert.ok(c.prompt.includes(`You are ${c.name.split(',')[0]}`), c.id);
  }
});
// The gender of every voice: Google's own list, and genesis/voices.md for ElevenLabs and Cartesia.
const GOOGLE = { woman: 'Achernar Aoede Autonoe Callirrhoe Despina Erinome Gacrux Kore Laomedeia Leda Pulcherrima Sulafat Vindemiatrix Zephyr', man: 'Achird Algenib Algieba Alnilam Charon Enceladus Fenrir Iapetus Orus Puck Rasalgethi Sadachbia Sadaltager Schedar Umbriel Zubenelgenubi' };
const TABLE = fs.readFileSync(path.join(__dirname, '../genesis/voices.md'), 'utf8').split('\n').filter((r) => r.startsWith('| `')).map((r) => r.split('|').slice(1, -1).map((x) => x.trim()));
const gender = (c) => {
  if (c.voice.includes('-Chirp3-HD-')) return Object.keys(GOOGLE).find((g) => GOOGLE[g].split(' ').includes(c.voice.split('-').pop()));
  const rows = TABLE.filter((r) => r[0] === `\`${c.voice}\`` && (c.voice.startsWith('eleven') || r[1] === c.lang));
  assert.equal(rows.length, 1, `${c.id} ${c.voice}`);
  assert.match(rows[0][3], /[\w-]{20,}/);
  return rows[0][2];
};
const share = (f) => G.reduce((n, c) => ((n[f(c)] = (n[f(c)] || 0) + 1), n), {});
test('three brains and three voice makers share the cards equally', () => {
  assert.deepEqual(share((c) => c.brain), { 'claude-haiku-5-5': 48, 'gemma-4-31b-it': 48, 'deepseek-v4.1-flash-1214': 48 });
  assert.deepEqual(share((c) => (c.voice.includes('-Chirp3-HD-') ? 'google' : c.voice.split(' ')[0])), { eleven_v4_turbo: 48, 'sonic-3.6': 48, google: 48 });
  for (const c of G) if (['Healthcare', 'Banking', 'Insurance'].includes(c.area)) assert.equal(c.brain, 'claude-haiku-5-5', c.id);
});
test('every voice is real, speaks the language, and is used once per language', () => {
  const LOCALE = { hi: 'hi-IN', en: 'en-GB', ko: 'ko-KR', zh: 'cmn-CN', es: 'es-ES', ar: 'ar-XA', fr: 'fr-FR', pt: 'pt-BR', ru: 'ru-RU', id: 'id-ID', de: 'de-DE', ja: 'ja-JP' };
  assert.equal(uniq((c) => c.code + c.voice), 144);
  for (const c of G) {
    assert.ok(gender(c), c.id);
    if (c.voice.includes('-Chirp3-HD-')) assert.equal(c.voice.split('-Chirp3-HD-')[0], LOCALE[c.code], c.id);
  }
  assert.equal(G.find((c) => c.id === 'en-travel').voice, 'sonic-3.6 Eden Clear Advisor');
});
test('every industry has six women and six men, and Robin in travel is non-binary', () => {
  for (const area of new Set(G.map((c) => c.area)))
    assert.equal(G.filter((c) => c.area === area && gender(c) === 'woman').length, area === 'Travel' ? 5 : 6, area);
  assert.deepEqual(G.filter((c) => /non-binary/.test(c.prompt)).map((c) => c.id), ['en-travel']);
});
test('only Robin has the blended core', () => {
  assert.deepEqual(G.filter((c) => c.voiceType === 'blend').map((c) => c.id), ['en-travel']);
});
