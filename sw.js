// Kad ima interneta uvek uzima najnoviju verziju; kes služi samo da se aplikacija otvori bez signala.
const KES = "revers-v8";
const FAJLOVI = ["./", "index.html", "style.css", "config.js", "store.js", "pdf.js", "app.js", "manifest.json", "icon-192.png", "logo.png", "font-latin.woff2", "font-latin-ext.woff2",
  "vendor/supabase.js", "vendor/pdfmake.min.js", "vendor/vfs_fonts.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(KES).then(c => c.addAll(FAJLOVI))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("revers-") && x !== KES).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(KES).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
