const CACHE_PREFIX = "sj-maintenance-pwa-";
const CACHE_NAME = CACHE_PREFIX + "1.5.0-bilingual-14";
const APP_SHELL = [
  "./index.html",
  "./styles.css",
  "./sj-iran-models.js",
  "./sj-data.js",
  "./sj-cloud-sync.js",
  "./sj-reminders.js",
  "./sj-odometer.js",
  "./sj-vehicle-identity.js",
  "./sj-obd-capabilities.js",
  "./sj-vehicle-access.js",
  "./sj-ble-profile.js",
  "./sj-notification-flow.js",
  "./sj-costs.js",
  "./app.js",
  "./sj-ui.js",
  "./sj-garage.js",
  "./sj-workshop-core.js",
  "./sj-workshop.js",
  "./sj-ai-knowledge.js",
  "./sj-technical-catalog.js",
  "./sj-technical-retrieval.js",
  "./sj-local-ai.js",
  "./sj-diagnostic-triage.js",
  "./sj-api-sources.js",
  "./sj-ai.js",
  "./sj-i18n.js",
  "./fonts/vazirmatn-arabic-wght-normal.woff2",
  "./fonts/vazirmatn-latin-wght-normal.woff2",
  "./manifest.webmanifest",
  "./icon.webp"
];

const DATA_FILES = ["manifest.json", "vehicles.min.json", "dtc-index.json", "pids.json", "dtc-P0.json", "dtc-P2.json", "dtc-P3.json", "dtc-B0.json", "dtc-C0.json", "dtc-U0.json", "dtc-U3.json"].map(name => "./data/" + name);

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL)
        // Data packs are optional: the app still installs when a build ships without them.
        .then(() => Promise.all(DATA_FILES.map(file => cache.add(file).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API responses and authenticated/private data are never placed in the app-shell cache.
  if (url.pathname.includes("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : "" }; }
  const title = String(payload.title || "SJ Maintenance");
  const options = {
    body: String(payload.body || "A vehicle maintenance reminder is due."),
    tag: String(payload.tag || "sj-maintenance-reminder"),
    data: { url: String(payload.url || "/#reminders") },
    icon: "./icon.webp",
    badge: "./icon.webp",
    renotify: false
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(String(event.notification.data?.url || "/#reminders"), self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});
