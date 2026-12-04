"use client";

import { naverAppUrl, naverLoginUrl } from "@/lib/naverApp";

// 네이버 글(블로그 서로이웃 공개 등)을 휴대폰에서는 '네이버 앱'으로 바로 열어요 (2026-12-03 Vella).
// 일반 브라우저에는 네이버 로그인이 안 돼 있어 '비공개 게시글'로 보이지만, 네이버 앱은 로그인돼 있어서 바로 보여요.
// 안드로이드: intent 주소 · 아이폰: naversearchapp:// 주소 · 앱이 안 열리거나 컴퓨터면 네이버 로그인 화면을 거쳐 글로(로그인돼 있으면 바로 글).
export default function NaverAppLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    const ua = navigator.userAgent;
    if (/NAVER\(inapp/i.test(ua)) return; // 이미 네이버 앱 안이면 그대로 열어요
    const login = naverLoginUrl(href);
    if (!login) return; // 네이버 글이 아니면 그대로
    e.preventDefault();
    const app = naverAppUrl(href, ua);
    // 컴퓨터: 네이버 로그인 화면을 거쳐 글로 (로그인돼 있으면 바로 글이 열려요)
    if (!app) { window.open(login, "_blank", "noopener"); return; }
    const android = /Android/i.test(ua);
    // 아이폰: 앱이 안 열리면(화면이 그대로 보이면) 네이버 로그인을 거쳐 글로. 안드로이드는 intent 주소가 알아서 넘어가요.
    const timer = android ? 0 : window.setTimeout(() => { if (!document.hidden) window.location.href = login; }, 1500);
    if (timer) document.addEventListener("visibilitychange", () => { if (document.hidden) window.clearTimeout(timer); }, { once: true });
    window.location.href = app;
  }
  return <a href={href} target="_blank" rel="noreferrer" className={className} onClick={onClick}>{children}</a>;
}
