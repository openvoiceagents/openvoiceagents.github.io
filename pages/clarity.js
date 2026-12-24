// Records visits, clicks and scrolling with Microsoft Clarity, without cookies. The Make and Scan pages never load it, and card pages
// hide the boxes people type in. Copies of this project send nothing, and neither does a browser that asks not to be tracked.
(() => {
  'use strict';
  if (location.hostname !== 'openvoiceagents.github.io' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const clarity = (...args) => { clarity.q.push(args); };
  clarity.q = []; globalThis.clarity = clarity;
  clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
  document.head.append(Object.assign(document.createElement('script'), { async: true, crossOrigin: 'anonymous', src: 'https://www.clarity.ms/tag/zy8dg9yk5f' }));
})();
