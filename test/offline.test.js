const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const at = (f) => path.join(__dirname, '..', f), sw = fs.readFileSync(at('sw.js'), 'utf8');
const files = JSON.parse(/FILES = (\[[^\]]+\])/.exec(sw)[1].replace(/'/g, '"'));

test('the offline copy has every file the scan page and its worker need', () => {
  const need = [...fs.readFileSync(at('scan.html'), 'utf8').matchAll(/(?:src|stylesheet" href)="([^"]+)"/g)].map((m) => m[1]);
  need.push(...[...fs.readFileSync(at('scan-worker.js'), 'utf8').matchAll(/'([\w/-]+\.js)'/g)].map((m) => m[1]), 'scan.html', 'scan-worker.js', 'vendor/zxing.wasm');
  assert.deepEqual(need.filter((f) => !/^data\/minted(-signatures)?\.js$/.test(f) && !files.includes(f)), []);
});
test('the offline version matches its files', () => {
  const h = crypto.createHash('sha256');
  files.forEach((f) => h.update(fs.readFileSync(at(f))));
  assert.equal(/VERSION = '([^']+)'/.exec(sw)[1], h.digest('hex').slice(0, 12), 'A file changed. Put this value in VERSION in sw.js, or phones keep the old copy.');
});
