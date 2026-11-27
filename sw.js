/* absurd. — Service Worker (oflayn kesh)
   Yangilanish chiqqanda CACHE_VERSION ni o'zgartiring (masalan v2). */
const CACHE_VERSION = 'v2';
const CACHE_NAME = 'absurd-' + CACHE_VERSION;
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './absurd.png'
];

// O'rnatish: asosiy fayllarni keshga olish
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // addAll bitta fayl (masalan absurd.png) topilmasa hammasini rad etadi;
      // shuning uchun har birini alohida keshlaymiz
      .then((cache) => Promise.allSettled(CORE_ASSETS.map((a) => cache.add(a))))
      .then(() => self.skipWaiting())
  );
});

// Faollashtirish: eski keshlarni tozalash
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('absurd-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// So'rovlar: keshdan darrov beradi, orqada yangilaydi (stale-while-revalidate)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });

      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(network);
        return cached;
      }

      const res = await network;
      if (res) return res;

      // Oflayn va keshda yo'q: sahifa so'ralgan bo'lsa, asosiy sahifani qaytaramiz
      if (req.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      return new Response('Oflayn', { status: 503, statusText: 'Offline' });
    })
  );
});
