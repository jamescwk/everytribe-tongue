// Saves the app's pages on each device so they still open when the connection is weak.
// Tries the network first (so updates arrive), and falls back to the saved copy.
const CACHE = "kinspeak-v5";
const CORE = ["index.html", "admin.html", "join.html", "app.css", "config.js", "common.js", "translate.js", "bible-extra.js", "bible.js", "vendor/qrcode.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) =>
        fetch(url).then((res) => (res.ok ? cache.put(url, clean(res)) : null)).catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const ours = url.origin === self.location.origin;
  const cdn = url.hostname === "cdn.jsdelivr.net";
  if (!ours && !cdn) return; // translation and live-link requests go straight through
  event.respondWith(networkThenSaved(req));
});

// A redirected response can't be reused for page loads, so store a plain copy.
function clean(res) {
  if (!res.redirected) return res.clone();
  return new Response(res.clone().body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

async function networkThenSaved(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await withTimeout(fetch(req), 4500);
    if (res && res.ok) cache.put(req, clean(res));
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}
