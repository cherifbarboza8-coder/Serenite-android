// Alertes du site (Ensemble, famille) : affiche l'alerte, puis ouvre le départ concerné. Ne garde rien en mémoire.
const safe = (u) => (typeof u === 'string' && /^\/(famille|mineur|ensemble(\/[0-9a-f-]{36})?)$/.test(u) ? u : '/ensemble');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  const url = safe(m.url);
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window' });
    // La discussion est déjà sous les yeux : pas d'alerte.
    if (url.startsWith('/ensemble/') && pages.some((p) => p.focused && new URL(p.url).pathname === '/app' + url)) return;
    await self.registration.showNotification(m.title || 'Sérénité', { body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: '/app/icon-192.png', data: { url } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = safe(e.notification.data && e.notification.data.url);
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window' });
    const page = pages.find((p) => new URL(p.url).pathname.startsWith('/app'));
    if (page) { await page.focus().catch(() => {}); page.postMessage({ open: url }); return; }
    await self.clients.openWindow('/app' + url);
  })());
});
