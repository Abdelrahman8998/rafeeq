(() => {
  const install = document.getElementById('install-app');
  const offline = document.getElementById('offline-status');
  let pending;
  window.addEventListener('beforeinstallprompt', (e) => {
    if (!install) return;
    e.preventDefault();
    pending = e;
    install.hidden = false;
  });
  install?.addEventListener('click', async () => {
    if (!pending) return;
    const prompt = pending;
    pending = undefined;
    install.hidden = true;
    await prompt.prompt().catch(() => {});
  });
  window.addEventListener('appinstalled', () => { if (install) install.hidden = true; pending = undefined; });
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) {
    const help = document.getElementById('install-help');
    if (help) help.hidden = true;
  }
  const setStatus = (text) => { if (offline) offline.textContent = text; };
  if ('serviceWorker' in navigator) {
    const registration = navigator.serviceWorker.controller && !navigator.onLine ? Promise.resolve() : navigator.serviceWorker.register('./sw.js');
    registration.then(() => navigator.serviceWorker.ready).then(() => {
      setStatus('المصحف والأذكار جاهزان للقراءة بدون إنترنت. التلاوات المسموعة والراديو يحتاجان اتصالًا.');
    }).catch(() => setStatus('لم يكتمل حفظ الصفحات للجهاز. افتح التطبيق عبر HTTPS وأعد المحاولة.'));
  } else {
    setStatus('افتح التطبيق عبر HTTPS في متصفح يدعم التثبيت والعمل بدون إنترنت.');
  }
})();
