// Garde l'appli sur l'iPad pour l'ouvrir sans internet. Ne touche jamais aux données.
// À chaque mise à jour en ligne : changer VERSION.
const VERSION = 'cocon-4';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icons/icone.svg', 'icons/icone-180.png', 'icons/icone-192.png', 'icons/icone-512.png', 'lib/pdf.min.mjs', 'lib/pdf.worker.min.mjs',
  ...['app', 'pages', 'stockage', 'etat', 'budget', 'dates', 'ui', 'formulaires', 'calendrier', 'sauvegarde', 'reglages', 'verrou', 'releve', 'tri', 'pdf', 'import', 'bienvenue', 'envies', 'photos', 'fiches', 'menage', 'repas', 'recettes', 'fiches-repas', 'pages/accueil', 'pages/habitudes', 'pages/todo', 'pages/agenda', 'pages/budget', 'pages/envies', 'pages/menage', 'pages/repas'].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))));
// D'autres applis peuvent partager la même adresse : on ne supprime que les anciens « cocon- ».
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('cocon-') && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('./'))) || fetch(e.request)));
});
