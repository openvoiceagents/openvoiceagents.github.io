// Search engines and shared links read these. A wrong address or a missing picture would fail quietly.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = (f) => path.join(__dirname, '..', f), read = (f) => fs.readFileSync(at(f), 'utf8');
const pages = fs.readdirSync(at('.')).filter((f) => f.endsWith('.html'));
const tag = (html, name) => (html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`)) || [])[1];
const MINTED = require('../data/minted.js'), L = require('../core/card.js'), { site: make } = require('../site.js');
const site = tag(read('index.html'), 'og:url');

test('every page has its own title, description and a picture that exists', () => {
  const titles = new Set(), about = new Set();
  for (const f of pages) {
    const html = read(f), title = html.match(/<title>(.+)<\/title>/)[1], text = tag(html, 'description');
    titles.add(title); about.add(text);
    assert.ok(text.length <= 160, `${f}: ${text.length} letters, so search results would cut it`);
    assert.equal(tag(html, 'og:url'), site + (f === 'index.html' ? '' : f), f);
    for (const kind of ['og', 'twitter']) {
      assert.equal(tag(html, `${kind}:title`), title, f); assert.equal(tag(html, `${kind}:description`), text, f);
      const picture = tag(html, `${kind}:image`); assert.ok(picture.startsWith(site) && fs.existsSync(at(picture.slice(site.length))), `${f} ${picture}`);
    }
  }
  assert.deepEqual([titles.size, about.size], [pages.length, pages.length]);
});
test('the sitemap lists every page and card except the empty card page, and robots.txt points to it', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), pages.filter((f) => f !== 'card.html').map((f) => site + (f === 'index.html' ? '' : f)).concat(MINTED.map((r) => `${site}cards/${L.page(r)}.html`)).sort());
  assert.ok(read('robots.txt').includes(`Sitemap: ${site}sitemap.xml`));
});
test('every listed card has a page and a picture of its own, and nothing else is in those folders', () => {
  const names = MINTED.map(L.page).sort();
  assert.equal(new Set(names).size, MINTED.length);
  assert.deepEqual(fs.readdirSync(at('cards')).sort(), names.map((n) => `${n}.html`).sort());
  assert.deepEqual(fs.readdirSync(at('share/cards')).sort(), names.map((n) => `${n}.jpg`).sort());
  for (const r of MINTED) {
    const html = read(`cards/${L.page(r)}.html`);
    assert.ok(tag(html, 'og:image') === `${site}share/cards/${L.page(r)}.jpg` && tag(html, 'description').length <= 160 * 5, r.card.name);
    assert.ok(html.includes(`data-card="${r.print}"`) && html.includes('<base href="../">'));
  }
});
test('a card cannot put code or tags into its page', () => {
  const evil = '"><script>alert(1)</script><base href="//x.example/"></textarea><img src=x onerror=alert(1)>$& $1';
  const r = { print: 'a'.repeat(64), minter: 'Someone', card: { name: evil, line: evil, prompt: evil, brain: evil, voice: evil } };
  const [[file, html]] = Object.entries(make([r], at('.')));
  assert.match(file, /^cards\/[a-z0-9-]+\.html$/);
  assert.equal(html.match(/<base/g).length, 1); assert.doesNotMatch(html, /<img|<script(?! src="[\w/-]+\.js"><\/script>)|\son\w+=[^&]*alert\(1\)>/);
  assert.equal(html.match(/<\/textarea>/g).length, 1);
});
