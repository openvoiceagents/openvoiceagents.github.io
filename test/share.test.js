// Search engines and shared links read these. A wrong address or a missing picture would fail quietly.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const at = (f) => path.join(__dirname, '..', f), read = (f) => fs.readFileSync(at(f), 'utf8');
const pages = fs.readdirSync(at('.')).filter((f) => f.endsWith('.html'));
const tag = (html, name) => (html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]+)">`)) || [])[1];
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
test('the sitemap lists every page except the empty card page, and robots.txt points to it', () => {
  const listed = [...read('sitemap.xml').matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), pages.filter((f) => f !== 'card.html').map((f) => site + (f === 'index.html' ? '' : f)).sort());
  assert.ok(read('robots.txt').includes(`Sitemap: ${site}sitemap.xml`));
});
