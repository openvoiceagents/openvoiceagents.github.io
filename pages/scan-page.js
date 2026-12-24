(() => {
  'use strict';
  const B = CardBox, { el } = CardUi, $ = (id) => document.getElementById(id), video = $('video');
  let run = 0, got = CardQr.collector();
  ZXingWASM.prepareZXingModule({ overrides: globalThis.CARD_WASM ? { wasmBinary: CARD_WASM } : { locateFile: () => new URL('vendor/zxing.wasm', location.href).href } });
  const say = (t) => { $('said').textContent = t; };

  function stop() {
    run++; video.pause();
    if (video.srcObject) video.srcObject.getTracks().forEach((t) => t.stop());
    if (video.src) { URL.revokeObjectURL(video.src); video.removeAttribute('src'); }
    video.srcObject = null; video.hidden = true; $('camera').textContent = 'Use the camera';
    if ($('card').hidden) $('empty').hidden = false;
  }
  function progress() {
    $('bar').hidden = got.need < 2;
    $('bar').replaceChildren(...Array.from({ length: got.need }, (_, i) => { const e = document.createElement('i'); if (i < got.have) e.className = 'on'; return e; }));
    if (got.need > 1) say(`${got.have} of ${got.need} pieces${got.have < got.need ? '. Hold steady, or move closer.' : ''}`);
  }
  // Returns true once a whole card has been rebuilt.
  async function take(texts) {
    if (!texts.filter((t) => got.add(t)).length) return false;
    progress();
    const b = got.bytes();
    if (!b) return false;
    const id = got.id;
    stop(); say('Opening the card...'); got = CardQr.collector();
    try { await show(await CardBack.ask('unpack', id, b)); }
    catch (e) { say(`This card could not be opened: ${e.message}.`); }
    return true;
  }

  async function show(f) {
    // A real card never has these. In a prompt, they could hide orders for an agent.
    if (VoiceAgentCards.plain(f.card.prompt) !== f.card.prompt) throw new Error('its prompt has hidden characters, so it is not a real card');
    // The signatures are a big file and load last, so the page can be used before they are here.
    if (document.readyState === 'loading') await new Promise((go) => document.addEventListener('DOMContentLoaded', go, { once: true }));
    const on = B.known().find((x) => x.print === f.print), r = on && (on.sig ? on : B.rebuild(on, f.card.prompt));
    let listed = false;
    try { listed = r && !(await B.verify(r)).length; } catch { /* a parent's record could not be loaded */ }
    const card = listed ? r.card : f.card;
    const view = listed ? await B.view(r) : await CardUi.view({ ...f, c: card });
    $('empty').hidden = true; $('card').hidden = false; $('bar').hidden = true;
    $('card').setAttribute('aria-label', card.name); paintCard($('card').getContext('2d'), view, 1);
    $('title').textContent = card.name; $('lead').textContent = card.line;
    $('stack').replaceChildren(...[['Brain (LLM)', card.brain], ['Voice (TTS)', card.voice], ['Speech-to-text', card.stt || 'Any that suits the language']].flatMap(([k, v]) => [el('dt', k), el('dd', v)]));
    $('prompt').value = card.prompt; $('result').hidden = false;
    $('open').hidden = !listed || !!globalThis.CARD_READER; if (listed) $('open').href = B.pageOf(r);
    say(listed ? `Fingerprint and signature match. First minted by ${r.minter}.`
      : on ? `The fingerprint matches, so the prompt, brain and voice are right. Only spacing could differ. The list saved here says ${on.minter} minted it first, but its signature or family could not be checked.`
      : 'The fingerprint matches, so the prompt, brain and voice are right. Only spacing could differ. This card is not known here, so its name, family and minter are not checked. To check them or evolve it, ask for its card file.');
  }

  const eye = document.createElement('canvas'), ex = eye.getContext('2d', { willReadFrequently: true });
  async function look(src, w, h) {
    if (!w) return false;
    const s = Math.min(1, 4096 / Math.max(w, h));
    eye.width = w * s; eye.height = h * s; ex.drawImage(src, 0, 0, eye.width, eye.height);
    const me = run, found = await ZXingWASM.readBarcodes(ex.getImageData(0, 0, eye.width, eye.height), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 255 });
    return me === run && found.length ? take(found.map((f) => f.text)) : false;
  }
  async function watch(live) {
    const me = run;
    while (me === run && live()) {
      if (await look(video, video.videoWidth, video.videoHeight)) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    if (me === run) { const { have, need } = got; stop(); say(need ? `Found ${have} of ${need} pieces. Scan again to get the rest.` : 'No card code found. Fill more of the picture with the code.'); }
  }
  $('camera').onclick = async () => {
    if (video.srcObject) { stop(); say(''); return; }
    stop();
    const me = run;
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (me !== run) { cam.getTracks().forEach((t) => t.stop()); return; }
      video.srcObject = cam; video.hidden = false; $('empty').hidden = true; $('card').hidden = true; $('camera').textContent = 'Stop the camera';
      await video.play();
    } catch { stop(); say('The camera is not available. Allow it for this page, or choose a photo or video.'); return; }
    if (!got.need) say('Looking for a code...');
    watch(() => !!video.srcObject);
  };
  $('pick').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const f = $('file').files[0]; $('file').value = '';
    if (!f) return;
    stop(); say('Reading...');
    try {
      if (f.type.startsWith('image/')) {
        const pic = await createImageBitmap(f);
        const done = await look(pic, pic.width, pic.height);
        if (!done) say(got.need ? `Found ${got.have} of ${got.need} pieces. Add another photo, closer or sharper, to get the rest.` : 'No card code found in this picture.');
        return;
      }
      video.src = URL.createObjectURL(f); video.hidden = false; $('empty').hidden = true; $('card').hidden = true;
      await video.play(); watch(() => !video.ended);
    } catch { stop(); say(/\.(dng|heic|heif)$/i.test(f.name) ? 'This browser cannot open RAW or HEIC photos. Save it as a full-size JPEG and choose that.' : 'This file could not be opened.'); }
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('prompt').value); say('Copied.'); } catch { $('prompt').select(); say('Select the text and copy it yourself.'); }
  };

  // A phone's own camera opens this page with the first piece already in the link.
  const arrive = async () => { if (location.hash.length > 20 && !(await take([location.href])) && got.need > 1) say(`${got.have} of ${got.need} pieces. Use the camera or a photo to get the rest.`); };
  addEventListener('hashchange', arrive);
  arrive();
  $('keep').onclick = async () => {
    $('keep').disabled = true;
    try {
      CardUi.save('voice-agent-card-reader.html', new Blob([await CardReader.build()], { type: 'text/html' }));
      $('offline').textContent = 'Saved. Open that file in a browser on any computer to read cards, even if every website is gone.';
    } catch { $('offline').textContent = 'The reader could not be saved. Try again.'; }
    $('keep').disabled = false;
  };
  if (globalThis.CARD_READER) $('offline').textContent = 'This file is your own reader. It needs no website.';
  else if ('serviceWorker' in navigator) {
    // Saving the page for offline use is a big download, so it waits until the page itself is ready.
    const save = () => navigator.serviceWorker.register('sw.js', { scope: 'scan' }).then((reg) => {
      const w = reg.installing || reg.waiting || reg.active, ok = () => { if (w.state === 'activated') $('offline').textContent = 'Saved on this device. Scanning now works here with no internet.'; };
      w.addEventListener('statechange', ok); ok();
    }).catch(() => { $('offline').textContent = 'This page could not be saved for use without internet.'; });
    if (document.readyState === 'complete') save(); else addEventListener('load', save, { once: true });
  }
  CardUi.settle();
  CardBack.ask('warm').catch(() => {});
})();
