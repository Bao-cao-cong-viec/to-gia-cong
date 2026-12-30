/* File này do tools/build_web.py tạo, đừng sửa tay. Chỉ lưu vỏ trang; lời gọi dữ liệu không đi qua đây. */
'use strict';
const PHAM_VI = new URL('./', self.location).href;
// github.io dùng chung nguồn với trang khác: tên cache có tiền tố của app và đường dẫn, chỉ dọn đúng phần này.
const TIEN_TO = 'bccv-' + new URL(PHAM_VI).pathname + '-';
const CACHE = TIEN_TO + '252014b0d60e';
const VO = ["", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-180.png"].map(function (d) { return PHAM_VI + d; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(VO.map(function (d) { return new Request(d, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

// Không tải lại trang đang mở: người dùng có thể đang nhập dở. Bản mới hiện ở lần mở sau.
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ds) {
    return Promise.all(ds.filter(function (t) { return t.startsWith(TIEN_TO) && t !== CACHE; }).map(function (t) { return caches.delete(t); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const d = u.origin + u.pathname;
  if (d === PHAM_VI || d === PHAM_VI + 'index.html') {
    const luu = function () { return caches.open(CACHE).then(function (c) { return c.match(PHAM_VI); }); };
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (tra) {
      return tra.status < 500 ? tra : luu().then(function (cu) { return cu || tra; });
    }, function (loi) {
      return luu().then(function (cu) { if (cu) return cu; throw loi; });
    }));
  } else if (VO.indexOf(d) >= 0) {
    e.respondWith(caches.open(CACHE).then(function (c) { return c.match(d); }).then(function (cu) { return cu || fetch(e.request); }));
  }
});
