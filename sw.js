// Keeps the scan page on the device, so it opens and reads cards with no internet.
// When a listed file changes, change VERSION too: test/offline.test.js gives the new value.
const VERSION = '5ce36b32f5f8';
const FILES = [
  'scan.html', 'icon.svg', 'style.css', 'core/card.js', 'vendor/noble.js',
  'core/mint.js', 'data/genesis.js', 'core/rules.js', 'pages/box.js', 'pages/paint.js',
  'pages/ui.js', 'core/qr.js', 'pages/back.js', 'vendor/zxing.js', 'vendor/zxing.wasm',
  'pages/reader.js', 'pages/scan-page.js', 'scan-worker.js', 'core/wording.js', 'core/squeeze.js'
];
// Saved for addresses that start with "scan": the page and its worker. The other pages always load fresh.
const LISTS = ['data/minted.js', 'data/minted-signatures.js'], NAME = `voice-agent-cards-scan-${VERSION}`;
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll([...FILES, ...LISTS].map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('voice-agent-cards-scan-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), saved = await c.match(e.request, { ignoreSearch: true });
    // The list of minted cards grows, so refresh it quietly for next time.
    const list = LISTS.find((f) => e.request.url.endsWith('/' + f));
    if (saved && list) e.waitUntil(fetch(list, { cache: 'no-cache' }).then((r) => r.ok && c.put(list, r)).catch(() => {}));
    return saved || fetch(e.request);
  })());
});
