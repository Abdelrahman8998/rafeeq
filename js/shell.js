(() => {
  // Defer installation UI for this release without changing offline availability.
  window.addEventListener('beforeinstallprompt', (event) => event.preventDefault());
  if ('serviceWorker' in navigator && (!navigator.serviceWorker.controller || navigator.onLine)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
