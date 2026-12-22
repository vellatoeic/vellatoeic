// 벨라토익 알림 (2026-12-22): 알림을 받아 보여주고, 누르면 그 화면을 열어요. 화면·자료는 저장(캐시)하지 않아요.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {}; }
  e.waitUntil(self.registration.showNotification(d.title || "벨라토익", {
    body: d.body || "",
    icon: "/img/app/icon-192.png",
    badge: "/img/app/icon-192.png",
    tag: d.tag || undefined,
    data: { url: d.url || "/" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const path = (e.notification.data && e.notification.data.url) || "/";
  const url = new URL(path, self.location.origin);
  if (url.origin !== self.location.origin) return; // 우리 사이트 화면만 열어요
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { if (c.navigate) c.navigate(url.href); return c.focus(); } }
    return self.clients.openWindow(url.href);
  }));
});
