(() => {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  try { if (window.RafiqNative && RafiqNative.isNative && RafiqNative.isNative()) return; } catch (e) {}
  const scope = new URL('./', location.href).href;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', scope).href, { scope }).catch(() => {});
  });
})();
