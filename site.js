// Makes the public page of every card on the list, and the sitemap. list.js writes them, so do not edit cards/ or sitemap.xml by hand.
// Each page is card.html with its own title, text and picture, so search engines and shared links can show that card.
const fs = require('node:fs'), path = require('node:path');
const L = require('./core/card.js'), G = require('./data/genesis.js');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
// Names and prompts come from strangers. Nothing in them may act as part of the page.
const safe = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const swap = (s, what, text) => { if (!s.match(what)) throw new Error(`card.html changed: ${what}`); return s.replace(what, () => text); };
// Search results show about 160 letters.
const short = (s) => (s.length <= 160 ? s : `${s.slice(0, 157).replace(/\s+\S*$/, '')}...`);

function about(r) {
  const g = G.find((x) => x.print === r.print);
  if (!g) return short(`${r.card.line} A voice AI agent on one card: prompt, LLM and voice.`.trim());
  const goal = g.goal.replace(/^You (.)/, (_, a) => a.toUpperCase()), more = `Free ${g.lang} voice AI agent prompt.`;
  return short(`${more} ${goal}`);
}

function page(r, site, home) {
  const name = L.page(r), url = `${site}cards/${name}.html`, title = `${r.card.name} | Voice AI agent prompt`, text = about(r);
  const own = `share/cards/${name}.jpg`, picture = site + (fs.existsSync(path.join(home, own)) ? own : 'share/home.jpg'), alt = `The voice agent card ${r.card.name}`;
  const tags = [['property', 'og:type', 'website'], ['property', 'og:site_name', 'Voice Agent Cards'], ['property', 'og:url', url], ['property', 'og:title', title], ['property', 'og:description', text],
    ['property', 'og:image', picture], ['property', 'og:image:width', 1200], ['property', 'og:image:height', 630], ['property', 'og:image:alt', alt],
    ['name', 'twitter:card', 'summary_large_image'], ['name', 'twitter:title', title], ['name', 'twitter:description', text], ['name', 'twitter:image', picture], ['name', 'twitter:image:alt', alt]];
  let html = read('card.html');
  html = swap(html, '<html lang="en">', `<!-- Built by list.js from card.html. Do not edit. -->\n<html lang="en" data-card="${r.print}">`);
  // The page sits one folder down, so every address in it starts from the folder above.
  html = swap(html, "base-uri 'none'", "base-uri 'self'");
  html = swap(html, /<title>[^]*?(?=<link rel="icon")/, `<base href="../">\n<title>${safe(title)}</title>\n<meta name="description" content="${safe(text)}">\n<link rel="canonical" href="${url}">\n${tags.map(([k, n, v]) => `<meta ${k}="${n}" content="${safe(v)}">\n`).join('')}`);
  html = swap(html, '<h1 id="name"></h1>', `<h1 id="name">${safe(r.card.name)}</h1>`);
  html = swap(html, 'dir="auto"></p>', `dir="auto">${safe(r.card.line)}</p>`);
  // A line break right after the tag is dropped by browsers, so add one to keep the prompt exact.
  return swap(html, 'spellcheck="false"></textarea>', `spellcheck="false">\n${safe(r.card.prompt)}</textarea>`);
}

// Returns every file as text, by its path.
function site(records, home) {
  const at = read('index.html').match(/property="og:url" content="([^"]+)"/)[1], out = {};
  for (const r of records) out[`cards/${L.page(r)}.html`] = page(r, at, home);
  const all = ['', 'genesis.html', 'list.html', 'make.html', 'scan.html', ...Object.keys(out)];
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((f) => `  <url><loc>${at}${f}</loc></url>\n`).join('')}</urlset>\n`;
  return out;
}
module.exports = { site };
