(() => {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  const scope = new URL('./', location.href).href;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', scope).href, { scope }).catch(() => {});
  });
})();
