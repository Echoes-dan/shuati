// 网络优先：刷新时永远先取线上的最新文件，离线时才回退到本地缓存
const CACHE = 'dw-quiz-runtime';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        const noCache = /(\/version\.json|\/sw\.js)$/.test(url.pathname) || url.search.indexOf('t=') > -1;
        if (res && res.ok && res.type === 'basic' && !noCache) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
