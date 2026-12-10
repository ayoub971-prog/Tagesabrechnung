// Offline-Cache der App-Dateien (Daten liegen im localStorage).
// Netzwerk zuerst (neue Version wird sofort geladen), sonst Cache (offline).
const CACHE = 'wsabr-v5';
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
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => caches.open(CACHE).then(c => Promise.all(OCR_ASSETS.map(u => c.match(u).then(hit => hit || c.add(u).catch(() => {}))))))
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html')))
  );
});
