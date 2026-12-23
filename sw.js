// One-time removal of the former offline worker. No registration, interception or caching here.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  const own = (await caches.keys()).filter(name => name.startsWith('rafiq-al-muslim-shell-'));
  await Promise.all(own.map(name => caches.delete(name)));
  await self.registration.unregister();
  const oldTabs = await self.clients.matchAll({type:'window'});
  await Promise.allSettled(oldTabs.map(tab => {
    const url = new URL(tab.url);
    if (!url.href.startsWith(self.registration.scope)) return;
    // Force old tabs through the network once, without keeping a stale reload loop.
    url.searchParams.set('v','1.8.1');
    return tab.navigate(url.href);
  }));
})()));
