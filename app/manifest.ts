import type { MetadataRoute } from "next";

// 홈 화면에 추가했을 때의 이름·아이콘 (2026-12-01 Vella: 하늘·구름 'vella toeic' 아이콘).
// 아이폰은 app/apple-icon.png, 안드로이드는 아래 아이콘을 써요. 홈 화면에 추가하면 주소창 없이 앱처럼 열려요(2026-12-22 · 전에 추가한 아이콘은 예전처럼 브라우저로 열려요).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "벨라토익",
    short_name: "벨라토익",
    start_url: "/",
    display: "standalone", // 2026-12-22 Vella: 앱처럼 열기 + 알림 (아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요)
    background_color: "#eaf6fd",
    theme_color: "#8ec5fb",
    icons: [
      { src: "/img/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/img/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/img/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
