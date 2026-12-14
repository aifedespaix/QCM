/* Service worker de QCM : fichiers générés en cache, page « hors connexion » si le réseau est coupé.
 * - Fichiers générés (/_astro/, icônes) : cache d'abord (noms avec empreinte, donc immuables).
 * - Pages : toujours le réseau ; seule une coupure affiche /offline.html. Jamais de copie de page
 *   (elle pointerait vers des fichiers d'un ancien déploiement).
 * - Tout ce qui n'est pas du même domaine (PocketBase, etc.) ou pas en GET passe sans interception.
 * Incrémenter VERSION force le renouvellement des caches. */
const VERSION = 'v5'
const PAGES = `qcm-pages-${VERSION}`
const ASSETS = `qcm-assets-${VERSION}`
const OFFLINE_URL = '/offline.html'
const PRECACHE = [OFFLINE_URL, '/manifest.webmanifest', '/register-sw.js', '/favicon.svg', '/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      // Un échec isolé (page absente) ne doit pas empêcher l'installation.
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== PAGES && key !== ASSETS).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // PocketBase (API, fichiers, administration) est servi sous le même domaine : jamais de cache ici.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/')) return

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
    return
  }

  const immutable = url.pathname.startsWith('/_astro/') || /\.(?:png|svg|ico|webmanifest|woff2?)$/.test(url.pathname)
  if (immutable) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const hit = await cache.match(request)
        if (hit) return hit
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response
      }),
    )
  }
})

/**
 * Pages : toujours le réseau. Une copie de page gardée en cache réclamerait des fichiers /_astro/
 * d'un ancien déploiement et laisserait des pages vides ou des données absentes. Seul un vrai échec
 * réseau (hors connexion) affiche la page « hors connexion ».
 */
function navigate(request) {
  return fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error())
}
