const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const at = (f) => path.join(__dirname, '..', f), G = require('../data/genesis.js');

test('every local link in the docs opens a real file', () => {
  for (const doc of ['README.md', 'GUIDE.md', 'RULES.md', 'AGENTS.md', 'CONTRIBUTING.md', 'SECURITY.md', 'llms.txt']) {
    for (const [, link] of fs.readFileSync(at(doc), 'utf8').matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) if (!/^https?:/.test(link)) assert.ok(fs.existsSync(at(link)), `${doc}: ${link}`);
  }
});
test('llms.txt links every Genesis card to its own record', () => {
  const links = [...fs.readFileSync(at('llms.txt'), 'utf8').matchAll(/^- \[(.+)\]\((minted\/.+\.json)\)/gm)];
  const prints = links.map(([, name, file]) => { const r = JSON.parse(fs.readFileSync(at(file), 'utf8')); assert.equal(r.card.name, name); return r.print; });
  assert.deepEqual(prints.sort(), G.map((g) => g.print).sort());
});
test('the list of agents links all 144 scripts, and each one is the minted prompt', () => {
  const ids = [...fs.readFileSync(at('genesis/README.md'), 'utf8').matchAll(/\(prompts\/(.+?)\.md\)/g)].map((m) => m[1]);
  assert.deepEqual(ids.sort(), G.map((g) => g.id).sort());
  for (const g of G) assert.equal(fs.readFileSync(at(`genesis/prompts/${g.id}.md`), 'utf8').trim(), g.prompt.trim(), g.id);
});
