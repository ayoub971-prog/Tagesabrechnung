// Offline-Cache der App-Dateien (Daten liegen im localStorage).
// Netzwerk zuerst (neue Version wird sofort geladen), sonst Cache (offline).
const CACHE = 'wsabr-v14';
// Die grossen OCR-Dateien (ca. 15 MB) liegen in einem eigenen, versionsunabhängigen Cache:
// Ein App-Update (neuer CACHE-Name) löscht sie nicht und lädt sie nicht neu.
const OCR_CACHE = 'wsabr-ocr-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './jspdf.umd.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
// Texterkennung für den Kassenbeleg (lokal, ca. 15 MB): wird nach der Installation im Hintergrund gespeichert.
const OCR_ASSETS = [
  './ocr/tesseract.min.js', './ocr/worker.min.js', './ocr/eng.traineddata.gz',
  './ocr/core/tesseract-core-lstm.wasm.js', './ocr/core/tesseract-core-simd-lstm.wasm.js', './ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ocr = await caches.open(OCR_CACHE);
    // OCR-Dateien aus alten App-Caches (v7 und älter) in den OCR-Cache übernehmen, bevor diese gelöscht werden
    const olds = (await caches.keys()).filter(k => k !== CACHE && k !== OCR_CACHE);
    for (const u of OCR_ASSETS) {
      if (await ocr.match(u)) continue;
      for (const k of olds) {
        const hit = await (await caches.open(k)).match(u);
        if (hit) { await ocr.put(u, hit); break; }
      }
    }
    await Promise.all(olds.map(k => caches.delete(k)));
    await self.clients.claim();
    // fehlende OCR-Dateien im Hintergrund nachladen
    await Promise.all(OCR_ASSETS.map(u => ocr.match(u).then(hit => hit || ocr.add(u).catch(() => {}))));
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/ocr/')) {
    // OCR-Dateien ändern sich nie: zuerst aus dem OCR-Cache, nur wenn sie fehlen aus dem Netz
    e.respondWith(caches.open(OCR_CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit ||
      fetch(e.request).then(res => { if (res && res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
  );
});
