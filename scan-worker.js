// Does the slow squeezing away from the page, so nothing freezes.
// It stays in this folder because the offline copy covers only addresses that start with "scan". See sw.js.
importScripts('core/card.js', 'core/wording.js', 'core/squeeze.js', 'core/qr.js');
onmessage = async ({ data: { n, job, args } }) => {
  try { postMessage({ n, ok: await (job === 'warm' ? (CardQr.warm(), true) : CardQr[job](...args)) }); }
  catch (e) { postMessage({ n, bad: String(e.message || e) }); }
};
