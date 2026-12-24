// Draws the picture people see when they share a card's page: share/cards/<page name>.jpg, for every card that has none yet.
// node pictures.js        needs Node 22 or newer and Chrome. If Chrome is somewhere unusual, set CHROME to its path
// The pages need the pictures to exist first, so run "node list.js build" afterwards.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn } = require('node:child_process');
const L = require('./core/card.js'), MINTED = require('./data/minted.js');
const DIR = path.join(__dirname, 'share/cards'), CHROME = process.env.CHROME || { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }[process.platform] || 'google-chrome';
const until = (stream, what) => new Promise((ok, no) => { let all = ''; stream.on('data', (d) => { all += d; const m = what.exec(all); if (m) ok(m[1]); }); stream.on('end', () => no(new Error(`It closed early. ${all.slice(-300)}`))); });

// Runs inside the site's own page, with its painter.
async function draw(print) {
  const r = MINTED.find((x) => x.print === print), v = await CardBox.view(r), F = getComputedStyle(document.body).fontFamily, k = document.createElement('canvas'), c = document.createElement('canvas');
  k.width = 1080; k.height = 1620; const p = k.getContext('2d'); p.scale(1.5, 1.5); paintCard(p, v, 1);
  c.width = 1200; c.height = 630; const x = c.getContext('2d'), [who, ...job] = r.card.name.split(', '), g = GENESIS.find((q) => q.print === print);
  const put = (text, y, font, color) => { x.font = `${font} ${F}`; x.fillStyle = color; x.fillText(text, 64, y); };
  x.fillStyle = '#070910'; x.fillRect(0, 0, 1200, 630); x.imageSmoothingQuality = 'high';
  put('Voice Agent Cards', 92, '600 24px', '#A9ABC4');
  // Long names wrap, then shrink until they fit.
  const wrap = (text) => text.split(' ').reduce((all, w) => { const last = all.at(-1); if (last && x.measureText(`${last} ${w}`).width <= 640) all[all.length - 1] = `${last} ${w}`; else all.push(w); return all; }, []);
  let size = 72, lines;
  do { x.font = `700 ${size}px ${F}`; lines = [who, job.join(', ')].filter(Boolean).flatMap(wrap); size -= 4; } while (size > 24 && (lines.length > 3 || lines.some((t) => x.measureText(t).width > 640)));
  size += 4; lines.forEach((t, i) => put(t, 250 + i * size * 1.13, `700 ${size}px`, '#EEEDFE'));
  const y = 250 + lines.length * size * 1.13;
  put(g ? `${g.lang} voice AI agent for ${g.area.toLowerCase()}` : 'A voice AI agent on one card', y, '400 28px', '#A9ABC4'); put('Full prompt, LLM and voice. Free to use.', y + 40, '400 28px', '#A9ABC4');
  put(document.querySelector('meta[property="og:url"]').content.replace(/^https?:\/\/|\/$/g, ''), 560, '600 24px', '#FAC775');
  x.shadowColor = '#000'; x.shadowBlur = 30; x.drawImage(k, 762, 33, 376, 564);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

async function main() {
  const todo = MINTED.map((r) => [r.print, path.join(DIR, `${L.page(r)}.jpg`)]).filter(([, f]) => !fs.existsSync(f));
  if (!todo.length) return console.log('Every card has a picture.');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-')), site = spawn(process.execPath, [path.join(__dirname, 'cli.js'), 'open', '--port', '8155']);
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank']);
  try {
    const [at, link] = await Promise.all([until(site.stdout, /(http:\S+)/), until(chrome.stderr, /ws:\/\/([^/]+)\//), new Promise((_, no) => chrome.on('error', no))].slice(0, 2));
    const tab = await (await fetch(`http://${link}/json/new?${encodeURIComponent(`${at}/index.html`)}`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (waiting.has(m.id)) { waiting.get(m.id)(m.result); waiting.delete(m.id); } };
    let n = 0;
    const run = async (expression) => { const r = await new Promise((ok) => { waiting.set(++n, ok); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
    await run('new Promise((ok) => (document.readyState === "complete" ? ok() : addEventListener("load", () => ok())))');
    fs.mkdirSync(DIR, { recursive: true });
    for (const [print, file] of todo) fs.writeFileSync(file, Buffer.from(await run(`(${draw})(${JSON.stringify(print)})`), 'base64'));
    ws.close(); console.log(`Drew ${todo.length} pictures.`);
  } finally {
    site.kill(); const gone = new Promise((ok) => chrome.on('close', ok)); if (chrome.kill()) await gone; fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
