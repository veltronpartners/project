// Minimal service worker — exists to make the portal installable as a PWA,
// not to cache dynamic data offline (this is a live admin portal; showing
// stale HR/finance data offline would be actively misleading). The only
// thing cached is a static offline fallback page for failed navigations.
const CACHE_NAME = "veltron-shell-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_URL])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(OFFLINE_URL)),
    );
  }
});
