/* Service worker do GymLog: deixa o app abrir sem internet depois da primeira visita.
   - Arquivos em /assets/ têm o hash no nome: ficam no cache para sempre.
   - O resto (página, manifest, ícones) tenta a rede primeiro, para pegar versões novas. */
const CACHE = 'gymlog-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  const store = (response) => {
    if (response.ok) {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(request, copy))
    }
    return response
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then(store)))
    return
  }

  event.respondWith(
    fetch(request)
      .then(store)
      .catch(() => caches.match(request).then((hit) => hit || caches.match(self.registration.scope))),
  )
})
