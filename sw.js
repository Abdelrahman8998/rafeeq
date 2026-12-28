/* رفيق المسلم: عامل خدمة واحد يخزّن التطبيق مرة واحدة ويخدمه من المخزون.
   لا تكرار: كل ملف يتخزن بنسخة واحدة، والبحث يستخدم نفس النسخة. */
const VERSION = '4.7.21'; // لازم يتغير مع كل إصدار، وإلا المتصفح يفضل يخدم نسخة قديمة
const CACHE = 'rafeeq-' + VERSION;

const CORE = [
  './',
  './index.html',
  './quran.html',
  './azkar.html',
  './prayer.html',
  './radio.html',
  './qibla.html',
  './tasbih.html',
  './names.html',
  './settings.html',
  './privacy.html',
  './sources.html',
  './battery.html',
  './more.html',
  './assets/shell-1.2.css',
  './assets/refinements-1.4.css',
  './assets/app-2.0.css',
  './assets/safe-area-1.0.css',
  './assets/dark-2.0.css',
  './assets/fa/css/icons.css',
  './assets/fa/webfonts/fa-solid-subset.woff2',
  './assets/fa/webfonts/fa-regular-400.woff2',
  './assets/fonts/cairo-arabic.woff2',
  './assets/fonts/cairo-latin.woff2',
  './assets/fonts/amiri-quran-arabic.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './js/pwa-1.9.js',
  './js/safe-area-1.0.js',
  './js/reading-1.8.js',
  './js/prayer-calculator.js',
  './js/prayer-1.3.js',
  './js/num-1.0.js',
  './js/qibla-1.9.js',
  './js/theme-2.0.js',
  './js/tasbih-2.0.js',
  './js/adhan-2.0.js',
  './js/home-prayer-1.0.js',
  './audio/adhan/adhan-minshawi.mp3',
  './audio/adhan/adhan-refat.mp3',
  './audio/adhan/adhan-alafasy.mp3',
  './audio/adhan/adhan-nafees.mp3',
  './audio/adhan/adhan-ozcan.mp3',
  './js/hls.min.js',
  './audio/adhan/adhan-husary.mp3',
  './quran.json',
  './data/adhkar/index.json',
  './data/adhkar/s-1.json',
  './data/adhkar/s-2.json',
  './data/adhkar/s-3.json',
  './data/adhkar/s-4.json',
  './data/adhkar/s-5.json',
  './data/adhkar/s-6.json',
  './data/adhkar/s-7.json',
  './data/adhkar/s-8.json',
  './data/adhkar/s-9.json',
  './data/adhkar/s-10.json',
  './data/adhkar/s-11.json',
  './data/adhkar/s-12.json',
  './data/adhkar/s-13.json',
  './data/adhkar/s-14.json',
  './data/adhkar/s-15.json',
  './data/adhkar/s-16.json',
  './data/adhkar/s-17.json',
  './data/adhkar/s-18.json',
  './data/adhkar/s-19.json',
  './names.html',
  './settings.html',
  './data/ayat-daily.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // كل ملف لوحده: لو واحد فشل ما يوقفش الباقي.
    await Promise.all(CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function cacheKey(request) {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return null;
  const isPage = url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    url.search = '';
  } else {
    url.searchParams.delete('v');
  }
  url.hash = '';
  return url.href;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const key = cacheKey(request);
  if (!key) return; // الخدمات الخارجية (التلاوات والبث والبحث عن المدن) تفضل على الشبكة.

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const isPage = request.mode === 'navigate' || key.endsWith('.html') || key.endsWith('/');
    if (isPage) {
      // الصفحات: الشبكة الأول، والمخزون لما النت يقطع
      try {
        const response = await fetch(request);
        if (response && response.status === 200 && response.type === 'basic') cache.put(key, response.clone());
        return response;
      } catch (error) {
        const cachedPage = await cache.match(key);
        if (cachedPage) return cachedPage;
        const home = await cache.match(new URL('./index.html', self.location).href);
        if (home) return home;
        return new Response('', { status: 504, statusText: 'offline' });
      }
    }
    // v3.8.7: الشبكة الأول للكود (CSS/JS) عشان أي تعديل يوصل من أول فتحة،
    // والباقي (خطوط وصور وصوت) من المخزون فورًا. الاتنين بيرجعوا للمخزون لو النت قطع.
    const isCode = /\.(css|js)$/i.test(key);
    if (!isCode) {
      const cachedAsset = await cache.match(key);
      if (cachedAsset) {
        fetch(request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') cache.put(key, response.clone());
        }).catch(() => {});
        return cachedAsset;
      }
    }
    try {
      const response = await fetch(request);
      if (response && response.status === 200 && response.type === 'basic') cache.put(key, response.clone());
      return response;
    } catch (error) {
      const cachedFallback = await cache.match(key);
      return cachedFallback || new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
