const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const T = require('../core/try.js'), G = require('../data/genesis.js'), E = require('../data/examples.js');
const english = G.filter((g) => g.code === 'en');

test('every English Genesis card has an example for exactly its own blanks', () => {
  assert.deepEqual(Object.keys(E).sort(), english.map((g) => g.id).sort());
  for (const g of english) {
    const { say, ...values } = E[g.id];
    assert.ok(say, g.id);
    assert.deepEqual(Object.keys(values).sort(), T.blanks(g.prompt).filter((n) => n !== 'current_datetime').sort(), g.id);
    assert.deepEqual(T.blanks(T.fill(g.prompt, { ...values, current_datetime: 'now' })), [], g.id);
  }
});
test('examples use only phone numbers kept for fiction, and emergency numbers', () => {
  for (const [id, e] of Object.entries(E)) for (const [n] of JSON.stringify(e).matchAll(/\b\d{3}-\d{4}\b/g)) assert.match(n, /^555-01\d\d$/, id);
});
test('filling in a card leaves the rest of its prompt alone', () => {
  assert.equal(T.fill('Hi {{a}}, {b}, {{c}}', { a: '$& {{c}}', c: '' }), 'Hi $& {{c}}, {b}, ');
  assert.equal(T.fill('{{constructor}} {{a}}', {}), '{{constructor}} {{a}}');
});
test('a Vapi agent carries the whole prompt, a live clock and nothing secret', () => {
  const g = english.find((x) => x.id === 'en-banking'), body = T.vapi(g, E[g.id], 'Asia/Kolkata'), said = body.model.messages[0].content;
  assert.equal(said, T.fill(g.prompt, { ...E[g.id], current_datetime: '{{"now" | date: "%A %d %B %Y, %H:%M", "Asia/Kolkata"}}' }));
  assert.ok(body.name.length <= 40);
  assert.deepEqual(Object.keys(body).sort(), ['firstMessageMode', 'model', 'name', 'transcriber', 'voice']);
  assert.deepEqual(english.filter(T.sameLlm).length, english.filter((x) => x.brain === body.model.model).length);
});
test('every Genesis card makes a Vapi agent in its own language, with no blank left and a voice like its own', () => {
  for (const g of G) {
    const a = T.vapi(g, {}, 'UTC', g.code), said = a.model.messages[0].content;
    assert.doesNotMatch(said, /\{\{\w+\}\}/, g.id); assert.equal(a.transcriber.language, g.code);
    assert.deepEqual(a.voice, { provider: 'vapi', voiceId: T.speaker(g), version: '2' });
  }
  assert.equal(T.vapi(G[0], {}, 'UTC').transcriber.language, 'multi');
  const listed = [...fs.readFileSync(path.join(__dirname, '../genesis/voices.md'), 'utf8').matchAll(/^\| `(.+?)` .*\| (woman|man) \|/gm)];
  assert.ok(listed.length > 50);
  for (const [, voice, who] of listed) assert.equal(T.speaker({ voice }), who === 'woman' ? 'Clara' : 'Elliot', voice);
});
const step = (a, id) => a.workflow_definition.nodes.find((n) => n.id === id).data;
test('a Dograh agent has rules, an opening, a conversation and a goodbye, and nothing of the prompt is lost', () => {
  for (const g of G) {
    const a = T.dograh(g, {}, 'Asia/Kolkata'), { nodes, edges } = a.workflow_definition, sent = nodes.map((n) => n.data.prompt).join('\n');
    assert.deepEqual(nodes.map((n) => n.type), ['globalNode', 'startCall', 'agentNode', 'endCall'], g.id);
    for (const line of g.prompt.replace('{{current_datetime}}', '{{current_weekday_Asia/Kolkata}} {{current_time_Asia/Kolkata}}').split('\n')) assert.ok(line === '---' || sent.includes(line.trim()), `${g.id}: ${line}`);
    for (const id of ['opening', 'talk']) assert.ok(step(a, id).allow_interrupt && step(a, id).add_global_prompt && edges.some((e) => e.source === id && e.target === 'goodbye'));
    // Dograh reads these marks as code, and it refuses a prompt of 65,536 letters or more.
    assert.doesNotMatch(sent, /\{%|\{#/, g.id); assert.ok(sent.length < 65536);
    if (g.id === 'en-travel') continue;
    assert.ok(!step(a, 'rules').prompt.includes('# THE CALL') && step(a, 'talk').prompt.includes('# THE CALL'), g.id);
    assert.ok(step(a, 'opening').prompt.length < 6000, `${g.id}: opening is ${step(a, 'opening').prompt.length} long`);
  }
});
test('a Dograh agent speaks the exact opening line, but only when every detail in it is known', () => {
  const g = G.find((x) => x.id === 'en-banking');
  assert.equal(step(T.dograh(g, { bank_name: 'Bright Bank', customer_name: 'Sam Lee' }, 'UTC'), 'opening').greeting, 'Hello, this is Sarah from Bright Bank. Am I speaking with Sam Lee?');
  assert.equal(step(T.dograh(g, { bank_name: 'Bright Bank' }, 'UTC'), 'opening').greeting, '');
  for (const x of G) { const all = Object.fromEntries(T.blanks(x.prompt).map((b) => [b, 'Test'])); assert.ok(step(T.dograh(x, all, 'UTC'), 'opening').greeting, x.id); }
});
test('a prompt laid out in another way stays whole', () => {
  const a = T.dograh({ name: 'Mia', prompt: 'You are Mia. Be kind.' }, {}, 'UTC');
  assert.equal(step(a, 'rules').prompt, 'You are Mia. Be kind.'); assert.match(step(a, 'opening').prompt, /Open the call now/);
});
