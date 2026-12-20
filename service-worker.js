// Bump the shell version when changing a precached asset so open tabs use a coherent build.
const SCOPE = self.registration.scope;
const CACHE_PREFIX = `motd-shell:${SCOPE}:`;
const CACHE_NAME = `${CACHE_PREFIX}2.0.1`;
const url = (path) => new URL(path, SCOPE).href;
const INDEX = url("index.html");
const SHELL = [
  "index.html", "style.css", "styles/dashboard.css", "styles/widgets.css", "styles/settings.css",
  "manifest.webmanifest", "docs/favicon.svg", "assets/icons/motd-192.png", "assets/icons/motd-512.png",
  "assets/fonts/JetBrainsMono.woff2",
  "app.js?v=2.0.1", "data.example.js", "storage.js", "settings.js", "mode-editor.js", "terminal.js?v=2.0.1", "pwa.js",
  "core/modes.js?v=2.0.1", "core/dashboard.js",
  "ascii/engine.js?v=2.0.1", "ascii/scenes.js",
  "widgets/clock.js?v=2.0.1", "widgets/deadlines.js", "widgets/weather.js", "widgets/links.js",
  "widgets/activity.js", "widgets/progress.js", "widgets/releases.js", "widgets/scratchpad.js",
].map(url);
const assets = new Set(SHELL);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    cache.addAll(SHELL.map((asset) => new Request(asset, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requested = new URL(event.request.url);
  requested.search = "";
  const navigation = event.request.mode === "navigate" && (requested.href === SCOPE || requested.href === INDEX);
  const target = navigation ? INDEX : event.request.url;
  if (!assets.has(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(target) ?? fetch(event.request);
  })());
});
