const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
require('../pages/reader.js');

test('the reader is one file that needs nothing else, and its code is whole', async () => {
  const real = globalThis.fetch, at = (f) => path.join(__dirname, '..', f);
  let page;
  try {
    globalThis.fetch = async (f) => new Response(fs.readFileSync(at(f)));
    page = await CardReader.build();
  } finally { globalThis.fetch = real; }
  const scripts = [...page.matchAll(/<script(?: type="text\/plain" id="job")?>([^]*?)<\/script>/g)].map((m) => m[1]);
  // The page's own scripts, plus the worker and the setup.
  assert.equal(scripts.length, [...fs.readFileSync(at('scan.html'), 'utf8').matchAll(/<script src=/g)].length + 2);
  for (const s of scripts) new vm.Script(s);
  const html = page.replace(/<script[^]*?<\/script>/g, '').replace(/<style>[^]*?<\/style>/, '');
  assert.doesNotMatch(html, /src=|<link|href="[^"]/);
  assert.ok(!scripts[0].includes('importScripts('));
});
