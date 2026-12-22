const PREFIX = 'rafiq-al-muslim-shell-';
const CACHE = PREFIX + '1.1.0';
const path = (name) => new URL(name, self.registration.scope).href;
const files = new Set([
  './', 'index.html', 'quran.html', 'azkar.html', 'prayer.html', 'qibla.html', 'radio.html',
  'quran.js', 'js/shell.js', 'js/prayer.js', 'js/adhan-library.js', 'manifest.webmanifest',
  'assets/shell.css','assets/fa/css/all.min.css','assets/fa/webfonts/fa-brands-400.woff2',
  'assets/fa/webfonts/fa-regular-400.woff2','assets/fa/webfonts/fa-solid-900.woff2','assets/fa/webfonts/fa-v4compatibility.woff2',
  'assets/fonts/cairo-latin.woff2','assets/fonts/cairo-arabic.woff2','assets/fonts/amiri-quran-arabic.woff2',
  'assets/audio/adhan.mp3','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'
].map(path));
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(c => c.addAll([...files].map(url => new Request(url,{cache:'reload'}))))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  if (!files.has(url.href)) return;
  e.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(url.href);
    if (!cached) return fetch(req);
    const range = req.headers.get('range');
    if (!range || url.href !== path('assets/audio/adhan.mp3')) return cached;
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return fetch(req);
    const bytes = await cached.arrayBuffer();
    const total = bytes.byteLength;
    const start = match[1] ? Number(match[1]) : Math.max(0,total-Number(match[2]));
    const end = match[1] && match[2] ? Math.min(total-1,Number(match[2])) : total-1;
    if (start > end || start >= total) return new Response(null,{status:416,headers:{'Content-Range':`bytes */${total}`}});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{
      'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${total}`,'Accept-Ranges':'bytes'
    }});
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = path('prayer.html');
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const page = tabs.find(tab => tab.url.split(/[?#]/)[0] === url);
    if (page) return page.focus();
    return self.clients.openWindow(url);
  })());
});
