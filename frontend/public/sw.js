const CACHE = 'filmelo-offline-2';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.add('/offline.html'))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});

// Phone notifications
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* an empty push still has to show something */ }
  const url = /^\/(?!\/)/.test(d.url || '') ? d.url : '/';
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Filmelo', { body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/badge.png', tag: d.tag, renotify: !!d.tag, vibrate: [60, 40, 90], data: { url } }),
    self.navigator.setAppBadge?.().catch(() => {}),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ type: 'push' }))),
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => new URL(x.url).origin === self.location.origin);
    if (!c) return self.clients.openWindow(url);
    c.postMessage({ type: 'go', url }); return c.focus();
  }));
});
