/* File này do tools/build_web.py tạo, đừng sửa tay. Chỉ lưu vỏ trang; lời gọi dữ liệu không đi qua đây. */
'use strict';
const PHAM_VI = new URL('./', self.location).href;
// github.io dùng chung nguồn với trang khác: tên cache có tiền tố của app và đường dẫn, chỉ dọn đúng phần này.
const TIEN_TO = 'bccv-' + new URL(PHAM_VI).pathname + '-';
const CACHE = TIEN_TO + '8a3f893c1647';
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

// ---- Thông báo. Tín hiệu đẩy tới KHÔNG kèm nội dung; lấy nội dung bằng apiThongBao với token trang đã để trong kho.
const KHO_BAO = 'bccv-bao';
const DUONG_BAO = PHAM_VI + 'thong-bao.json';

function hienBao(tieuDe, noiDung, the) {
  return self.registration.showNotification(tieuDe, { body: noiDung, tag: the, icon: PHAM_VI + 'icons/icon-192.png', lang: 'vi' });
}
function layBao() {
  return caches.open(KHO_BAO).then(function (c) {
    return c.match(DUONG_BAO).then(function (r) { return r ? r.json() : null; }).then(function (g) {
      if (!g || !g.token) return null;
      const dung = new AbortController();
      const han = setTimeout(function () { dung.abort(); }, 20000);
      return fetch(g.mayChu, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', redirect: 'follow', signal: dung.signal,
        body: JSON.stringify({ ham: 'apiThongBao', thamSo: [g.token] }) }).then(function (r) { return r.json(); }).then(function (kq) {
        clearTimeout(han);
        if (!kq.ok) return null;
        const moi = kq.data.ds.filter(function (b) { return b.luc > (g.moc || ''); }).slice(0, 3);
        const xong = { moi: moi, cu: kq.data.ds[0], vuaBat: Date.now() - (g.bat || 0) < 120000 };
        if (!moi.length) return xong;
        g.moc = moi[0].luc;
        return c.put(DUONG_BAO, new Response(JSON.stringify(g))).then(function () { return xong; });
      });
    });
  });
}
// iPhone hủy đăng ký nếu có tín hiệu mà không hiện gì, nên trường hợp nào cũng phải hiện một thông báo.
self.addEventListener('push', function (e) {
  e.waitUntil(layBao().catch(function () { return null; }).then(function (x) {
    if (!x) return hienBao('Tổ gia công có tin mới', 'Bấm để mở app xem.', 'bao-chung');
    if (x.moi.length) return Promise.all(x.moi.map(function (b) { return hienBao(b.tieuDe, b.noiDung, b.luc); }));
    if (x.vuaBat || !x.cu) return hienBao('Đã bật thông báo', 'Máy này sẽ báo khi có máy hỏng, phiếu NG và tin tổng hợp 8 giờ, 20 giờ.', 'bao-thu');
    return hienBao(x.cu.tieuDe, x.cu.noiDung, x.cu.luc); // tin này đã hiện ở tín hiệu trước: cùng tag nên chỉ thay chỗ
  }).then(function () { return self.clients.matchAll({ type: 'window' }); }).then(function (ds) {
    ds.forEach(function (c) { c.postMessage({ bao: 'moi' }); });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (ds) {
    const c = ds.filter(function (x) { return x.url.indexOf(PHAM_VI) === 0; })[0];
    if (!c) return self.clients.openWindow(PHAM_VI + '#thongbao');
    c.postMessage({ bao: 'mo' });
    return c.focus();
  }));
});
