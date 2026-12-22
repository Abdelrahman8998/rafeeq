(() => {
  // Cleanup only for visitors coming from older versions. Preference/counter data is separate.
  const appScope = new URL('./', location.href).href;
  const workerURL = new URL('sw.js', appScope).href;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration(appScope).then(reg => {
      if (reg && reg.scope === appScope && [reg.active,reg.waiting,reg.installing].some(worker => worker?.scriptURL === workerURL)) return reg.unregister();
    }).catch(() => {});
  }
  if ('caches' in window) caches.keys().then(names => Promise.all(names.filter(name => name.startsWith('rafiq-al-muslim-shell-')).map(name => caches.delete(name)))).catch(() => {});
})();
