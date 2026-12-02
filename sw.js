// R06: cache offline. VERSION viene sostituita da pages.yml con APP_VERSION: nuova versione = nuova cache.
// La nuova versione si attiva quando l'app la chiede con "skipWaiting" (js/update.js: all'apertura e al rientro).
const VERSION = "dev";
const CACHE = "cantierino@" + VERSION; // «@» non può stare in un id: le app sullo stesso dominio non si cancellano le cache
// Tutti i file di js/ (controllato da tests/sw.test.mjs).
const CORE = [
  "./", "index.html", "manifest.webmanifest", "css/style.css", "css/icons.css", "fonts/app-icons.woff2",
  "js/app.js", "js/config.js", "js/i18n.js", "js/install.js", "js/legal.js", "js/mascot-live.js", "js/music.js",
  "js/share.js", "js/theme.js", "js/tour.js", "js/ui.js", "js/update.js", "js/usage.js", "js/version.js",
  "js/work.js", "js/tabs.js", "js/passkey.js", "js/data.js", "js/github.js", "js/views.js", "js/decide.js",
  "js/connect.js", "js/unlock.js", "js/ghpage.js", "js/mascot.js", "js/logic/backup.js", "js/logic/vault.js",
  "js/logic/hub.js", "js/logic/gh.js", "locales/it.json", "locales/en.json", "locales/legal/it.json",
  "locales/legal/en.json", "icons/icon.svg", "icons/icon-192.png"];
// cache "reload": salta la cache HTTP del browser (GitHub Pages la tiene 10 minuti), sennò si salvano file vecchi.
// Se un file manca l'installazione fallisce e il browser riprova: meglio che un'app «offline» senza cache.
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" }))))));
self.addEventListener("message", e => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("cantierino@") && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Rete prima (aggiornamenti subito, ricontrollando sempre col server) ma al massimo 3 s se c'è una copia in cache; offline, la cache.
  e.respondWith((async () => {
    const cached = await caches.match(e.request);
    const net = fetch(e.request, { cache: "no-cache" }).then(r => {
      if (r.status === 200) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
      return r;
    });
    const timeout = cached ? new Promise(res => setTimeout(() => res(cached), 3000)) : null;
    try { return await (timeout ? Promise.race([net, timeout]) : net); }
    catch { return cached || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()); }
  })());
});
