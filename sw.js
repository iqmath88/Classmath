const CACHE = "nippur-class-cache-v2.19.1";
const CACHE_PREFIX = "nippur-class-cache-";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./masar-identity.css",
  "./shared-namespace.js",
  "./core-event-bus.js",
  "./core-storage-service.js",
  "./core-theme-manager.js",
  "./ui-component-registry.js",
  "./editor-block-registry.js",
  "./editor-auto-direction.js",
  "./math-token-types.js",
  "./math-tokenizer.js",
  "./math-ast.js",
  "./math-parser.js",
  "./math-visitors.js",
  "./math-error-codes.js",
  "./math-diagnostics.js",
  "./math-recovery.js",
  "./math-semantic-rules.js",
  "./math-validator.js",
  "./math-live-diagnostics.js",
  "./math-api.js",
  "./compatibility-legacy-bridge.js",
  "./masar-db.js",
  "./masar-core.js",
  "./masar-icons.js",
  "./masar-storage.js",
  "./masar-print-engine.js",
  "./masar-pdf-export.js",
  "./html2canvas.min.js",
  "./jspdf.umd.min.js",
  "./masar-dashboard.js",
  "./masar-document-core.js",
  "./masar-lectures.js",
  "./masar-students.js",
  "./masar-exams.js",
  "./masar-grades-attendance.js",
  "./masar-engagement.js",
  "./masar-app-shell.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-180.png",
  "./favicon.png",
  "./Tajawal-Regular.woff",
  "./Tajawal-Medium.woff",
  "./Tajawal-Bold.woff",
  "./katex.min.css",
  "./katex.min.js",
  "./KaTeX_AMS-Regular.woff2",
  "./KaTeX_Caligraphic-Bold.woff2",
  "./KaTeX_Caligraphic-Regular.woff2",
  "./KaTeX_Fraktur-Bold.woff2",
  "./KaTeX_Fraktur-Regular.woff2",
  "./KaTeX_Main-Bold.woff2",
  "./KaTeX_Main-BoldItalic.woff2",
  "./KaTeX_Main-Italic.woff2",
  "./KaTeX_Main-Regular.woff2",
  "./KaTeX_Math-BoldItalic.woff2",
  "./KaTeX_Math-Italic.woff2",
  "./KaTeX_SansSerif-Bold.woff2",
  "./KaTeX_SansSerif-Italic.woff2",
  "./KaTeX_SansSerif-Regular.woff2",
  "./KaTeX_Script-Regular.woff2",
  "./KaTeX_Size1-Regular.woff2",
  "./KaTeX_Size2-Regular.woff2",
  "./KaTeX_Size3-Regular.woff2",
  "./KaTeX_Size4-Regular.woff2",
  "./KaTeX_Typewriter-Regular.woff2"
];

// Install atomically: an incomplete release must never become active.
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), {cache:"reload"})));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "SKIP_WAITING") return;
  e.waitUntil((async () => {
    if (e.data.protocol !== "classmath-safe-update-v1") {
      e.source?.postMessage({type:"UPDATE_BLOCKED_LEGACY_CLIENT"});
      return;
    }
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const peers = windows.filter(c => c.url.startsWith(self.registration.scope) && c.id !== e.source?.id);
    if (peers.length) {
      e.source?.postMessage({type:"UPDATE_BLOCKED_OTHER_TABS"});
      return;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  const asset = new URL(url.pathname, url.origin).href;
  const known = ASSETS.some(path => new URL(path, self.registration.scope).href === asset);
  if (e.request.mode !== "navigate" && !known) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === "navigate" ? new URL("./index.html", self.registration.scope).href : asset;
    const cached = await cache.match(key);
    // Keep HTML and its dependencies pinned to the active release.
    return cached || Response.error();
  })());
});
