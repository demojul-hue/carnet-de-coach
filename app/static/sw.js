// Tempo : fonctionnement hors connexion
// Change ce numéro à chaque mise à jour de l’appli pour forcer le rafraîchissement.
const VERSION = 'carnet-dev';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './vendor/pako.min.js',
  './vendor/d3.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  // cache: 'reload' : on prend les fichiers sur le réseau, jamais une ancienne copie du navigateur
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Les appels à ton serveur de synchronisation ne passent jamais par le cache.
  if (req.headers.has('Authorization')) return;
  // Fichiers de l’appli (racine ou nom avec extension) et polices Google : cache d’abord, mise à jour en arrière-plan.
  // Les autres adresses de la même origine (/coros/login, /ping…) appartiennent au serveur : jamais en cache.
  const root = new URL('./', self.location).pathname;
  const appFile = url.origin === self.location.origin && (url.pathname === root || /\/[^/]+\.[a-z0-9]+$/i.test(url.pathname));
  const debutant = url.origin === self.location.origin && /\/debutant(\.html)?$/.test(url.pathname); // version débutant
  const cacheable = (appFile && !/\/(classique|simple|simplifie)\.html$/.test(url.pathname)) || debutant || url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com');
  if (!cacheable) return;
  // La page de l'appli : réseau d'abord (la dernière version s'affiche dès qu'il y a du réseau), copie locale hors connexion
  // ou si le réseau met plus de 4 secondes à répondre.
  if (req.mode === 'navigate' || (url.origin === self.location.origin && (url.pathname === root || (url.pathname.endsWith('/index.html') || debutant)))) {
    const page = debutant ? './debutant.html' : './index.html';
    event.respondWith(caches.open(VERSION).then(async (cache) => {
      const net = fetch(req, { cache: 'no-store' }).then((res) => { if (res && res.ok) cache.put(page, res.clone()); return res; });
      const slow = new Promise((ok) => setTimeout(ok, 4000)).then(() => cache.match(page));
      try { return (await Promise.race([net, slow])) || (await net); }
      catch { return (await cache.match(page)) || (await cache.match('./index.html')) || Response.error(); } // version débutant jamais ouverte et pas de réseau : la version de base répond
    }));
    return;
  }
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: url.origin === self.location.origin });
      const network = fetch(req)
        .then((res) => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; })
        .catch(() => cached || (req.mode === 'navigate' ? cache.match('./index.html') : undefined));
      return cached || network;
    })
  );
});
